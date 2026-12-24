import { useState } from 'react'
import { formatClock } from '../lib/time'
import type { PatternOccurrence } from '../types'
import { Modal } from './Modal'

export function OccurrenceModal({
  occurrence,
  canEdit,
  onSaveDay,
  onSkipDay,
  onEditPattern,
  onDeletePattern,
  onClose,
}: {
  occurrence: PatternOccurrence
  canEdit: boolean
  onSaveDay: (startTime: string, endTime: string) => void
  onSkipDay: () => void
  onEditPattern: () => void
  onDeletePattern: () => void
  onClose: () => void
}) {
  const [mode, setMode] = useState<'choose' | 'day' | 'pattern'>('choose')
  const [startTime, setStartTime] = useState(occurrence.startTime)
  const [endTime, setEndTime] = useState(occurrence.endTime)
  const [confirmDelete, setConfirmDelete] = useState(false)

  return (
    <Modal title={occurrence.title} onClose={onClose}>
      <p className="muted">
        {occurrence.date} · {formatClock(occurrence.startTime)}
        {occurrence.kind === 'work' ? `–${formatClock(occurrence.endTime)}` : ''} · {occurrence.owner}
        {occurrence.visibility === 'Private (Only Me)' ? ' · Private' : ' · Shared'}
        {occurrence.exception ? ' · Single-day exception' : ''}
      </p>

      {mode === 'choose' ? (
        <div className="stack" style={{ marginTop: 12 }}>
          <button className="btn" type="button" disabled={!canEdit} onClick={() => setMode('day')}>
            Edit / Skip This Day Only
          </button>
          <button className="btn secondary" type="button" disabled={!canEdit} onClick={() => setMode('pattern')}>
            Edit / Delete Entire Pattern
          </button>
        </div>
      ) : null}

      {mode === 'day' ? (
        <div className="stack" style={{ marginTop: 12 }}>
          <p>Change the hours for {occurrence.date} only. The rest of the pattern stays the same.</p>
          <div className="form-split">
            <div className="field">
              <label htmlFor="occ-start">Start</label>
              <input id="occ-start" type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="occ-end">End</label>
              <input id="occ-end" type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} />
            </div>
          </div>
          <div className="pill-row">
            <button className="btn" type="button" onClick={() => onSaveDay(startTime, endTime)}>
              Save this day only
            </button>
            <button className="btn secondary" type="button" onClick={onSkipDay}>
              Off / Skip this day
            </button>
          </div>
        </div>
      ) : null}

      {mode === 'pattern' ? (
        <div className="stack" style={{ marginTop: 12 }}>
          <p>This updates or archives the whole recurring rule going forward.</p>
          <div className="pill-row">
            <button className="btn" type="button" onClick={onEditPattern}>
              Edit entire pattern
            </button>
            <button className="btn secondary" type="button" onClick={() => setConfirmDelete(true)}>
              Delete entire pattern
            </button>
          </div>
          {confirmDelete ? (
            <div className="item-card">
              <p>Delete this pattern and remove future occurrences?</p>
              <div className="pill-row" style={{ marginTop: 8 }}>
                <button className="btn" type="button" onClick={onDeletePattern}>
                  Confirm delete
                </button>
                <button className="btn secondary" type="button" onClick={() => setConfirmDelete(false)}>
                  Keep pattern
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </Modal>
  )
}
