import { useEffect, useMemo, useState } from 'react'
import { BunnyCharm, BunnyCharmRow } from '../components/BunnyMarks'
import { EventEditor } from '../components/EventEditor'
import { TeamAvailabilityPanel } from '../components/TeamAvailabilityPanel'
import { Modal } from '../components/Modal'
import { PtoEditor } from '../components/PtoEditor'
import {
  SHIFT_REQUEST_TYPES,
  TEAMS,
  TEAMMATES,
  coverageProjection,
  hoursBetween,
  staffHoursFor,
  scopeLabel,
  teamLabel,
} from '../data'
import { formatClock, formatStamp, isoDate } from '../lib/time'
import { eventVisibleTo } from '../lib/visibility'
import { useApp } from '../state/context'
import type { LeaveEntry, LeaveStatus, ShiftPostDraft, ShiftRequestType, ShiftSwap, SisEvent, SwapOfferDraft, TeamId } from '../types'

function leaveClass(status: LeaveEntry['status']) {
  if (status === 'approved') return 'approved'
  if (status === 'denied') return 'denied'
  if (status === 'needs-coverage') return 'coverage'
  return 'pending'
}

function leaveLabel(status: LeaveEntry['status']) {
  if (status === 'approved') return 'Approved'
  if (status === 'denied') return 'Denied'
  if (status === 'needs-coverage') return 'Needs Coverage / Open for Swap'
  return 'Pending'
}

function visibilityLabel(event: SisEvent) {
  if (event.visibility === 'Private (Only Me)') return 'Private'
  return event.visibility
}

function hoursLine(name: string, shiftHours = 8) {
  const profile = staffHoursFor(name)
  const projection = coverageProjection(name, shiftHours)
  if (projection.exceedsCap) {
    return `${profile.weeklyHours}h + ${projection.shiftHours}h = ${projection.projectedHours}h — Would exceed ${profile.capHours}h/wk OT cap`
  }
  return `${profile.weeklyHours}h / ${profile.capHours}h cap`
}

function requestLabel(type: ShiftRequestType) {
  if (type === 'cover') return 'Cover'
  if (type === 'swap') return 'Swap'
  return 'Cover or Swap'
}

function shiftWindow(swap: ShiftSwap) {
  return `${swap.start} · ${formatClock(swap.startTime)}–${formatClock(swap.endTime)}`
}

function DemoOverride({ show }: { show?: boolean }) {
  if (!show) return null
  return <span className="demo-override">Demo Override</span>
}

function RowMenu({
  open,
  onToggle,
  onArchive,
}: {
  open: boolean
  onToggle: () => void
  onArchive: () => void
}) {
  return (
    <div className="menu-wrap">
      <button className="btn secondary compact more-btn" type="button" aria-label="More actions" aria-expanded={open} onClick={onToggle}>
        More ▾
      </button>
      {open ? (
        <div className="menu-pop">
          <button type="button" onClick={onArchive}>
            Archive
          </button>
        </div>
      ) : null}
    </div>
  )
}

