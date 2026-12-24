import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = process.env.SIS_DATA_DIR || path.join(__dirname, 'data')
const STORE_PATH = path.join(DATA_DIR, 'store.json')
const PORT = Number(process.env.PORT || 4789)
const HOST = process.env.HOST || '0.0.0.0'
const MAX_BODY = 8 * 1024 * 1024
const SESSION_MS = 30 * 24 * 60 * 60 * 1000
const ROLES = ['employee', 'manager', 'admin', 'super_user']
const ROLE_RANK = { employee: 1, manager: 2, admin: 3, super_user: 4 }

fs.mkdirSync(DATA_DIR, { recursive: true })

function emptyStore() {
  return { users: [], sessions: [], workspaces: [], members: [], states: {} }
}

function loadStore() {
  try {
    if (!fs.existsSync(STORE_PATH)) return emptyStore()
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'))
    return {
      users: parsed.users ?? [],
      sessions: parsed.sessions ?? [],
      workspaces: parsed.workspaces ?? [],
      members: parsed.members ?? [],
      states: parsed.states ?? {},
    }
  } catch {
    return emptyStore()
  }
}

let store = loadStore()
const sseClients = new Map()

function saveStore() {
  const tmp = `${STORE_PATH}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2))
  fs.renameSync(tmp, STORE_PATH)
}

function now() {
  return Date.now()
}

function newId(prefix) {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`
}

function inviteCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  const bytes = crypto.randomBytes(8)
  for (let i = 0; i < 8; i += 1) code += alphabet[bytes[i] % alphabet.length]
  return code
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16)
  const hash = crypto.scryptSync(password, salt, 64)
  return `${salt.toString('hex')}:${hash.toString('hex')}`
}

function verifyPassword(password, stored) {
  const [saltHex, hashHex] = String(stored || '').split(':')
  if (!saltHex || !hashHex) return false
  const salt = Buffer.from(saltHex, 'hex')
  const expected = Buffer.from(hashHex, 'hex')
  const actual = crypto.scryptSync(password, salt, expected.length)
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected)
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

function issueSession(userId) {
  const token = crypto.randomBytes(32).toString('hex')
  store.sessions = store.sessions.filter((entry) => entry.expiresAt > now())
  store.sessions.push({
    tokenHash: hashToken(token),
    userId,
    createdAt: now(),
    expiresAt: now() + SESSION_MS,
  })
  saveStore()
  return token
}

function publicUser(user) {
  return { id: user.id, email: user.email, displayName: user.displayName }
}

function membershipFor(workspaceId, userId) {
  return store.members.find((entry) => entry.workspaceId === workspaceId && entry.userId === userId) ?? null
}

function workspacePayload(workspace, member) {
  const showInvite = member && ROLE_RANK[member.role] >= ROLE_RANK.admin
  return {
    id: workspace.id,
    name: workspace.name,
    inviteCode: showInvite ? workspace.inviteCode : undefined,
    createdAt: workspace.createdAt,
    role: member?.role,
  }
}

function membersFor(workspaceId) {
  return store.members
    .filter((entry) => entry.workspaceId === workspaceId)
    .map((entry) => {
      const user = store.users.find((item) => item.id === entry.userId)
      return {
        userId: entry.userId,
        email: user?.email ?? '',
        displayName: user?.displayName ?? 'Member',
        role: entry.role,
        joinedAt: entry.joinedAt,
      }
    })
}

function send(res, status, body, extraHeaders = {}) {
  const payload = body === undefined ? '' : JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    ...extraHeaders,
  })
  res.end(payload)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (!chunks.length) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(Object.assign(new Error('Invalid JSON'), { status: 400 }))
      }
    })
    req.on('error', reject)
  })
}

function tokenFrom(req, url) {
  const header = req.headers.authorization || ''
  if (header.toLowerCase().startsWith('bearer ')) return header.slice(7).trim()
  return url.searchParams.get('token') || ''
}

function userFromRequest(req, url) {
  const token = tokenFrom(req, url)
  if (!token) return null
  const tokenHash = hashToken(token)
  const session = store.sessions.find((entry) => entry.tokenHash === tokenHash && entry.expiresAt > now())
  if (!session) return null
  return store.users.find((entry) => entry.id === session.userId) ?? null
}

function requireUser(req, res, url) {
  const user = userFromRequest(req, url)
  if (!user) {
    send(res, 401, { error: 'Sign in required.' })
    return null
  }
  return user
}

function requireMember(req, res, url, workspaceId) {
  const user = requireUser(req, res, url)
  if (!user) return null
  const member = membershipFor(workspaceId, user.id)
  if (!member) {
    send(res, 403, { error: 'You are not a member of this workspace.' })
    return null
  }
  return { user, member }
}

