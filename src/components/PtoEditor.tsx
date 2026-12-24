import { useState, type FormEvent } from 'react'
import { LEAVE_TYPES, TEAMS, teamLabel } from '../data'
import { useApp } from '../state/context'
import type { LeaveType, PtoDraft, TeamId } from '../types'
import { Modal } from './Modal'

export function PtoEditor({
  family,
  defaultPerson,
  defaultTeam,
  today,
  onSave,
  onClose,
}: {
  family: boolean
  defaultPerson: string
  defaultTeam: TeamId
  today: string
  onSave: (draft: PtoDraft) => void
  onClose: () => void
}) {
  const { state } = useApp()
  const [draft, setDraft] = useState<PtoDraft>({
    person: defaultPerson,
    team: defaultTeam,
    start: today,
    end: today,
    leaveType: family ? 'Family' : 'PTO',
    note: '',
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!draft.person.trim() || !draft.start || !draft.end) return
    onSave({ ...draft, person: draft.person.trim(), note: draft.note.trim() })
  }

  return (
    <Modal title={family ? 'Request time off' : 'Request PTO / Leave'} onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <div className="field">
          <label htmlFor="pto-person">Employee name</label>
          <input
            id="pto-person"
            value={draft.person}
            onChange={(event) => setDraft((current) => ({ ...current, person: event.target.value }))}
          />
        </div>
        <div className="form-split">
          <div className="field">
            <label htmlFor="pto-start">Start</label>
            <input
              id="pto-start"
              type="date"
              value={draft.start}
              onChange={(event) => setDraft((current) => ({ ...current, start: event.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="pto-end">End</label>
            <input
              id="pto-end"
              type="date"
              value={draft.end}
              onChange={(event) => setDraft((current) => ({ ...current, end: event.target.value }))}
            />
          </div>
        </div>
        {!family ? (
          <div className="field">
            <label htmlFor="pto-team">Team</label>
            <select
              id="pto-team"
              value={draft.team}
              onChange={(event) => setDraft((current) => ({ ...current, team: event.target.value as TeamId }))}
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
          <label htmlFor="pto-type">Leave type</label>
          <select
            id="pto-type"
            value={draft.leaveType}
            onChange={(event) => setDraft((current) => ({ ...current, leaveType: event.target.value as LeaveType }))}
          >
            {LEAVE_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pto-note">Note (optional)</label>
          <textarea
            id="pto-note"
            rows={3}
            value={draft.note}
            onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))}
          />
        </div>
        <div className="pill-row">
          <button className="btn" type="submit">
            Submit request
          </button>
          <button className="btn secondary" type="button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  )
}
