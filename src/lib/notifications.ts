import type { CategoryNotificationPrefs, NotificationCategory, NotificationPrefs } from '../types'

export const NOTIFICATION_CATEGORIES: { id: NotificationCategory; label: string; checklist: boolean }[] = [
  { id: 'mentions', label: '@Mentions', checklist: true },
  { id: 'update', label: 'Update Due Reminders', checklist: true },
  { id: 'deadlines', label: 'Approaching Deadlines', checklist: false },
  { id: 'pto', label: 'PTO & Shift Swaps', checklist: false },
  { id: 'overflow', label: 'Overflow & Points', checklist: false },
  { id: 'knowledge', label: 'Knowledge Updates', checklist: false },
  { id: 'activity', label: 'Task & Help Activity', checklist: false },
  { id: 'reminders', label: 'Timed Reminders', checklist: true },
]

export const NOTIFICATION_FILTERS: { id: 'all' | NotificationCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'mentions', label: '@Mentions' },
  { id: 'update', label: 'Update Needed' },
  { id: 'deadlines', label: 'Deadlines' },
  { id: 'pto', label: 'PTO & Swaps' },
  { id: 'knowledge', label: 'Knowledge' },
  { id: 'activity', label: 'Activity' },
  { id: 'reminders', label: 'Reminders' },
]

function categoryDefaults(checklist: boolean): CategoryNotificationPrefs {
  return { bell: true, checklist, push: false, sound: true }
}

export function defaultNotificationPrefs(): NotificationPrefs {
  return {
    mentions: categoryDefaults(true),
    update: categoryDefaults(true),
    deadlines: categoryDefaults(false),
    pto: categoryDefaults(false),
    overflow: categoryDefaults(false),
    knowledge: categoryDefaults(false),
    activity: categoryDefaults(false),
    reminders: categoryDefaults(true),
  }
}

export function normalizeNotificationPrefs(raw: Partial<NotificationPrefs> | undefined): NotificationPrefs {
  const base = defaultNotificationPrefs()
  if (!raw) return base
  for (const category of NOTIFICATION_CATEGORIES) {
    const incoming = raw[category.id]
    if (!incoming) continue
    base[category.id] = {
      bell: incoming.bell !== false,
      checklist: category.checklist ? incoming.checklist !== false : false,
      push: Boolean(incoming.push),
      sound: incoming.sound !== false,
    }
  }
  return base
}

export function accountKeyForName(name: string): string | undefined {
  if (name === 'Maya Chen') return 'maya'
  if (name === 'Elena Torres') return 'elena'
  if (name === 'Alex Rivera') return 'alex'
  return undefined
}

export function playNotificationChime(): void {
  const AudioCtx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtx) return
  const ctx = new AudioCtx()
  const now = ctx.currentTime
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28)
  gain.connect(ctx.destination)
  const first = ctx.createOscillator()
  first.type = 'sine'
  first.frequency.setValueAtTime(880, now)
  first.connect(gain)
  first.start(now)
  first.stop(now + 0.16)
  const second = ctx.createOscillator()
  second.type = 'sine'
  second.frequency.setValueAtTime(1174, now + 0.12)
  second.connect(gain)
  second.start(now + 0.12)
  second.stop(now + 0.3)
  window.setTimeout(() => {
    void ctx.close()
  }, 400)
}

export async function requestPushPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof Notification === 'undefined') return 'unsupported'
  if (Notification.permission === 'granted' || Notification.permission === 'denied') return Notification.permission
  return Notification.requestPermission()
}

export function showBrowserNotification(title: string, body: string): boolean {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false
  new Notification(title, { body })
  return true
}
