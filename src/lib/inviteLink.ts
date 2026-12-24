import type { StorageMode, SyncConnection } from '../types'

export type InviteApply = {
  storageMode: StorageMode
  supabaseUrl?: string
  supabaseAnonKey?: string
  serverUrl?: string
  inviteCode: string
}

let cachedInvite: InviteApply | null | undefined

function modeFromParam(mode: string | null, url: string, key: string): StorageMode {
  if (mode === 'self-hosted' || mode === 'local-network') return 'local-network'
  if (mode === 'supabase' || mode === 'cloud') return 'cloud'
  if (url || key) return url.includes('supabase') || key ? 'cloud' : 'local-network'
  return 'cloud'
}

function parseUrl(value: string): URL | null {
  try {
    return new URL(value)
  } catch {
    return null
  }
}

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.local')) return true
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (!ipv4) return false
  const octets = ipv4.slice(1).map(Number)
  if (octets.some((part) => part > 255)) return false
  const [a, b] = octets
  if (a === 10 || a === 127) return true
  if (a === 192 && b === 168) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  return false
}

export function isAllowedCloudInviteUrl(value: string): boolean {
  const url = parseUrl(value)
  if (!url || url.protocol !== 'https:' || url.username || url.password) return false
  const host = url.hostname.toLowerCase()
  return host === 'supabase.co' || host.endsWith('.supabase.co') || host.endsWith('.supabase.in')
}

export function isAllowedServerInviteUrl(value: string): boolean {
  const url = parseUrl(value)
  if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:') || url.username || url.password) return false
  return isPrivateHost(url.hostname)
}

function isAllowedAnonKey(value: string): boolean {
  return value.length >= 20 && value.length <= 512 && !/\s/.test(value)
}

export function consumeInviteFromLocation(): InviteApply | null {
  if (typeof window === 'undefined') return null
  if (cachedInvite !== undefined) return cachedInvite

  const params = new URLSearchParams(window.location.search)
  const mode = params.get('mode')
  const url = (params.get('url') ?? '').trim()
  const key = (params.get('key') ?? '').trim()
  const invite = (params.get('invite') ?? '').trim()
  if (!mode && !url && !key && !invite) {
    cachedInvite = null
    return null
  }

  const storageMode = modeFromParam(mode, url, key)
  const cloudUrl = storageMode === 'cloud' && isAllowedCloudInviteUrl(url) ? url : undefined
  const cloudKey = cloudUrl && isAllowedAnonKey(key) ? key : undefined
  const serverUrl = storageMode === 'local-network' && isAllowedServerInviteUrl(url) ? url : undefined
  cachedInvite = {
    storageMode,
    supabaseUrl: cloudUrl,
    supabaseAnonKey: cloudKey,
    serverUrl,
    inviteCode: invite.toUpperCase(),
  }

  const next = `${window.location.pathname}${window.location.hash}` || '/'
  window.history.replaceState(null, '', next)
  return cachedInvite
}

export function applyInviteToConnection(connection: SyncConnection, invite: InviteApply): SyncConnection {
  return {
    ...connection,
    mode: invite.storageMode,
    supabaseUrl: invite.supabaseUrl || connection.supabaseUrl,
    supabaseAnonKey: invite.supabaseAnonKey || connection.supabaseAnonKey,
    serverUrl: invite.serverUrl || connection.serverUrl,
    inviteCode: invite.inviteCode || connection.inviteCode,
    status: 'idle',
    error: '',
  }
}

export function buildInviteLink(
  input: {
    storageMode: StorageMode
    supabaseUrl?: string
    supabaseAnonKey?: string
    serverUrl?: string
    inviteCode: string
  },
  origin = typeof window === 'undefined' ? '' : window.location.origin,
): string {
  const params = new URLSearchParams()
  if (input.storageMode === 'cloud') {
    params.set('mode', 'supabase')
    if (input.supabaseUrl && isAllowedCloudInviteUrl(input.supabaseUrl)) params.set('url', input.supabaseUrl)
    if (input.supabaseAnonKey && isAllowedAnonKey(input.supabaseAnonKey)) params.set('key', input.supabaseAnonKey)
  } else if (input.storageMode === 'local-network') {
    params.set('mode', 'self-hosted')
    if (input.serverUrl && isAllowedServerInviteUrl(input.serverUrl)) params.set('url', input.serverUrl)
  }
  if (input.inviteCode) params.set('invite', input.inviteCode)
  const query = params.toString()
  return query ? `${origin}/?${query}` : `${origin}/`
}
