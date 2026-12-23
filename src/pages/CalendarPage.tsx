import { useMemo, useState } from 'react'
import { FAMILY_EVENTS, FAMILY_LEAVE, LEAVE, TEAM_EVENTS, TEAMS, teamLabel } from '../data'
import { addDays, datesInRange, isoDate, monthGrid, startOfWeek } from '../lib/time'
import { useApp } from '../state/context'
import type { CalendarScale, LeaveEntry, TeamId } from '../types'

function leaveOnDay(entries: LeaveEntry[], day: string) {
  return entries.filter((entry) => datesInRange(entry.start, entry.end).includes(day))
}

function defaultCalendarScale(): CalendarScale {
  if (typeof window === 'undefined') return 'month'
  return window.matchMedia('(max-width: 760px)').matches ? 'week' : 'month'
}

export function CalendarPage() {
  const { state, persona, decidePto, now } = useApp()
  const family = persona?.workspace === 'family'
  const sub = state.subTabs.calendar ?? 'view'
  const [scale, setScale] = useState<CalendarScale>(defaultCalendarScale)
  const [cursor, setCursor] = useState(() => new Date())
  const [enabledTeams, setEnabledTeams] = useState<Record<TeamId, boolean>>({
    timeclock: true,
    servicenow: true,
    jira: true,
    management: true,
    company: true,
  })
  const allTeamsOn = TEAMS.every((team) => enabledTeams[team.id])

  const leaveSource = family ? FAMILY_LEAVE : LEAVE
  const events = family ? FAMILY_EVENTS : TEAM_EVENTS

  const leave = useMemo(() => {
    return leaveSource
      .map((entry) => {
        const decision = state.ptoDecisions[entry.id]
        if (decision === 'denied') return null
        if (decision === 'approved' || decision === 'pending') return { ...entry, status: decision }
        return entry
      })
      .filter((entry): entry is LeaveEntry => Boolean(entry))
      .filter((entry) => family || enabledTeams[entry.team])
  }, [enabledTeams, family, leaveSource, state.ptoDecisions])

  const visibleEvents = events.filter((event) => family || enabledTeams[event.team])

  const today = isoDate(new Date(now))

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>
            {sub === 'rows' ? 'Data Input (Rows)' : sub === 'pto' ? (family ? 'Time Off' : 'PTO Requests') : 'Calendar View'}
          </h2>
          <p>
            {family
              ? 'Household plans, approved time off, and pending requests.'
              : 'Filter by sub-team. Approved leave is solid; pending requests are outlined.'}
          </p>
        </div>
      </div>

      {!family ? (
        <div className="filter-bar" aria-label="Sub-Team Filter">
          <button
            className="storage-pill"
            type="button"
            aria-pressed={allTeamsOn}
            onClick={() =>
              setEnabledTeams({
                timeclock: true,
                servicenow: true,
                jira: true,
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

      {sub === 'view' ? (
        <>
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
          <div className="row-between" style={{ marginBottom: 12 }}>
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
            <strong>
              {cursor.toLocaleDateString('en-US', {
                month: 'long',
                year: 'numeric',
                day: scale === 'day' ? 'numeric' : undefined,
              })}
            </strong>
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
            <div className="cal-grid">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                <div key={day} className="cal-dow">
                  {day}
                </div>
              ))}
              {monthGrid(cursor.getFullYear(), cursor.getMonth()).map((date) => {
                const key = isoDate(date)
                const inMonth = date.getMonth() === cursor.getMonth()
                return (
                  <div key={key} className={`cal-cell ${inMonth ? '' : 'muted-day'} ${key === today ? 'today' : ''}`}>
                    <div className="cal-num">{date.getDate()}</div>
                    {leaveOnDay(leave, key).map((entry) => (
                      <span key={entry.id} className={`leave ${entry.status}`}>
                        <span className="leave-full">
                          {entry.person.split(' ')[0]} · {entry.status === 'approved' ? 'Approved' : 'Pending'}
                        </span>
                        <span className="leave-short">{entry.person.split(' ')[0]?.[0]}</span>
                      </span>
                    ))}
                    {visibleEvents
                      .filter((event) => event.date === key)
                      .map((event) => (
                        <span key={event.id} className="event-chip">
                          <span className="event-full">
                            {event.time} {event.title}
                          </span>
                          <span className="event-short">•</span>
                        </span>
                      ))}
                  </div>
                )
              })}
            </div>
          ) : null}

          {scale === 'week' ? (
            <div className="week-grid">
              {Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(cursor), index)).map((date) => {
                const key = isoDate(date)
                return (
                  <div key={key} className="week-col">
                    <strong>
                      {date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                    </strong>
                    {leaveOnDay(leave, key).map((entry) => (
                      <span key={entry.id} className={`leave ${entry.status}`} style={{ marginTop: 8 }}>
                        {entry.person} · {entry.status === 'approved' ? 'Approved Leave' : 'Pending Request'}
                      </span>
                    ))}
                    {visibleEvents
                      .filter((event) => event.date === key)
                      .map((event) => (
                        <p key={event.id} className="muted" style={{ marginTop: 6 }}>
                          {event.time} · {event.title}
                        </p>
                      ))}
                  </div>
                )
              })}
            </div>
          ) : null}

          {scale === 'day' ? (
            <div className="day-list">
              {leaveOnDay(leave, isoDate(cursor)).map((entry) => (
                <div key={entry.id} className="item-card">
                    <span className={`leave inline ${entry.status}`}>
                      {entry.status === 'approved' ? 'Approved Leave' : 'Pending Request'}
                    </span>
                  <h3 style={{ marginTop: 8 }}>{entry.person}</h3>
                  <p className="muted">
                    {entry.note} · {teamLabel(entry.team)}
                  </p>
                </div>
              ))}
              {visibleEvents
                .filter((event) => event.date === isoDate(cursor))
                .map((event) => (
                  <div key={event.id} className="item-card">
                    <h3>{event.title}</h3>
                    <p className="muted">
                      {event.time} · {teamLabel(event.team)}
                    </p>
                  </div>
                ))}
              {!leaveOnDay(leave, isoDate(cursor)).length &&
              !visibleEvents.filter((event) => event.date === isoDate(cursor)).length ? (
                <p className="empty">Nothing scheduled for this day.</p>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}

      {sub === 'rows' ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Person</th>
                <th>Team</th>
                <th>Start</th>
                <th>End</th>
                <th>Status</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {leave.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.person}</td>
                  <td>{teamLabel(entry.team)}</td>
                  <td>{entry.start}</td>
                  <td>{entry.end}</td>
                  <td>
                    <span className={`leave inline ${entry.status}`}>
                      {entry.status === 'approved' ? 'Approved Leave' : 'Pending Request'}
                    </span>
                  </td>
                  <td>{entry.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {sub === 'pto' ? (
        <div className="stack">
          {leaveSource.map((entry) => {
            const decision = state.ptoDecisions[entry.id]
            const status = decision === 'denied' ? 'denied' : decision ?? entry.status
            return (
              <div key={entry.id} className="item-card">
                <div className="row-between">
                  <div>
                    <h3>{entry.person}</h3>
                    <p className="muted">
                      {entry.start} → {entry.end} · {teamLabel(entry.team)} · {entry.note}
                    </p>
                  </div>
                  <span className={`leave inline ${status === 'approved' ? 'approved' : 'pending'}`}>
                    {status === 'approved' ? 'Approved Leave' : status === 'denied' ? 'Denied' : 'Pending Request'}
                  </span>
                </div>
                {state.mode === 'power' && persona?.id === 'elena' && status === 'pending' ? (
                  <div className="pill-row" style={{ marginTop: 10 }}>
                    <button className="btn" type="button" onClick={() => decidePto(entry.id, 'approved')}>
                      Approve
                    </button>
                    <button className="btn secondary" type="button" onClick={() => decidePto(entry.id, 'denied')}>
                      Deny
                    </button>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}
