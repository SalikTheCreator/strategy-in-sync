import { useEffect, useMemo, useState } from 'react'
import { BunnyCharm, BunnyCharmRow } from '../components/BunnyMarks'
import { EventEditor } from '../components/EventEditor'
import { Modal } from '../components/Modal'
import { CALENDAR_PRESETS, TEAMS, scopeLabel, teamLabel } from '../data'
import { addDays, datesInRange, formatClock, isoDate, monthGrid, parseIso, startOfWeek } from '../lib/time'
import { isSocialEvent, postEventLabel, rsvpOf, rsvpSummary } from '../lib/social'
import { calendarWorkMarks, type CalendarWorkMark } from '../lib/workDates'
import { eventVisibleTo } from '../lib/visibility'
import { useApp } from '../state/context'
import type { CalendarPreset, CalendarScale, LeaveEntry, SisEvent, SocialPost, TeamId } from '../types'

function SocialCalendarDetail({
  post,
  viewer,
  onRsvp,
  onClose,
}: {
  post: SocialPost
  viewer: string
  onRsvp: (postId: string, rsvp: 'going' | 'interested') => void
  onClose: () => void
}) {
  const mine = rsvpOf(post, viewer)
  return (
    <>
      <p className="muted">
        {post.eventDate}
        {post.eventStart ? ` · ${formatClock(post.eventStart)}` : ''}
        {post.eventEnd ? `–${formatClock(post.eventEnd)}` : ''}
        {post.location ? ` · ${post.location}` : ''}
      </p>
      <div className="pill-row" style={{ marginTop: 12 }}>
        <button className="storage-pill" type="button" aria-pressed={mine === 'interested'} onClick={() => onRsvp(post.id, 'interested')}>
          Interested
        </button>
        <button className="storage-pill" type="button" aria-pressed={mine === 'going'} onClick={() => onRsvp(post.id, 'going')}>
          Going
        </button>
      </div>
      <p className="muted" style={{ marginTop: 10 }}>
        {rsvpSummary(post)}
      </p>
      <div className="pill-row" style={{ marginTop: 14 }}>
        <button className="btn secondary" type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </>
  )
}

function leaveOnDay(entries: LeaveEntry[], day: string) {
  return entries.filter((entry) => datesInRange(entry.start, entry.end).includes(day))
}

function defaultCalendarScale(): CalendarScale {
  if (typeof window === 'undefined') return 'month'
  return window.matchMedia('(max-width: 760px)').matches ? 'week' : 'month'
}

function leaveClass(status: LeaveEntry['status']) {
  if (status === 'approved') return 'approved'
  if (status === 'denied') return 'denied'
  if (status === 'needs-coverage') return 'coverage'
  return 'pending'
}

function leaveLabel(status: LeaveEntry['status']) {
  if (status === 'approved') return 'Approved'
  if (status === 'denied') return 'Denied'
  if (status === 'needs-coverage') return 'Needs Coverage'
  return 'Pending'
}

function matchesPreset(event: SisEvent, preset: CalendarPreset) {
  if (preset === 'all') return true
  if (preset === 'big') return event.priority === 'P1' || event.priority === 'P2' || event.scope === 'company'
  if (preset === 'pto') return event.entryType === 'PTO / Leave' || event.category === 'PTO / Leave'
  if (preset === 'holidays') return event.entryType === 'Holiday' || event.category === 'Holiday'
  if (preset === 'deadlines') return false
  return event.visibility === 'Private (Only Me)' || event.scope === 'private'
}