export function SchedulePage() {
  const {
    state,
    persona,
    now,
    can,
    addEvent,
    updateEvent,
    archiveEvent,
    requestPto,
    decidePto,
    archiveLeave,
    postShift,
    offerToCover,
    offerSwap,
    respondToSwapOffer,
    decideSwap,
  } = useApp()
  const family = persona?.workspace === 'family'
  const sub = state.subTabs.schedule ?? 'sheet'
  const workspace = persona?.workspace ?? 'team'
  const viewer = persona?.name ?? state.session?.displayName ?? ''
  const today = isoDate(new Date(now))
  const [eventEditor, setEventEditor] = useState<{ mode: 'add' | 'edit'; event?: SisEvent } | null>(null)
  const [ptoOpen, setPtoOpen] = useState(false)
  const [menuId, setMenuId] = useState<string | null>(null)
  useEffect(() => {
    if (!menuId) return
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuId(null)
    }
    function handlePointer(event: PointerEvent) {
      const target = event.target
      if (target instanceof Element && target.closest('.menu-wrap')) return
      setMenuId(null)
    }
    window.addEventListener('keydown', handleKey)
    window.addEventListener('pointerdown', handlePointer)
    return () => {
      window.removeEventListener('keydown', handleKey)
      window.removeEventListener('pointerdown', handlePointer)
    }
  }, [menuId])
  const [decision, setDecision] = useState<{ id: string; action: LeaveStatus } | null>(null)
  const [decisionNote, setDecisionNote] = useState('')
  const [swapDecision, setSwapDecision] = useState<{ swapId: string; offerId: string; action: 'approved' | 'denied' } | null>(
    null,
  )
  const [swapNote, setSwapNote] = useState('')
  const [postOpen, setPostOpen] = useState(false)
  const [swapOfferFor, setSwapOfferFor] = useState<string | null>(null)
  const [postDraft, setPostDraft] = useState<ShiftPostDraft>({
    date: today,
    startTime: '09:00',
    endTime: '17:00',
    team: persona?.teams[0] ?? 'company',
    person: viewer,
    note: '',
    requestType: 'either',
  })
  const [swapDraft, setSwapDraft] = useState<SwapOfferDraft>({
    returnDate: today,
    returnStartTime: '09:00',
    returnEndTime: '17:00',
    returnNote: '',
  })

  const events = useMemo(() => {
    return state.workspaceData.events
      .filter((event) => event.workspace === workspace)
      .filter((event) => eventVisibleTo(event, viewer))
      .filter((event) => event.category !== 'PTO / Leave' && event.entryType !== 'PTO / Leave')
      .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
  }, [state.workspaceData.events, viewer, workspace])

  const leave = useMemo(() => {
    return state.workspaceData.leaveRequests
      .filter((entry) => (entry.workspace ?? 'team') === workspace)
      .sort((a, b) => a.start.localeCompare(b.start))
  }, [state.workspaceData.leaveRequests, workspace])

  const swaps = useMemo(() => {
    return state.workspaceData.shiftSwaps
      .filter((entry) => entry.workspace === workspace)
      .sort((a, b) => b.createdAt - a.createdAt)
  }, [state.workspaceData.shiftSwaps, workspace])

  const pendingLeave = leave.filter((entry) => entry.status === 'pending')
  const pendingOffers = swaps.flatMap((swap) =>
    swap.offers.filter((offer) => offer.status === 'pending').map((offer) => ({ swap, offer })),
  )

  const title =
    sub === 'pto'
      ? family
        ? 'Time Off'
        : 'PTO & Leave'
      : sub === 'swaps'
        ? 'Shift Swaps'
        : sub === 'approvals'
          ? 'Approvals'
          : sub === 'availability'
            ? 'Team Availability'
            : 'Events & Tasks'

  function saveDecision() {
    if (!decision) return
    decidePto(decision.id, decision.action, decisionNote.trim())
    setDecision(null)
    setDecisionNote('')
  }

  function saveSwapDecision() {
    if (!swapDecision) return
    const offer = swaps.find((swap) => swap.id === swapDecision.swapId)?.offers.find((entry) => entry.id === swapDecision.offerId)
    const overtime = Boolean(offer?.exceedsCap || (offer?.kind === 'swap' && offer.posterExceedsCap))
    if (swapDecision.action === 'approved' && overtime && !swapNote.trim()) return
    decideSwap(swapDecision.swapId, swapDecision.offerId, swapDecision.action, swapNote.trim())
    setSwapDecision(null)
    setSwapNote('')
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>
            {title} <BunnyCharmRow kinds={['kitty', 'boba']} />
          </h2>
          <p>
            {sub === 'sheet'
              ? 'Add and edit everything that feeds the Calendar: events, holidays, milestones, leave, and tasks.'
              : sub === 'pto'
                ? 'Submit a leave request and track personal and team status.'
                : sub === 'swaps'
                  ? 'Post a shift, offer to cover, or offer a swap. Approved covers and swaps land on Calendar.'
                  : sub === 'availability'
                    ? 'See who is working now, weekly patterns, and single-day exceptions.'
                    : 'Manager queue for pending leave and shift-swap offers.'}
          </p>
        </div>
        <div className="pill-row">
          {sub === 'sheet' && can('canCreateEvent') ? (
            <button className="btn" type="button" onClick={() => setEventEditor({ mode: 'add' })}>
              + Add Event / Task
            </button>
          ) : null}
          {sub === 'pto' || sub === 'sheet' ? (
            <button className="btn secondary" type="button" onClick={() => setPtoOpen(true)}>
              {family ? 'Request Time Off' : 'Request PTO / Leave'}
            </button>
          ) : null}
          {sub === 'swaps' ? (
            <button
              className="btn"
              type="button"
              onClick={() => {
                setPostDraft({
                  date: today,
                  startTime: '09:00',
                  endTime: '17:00',
                  team: persona?.teams[0] ?? 'company',
                  person: viewer,
                  note: '',
                  requestType: 'either',
                })
                setPostOpen(true)
              }}
            >
              + Post Shift
            </button>
          ) : null}
        </div>
      </div>

      {sub === 'availability' ? <TeamAvailabilityPanel /> : null}

      {sub === 'sheet' ? (
        <>
          <div className="events-cards">
            {leave.map((entry) => (
              <div key={entry.id} className="item-card">
                <div className="row-between">
                  <div>
                    <h3>
                      {entry.person} · {entry.leaveType ?? 'PTO'}
                    </h3>
                    <p className="muted">
                      {entry.start}
                      {entry.end !== entry.start ? ` → ${entry.end}` : ''} · {family ? 'Household' : teamLabel(entry.team, state.teamLabels)}
                    </p>
                  </div>
                  <span className={`leave inline ${leaveClass(entry.status)}`}>{leaveLabel(entry.status)}</span>
                </div>
                <div className="badge-row">
                  <span className="tag">PTO / Leave</span>
                  <span className="badge p2">P2</span>
                  <span className="vis">Shared Now</span>
                </div>
                {entry.decidedBy ? (
                  <p className="muted">
                    {leaveLabel(entry.status)} by {entry.decidedBy}
                    {entry.decidedAt ? ` · ${formatStamp(entry.decidedAt)}` : ''} <DemoOverride show={entry.demoOverride} />
                  </p>
                ) : null}
                <div className="row-between" style={{ marginTop: 10 }}>
                  <div className="pill-row">
                    {entry.status === 'pending' && can('canApprovePTO') ? (
                      <>
                        <button className="btn" type="button" onClick={() => setDecision({ id: entry.id, action: 'approved' })}>
                          Approve
                        </button>
                        <button className="btn secondary" type="button" onClick={() => setDecision({ id: entry.id, action: 'denied' })}>
                          Deny
                        </button>
                        <button
                          className="btn secondary"
                          type="button"
                          onClick={() => setDecision({ id: entry.id, action: 'needs-coverage' })}
                        >
                          Approve Pending Swap
                        </button>
                      </>
                    ) : null}
                  </div>
                  <RowMenu
                    open={menuId === entry.id}
                    onToggle={() => setMenuId((current) => (current === entry.id ? null : entry.id))}
                    onArchive={() => {
                      archiveLeave(entry.id)
                      setMenuId(null)
                    }}
                  />
                </div>
              </div>
            ))}
            {events.map((event) => (
              <div key={event.id} className="item-card">
                <div className="row-between">
                  <h3>{event.title}</h3>
                  <span className={`badge ${event.priority.toLowerCase()}`}>{event.priority}</span>
                </div>
                <p className="muted">
                  {event.date} · {formatClock(event.startTime)}–{formatClock(event.endTime)} · {scopeLabel(event.scope, state.teamLabels)}
                </p>
                <div className="badge-row">
                  <span className="tag">{event.entryType}</span>
                  <span className="tag">{event.category}</span>
                  <span className="vis">{visibilityLabel(event)}</span>
                </div>
                <div className="row-between" style={{ marginTop: 10 }}>
                  <button className="btn secondary" type="button" onClick={() => setEventEditor({ mode: 'edit', event })}>
                    Edit
                  </button>
                  <RowMenu
                    open={menuId === event.id}
                    onToggle={() => setMenuId((current) => (current === event.id ? null : event.id))}
                    onArchive={() => {
                      archiveEvent(event.id)
                      setMenuId(null)
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="table-wrap desktop-events">
            <table className="sheet-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Date</th>
                  <th>Entry Type</th>
                  <th>Priority</th>
                  <th>Category</th>
                  <th>Team Scope</th>
                  <th>Visibility</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {leave.map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      {entry.person} · {entry.leaveType ?? 'PTO'}
                    </td>
                    <td>
                      {entry.start}
                      {entry.end !== entry.start ? ` → ${entry.end}` : ''}
                    </td>
                    <td>PTO / Leave</td>
                    <td>
                      <span className="badge p2">P2</span>
                    </td>
                    <td>
                      <span className="tag">PTO / Leave</span>
                    </td>
                    <td>{family ? 'Household' : teamLabel(entry.team, state.teamLabels)}</td>
                    <td>Shared Now</td>
                    <td>
                      <div className="sheet-actions">
                        {entry.status === 'pending' && can('canApprovePTO') ? (
                          <>
                            <button className="btn" type="button" onClick={() => setDecision({ id: entry.id, action: 'approved' })}>
                              Approve
                            </button>
                            <button className="btn secondary" type="button" onClick={() => setDecision({ id: entry.id, action: 'denied' })}>
                              Deny
                            </button>
                            <button
                              className="btn secondary"
                              type="button"
                              onClick={() => setDecision({ id: entry.id, action: 'needs-coverage' })}
                            >
                              Approve Pending Swap
                            </button>
                          </>
                        ) : (
                          <span className={`leave inline ${leaveClass(entry.status)}`}>{leaveLabel(entry.status)}</span>
                        )}
                        {entry.demoOverride ? <DemoOverride show /> : null}
                        <RowMenu
                          open={menuId === `table-${entry.id}`}
                          onToggle={() => setMenuId((current) => (current === `table-${entry.id}` ? null : `table-${entry.id}`))}
                          onArchive={() => {
                            archiveLeave(entry.id)
                            setMenuId(null)
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
                {events.map((event) => (
                  <tr key={event.id}>
                    <td>{event.title}</td>
                    <td>
                      {event.date} · {formatClock(event.startTime)}
                    </td>
                    <td>{event.entryType}</td>
                    <td>
                      <span className={`badge ${event.priority.toLowerCase()}`}>{event.priority}</span>
                    </td>
                    <td>
                      <span className="tag">{event.category}</span>
                    </td>
                    <td>{scopeLabel(event.scope, state.teamLabels)}</td>
                    <td>{visibilityLabel(event)}</td>
                    <td>
                      <div className="sheet-actions">
                        <button className="btn secondary" type="button" onClick={() => setEventEditor({ mode: 'edit', event })}>
                          Edit
                        </button>
                        <RowMenu
                          open={menuId === `table-${event.id}`}
                          onToggle={() => setMenuId((current) => (current === `table-${event.id}` ? null : `table-${event.id}`))}
                          onArchive={() => {
                            archiveEvent(event.id)
                            setMenuId(null)
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!events.length && !leave.length ? (
              <p className="empty">
                <BunnyCharm kind="bunny" />
                No schedule rows yet.
              </p>
            ) : null}
          </div>
        </>
      ) : null}

      {sub === 'pto' ? (
        <div className="stack">
          {leave.map((entry) => (
            <div key={entry.id} className="item-card">
              <div className="row-between">
                <div>
                  <h3>
                    {entry.person}
                    {entry.person === viewer ? ' · You' : ''}
                  </h3>
                  <p className="muted">
                    {entry.start} → {entry.end} · {family ? 'Household' : teamLabel(entry.team, state.teamLabels)} · {entry.leaveType ?? 'PTO'}
                    {entry.note ? ` · ${entry.note}` : ''}
                  </p>
                  {entry.decidedBy ? (
                    <p className="muted">
                      {leaveLabel(entry.status)} by {entry.decidedBy}
                      {entry.decidedAt ? ` · ${formatStamp(entry.decidedAt)}` : ''}
                      {entry.decisionNote ? ` · ${entry.decisionNote}` : ''} <DemoOverride show={entry.demoOverride} />
                    </p>
                  ) : null}
                </div>
                <span className={`leave inline ${leaveClass(entry.status)}`}>{leaveLabel(entry.status)}</span>
              </div>
            </div>
          ))}
          {!leave.length ? (
            <p className="empty">
              <BunnyCharm kind="heart" />
              No leave requests yet.
            </p>
          ) : null}
        </div>
      ) : null}

      {sub === 'swaps' ? (
        <div className="stack">
          {swaps
            .filter((swap) => swap.status === 'open' || swap.status === 'offered' || swap.status === 'pending-poster')
            .map((swap) => {
              const mine = swap.offers.find((offer) => offer.name === viewer && offer.status !== 'denied')
              const shiftHours = hoursBetween(swap.startTime, swap.endTime)
              const projection = coverageProjection(viewer, shiftHours)
              const canCover = swap.requestType === 'cover' || swap.requestType === 'either'
              const canSwap = swap.requestType === 'swap' || swap.requestType === 'either'
              return (
                <div key={swap.id} className="item-card">
                  <div className="row-between">
                    <div>
                      <h3>
                        {swap.person} · {shiftWindow(swap)}
                      </h3>
                      <p className="muted">
                        {family ? 'Household' : teamLabel(swap.team, state.teamLabels)}
                        {swap.note ? ` · ${swap.note}` : ''}
                      </p>
                    </div>
                    <span className={`request-badge ${swap.requestType}`}>{requestLabel(swap.requestType)}</span>
                  </div>
                  {swap.person !== viewer && canCover ? (
                    <p className="muted" style={{ marginTop: 8 }}>
                      Your hours: {hoursLine(viewer, shiftHours)}
                    </p>
                  ) : null}
                  {swap.offers
                    .filter((offer) => offer.status !== 'denied')
                    .map((offer) => (
                      <div key={offer.id} className="offer-line">
                        <p className="muted">
                          {offer.name} · {offer.kind === 'swap' ? 'Swap' : 'Cover'} · {offer.weeklyHours}h → {offer.projectedHours}h
                          {offer.exceedsCap ? ' · Would exceed cap' : ' · Within policy'}
                          {offer.status === 'pending-poster' ? ' · Pending Poster Acceptance' : ''}
                          {offer.status === 'pending' ? ' · Waiting for manager approval' : ''}
                        </p>
                        {offer.kind === 'swap' ? (
                          <p className="muted">
                            Return shift: {offer.returnDate} · {formatClock(offer.returnStartTime ?? '09:00')}–
                            {formatClock(offer.returnEndTime ?? '17:00')}
                            {offer.returnNote ? ` · ${offer.returnNote}` : ''}
                          </p>
                        ) : null}
                        {swap.person === viewer && offer.status === 'pending-poster' ? (
                          <div className="pill-row" style={{ marginTop: 8 }}>
                            <button className="btn" type="button" onClick={() => respondToSwapOffer(swap.id, offer.id, 'accepted')}>
                              Accept Swap
                            </button>
                            <button
                              className="btn secondary"
                              type="button"
                              onClick={() => respondToSwapOffer(swap.id, offer.id, 'declined')}
                            >
                              Decline
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  {swap.person !== viewer && !mine ? (
                    <div className="pill-row" style={{ marginTop: 10 }}>
                      {canCover ? (
                        <button className="btn" type="button" onClick={() => offerToCover(swap.id)}>
                          Offer to Cover
                        </button>
                      ) : null}
                      {canSwap ? (
                        <button
                          className="btn secondary"
                          type="button"
                          onClick={() => {
                            setSwapDraft({
                              returnDate: today,
                              returnStartTime: '09:00',
                              returnEndTime: '17:00',
                              returnNote: '',
                            })
                            setSwapOfferFor(swap.id)
                          }}
                        >
                          Offer a Swap
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                  {mine ? (
                    <p className="muted">
                      {mine.status === 'pending-poster' ? 'Waiting for the poster to accept your swap.' : 'You offered on this shift.'}
                    </p>
                  ) : null}
                  {projection.exceedsCap && swap.person !== viewer && !mine && canCover && state.mode === 'power' ? (
                    <p className="policy-warn">⚠ Covering would exceed your {projection.capHours}h/wk policy</p>
                  ) : null}
                </div>
              )
            })}
          {swaps
            .filter((swap) => swap.status === 'approved')
            .map((swap) => (
              <div key={`approved-${swap.id}`} className="item-card">
                <div className="row-between">
                  <h3>
                    {swap.person} · {shiftWindow(swap)}
                  </h3>
                  <span className="leave inline approved">Approved</span>
                </div>
                <p className="muted">
                  {requestLabel(swap.requestType)} approved
                  {swap.offers.find((offer) => offer.status === 'approved')
                    ? ` · ${swap.offers.find((offer) => offer.status === 'approved')?.name}`
                    : ''}
                </p>
              </div>
            ))}
          {!swaps.filter((swap) => swap.status === 'open' || swap.status === 'offered' || swap.status === 'pending-poster' || swap.status === 'approved').length ? (
            <p className="empty">
              <BunnyCharm kind="boba" />
              No open shifts right now.
            </p>
          ) : null}
        </div>
      ) : null}

      {sub === 'approvals' ? (
        <div className="stack">
          {!can('canApprovePTO') && !can('canApproveSwap') ? (
            <p className="empty">
              <BunnyCharm kind="kitty" />
              Approvals are available to managers. Turn on Demo All-Access Mode to try this queue.
            </p>
          ) : null}
          {pendingLeave.map((entry) => (
            <div key={entry.id} className="item-card">
              <div className="row-between">
                <div>
                  <h3>{entry.person}</h3>
                  <p className="muted">
                    {entry.start} → {entry.end} · {family ? 'Household' : teamLabel(entry.team, state.teamLabels)} · {entry.leaveType ?? 'PTO'}
                    {entry.note ? ` · ${entry.note}` : ''}
                  </p>
                </div>
                <span className="leave inline pending">Pending</span>
              </div>
              {can('canApprovePTO') ? (
                <div className="pill-row" style={{ marginTop: 10 }}>
                  <button className="btn" type="button" onClick={() => setDecision({ id: entry.id, action: 'approved' })}>
                    Approve
                  </button>
                  <button className="btn secondary" type="button" onClick={() => setDecision({ id: entry.id, action: 'denied' })}>
                    Deny
                  </button>
                  <button className="btn secondary" type="button" onClick={() => setDecision({ id: entry.id, action: 'needs-coverage' })}>
                    Approve Pending Swap
                  </button>
                </div>
              ) : null}
            </div>
          ))}
          {pendingOffers.map(({ swap, offer }) => (
            <div key={offer.id} className="item-card">
              <div className="row-between">
                <div>
                  <h3>
                    {offer.kind === 'swap' ? 'Swap' : 'Cover'} offer · {offer.name} for {swap.person}
                  </h3>
                  <p className="muted">
                    {shiftWindow(swap)} · {offer.weeklyHours}h scheduled · {offer.projectedHours}h if covered
                  </p>
                  {offer.kind === 'swap' ? (
                    <p className="muted">
                      {swap.person}: {offer.posterWeeklyHours}h → {offer.posterProjectedHours}h · {offer.name} return{' '}
                      {offer.returnDate}
                    </p>
                  ) : null}
                </div>
                <div className="stack" style={{ gap: 6 }}>
                  <span className={`policy-badge ${offer.exceedsCap ? 'warn' : 'ok'}`}>
                    {offer.exceedsCap
                      ? `⚠ Overtime alert: ${offer.name} ${offer.projectedHours}h/wk (exceeds ${offer.capHours}h policy)`
                      : `Within policy (${offer.name}: ${offer.weeklyHours}h → ${offer.projectedHours}h/wk)`}
                  </span>
                  {offer.kind === 'swap' ? (
                    <span className={`policy-badge ${offer.posterExceedsCap ? 'warn' : 'ok'}`}>
                      {offer.posterExceedsCap
                        ? `⚠ Overtime alert: ${swap.person} ${offer.posterProjectedHours}h/wk (exceeds ${offer.posterCapHours}h policy)`
                        : `Within policy (${swap.person}: ${offer.posterWeeklyHours}h → ${offer.posterProjectedHours}h/wk)`}
                    </span>
                  ) : null}
                </div>
              </div>
              {can('canApproveSwap') ? (
                <div className="pill-row" style={{ marginTop: 10 }}>
                  <button
                    className="btn"
                    type="button"
                    onClick={() => setSwapDecision({ swapId: swap.id, offerId: offer.id, action: 'approved' })}
                  >
                    {offer.kind === 'swap' ? 'Final Approve Swap' : 'Final Approve'}
                  </button>
                  <button
                    className="btn secondary"
                    type="button"
                    onClick={() => setSwapDecision({ swapId: swap.id, offerId: offer.id, action: 'denied' })}
                  >
                    Deny offer
                  </button>
                </div>
              ) : null}
            </div>
          ))}
          {leave
            .filter((entry) => entry.status !== 'pending' && entry.decidedBy)
            .map((entry) => (
              <div key={`done-${entry.id}`} className="item-card">
                <div className="row-between">
                  <div>
                    <h3>{entry.person}</h3>
                    <p className="muted">
                      {leaveLabel(entry.status)} by {entry.decidedBy}
                      {entry.decidedAt ? ` · ${formatStamp(entry.decidedAt)}` : ''}
                      {entry.decisionNote ? ` · ${entry.decisionNote}` : ''} <DemoOverride show={entry.demoOverride} />
                    </p>
                  </div>
                  <span className={`leave inline ${leaveClass(entry.status)}`}>{leaveLabel(entry.status)}</span>
                </div>
              </div>
            ))}
          {swaps
            .filter((swap) => swap.status === 'approved' || swap.offers.some((offer) => offer.status === 'denied'))
            .map((swap) => (
              <div key={`swap-done-${swap.id}`} className="item-card">
                <h3>
                  {swap.person} coverage ·{' '}
                  {swap.status === 'approved'
                    ? `${swap.offers.find((offer) => offer.status === 'approved')?.kind === 'swap' ? 'Swap' : 'Cover'} approved`
                    : 'Offer updated'}
                </h3>
                <p className="muted">
                  {swap.decidedBy ? `${swap.decidedBy}` : 'Manager'}
                  {swap.decidedAt ? ` · ${formatStamp(swap.decidedAt)}` : ''}
                  {swap.decisionNote ? ` · ${swap.decisionNote}` : ''} <DemoOverride show={swap.demoOverride} />
                </p>
              </div>
            ))}
          {!pendingLeave.length && !pendingOffers.length ? (
            <p className="empty">
              <BunnyCharm kind="star" />
              No pending approvals.
            </p>
          ) : null}
        </div>
      ) : null}

      {eventEditor ? (
        <EventEditor
          family={family}
          initial={eventEditor.event}
          defaultDate={today}
          canCompany={can('canCreateCompanyEvent')}
          onClose={() => setEventEditor(null)}
          onSave={(draft) => {
            if (eventEditor.mode === 'edit' && eventEditor.event) updateEvent(eventEditor.event.id, draft)
            else if (draft.entryType === 'PTO / Leave') {
              requestPto({
                person: viewer,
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

      {ptoOpen ? (
        <PtoEditor
          family={family}
          defaultPerson={viewer}
          defaultTeam={persona?.teams[0] ?? 'company'}
          today={today}
          onClose={() => setPtoOpen(false)}
          onSave={(draft) => {
            requestPto(draft)
            setPtoOpen(false)
          }}
        />
      ) : null}

      {decision ? (
        <Modal
          title={
            decision.action === 'approved'
              ? 'Approve leave'
              : decision.action === 'denied'
                ? 'Deny leave'
                : 'Approve Pending Swap'
          }
          onClose={() => setDecision(null)}
        >
          <div className="field">
            <label htmlFor="decision-note">Reason / note</label>
            <textarea
              id="decision-note"
              rows={3}
              value={decisionNote}
              onChange={(event) => setDecisionNote(event.target.value)}
              placeholder="Saved with the decision, manager name, and timestamp"
            />
          </div>
          {decision.action === 'needs-coverage' ? (
            <p className="muted">This sets the request to Needs Coverage / Open for Swap and posts an open shift.</p>
          ) : null}
          <div className="pill-row">
            <button className="btn" type="button" onClick={saveDecision}>
              Save decision
            </button>
            <button className="btn secondary" type="button" onClick={() => setDecision(null)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}

      {swapDecision ? (
        <Modal
          title={
            swapDecision.action === 'approved'
              ? swaps.find((swap) => swap.id === swapDecision.swapId)?.offers.find((entry) => entry.id === swapDecision.offerId)
                  ?.kind === 'swap'
                ? 'Final Approve Swap'
                : 'Final Approve'
              : 'Deny offer'
          }
          onClose={() => setSwapDecision(null)}
        >
          {(() => {
            const offer = swaps
              .find((swap) => swap.id === swapDecision.swapId)
              ?.offers.find((entry) => entry.id === swapDecision.offerId)
            if (!offer) return null
            const overtime = offer.exceedsCap || Boolean(offer.kind === 'swap' && offer.posterExceedsCap)
            return (
              <div className="stack" style={{ gap: 6 }}>
                <p className={`policy-badge ${offer.exceedsCap ? 'warn' : 'ok'}`}>
                  {offer.exceedsCap
                    ? `⚠ Overtime alert: ${offer.name} ${offer.projectedHours}h/wk (exceeds ${offer.capHours}h policy)`
                    : `Within policy (${offer.name}: ${offer.weeklyHours}h → ${offer.projectedHours}h/wk)`}
                </p>
                {offer.kind === 'swap' ? (
                  <p className={`policy-badge ${offer.posterExceedsCap ? 'warn' : 'ok'}`}>
                    {offer.posterExceedsCap
                      ? `⚠ Overtime alert: ${swaps.find((swap) => swap.id === swapDecision.swapId)?.person} ${offer.posterProjectedHours}h/wk (exceeds ${offer.posterCapHours}h policy)`
                      : `Within policy (${swaps.find((swap) => swap.id === swapDecision.swapId)?.person}: ${offer.posterWeeklyHours}h → ${offer.posterProjectedHours}h/wk)`}
                  </p>
                ) : null}
                {overtime ? <p className="muted">An override note is required if either person exceeds the weekly cap.</p> : null}
              </div>
            )
          })()}
          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="swap-note">
              {swapDecision.action === 'approved' &&
              (() => {
                const offer = swaps
                  .find((swap) => swap.id === swapDecision.swapId)
                  ?.offers.find((entry) => entry.id === swapDecision.offerId)
                return Boolean(offer?.exceedsCap || (offer?.kind === 'swap' && offer.posterExceedsCap))
              })()
                ? 'Manager override note (required)'
                : 'Reason / note'}
            </label>
            <textarea
              id="swap-note"
              rows={3}
              value={swapNote}
              onChange={(event) => setSwapNote(event.target.value)}
              placeholder="Saved with the decision, manager name, and timestamp"
            />
          </div>
          <div className="pill-row">
            <button className="btn" type="button" onClick={saveSwapDecision}>
              Save decision
            </button>
            <button className="btn secondary" type="button" onClick={() => setSwapDecision(null)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}

      {postOpen ? (
        <Modal title="Post Shift" onClose={() => setPostOpen(false)}>
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault()
              if (!postDraft.date || !postDraft.person.trim()) return
              postShift(postDraft)
              setPostOpen(false)
            }}
          >
            <div className="field">
              <label htmlFor="post-date">Date</label>
              <input
                id="post-date"
                type="date"
                value={postDraft.date}
                onChange={(event) => setPostDraft((current) => ({ ...current, date: event.target.value }))}
              />
            </div>
            <div className="form-split">
              <div className="field">
                <label htmlFor="post-start">Shift start</label>
                <input
                  id="post-start"
                  type="time"
                  value={postDraft.startTime}
                  onChange={(event) => setPostDraft((current) => ({ ...current, startTime: event.target.value }))}
                />
              </div>
              <div className="field">
                <label htmlFor="post-end">Shift end</label>
                <input
                  id="post-end"
                  type="time"
                  value={postDraft.endTime}
                  onChange={(event) => setPostDraft((current) => ({ ...current, endTime: event.target.value }))}
                />
              </div>
            </div>
            {!family ? (
              <div className="field">
                <label htmlFor="post-team">Team</label>
                <select
                  id="post-team"
                  value={postDraft.team}
                  onChange={(event) => setPostDraft((current) => ({ ...current, team: event.target.value as TeamId }))}
                >
                  {TEAMS.map((team) => (
                    <option key={team.id} value={team.id}>
                      {teamLabel(team.id, state.teamLabels)}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div className="field">
              <label htmlFor="post-person">Posting employee</label>
              <select
                id="post-person"
                value={postDraft.person}
                onChange={(event) => setPostDraft((current) => ({ ...current, person: event.target.value }))}
              >
                {(family ? ['Alex Rivera', 'Household'] : TEAMMATES.filter((name) => name !== 'Alex Rivera')).map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <p className="muted">
              Shift hours: {formatClock(postDraft.startTime)}–{formatClock(postDraft.endTime)}
            </p>
            <div className="field">
              <label htmlFor="post-type">Request Type</label>
              <select
                id="post-type"
                value={postDraft.requestType}
                onChange={(event) =>
                  setPostDraft((current) => ({ ...current, requestType: event.target.value as ShiftRequestType }))
                }
              >
                {SHIFT_REQUEST_TYPES.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="post-note">Optional note</label>
              <textarea
                id="post-note"
                rows={3}
                value={postDraft.note}
                onChange={(event) => setPostDraft((current) => ({ ...current, note: event.target.value }))}
              />
            </div>
            <div className="pill-row">
              <button className="btn" type="submit">
                Post shift
              </button>
              <button className="btn secondary" type="button" onClick={() => setPostOpen(false)}>
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {swapOfferFor ? (
        <Modal title="Offer a Swap" onClose={() => setSwapOfferFor(null)}>
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault()
              offerSwap(swapOfferFor, swapDraft)
              setSwapOfferFor(null)
            }}
          >
            <div className="field">
              <label htmlFor="swap-return-date">Return shift date</label>
              <input
                id="swap-return-date"
                type="date"
                value={swapDraft.returnDate}
                onChange={(event) => setSwapDraft((current) => ({ ...current, returnDate: event.target.value }))}
              />
            </div>
            <div className="form-split">
              <div className="field">
                <label htmlFor="swap-return-start">Return start</label>
                <input
                  id="swap-return-start"
                  type="time"
                  value={swapDraft.returnStartTime}
                  onChange={(event) => setSwapDraft((current) => ({ ...current, returnStartTime: event.target.value }))}
                />
              </div>
              <div className="field">
                <label htmlFor="swap-return-end">Return end</label>
                <input
                  id="swap-return-end"
                  type="time"
                  value={swapDraft.returnEndTime}
                  onChange={(event) => setSwapDraft((current) => ({ ...current, returnEndTime: event.target.value }))}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="swap-return-note">Optional note</label>
              <textarea
                id="swap-return-note"
                rows={3}
                value={swapDraft.returnNote}
                onChange={(event) => setSwapDraft((current) => ({ ...current, returnNote: event.target.value }))}
              />
            </div>
            <div className="pill-row">
              <button className="btn" type="submit">
                Send swap offer
              </button>
              <button className="btn secondary" type="button" onClick={() => setSwapOfferFor(null)}>
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </section>
  )
}
