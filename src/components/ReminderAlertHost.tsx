import { useEffect, useRef } from 'react'
import { occurrenceFor, reminderDone } from '../lib/recurrence'
import { playNotificationChime, showBrowserNotification } from '../lib/notifications'
import { isoDate } from '../lib/time'
import { useApp } from '../state/context'

const FIRED_KEY = 'sis.reminder.fired'

function loadFired(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(FIRED_KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

function saveFired(ids: Set<string>) {
  localStorage.setItem(FIRED_KEY, JSON.stringify([...ids]))
}

export function ReminderAlertHost() {
  const { state, persona, now, notificationPrefs, fireReminderAlert } = useApp()
  const viewer = persona?.name ?? state.session?.displayName ?? ''
  const fired = useRef(loadFired())

  useEffect(() => {
    if (!viewer) return
    const date = isoDate(new Date(now))
    const clock = `${String(new Date(now).getHours()).padStart(2, '0')}:${String(new Date(now).getMinutes()).padStart(2, '0')}`
    const prefs = notificationPrefs.reminders
    for (const pattern of state.workspaceData.recurringPatterns ?? []) {
      if (pattern.kind !== 'reminder' || pattern.owner !== viewer || pattern.archived) continue
      const occurrence = occurrenceFor(pattern, date, state.workspaceData.patternExceptions ?? [])
      if (!occurrence || occurrence.skip) continue
      if (reminderDone(state.workspaceData.reminderCheckoffs ?? [], pattern.id, date, viewer)) continue
      if (clock < occurrence.startTime) continue
      const key = `${pattern.id}:${date}`
      if (fired.current.has(key)) continue
      fired.current.add(key)
      saveFired(fired.current)
      if (prefs?.bell !== false) fireReminderAlert(pattern.title, `${pattern.title} · ${occurrence.startTime}`)
      if (prefs?.sound !== false) playNotificationChime()
      if (prefs?.push) showBrowserNotification('Strategy in Sync reminder', pattern.title)
    }
  }, [fireReminderAlert, notificationPrefs.reminders, now, state.workspaceData, viewer])

  return null
}
