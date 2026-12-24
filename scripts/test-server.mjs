import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const PORT = 4791
const BASE = `http://127.0.0.1:${PORT}`
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sis-server-'))

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function request(pathname, options = {}) {
  const response = await fetch(`${BASE}${pathname}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers ?? {}),
    },
  })
  const text = await response.text()
  const body = text ? JSON.parse(text) : {}
  return { status: response.status, body }
}

async function waitForHealth() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const result = await request('/api/health')
      if (result.status === 200 && result.body.ok) return
    } catch {
      /* retry */
    }
    await wait(150)
  }
  throw new Error('Server did not become healthy.')
}

const child = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', SIS_DATA_DIR: dataDir },
  stdio: ['ignore', 'pipe', 'pipe'],
})

let failed = false
try {
  await waitForHealth()

  const user1 = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      email: 'owner.northstar@example.test',
      password: 'correct-horse',
      displayName: 'Riley Owner',
      workspaceName: 'Northstar Ops',
    }),
  })
  if (user1.status !== 201 || user1.body.role !== 'super_user') {
    throw new Error(`User 1 register failed: ${JSON.stringify(user1)}`)
  }

  const user2 = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      email: 'teammate.northstar@example.test',
      password: 'correct-horse',
      displayName: 'Casey Teammate',
      inviteCode: user1.body.workspace.inviteCode,
    }),
  })
  if (user2.status !== 201 || user2.body.role !== 'employee') {
    throw new Error(`User 2 register/join failed: ${JSON.stringify(user2)}`)
  }

  const forbidden = await request(`/api/workspaces/${user1.body.workspace.id}/members/${user1.body.user.id}`, {
    method: 'PATCH',
    token: user2.body.token,
    body: JSON.stringify({ role: 'manager' }),
  })
  if (forbidden.status !== 403) {
    throw new Error(`Expected 403 for employee role change, got ${forbidden.status}`)
  }

  const promoted = await request(`/api/workspaces/${user1.body.workspace.id}/members/${user2.body.user.id}`, {
    method: 'PATCH',
    token: user1.body.token,
    body: JSON.stringify({ role: 'manager' }),
  })
  if (promoted.status !== 200 || promoted.body.member?.role !== 'manager') {
    throw new Error(`Promote failed: ${JSON.stringify(promoted)}`)
  }

  const marker = `sync-check-${Date.now()}`
  const saved = await request(`/api/workspaces/${user1.body.workspace.id}/state`, {
    method: 'PUT',
    token: user1.body.token,
    body: JSON.stringify({
      revision: 0,
      payload: { events: [{ id: marker, title: 'Live sync marker' }], tasks: [] },
    }),
  })
  if (saved.status !== 200) throw new Error(`Save failed: ${JSON.stringify(saved)}`)

  const fetched = await request(`/api/workspaces/${user1.body.workspace.id}/state`, {
    token: user2.body.token,
  })
  const found = fetched.body.payload?.events?.some((entry) => entry.id === marker)
  if (fetched.status !== 200 || !found) {
    throw new Error(`User 2 did not receive synced state: ${JSON.stringify(fetched.body)}`)
  }

  console.log('Self-hosted server checks passed.')
} catch (error) {
  failed = true
  console.error(error)
} finally {
  child.kill('SIGTERM')
  fs.rmSync(dataDir, { recursive: true, force: true })
}

process.exit(failed ? 1 : 0)