function canAssignRole(actorRole, nextRole) {
  if (!ROLES.includes(nextRole)) return false
  if (actorRole === 'super_user') return true
  if (actorRole === 'admin') return nextRole === 'employee' || nextRole === 'manager'
  return false
}

function broadcast(workspaceId, event) {
  const clients = sseClients.get(workspaceId)
  if (!clients) return
  const payload = `data: ${JSON.stringify(event)}\n\n`
  for (const client of clients) {
    try {
      client.write(payload)
    } catch {
      clients.delete(client)
    }
  }
}

function mergeById(localList, remoteList) {
  const map = new Map()
  for (const item of localList ?? []) {
    if (item && item.id) map.set(item.id, item)
  }
  for (const item of remoteList ?? []) {
    if (!item || !item.id) continue
    const existing = map.get(item.id)
    if (!existing) {
      map.set(item.id, item)
      continue
    }
    const localStamp = existing.updatedAt ?? existing.archivedAt ?? existing.createdAt ?? 0
    const remoteStamp = item.updatedAt ?? item.archivedAt ?? item.createdAt ?? 0
    map.set(item.id, remoteStamp >= localStamp ? item : existing)
  }
  return [...map.values()]
}

function mergeWorkspace(localPayload, remotePayload) {
  if (!localPayload || typeof localPayload !== 'object') return remotePayload
  if (!remotePayload || typeof remotePayload !== 'object') return localPayload
  const keys = new Set([...Object.keys(localPayload), ...Object.keys(remotePayload)])
  const next = { ...localPayload }
  for (const key of keys) {
    const localValue = localPayload[key]
    const remoteValue = remotePayload[key]
    if (Array.isArray(localValue) || Array.isArray(remoteValue)) {
      const sample = (Array.isArray(remoteValue) ? remoteValue : localValue)?.[0]
      if (sample && typeof sample === 'object' && sample.id) {
        next[key] = mergeById(localValue, remoteValue)
      } else {
        next[key] = Array.isArray(remoteValue) ? remoteValue : localValue
      }
    } else if (remoteValue !== undefined) {
      next[key] = remoteValue
    }
  }
  return next
}

function ensureState(workspaceId, userId) {
  if (!store.states[workspaceId]) {
    store.states[workspaceId] = {
      revision: 0,
      updatedAt: now(),
      updatedBy: userId,
      payload: {},
    }
  }
  return store.states[workspaceId]
}

