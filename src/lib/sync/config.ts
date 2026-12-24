import type { StorageMode, SyncConnection } from '../../types'

const KEY = 'sis.sync.v1'
const TOKEN_KEY = 'sis.sync.token'

export const DEFAULT_CONNECTION: SyncConnection = {
  mode: 'device',
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL ?? '',
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? '',
  serverUrl: 'http://127.0.0.1:4789',
  workspaceId: '',
  workspaceName: 'Northstar Ops',
  inviteCode: '',
  lastRevision: 0,
  lastSyncedAt: 0,
  status: 'local',
  error: '',
}

export function loadConnection(): SyncConnection {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...DEFAULT_CONNECTION }
    const parsed = JSON.parse(raw) as Partial<SyncConnection>
    return {
      ...DEFAULT_CONNECTION,
      ...parsed,
      supabaseUrl: parsed.supabaseUrl || DEFAULT_CONNECTION.supabaseUrl,
      supabaseAnonKey: parsed.supabaseAnonKey || DEFAULT_CONNECTION.supabaseAnonKey,
      status: parsed.mode === 'device' || parsed.mode === 'shared-folder' ? 'local' : parsed.status ?? 'idle',
    }
  } catch {
    return { ...DEFAULT_CONNECTION }
  }
}

export function saveConnection(connection: SyncConnection): void {
  const { status: _status, error: _error, ...rest } = connection
  localStorage.setItem(KEY, JSON.stringify(rest))
}

export function loadToken(): string {
  return localStorage.getItem(TOKEN_KEY) ?? ''
}

export function saveToken(token: string): void {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export function isLiveMode(mode: StorageMode): boolean {
  return mode === 'cloud' || mode === 'local-network'
}