function headerLabel(cursor: Date, scale: CalendarScale) {
  if (scale === 'day') {
    return cursor.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
  }
  if (scale === 'week') {
    const start = startOfWeek(cursor)
    const end = addDays(start, 6)
    const startLabel = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    const endLabel = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    return `${startLabel} – ${endLabel}`
  }
  return cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

function VisibilityMark({ event }: { event: SisEvent }) {
  if (event.visibility === 'Private (Only Me)') return <span className="vis private">🔒 Private</span>
  if (event.visibility === 'Scheduled Publish') return <span className="vis publish">🕒 Scheduled Publish</span>
  return <span className="vis">Shared Now</span>
}

export function CalendarPage() {
  const { state, persona, now, can, addEvent, updateEvent, requestPto, setCalendarDefaultPreset, setMainTab, setSubTab, openWorkItem, toggleSocialRsvp } =
    useApp()
  const family = persona?.workspace === 'family'
  const [scale, setScale] = useState<CalendarScale>(defaultCalendarScale)
  const [cursor, setCursor] = useState(() => new Date())
  const [preset, setPreset] = useState<CalendarPreset>(state.workspaceData.calendarDefaultPreset)
  const [enabledTeams, setEnabledTeams] = useState<Record<TeamId, boolean>>({
    timekeeping: true,
    incidents: true,
    workboard: true,
    management: true,
    company: true,
  })
  const [eventEditor, setEventEditor] = useState<{ mode: 'add' | 'edit'; event?: SisEvent; date?: string } | null>(null)
  const [detail, setDetail] = useState<{ kind: 'event'; event: SisEvent } | { kind: 'leave'; leave: LeaveEntry } | null>(
    null,
  )
  const [showSocialEvents, setShowSocialEvents] = useState(false)
  const [socialDetailId, setSocialDetailId] = useState<string | null>(null)
  const [compactMonth, setCompactMonth] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches)
  const [selectedMobileDate, setSelectedMobileDate] = useState(() => isoDate(new Date()))
  const [jumpOpen, setJumpOpen] = useState(false)
  const [jumpMonth, setJumpMonth] = useState(cursor.getMonth())
  const [jumpYear, setJumpYear] = useState(cursor.getFullYear())
  const [jumpDate, setJumpDate] = useState(isoDate(cursor))
  const [customizeOpen, setCustomizeOpen] = useState(false)
  const [defaultDraft, setDefaultDraft] = useState<CalendarPreset>(state.workspaceData.calendarDefaultPreset)

  const allTeamsOn = TEAMS.every((team) => enabledTeams[team.id])
  const workspace = persona?.workspace ?? 'team'
  const viewer = persona?.name ?? state.session?.displayName
  const today = isoDate(new Date(now))

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)')
    const sync = () => setCompactMonth(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    setSelectedMobileDate(today)
  }, [today])

  const leave = useMemo(() => {
    return state.workspaceData.leaveRequests
      .filter((entry) => (entry.workspace ?? 'team') === workspace)
      .filter((entry) => family || enabledTeams[entry.team] || entry.team === 'company')
      .filter((entry) => {
        if (preset === 'deadlines') return false
        if (preset === 'all' || preset === 'pto') return true
        if (preset === 'big') return entry.team === 'company'
        return false
      })
  }, [enabledTeams, family, preset, state.workspaceData.leaveRequests, workspace])

  const events = useMemo(() => {
    return state.workspaceData.events
      .filter((event) => event.workspace === workspace)
      .filter((event) => eventVisibleTo(event, viewer))
      .filter((event) => event.category !== 'PTO / Leave' && event.entryType !== 'PTO / Leave')
      .filter((event) => matchesPreset(event, preset))
      .filter((event) => {
        if (family) return true
        if (event.scope === 'private' || event.scope === 'household') return true
        if (event.scope === 'operations' || event.scope === 'payroll' || event.scope === 'customer-care') return true
        return enabledTeams[event.scope]
      })
  }, [enabledTeams, family, preset, state.workspaceData.events, viewer, workspace])

  const socialEvents = useMemo(() => {
    if (!showSocialEvents) return []
    return state.workspaceData.socialPosts.filter((post) => post.workspace === workspace && isSocialEvent(post))
  }, [showSocialEvents, state.workspaceData.socialPosts, workspace])
  const socialDetail = socialDetailId
    ? state.workspaceData.socialPosts.find((post) => post.id === socialDetailId) ?? null
    : null

  const workMarks = useMemo(() => {
    if (preset !== 'all' && preset !== 'deadlines') return []
    return calendarWorkMarks(state.workspaceData, workspace).filter((mark) => {
      if (family) return true
      if (!mark.team) return true
      return enabledTeams[mark.team] || mark.team === 'company'
    })
  }, [enabledTeams, family, preset, state.workspaceData, workspace])

  function openMark(mark: CalendarWorkMark) {
    openWorkItem(mark.source, mark.sourceId)
  }

  function openJump() {
    setJumpMonth(cursor.getMonth())
    setJumpYear(cursor.getFullYear())
    setJumpDate(isoDate(cursor))
    setJumpOpen(true)
  }

  function jumpToDay(day: string) {
    setCursor(parseIso(day))
    setScale('day')
  }

  const years = [jumpYear - 2, jumpYear - 1, jumpYear, jumpYear + 1, jumpYear + 2]

  return (
    <section className="panel solo">
      <div className="panel-head">
        <div>
          <h2>
            Calendar <BunnyCharmRow kinds={['bunny', 'star']} />
          </h2>
          <p>
            {family
              ? 'Month, week, and day views for household plans. Add or edit entries from Schedule.'
              : 'Month, week, and day views. Schedule is the place to add events, holidays, leave, and coverage.'}
          </p>
        </div>
        <div className="pill-row">
          <button className="btn secondary" type="button" onClick={() => { setMainTab('schedule'); setSubTab('schedule', 'sheet') }}>
            Open Schedule
          </button>
          {can('canCreateEvent') ? (
            <button className="btn" type="button" onClick={() => setEventEditor({ mode: 'add', date: isoDate(cursor) })}>
              + Add to Schedule
            </button>
          ) : null}
        </div>
      </div>

      <div className="filter-bar" aria-label="Calendar preset views">
        {CALENDAR_PRESETS.map((item) => (
          <button
            key={item.id}
            className="storage-pill"
            type="button"
            aria-pressed={preset === item.id}
            onClick={() => setPreset(item.id)}
          >
            {item.label}
          </button>
        ))}
        <button
          className="storage-pill"
          type="button"
          aria-pressed={showSocialEvents}
          onClick={() => setShowSocialEvents((value) => !value)}
        >
          Social Events
        </button>
        {can('canCustomizeCalendar') ? (
          <button className="btn secondary compact" type="button" onClick={() => {
            setDefaultDraft(state.workspaceData.calendarDefaultPreset)
            setCustomizeOpen(true)
          }}>
            Customize Default View
          </button>
        ) : null}
      </div>

      {!family ? (
        <div className="filter-bar" aria-label="Sub-Team Filter">
          <button
            className="storage-pill"
            type="button"
            aria-pressed={allTeamsOn}
            onClick={() =>
              setEnabledTeams({
                timekeeping: true,
                incidents: true,
                workboard: true,
                management: true,
                company: true,
              })
            }
          >
            All My Teams
          </button>
          {TEAMS.map((team) => (
            <button
              key={team.id}
              className="storage-pill"
              type="button"
              aria-pressed={enabledTeams[team.id]}
              onClick={() => setEnabledTeams((current) => ({ ...current, [team.id]: !current[team.id] }))}
            >
              {team.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="scale-toggle">
        {(['month', 'week', 'day'] as CalendarScale[]).map((value) => (
          <button
            key={value}
            className="storage-pill"
            type="button"
            aria-pressed={scale === value}
            onClick={() => setScale(value)}
          >
            {value[0].toUpperCase() + value.slice(1)}
          </button>
        ))}
      </div>

      <div className="cal-nav">
        <button
          className="btn secondary"
          type="button"
          onClick={() =>
            setCursor((date) => {
              if (scale === 'month') return new Date(date.getFullYear(), date.getMonth() - 1, 1)
              return addDays(date, scale === 'week' ? -7 : -1)
            })
          }
        >
          Previous
        </button>
        <button
          className="btn secondary"
          type="button"
          onClick={() => {
            setCursor(new Date(now))
            setSelectedMobileDate(isoDate(new Date(now)))
          }}
        >
          Today
        </button>
        <button className="cal-date-btn" type="button" onClick={openJump} aria-label="Jump to month, year, or date">
          {headerLabel(cursor, scale)}
        </button>
        <button
          className="btn secondary"
          type="button"
          onClick={() =>
            setCursor((date) => {
              if (scale === 'month') return new Date(date.getFullYear(), date.getMonth() + 1, 1)
              return addDays(date, scale === 'week' ? 7 : 1)
            })
          }
        >
          Next
        </button>
      </div>

      {scale === 'month' ? (
        <div className={`cal-grid ${compactMonth ? 'compact-month' : ''}`}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <div key={day} className="cal-dow">
              {day}
            </div>
          ))}
          {monthGrid(cursor.getFullYear(), cursor.getMonth()).map((date) => {
            const key = isoDate(date)
            const inMonth = date.getMonth() === cursor.getMonth()
            const dayLeave = leaveOnDay(leave, key)
            const dayMarks = workMarks.filter((mark) => mark.date === key)
            const daySocial = socialEvents.filter((post) => post.eventDate === key)
            const dayEvents = events.filter((event) => event.date === key)
            const dots = [
              ...dayLeave.map((entry) => ({ key: entry.id, className: 'pto' })),
              ...dayMarks.map((mark) => ({ key: mark.id, className: mark.priority.toLowerCase() })),
              ...daySocial.map((post) => ({ key: post.id, className: 'social' })),
              ...dayEvents.map((event) => ({ key: event.id, className: event.priority.toLowerCase() })),
            ]
            return (
              <div
                key={key}
                className={`cal-cell clickable ${compactMonth ? 'compact' : ''} ${inMonth ? '' : 'muted-day'} ${key === today ? 'today' : ''} ${compactMonth && key === selectedMobileDate ? 'selected' : ''}`}
                onClick={() => (compactMonth ? setSelectedMobileDate(key) : jumpToDay(key))}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    if (compactMonth) setSelectedMobileDate(key)
                    else jumpToDay(key)
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label={compactMonth ? `Select ${key}` : `Open ${key}`}
                aria-pressed={compactMonth ? key === selectedMobileDate : undefined}
              >
                {compactMonth ? (
                  <div className="cal-num-row">
                    <div className="cal-num">{date.getDate()}</div>
                    {dots.length > 4 ? <span className="cal-more">+{dots.length - 4}</span> : null}
                  </div>
                ) : (
                  <div className="cal-num">{date.getDate()}</div>
                )}
                {compactMonth ? (
                  <div className="cal-dots" aria-hidden="true">
                    {dots.slice(0, 4).map((dot) => (
                      <span key={dot.key} className={`cal-dot ${dot.className}`} />
                    ))}
                  </div>
                ) : (
                  <>
                {dayLeave.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={`leave ${leaveClass(entry.status)}`}
                    onClick={(event) => {
                      event.stopPropagation()
                      setDetail({ kind: 'leave', leave: entry })
                    }}
                  >
                    <span className="leave-full">
                      {entry.person.split(' ')[0]} · {leaveLabel(entry.status)}
                    </span>
                    <span className="leave-short">{entry.person.split(' ')[0]?.[0]}</span>
                  </button>
                ))}
                {dayMarks.map((mark) => (
                    <button
                      key={mark.id}
                      type="button"
                      className={`event-chip work-mark ${mark.priority.toLowerCase()}`}
                      onClick={(click) => {
                        click.stopPropagation()
                        openMark(mark)
                      }}
                    >
                      <span className="event-full">
                        <span className={`prio-dot ${mark.priority.toLowerCase()}`} aria-hidden="true" />
                        {mark.label}
                      </span>
                      <span className="event-short">
                        <span className={`prio-dot ${mark.priority.toLowerCase()}`} aria-hidden="true" />
                      </span>
                    </button>
                  ))}
                {daySocial.map((post) => (
                    <button
                      key={post.id}
                      type="button"
                      className="event-chip social-event-chip"
                      onClick={(click) => {
                        click.stopPropagation()
                        setSocialDetailId(post.id)
                      }}
                    >
                      <span className="event-full">{postEventLabel(post, state.workspaceData.hobbyGroups)}</span>
                      <span className="event-short">★</span>
                    </button>
                  ))}
                {dayEvents.map((event) => (
                    <button
                      key={event.id}
                      type="button"
                      className={`event-chip ${event.priority.toLowerCase()} ${event.visibility === 'Private (Only Me)' ? 'private' : ''} ${event.visibility === 'Scheduled Publish' ? 'scheduled' : ''}`}
                      onClick={(click) => {
                        click.stopPropagation()
                        setDetail({ kind: 'event', event })
                      }}
                    >
                      <span className="event-full">
                        <span className={`prio-dot ${event.priority.toLowerCase()}`} aria-hidden="true" />
                        {event.visibility === 'Private (Only Me)' ? '🔒 ' : ''}
                        {event.visibility === 'Scheduled Publish' ? '🕒 ' : ''}
                        {formatClock(event.startTime)} {event.title}
                      </span>
                      <span className="event-short">
                        <span className={`prio-dot ${event.priority.toLowerCase()}`} aria-hidden="true" />
                      </span>
                    </button>
                  ))}
                  </>
                )}
              </div>
            )
          })}
        </div>
      ) : null}

      {scale === 'month' && compactMonth ? (
        <div className="day-agenda">
          <h3>
            {parseIso(selectedMobileDate).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </h3>
          {leaveOnDay(leave, selectedMobileDate).map((entry) => (
            <button key={entry.id} type="button" className="item-card click-card" onClick={() => setDetail({ kind: 'leave', leave: entry })}>
              <span className={`leave inline ${leaveClass(entry.status)}`}>{leaveLabel(entry.status)} Leave</span>
              <h3 style={{ marginTop: 8 }}>{entry.person}</h3>
              <p className="muted">{entry.note}</p>
            </button>
          ))}
          {workMarks
            .filter((mark) => mark.date === selectedMobileDate)
            .map((mark) => (
              <button
                key={mark.id}
                type="button"
                className={`item-card click-card accent-${mark.priority.toLowerCase()}`}
                onClick={() => openMark(mark)}
              >
                <div className="row-between">
                  <h3>{mark.label}</h3>
                  <span className={`badge ${mark.priority.toLowerCase()}`}>{mark.priority}</span>
                </div>
                <p className="muted">{mark.kind === 'deadline' ? 'Task deadline' : 'Update due check-in'}</p>
              </button>
            ))}
          {socialEvents
            .filter((post) => post.eventDate === selectedMobileDate)
            .map((post) => (
              <button key={post.id} type="button" className="item-card click-card social-event-chip" onClick={() => setSocialDetailId(post.id)}>
                <h3>{postEventLabel(post, state.workspaceData.hobbyGroups)}</h3>
                <p className="muted">
                  {post.eventStart ? formatClock(post.eventStart) : 'Social event'}
                  {post.eventEnd ? `–${formatClock(post.eventEnd)}` : ''}
                  {post.location ? ` · ${post.location}` : ''}
                </p>
              </button>
            ))}
          {events
            .filter((event) => event.date === selectedMobileDate)
            .map((event) => (
              <button
                key={event.id}
                type="button"
                className={`item-card click-card accent-${event.priority.toLowerCase()}`}
                onClick={() => setDetail({ kind: 'event', event })}
              >
                <div className="row-between">
                  <h3>{event.title}</h3>
                  <span className={`badge ${event.priority.toLowerCase()}`}>{event.priority}</span>
                </div>
                <p className="muted">
                  {formatClock(event.startTime)}–{formatClock(event.endTime)} · {scopeLabel(event.scope)}
                </p>
              </button>
            ))}
          {!leaveOnDay(leave, selectedMobileDate).length &&
          !workMarks.some((mark) => mark.date === selectedMobileDate) &&
          !socialEvents.some((post) => post.eventDate === selectedMobileDate) &&
          !events.some((event) => event.date === selectedMobileDate) ? (
            <p className="empty">
              <BunnyCharm kind="boba" />
              Nothing scheduled for this day.
            </p>
          ) : null}
        </div>
      ) : null}

      {scale === 'week' ? (
        <div className="week-grid">
          {Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(cursor), index)).map((date) => {
            const key = isoDate(date)
            return (
              <div key={key} className="week-col">
                <button className="week-day-btn" type="button" onClick={() => jumpToDay(key)}>
                  {date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                </button>
                {leaveOnDay(leave, key).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={`leave ${leaveClass(entry.status)}`}
                    style={{ marginTop: 8 }}
                    onClick={() => setDetail({ kind: 'leave', leave: entry })}
                  >
                    {entry.person} · {leaveLabel(entry.status)} Leave
                  </button>
                ))}
                {workMarks
                  .filter((mark) => mark.date === key)
                  .map((mark) => (
                    <button
                      key={mark.id}
                      type="button"
                      className={`event-chip week work-mark ${mark.priority.toLowerCase()}`}
                      onClick={() => openMark(mark)}
                    >
                      <span className={`prio-dot ${mark.priority.toLowerCase()}`} aria-hidden="true" />
                      {mark.label}
                    </button>
                  ))}
                {socialEvents
                  .filter((post) => post.eventDate === key)
                  .map((post) => (
                    <button
                      key={post.id}
                      type="button"
                      className="event-chip week social-event-chip"
                      onClick={() => setSocialDetailId(post.id)}
                    >
                      {postEventLabel(post, state.workspaceData.hobbyGroups)}
                    </button>
                  ))}
                {events
                  .filter((event) => event.date === key)
                  .map((event) => (
                    <button
                      key={event.id}
                      type="button"
                      className={`event-chip week ${event.priority.toLowerCase()}`}
                      onClick={() => setDetail({ kind: 'event', event })}
                    >
                      <span className={`prio-dot ${event.priority.toLowerCase()}`} aria-hidden="true" />
                      {event.visibility === 'Private (Only Me)' ? '🔒 ' : ''}
                      {event.visibility === 'Scheduled Publish' ? '🕒 ' : ''}
                      {formatClock(event.startTime)} · {event.title}
                    </button>
                  ))}
              </div>
            )
          })}
        </div>
      ) : null}

      {scale === 'day' ? (
        <div className="day-list">
          {leaveOnDay(leave, isoDate(cursor)).map((entry) => (
            <button key={entry.id} type="button" className="item-card click-card" onClick={() => setDetail({ kind: 'leave', leave: entry })}>
              <span className={`leave inline ${leaveClass(entry.status)}`}>{leaveLabel(entry.status)} Leave</span>
              <h3 style={{ marginTop: 8 }}>{entry.person}</h3>
              <p className="muted">
                {entry.note} · {teamLabel(entry.team)}
              </p>
            </button>
          ))}
          {workMarks
            .filter((mark) => mark.date === isoDate(cursor))
            .map((mark) => (
              <button
                key={mark.id}
                type="button"
                className={`item-card click-card accent-${mark.priority.toLowerCase()}`}
                onClick={() => openMark(mark)}
              >
                <div className="row-between">
                  <h3>
                    <span className={`prio-dot ${mark.priority.toLowerCase()}`} aria-hidden="true" /> {mark.label}
                  </h3>
                  <span className={`badge ${mark.priority.toLowerCase()}`}>{mark.priority}</span>
                </div>
                <p className="muted">{mark.kind === 'deadline' ? 'Task deadline' : 'Update due check-in'}</p>
              </button>
            ))}
          {socialEvents
            .filter((post) => post.eventDate === isoDate(cursor))
            .map((post) => (
              <button
                key={post.id}
                type="button"
                className="item-card click-card social-event-chip"
                onClick={() => setSocialDetailId(post.id)}
              >
                <h3>{postEventLabel(post, state.workspaceData.hobbyGroups)}</h3>
                <p className="muted">
                  {post.eventStart ? formatClock(post.eventStart) : 'Social event'}
                  {post.eventEnd ? `–${formatClock(post.eventEnd)}` : ''}
                  {post.location ? ` · ${post.location}` : ''}
                </p>
              </button>
            ))}
          {events
            .filter((event) => event.date === isoDate(cursor))
            .map((event) => (
              <button
                key={event.id}
                type="button"
                className={`item-card click-card accent-${event.priority.toLowerCase()}`}
                onClick={() => setDetail({ kind: 'event', event })}
              >
                <div className="row-between">
                  <h3>
                    <span className={`prio-dot ${event.priority.toLowerCase()}`} aria-hidden="true" /> {event.title}
                  </h3>
                  <span className={`badge ${event.priority.toLowerCase()}`}>{event.priority}</span>
                </div>
                <p className="muted">
                  {formatClock(event.startTime)}–{formatClock(event.endTime)} · {scopeLabel(event.scope)}
                </p>
                <div className="badge-row">
                  <span className="tag">{event.entryType}</span>
                  <span className="tag">{event.category}</span>
                  <VisibilityMark event={event} />
                </div>
              </button>
            ))}
          {!leaveOnDay(leave, isoDate(cursor)).length &&
          !events.filter((event) => event.date === isoDate(cursor)).length &&
          !socialEvents.filter((post) => post.eventDate === isoDate(cursor)).length &&
          !workMarks.filter((mark) => mark.date === isoDate(cursor)).length ? (
            <p className="empty">
              <BunnyCharm kind="boba" />
              Nothing scheduled for this day.
            </p>
          ) : null}
          {can('canCreateEvent') ? (
            <button className="btn" type="button" onClick={() => setEventEditor({ mode: 'add', date: isoDate(cursor) })}>
              + Add to Schedule
            </button>
          ) : null}
        </div>
      ) : null}

      {eventEditor ? (
        <EventEditor
          family={family}
          initial={eventEditor.event}
          defaultDate={eventEditor.date ?? isoDate(cursor)}
          canCompany={can('canCreateCompanyEvent')}
          onClose={() => setEventEditor(null)}
          onSave={(draft) => {
            if (eventEditor.mode === 'edit' && eventEditor.event) updateEvent(eventEditor.event.id, draft)
            else if (draft.entryType === 'PTO / Leave') {
              requestPto({
                person: viewer ?? '',
                team: persona?.teams[0] ?? 'company',
                start: draft.date,
                end: draft.date,
                leaveType: family ? 'Family' : 'PTO',
                note: draft.title,
              })
            } else addEvent(draft)
            setEventEditor(null)
          }}
        />
      ) : null}

      {socialDetail ? (
        <Modal title={postEventLabel(socialDetail, state.workspaceData.hobbyGroups)} onClose={() => setSocialDetailId(null)}>
          <SocialCalendarDetail
            post={socialDetail}
            viewer={viewer ?? ''}
            onRsvp={toggleSocialRsvp}
            onClose={() => setSocialDetailId(null)}
          />
        </Modal>
      ) : null}

      {detail?.kind === 'event' ? (
        <Modal title={detail.event.title} onClose={() => setDetail(null)}>
          <p className="muted">
            {detail.event.date} · {formatClock(detail.event.startTime)}–{formatClock(detail.event.endTime)}
          </p>
          <div className="badge-row" style={{ marginTop: 10 }}>
            <span className={`badge ${detail.event.priority.toLowerCase()}`}>{detail.event.priority}</span>
            <span className="tag">{detail.event.entryType}</span>
            <span className="tag">{detail.event.category}</span>
            <VisibilityMark event={detail.event} />
          </div>
          <p className="muted" style={{ marginTop: 10 }}>
            {scopeLabel(detail.event.scope)} · {detail.event.owner}
          </p>
          <div className="pill-row" style={{ marginTop: 14 }}>
            <button
              className="btn"
              type="button"
              onClick={() => {
                setEventEditor({ mode: 'edit', event: detail.event })
                setDetail(null)
              }}
            >
              Quick edit
            </button>
            <button className="btn secondary" type="button" onClick={() => setDetail(null)}>
              Close
            </button>
          </div>
        </Modal>
      ) : null}

      {detail?.kind === 'leave' ? (
        <Modal title={`${detail.leave.person} · ${detail.leave.leaveType ?? 'PTO'}`} onClose={() => setDetail(null)}>
          <p className="muted">
            {detail.leave.start}
            {detail.leave.end !== detail.leave.start ? ` → ${detail.leave.end}` : ''} ·{' '}
            {family ? 'Household' : teamLabel(detail.leave.team)}
          </p>
          <p style={{ marginTop: 8 }}>
            <span className={`leave inline ${leaveClass(detail.leave.status)}`}>{leaveLabel(detail.leave.status)}</span>
          </p>
          {detail.leave.note ? <p className="muted" style={{ marginTop: 8 }}>{detail.leave.note}</p> : null}
          <div className="pill-row" style={{ marginTop: 14 }}>
            <button
              className="btn secondary"
              type="button"
              onClick={() => {
                setDetail(null)
                setMainTab('schedule')
                setSubTab('schedule', 'pto')
              }}
            >
              Open PTO & Leave
            </button>
            <button className="btn secondary" type="button" onClick={() => setDetail(null)}>
              Close
            </button>
          </div>
        </Modal>
      ) : null}

      {jumpOpen ? (
        <Modal title="Jump to month, week, or day" onClose={() => setJumpOpen(false)}>
          <div className="form-split">
            <div className="field">
              <label htmlFor="jump-month">Month</label>
              <select
                id="jump-month"
                value={jumpMonth}
                onChange={(event) => {
                const month = Number(event.target.value)
                setJumpMonth(month)
                setJumpDate(isoDate(new Date(jumpYear, month, 1)))
              }}
              >
                {Array.from({ length: 12 }, (_, index) => (
                  <option key={index} value={index}>
                    {new Date(2026, index, 1).toLocaleDateString('en-US', { month: 'long' })}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="jump-year">Year</label>
              <select
                id="jump-year"
                value={jumpYear}
                onChange={(event) => {
                  const year = Number(event.target.value)
                  setJumpYear(year)
                  setJumpDate(isoDate(new Date(year, jumpMonth, 1)))
                }}
              >
                {years.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="jump-date">Date</label>
            <input id="jump-date" type="date" value={jumpDate} onChange={(event) => setJumpDate(event.target.value)} />
          </div>
          <div className="pill-row">
            <button
              className="btn"
              type="button"
              onClick={() => {
                if (jumpDate) {
                  const next = parseIso(jumpDate)
                  setCursor(next)
                  if (scale === 'day') setScale('day')
                } else {
                  setCursor(new Date(jumpYear, jumpMonth, 1))
                }
                setJumpOpen(false)
              }}
            >
              Jump
            </button>
            <button
              className="btn secondary"
              type="button"
              onClick={() => {
                setCursor(new Date(jumpYear, jumpMonth, 1))
                setScale('month')
                setJumpOpen(false)
              }}
            >
              Open month
            </button>
            <button className="btn secondary" type="button" onClick={() => setJumpOpen(false)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}

      {customizeOpen ? (
        <Modal title="Customize Default View" onClose={() => setCustomizeOpen(false)}>
          <p className="muted">Choose which preset opens when Calendar loads.</p>
          <div className="stack" style={{ marginTop: 12 }}>
            {CALENDAR_PRESETS.map((item) => (
              <label key={item.id} className="choice-row">
                <input
                  type="radio"
                  name="default-preset"
                  checked={defaultDraft === item.id}
                  onChange={() => setDefaultDraft(item.id)}
                />
                {item.label}
              </label>
            ))}
          </div>
          <div className="pill-row" style={{ marginTop: 14 }}>
            <button
              className="btn"
              type="button"
              onClick={() => {
                setCalendarDefaultPreset(defaultDraft)
                setPreset(defaultDraft)
                setCustomizeOpen(false)
              }}
            >
              Save default
            </button>
            <button className="btn secondary" type="button" onClick={() => setCustomizeOpen(false)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}
    </section>
  )
}
