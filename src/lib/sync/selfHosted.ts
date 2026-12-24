import type { RoleId, WorkspaceMember } from '../../types'
import type { AuthResult, AuthUser, RemoteState, SyncAdapter, WorkspaceInfo } from './types'

function trimUrl(url: string): string {
  return url.replace(/\/+$/, '')
}

async function request<T>(base: string, path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(`${trimUrl(base)}${path}`, { ...options, headers })
  const text = await response.text()
  const body = text ? (JSON.parse(text) as T & { error?: string }) : ({} as T & { error?: string })
  if (!response.ok) {
    throw new Error(body.error || `Request failed (${response.status})`)
  }
  return body
}

export function createSelfHostedAdapter(serverUrl: string): SyncAdapter {
  const base = trimUrl(serverUrl || 'http://127.0.0.1:4789')
  return {
    mode: 'local-network',
    async health() {
      const result = await request<{ ok: boolean }>(base, '/api/health')
      return Boolean(result.ok)
    },
    async signUp(input) {
      return request<AuthResult>(base, '/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
    async signIn(email, password, displayName) {
      return request<AuthResult>(base, '/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, displayName }),
      })
    },
    async signOut(token) {
      await request(base, '/api/auth/logout', { method: 'POST' }, token)
    },
    async me(token) {
      return request<{ user: AuthUser; workspaces: WorkspaceInfo[] }>(base, '/api/auth/me', {}, token)
    },
    async createWorkspace(token, name) {
      const result = await request<{ workspace: WorkspaceInfo }>(
        base,
        '/api/workspaces',
        { method: 'POST', body: JSON.stringify({ name }) },
        token,
      )
      return result.workspace
    },
    async joinWorkspace(token, inviteCode) {
      const result = await request<{ workspace: WorkspaceInfo }>(
        base,
        '/api/workspaces/join',
        { method: 'POST', body: JSON.stringify({ inviteCode }) },
        token,
      )
      return result.workspace
    },
    async listMembers(token, workspaceId) {
      return request<{ members: WorkspaceMember[]; inviteCode?: string; workspaceName?: string }>(
        base,
        `/api/workspaces/${workspaceId}/members`,
        {},
        token,
      )
    },
    async renameWorkspace(token, workspaceId, name) {
      const result = await request<{ workspace: WorkspaceInfo }>(
        base,
        `/api/workspaces/${workspaceId}`,
        { method: 'PATCH', body: JSON.stringify({ name }) },
        token,
      )
      return result.workspace
    },
    async updateDisplayName(token, workspaceId, displayName) {
      await request(
        base,
        `/api/workspaces/${workspaceId}/profile`,
        { method: 'PATCH', body: JSON.stringify({ displayName }) },
        token,
      )
    },
    async setMemberRole(token, workspaceId, userId, role: RoleId) {
      await request(
        base,
        `/api/workspaces/${workspaceId}/members/${userId}`,
        { method: 'PATCH', body: JSON.stringify({ role }) },
        token,
      )
    },
    async removeMember(token, workspaceId, userId) {
      await request(base, `/api/workspaces/${workspaceId}/members/${userId}`, { method: 'DELETE' }, token)
    },
    async loadState(token, workspaceId) {
      return request<RemoteState>(base, `/api/workspaces/${workspaceId}/state`, {}, token)
    },
    async saveState(token, workspaceId, revision, payload) {
      return request<RemoteState>(
        base,
        `/api/workspaces/${workspaceId}/state`,
        { method: 'PUT', body: JSON.stringify({ revision, payload }) },
        token,
      )
    },
    subscribe(token, workspaceId, onEvent) {
      const source = new EventSource(`${base}/api/workspaces/${workspaceId}/events?token=${encodeURIComponent(token)}`)
      source.onmessage = (event) => {
        try {
          onEvent(JSON.parse(event.data) as { type: string; revision?: number })
        } catch {
          /* ignore malformed events */
        }
      }
      return () => source.close()
    },
  }
}
