import type { WorkDateDraft } from '../types'

export function DateFields({
  prefix,
  draft,
  onChange,
}: {
  prefix: string
  draft: WorkDateDraft
  onChange: (next: WorkDateDraft) => void
}) {
  return (
    <div className="date-fields">
      <div className="form-split">
        <div className="field">
          <label htmlFor={`${prefix}-start`}>Start Date</label>
          <input
            id={`${prefix}-start`}
            type="date"
            value={draft.startDate}
            onChange={(event) => onChange({ ...draft, startDate: event.target.value })}
          />
        </div>
        <div className="field">
          <label className="choice-row ongoing-toggle" htmlFor={`${prefix}-ongoing`}>
            <input
              id={`${prefix}-ongoing`}
              type="checkbox"
              checked={draft.ongoing}
              onChange={(event) =>
                onChange({
                  ...draft,
                  ongoing: event.target.checked,
                  dueDate: event.target.checked ? '' : draft.dueDate,
                })
              }
            />
            Indefinite / Ongoing
          </label>
          {draft.ongoing ? (
            <p className="muted">This work stays open with no deadline.</p>
          ) : (
            <>
              <label htmlFor={`${prefix}-deadline`}>Deadline Date</label>
              <input
                id={`${prefix}-deadline`}
                type="date"
                value={draft.dueDate}
                onChange={(event) => onChange({ ...draft, dueDate: event.target.value })}
              />
            </>
          )}
        </div>
      </div>
      <div className="form-split">
        <div className="field">
          <label htmlFor={`${prefix}-update-date`}>Update Due Date</label>
          <input
            id={`${prefix}-update-date`}
            type="date"
            value={draft.updateDueDate}
            onChange={(event) => onChange({ ...draft, updateDueDate: event.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-update-time`}>Update Due Time</label>
          <input
            id={`${prefix}-update-time`}
            type="time"
            value={draft.updateDueTime}
            disabled={!draft.updateDueDate}
            onChange={(event) => onChange({ ...draft, updateDueTime: event.target.value })}
          />
        </div>
      </div>
    </div>
  )
}
