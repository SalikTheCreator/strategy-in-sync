import { useEffect, useMemo, useRef, useState } from 'react'
import { BunnyCharm } from './BunnyMarks'
import { NOTIFICATION_FILTERS, playNotificationChime, showBrowserNotification } from '../lib/notifications'
import { formatStamp } from '../lib/time'
import { useApp } from '../state/context'
import type { NotificationCategory } from '../types'

export function NotificationCenter() {
  const { state, persona, notificationPrefs, markAllNotificationsRead, openNotification } = useApp()
  const viewer = persona?.name ?? state.session?.displayName ?? ''
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<'all' | NotificationCategory>('all')
  const seen = useRef<Set<string>>(new Set())
  const primed = useRef(false)

  const inbox = useMemo(() => {
    return (state.workspaceData.notifications ?? [])
      .filter((entry) => entry.recipient === viewer)
      .filter((entry) => notificationPrefs[entry.category]?.bell !== false)
      .sort((a, b) => b.createdAt - a.createdAt)
  }, [notificationPrefs, state.workspaceData.notifications, viewer])

  const unread = inbox.filter((entry) => !entry.read).length
  const visible = filter === 'all' ? inbox : inbox.filter((entry) => entry.category === filter)

  useEffect(() => {
    if (!viewer) return
    const fresh = inbox.filter((entry) => !entry.read && !seen.current.has(entry.id))
    if (!primed.current) {
      for (const entry of inbox) seen.current.add(entry.id)
      primed.current = true
      return
    }
    for (const entry of fresh) {
      seen.current.add(entry.id)
      const prefs = notificationPrefs[entry.category]
      if (prefs?.sound) playNotificationChime()
      if (prefs?.push) showBrowserNotification(entry.title, entry.body)
    }
  }, [inbox, notificationPrefs, viewer])

  useEffect(() => {
    if (!open) return
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open])

  return (
    <div className="notify-wrap">
      <button
        className="icon-btn header-bell"
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">🔔</span>
        {unread ? <span className="notify-badge">{unread > 9 ? '9+' : unread}</span> : null}
      </button>
      {open ? (
        <>
          <button className="notify-backdrop" type="button" aria-label="Close notifications" onClick={() => setOpen(false)} />
          <aside className="notify-drawer" role="dialog" aria-label="Notifications">
            <div className="row-between">
              <h3>Notifications</h3>
              <button className="btn secondary compact" type="button" onClick={() => markAllNotificationsRead()}>
                Mark all read
              </button>
            </div>
            <div className="filter-bar" aria-label="Notification categories">
              {NOTIFICATION_FILTERS.map((item) => (
                <button
                  key={item.id}
                  className="storage-pill"
                  type="button"
                  aria-pressed={filter === item.id}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="stack">
              {visible.map((entry) => (
                <button
                  key={entry.id}
                  className={`notify-item ${entry.read ? '' : 'unread'}`}
                  type="button"
                  onClick={() => {
                    openNotification(entry)
                    setOpen(false)
                  }}
                >
                  <span className="notify-dot" aria-hidden="true" />
                  <span>
                    <strong>{entry.title}</strong>
                    <span className="muted">{entry.body}</span>
                    <span className="muted">{formatStamp(entry.createdAt)}</span>
                  </span>
                </button>
              ))}
              {!visible.length ? (
                <p className="empty">
                  <BunnyCharm kind="kitty" />
                  No notifications in this view.
                </p>
              ) : null}
            </div>
          </aside>
        </>
      ) : null}
    </div>
  )
}
