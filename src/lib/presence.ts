export const PRESENCE_STALE_MS = 2 * 60 * 1000
export const PRESENCE_HEARTBEAT_MS = 30 * 1000

export function normalizeStampMap(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object') return {}
  const next: Record<string, number> = {}
  for (const [name, stamp] of Object.entries(value as Record<string, unknown>)) {
    if (!name || typeof stamp !== 'number' || !Number.isFinite(stamp)) continue
    next[name] = stamp
  }
  return next
}

export function mergeStampMaps(
  local: Record<string, number> | undefined,
  remote: Record<string, number> | undefined,
): Record<string, number> {
  const next = { ...normalizeStampMap(local) }
  for (const [name, stamp] of Object.entries(normalizeStampMap(remote))) {
    next[name] = Math.max(next[name] ?? 0, stamp)
  }
  return next
}

export function presenceStamp(presenceByUser: Record<string, number> | undefined, name: string): number | undefined {
  const stamp = presenceByUser?.[name]
  return typeof stamp === 'number' && Number.isFinite(stamp) ? stamp : undefined
}

export function isPresenceOnline(stamp: number | undefined, now: number): boolean {
  return typeof stamp === 'number' && now - stamp <= PRESENCE_STALE_MS
}

export function presenceLabel(stamp: number | undefined, now: number): string {
  if (isPresenceOnline(stamp, now)) return 'Online now'
  if (!stamp) return 'Offline'
  const seen = new Date(stamp)
  const today = new Date(now)
  const sameDay =
    seen.getFullYear() === today.getFullYear() && seen.getMonth() === today.getMonth() && seen.getDate() === today.getDate()
  const time = seen.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  if (sameDay) return `Last seen ${time}`
  const day = seen.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return `Last seen ${day} · ${time}`
}