async function handle(req, res) {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
  const { pathname } = url

  if (req.method === 'OPTIONS') {
    send(res, 204, undefined)
    return
  }

  if (req.method === 'GET' && pathname === '/api/health') {
    send(res, 200, {
      ok: true,
      service: 'strategy-in-sync',
      time: now(),
      workspaces: store.workspaces.length,
    })
    return
  }

  if (req.method === 'POST' && pathname === '/api/auth/register') {
    const body = await readBody(req)
    const email = String(body.email || '')
      .trim()
      .toLowerCase()
    const password = String(body.password || '')
    const displayName = String(body.displayName || body.name || email.split('@')[0] || 'Member').trim()
    if (!email || !email.includes('@') || password.length < 8) {
      send(res, 400, { error: 'Enter a valid email and a password with at least 8 characters.' })
      return
    }
    if (store.users.some((entry) => entry.email === email)) {
      send(res, 409, { error: 'That email already has an account. Sign in instead.' })
      return
    }
    const user = {
      id: newId('usr'),
      email,
      displayName,
      passwordHash: hashPassword(password),
      createdAt: now(),
    }
    store.users.push(user)

    let workspace
    let role = 'super_user'
    const code = String(body.inviteCode || '')
      .trim()
      .toUpperCase()
    if (code) {
      workspace = store.workspaces.find((entry) => entry.inviteCode === code)
      if (!workspace) {
        store.users = store.users.filter((entry) => entry.id !== user.id)
        send(res, 404, { error: 'That invite code was not found.' })
        return
      }
      role = 'employee'
    } else {
      workspace = {
        id: newId('ws'),
        name: String(body.workspaceName || 'Workspace').trim() || 'Workspace',
        inviteCode: inviteCode(),
        createdBy: user.id,
        createdAt: now(),
      }
      store.workspaces.push(workspace)
      ensureState(workspace.id, user.id)
    }
    store.members.push({ workspaceId: workspace.id, userId: user.id, role, joinedAt: now() })
    const token = issueSession(user.id)
    send(res, 201, {
      token,
      user: publicUser(user),
      workspace: workspacePayload(workspace, { role }),
      role,
    })
    return
  }

  if (req.method === 'POST' && pathname === '/api/auth/login') {
    const body = await readBody(req)
    const email = String(body.email || '')
      .trim()
      .toLowerCase()
    const password = String(body.password || '')
    const user = store.users.find((entry) => entry.email === email)
    if (!user || !verifyPassword(password, user.passwordHash)) {
      send(res, 401, { error: 'Email or password did not match.' })
      return
    }
    const displayName = String(body.displayName || '').trim()
    if (displayName) {
      user.displayName = displayName
      saveStore()
    }
    const token = issueSession(user.id)
    const memberships = store.members
      .filter((entry) => entry.userId === user.id)
      .map((entry) => {
        const workspace = store.workspaces.find((item) => item.id === entry.workspaceId)
        return workspace ? workspacePayload(workspace, entry) : null
      })
      .filter(Boolean)
    send(res, 200, { token, user: publicUser(user), workspaces: memberships })
    return
  }

  if (req.method === 'POST' && pathname === '/api/auth/logout') {
    const token = tokenFrom(req, url)
    if (token) {
      const tokenHash = hashToken(token)
      store.sessions = store.sessions.filter((entry) => entry.tokenHash !== tokenHash)
      saveStore()
    }
    send(res, 200, { ok: true })
    return
  }

  if (req.method === 'GET' && pathname === '/api/auth/me') {
    const user = requireUser(req, res, url)
    if (!user) return
    const memberships = store.members
      .filter((entry) => entry.userId === user.id)
      .map((entry) => {
        const workspace = store.workspaces.find((item) => item.id === entry.workspaceId)
        return workspace ? workspacePayload(workspace, entry) : null
      })
      .filter(Boolean)
    send(res, 200, { user: publicUser(user), workspaces: memberships })
    return
  }

  if (req.method === 'POST' && pathname === '/api/workspaces') {
    const user = requireUser(req, res, url)
    if (!user) return
    const body = await readBody(req)
    const workspace = {
      id: newId('ws'),
      name: String(body.name || 'Workspace').trim() || 'Workspace',
      inviteCode: inviteCode(),
      createdBy: user.id,
      createdAt: now(),
    }
    store.workspaces.push(workspace)
    store.members.push({ workspaceId: workspace.id, userId: user.id, role: 'super_user', joinedAt: now() })
    ensureState(workspace.id, user.id)
    saveStore()
    send(res, 201, { workspace: workspacePayload(workspace, { role: 'super_user' }), role: 'super_user' })
    return
  }

  if (req.method === 'POST' && pathname === '/api/workspaces/join') {
    const user = requireUser(req, res, url)
    if (!user) return
    const body = await readBody(req)
    const code = String(body.inviteCode || '')
      .trim()
      .toUpperCase()
    const workspace = store.workspaces.find((entry) => entry.inviteCode === code)
    if (!workspace) {
      send(res, 404, { error: 'That invite code was not found.' })
      return
    }
    let member = membershipFor(workspace.id, user.id)
    if (!member) {
      member = { workspaceId: workspace.id, userId: user.id, role: 'employee', joinedAt: now() }
      store.members.push(member)
      saveStore()
    }
    send(res, 200, { workspace: workspacePayload(workspace, member), role: member.role })
    return
  }

  const membersMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/members$/)
  if (membersMatch && req.method === 'GET') {
    const access = requireMember(req, res, url, membersMatch[1])
    if (!access) return
    const workspace = store.workspaces.find((entry) => entry.id === membersMatch[1])
    send(res, 200, {
      members: membersFor(membersMatch[1]),
      inviteCode: ROLE_RANK[access.member.role] >= ROLE_RANK.admin ? workspace?.inviteCode : undefined,
      workspaceName: workspace?.name,
    })
    return
  }

  const workspaceMatch = pathname.match(/^\/api\/workspaces\/([^/]+)$/)
  if (workspaceMatch && req.method === 'PATCH') {
    const access = requireMember(req, res, url, workspaceMatch[1])
    if (!access) return
    if (ROLE_RANK[access.member.role] < ROLE_RANK.admin) {
      send(res, 403, { error: 'Only Admins and Super Users can rename the workspace.' })
      return
    }
    const body = await readBody(req)
    const name = String(body.name || '').trim()
    if (!name) {
      send(res, 400, { error: 'Enter a workspace name.' })
      return
    }
    const workspace = store.workspaces.find((entry) => entry.id === workspaceMatch[1])
    if (!workspace) {
      send(res, 404, { error: 'Workspace not found.' })
      return
    }
    workspace.name = name
    saveStore()
    send(res, 200, { workspace: workspacePayload(workspace, access.member) })
    return
  }

  const profileMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/profile$/)
  if (profileMatch && req.method === 'PATCH') {
    const access = requireMember(req, res, url, profileMatch[1])
    if (!access) return
    const body = await readBody(req)
    const displayName = String(body.displayName || '').trim()
    if (!displayName) {
      send(res, 400, { error: 'Enter a display name.' })
      return
    }
    access.user.displayName = displayName
    saveStore()
    broadcast(profileMatch[1], { type: 'members', members: membersFor(profileMatch[1]) })
    send(res, 200, { user: publicUser(access.user) })
    return
  }

  const memberMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/members\/([^/]+)$/)
  if (memberMatch && req.method === 'PATCH') {
    const access = requireMember(req, res, url, memberMatch[1])
    if (!access) return
    if (ROLE_RANK[access.member.role] < ROLE_RANK.admin) {
      send(res, 403, { error: 'Only Admins and Super Users can change roles.' })
      return
    }
    const body = await readBody(req)
    const nextRole = String(body.role || '')
    if (!canAssignRole(access.member.role, nextRole)) {
      send(res, 403, { error: 'Your role cannot assign that access level.' })
      return
    }
    const target = membershipFor(memberMatch[1], memberMatch[2])
    if (!target) {
      send(res, 404, { error: 'Member not found.' })
      return
    }
    if (target.role === 'super_user' && access.member.role !== 'super_user') {
      send(res, 403, { error: 'Only a Super User can change another Super User.' })
      return
    }
    if (target.role === 'super_user' && nextRole !== 'super_user') {
      const owners = store.members.filter((entry) => entry.workspaceId === memberMatch[1] && entry.role === 'super_user')
      if (owners.length < 2) {
        send(res, 400, { error: 'Keep at least one Super User on the workspace.' })
        return
      }
    }
    target.role = nextRole
    saveStore()
    broadcast(memberMatch[1], { type: 'members', members: membersFor(memberMatch[1]) })
    send(res, 200, { member: membersFor(memberMatch[1]).find((entry) => entry.userId === target.userId) })
    return
  }

  if (memberMatch && req.method === 'DELETE') {
    const access = requireMember(req, res, url, memberMatch[1])
    if (!access) return
    if (ROLE_RANK[access.member.role] < ROLE_RANK.admin) {
      send(res, 403, { error: 'Only Admins and Super Users can remove members.' })
      return
    }
    const target = membershipFor(memberMatch[1], memberMatch[2])
    if (!target) {
      send(res, 404, { error: 'Member not found.' })
      return
    }
    if (target.role === 'super_user') {
      send(res, 403, { error: 'A Super User cannot be removed this way.' })
      return
    }
    if (target.role === 'admin' && access.member.role !== 'super_user') {
      send(res, 403, { error: 'Only a Super User can remove an Admin.' })
      return
    }
    store.members = store.members.filter((entry) => !(entry.workspaceId === memberMatch[1] && entry.userId === memberMatch[2]))
    saveStore()
    broadcast(memberMatch[1], { type: 'members', members: membersFor(memberMatch[1]) })
    send(res, 200, { ok: true })
    return
  }

  const stateMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/state$/)
  if (stateMatch && req.method === 'GET') {
    const access = requireMember(req, res, url, stateMatch[1])
    if (!access) return
    const state = ensureState(stateMatch[1], access.user.id)
    send(res, 200, state)
    return
  }

  if (stateMatch && req.method === 'PUT') {
    const access = requireMember(req, res, url, stateMatch[1])
    if (!access) return
    const body = await readBody(req)
    const current = ensureState(stateMatch[1], access.user.id)
    const incomingRevision = Number(body.revision ?? current.revision)
    let payload = body.payload ?? body.workspaceData ?? {}
    if (incomingRevision < current.revision) {
      payload = mergeWorkspace(current.payload, payload)
    }
    current.payload = payload
    current.revision += 1
    current.updatedAt = now()
    current.updatedBy = access.user.id
    saveStore()
    broadcast(stateMatch[1], {
      type: 'state',
      revision: current.revision,
      updatedAt: current.updatedAt,
      updatedBy: current.updatedBy,
    })
    send(res, 200, current)
    return
  }

  const eventsMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/events$/)
  if (eventsMatch && req.method === 'GET') {
    const access = requireMember(req, res, url, eventsMatch[1])
    if (!access) return
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    })
    res.write(`data: ${JSON.stringify({ type: 'hello', revision: ensureState(eventsMatch[1], access.user.id).revision })}\n\n`)
    if (!sseClients.has(eventsMatch[1])) sseClients.set(eventsMatch[1], new Set())
    sseClients.get(eventsMatch[1]).add(res)
    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n')
      } catch {
        clearInterval(heartbeat)
      }
    }, 15000)
    req.on('close', () => {
      clearInterval(heartbeat)
      sseClients.get(eventsMatch[1])?.delete(res)
    })
    return
  }

  send(res, 404, { error: 'Not found.' })
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((error) => {
    const status = error.status || 500
    send(res, status, { error: error.message || 'Server error.' })
  })
})

server.listen(PORT, HOST, () => {
  console.log(`Strategy in Sync server listening on http://${HOST}:${PORT}`)
})
