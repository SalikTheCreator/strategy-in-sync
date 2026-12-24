import { TEAMMATES } from '../data'
import { WEEKDAY_PILLS } from '../lib/recurrence'
import { isoDate } from '../lib/time'
import type { RecurringPattern, RecurringPatternDraft } from '../types'
import { Modal } from './Modal'

export function emptyPatternDraft(owner: string, date = isoDate(new Date())): RecurringPatternDraft {
  return {
    title: '',
    kind: 'work',
    repeat: 'weekly',
    weekdays: [1, 2, 3, 4, 5],
    startDate: date,
    startTime: '09:00',
    endTime: '17:00',
    untilCancelled: true,
    endDate: '',
    visibility: 'Shared',
    owner,
  }
}

export function draftFromPattern(pattern: RecurringPattern): RecurringPatternDraft {
  return {
    title: pattern.title,
    kind: pattern.kind,
    repeat: pattern.repeat,
    weekdays: pattern.weekdays,
    startDate: pattern.startDate,
    startTime: pattern.startTime,
    endTime: pattern.endTime,
    untilCancelled: pattern.untilCancelled,
    endDate: pattern.endDate ?? '',
    visibility: pattern.visibility,
    owner: pattern.owner,
  }
}

export function PatternEditor({
  title,
  draft,
  owners,
  onChange,
  onSave,
  onClose,
}: {
  title: string
  draft: RecurringPatternDraft
  owners: string[]
  onChange: (draft: RecurringPatternDraft) => void
  onSave: () => void
  onClose: () => void
}) {
  const weekly = draft.repeat === 'weekly' || draft.repeat === 'biweekly'
  return (
    <Modal title={title} onClose={onClose} wide>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="pattern-title">Title</label>
          <input
            id="pattern-title"
            value={draft.title}
            onChange={(event) => onChange({ ...draft, title: event.target.value })}
            placeholder="Maya — Weekday Shift"
          />
        </div>
        <div className="field">
          <label>Kind</label>
          <div className="pill-row">
            <button className="storage-pill" type="button" aria-pressed={draft.kind === 'work'} onClick={() => onChange({ ...draft, kind: 'work' })}>
              Work Schedule / Availability
            </button>
            <button
              className="storage-pill"
              type="button"
              aria-pressed={draft.kind === 'reminder'}
              onClick={() => onChange({ ...draft, kind: 'reminder', endTime: draft.startTime })}
            >
              Recurring Reminder
            </button>
          </div>
        </div>
        <div className="field">
          <label>Repeat Rule</label>
          <div className="pill-row">
            {(
              [
                ['once', 'Once'],
                ['daily', 'Daily'],
                ['weekly', 'Weekly'],
                ['biweekly', 'Bi-weekly'],
                ['monthly', 'Monthly'],
              ] as const
            ).map(([id, label]) => (
              <button key={id} className="storage-pill" type="button" aria-pressed={draft.repeat === id} onClick={() => onChange({ ...draft, repeat: id })}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {weekly ? (
          <div className="field">
            <label>Days</label>
            <div className="pill-row">
              {WEEKDAY_PILLS.map((day) => (
                <button
                  key={day.id}
                  className="storage-pill"
                  type="button"
                  aria-pressed={draft.weekdays.includes(day.id)}
                  onClick={() =>
                    onChange({
                      ...draft,
                      weekdays: draft.weekdays.includes(day.id)
                        ? draft.weekdays.filter((entry) => entry !== day.id)
                        : [...draft.weekdays, day.id],
                    })
                  }
                >
                  {day.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <div className="form-split">
          <div className="field">
            <label htmlFor="pattern-start">Start Date</label>
            <input id="pattern-start" type="date" value={draft.startDate} onChange={(event) => onChange({ ...draft, startDate: event.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="pattern-start-time">{draft.kind === 'reminder' ? 'Alert Time' : 'Start Time'}</label>
            <input
              id="pattern-start-time"
              type="time"
              value={draft.startTime}
              onChange={(event) =>
                onChange({
                  ...draft,
                  startTime: event.target.value,
                  endTime: draft.kind === 'reminder' ? event.target.value : draft.endTime,
                })
              }
            />
          </div>
        </div>
        {draft.kind === 'work' ? (
          <div className="field">
            <label htmlFor="pattern-end-time">End Time</label>
            <input id="pattern-end-time" type="time" value={draft.endTime} onChange={(event) => onChange({ ...draft, endTime: event.target.value })} />
          </div>
        ) : null}
        <div className="field">
          <label>Duration</label>
          <div className="pill-row">
            <button className="storage-pill" type="button" aria-pressed={draft.untilCancelled} onClick={() => onChange({ ...draft, untilCancelled: true })}>
              Repeat until cancelled
            </button>
            <button className="storage-pill" type="button" aria-pressed={!draft.untilCancelled} onClick={() => onChange({ ...draft, untilCancelled: false })}>
              End Date
            </button>
          </div>
        </div>
        {!draft.untilCancelled ? (
          <div className="field">
            <label htmlFor="pattern-end-date">End Date</label>
            <input id="pattern-end-date" type="date" value={draft.endDate} onChange={(event) => onChange({ ...draft, endDate: event.target.value })} />
          </div>
        ) : null}
        <div className="field">
          <label>Visibility</label>
          <div className="pill-row">
            <button
              className="storage-pill"
              type="button"
              aria-pressed={draft.visibility === 'Private (Only Me)'}
              onClick={() => onChange({ ...draft, visibility: 'Private (Only Me)' })}
            >
              Private (Only Me)
            </button>
            <button className="storage-pill" type="button" aria-pressed={draft.visibility === 'Shared'} onClick={() => onChange({ ...draft, visibility: 'Shared' })}>
              Shared
            </button>
          </div>
        </div>
        <div className="field">
          <label htmlFor="pattern-owner">Owner / Person</label>
          <select id="pattern-owner" value={draft.owner} onChange={(event) => onChange({ ...draft, owner: event.target.value })}>
            {(owners.length ? owners : TEAMMATES).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="pill-row" style={{ marginTop: 12 }}>
        <button className="btn" type="button" onClick={onSave} disabled={!draft.title.trim()}>
          Save Pattern
        </button>
        <button className="btn secondary" type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Modal>
  )
}

