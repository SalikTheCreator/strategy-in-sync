import { useState, type FormEvent } from 'react'
import { ENTRY_TYPES, EVENT_CATEGORIES, EVENT_SCOPES, FAMILY_SCOPES, PRIORITIES, scopeLabel } from '../data'
import { useApp } from '../state/context'
import type { EntryType, EventDraft, EventScope, EventVisibility, Priority, SisEvent } from '../types'
import { Modal } from './Modal'

const VISIBILITIES: EventVisibility[] = ['Shared Now', 'Private (Only Me)', 'Scheduled Publish']

function emptyDraft(date: string, family: boolean): EventDraft {
  return {
    title: '',
    date,
    startTime: '09:00',
    endTime: '10:00',
    priority: 'P3',
    category: family ? 'Birthday' : 'Meeting',
    entryType: 'Event',
    scope: family ? 'household' : 'timekeeping',
    visibility: 'Shared Now',
  }
}

function categoryForType(entryType: EntryType, family: boolean): EventDraft['category'] {
  if (entryType === 'Holiday') return 'Holiday'
  if (entryType === 'PTO / Leave') return 'PTO / Leave'
  if (entryType === 'Deadline') return 'Deadline'
  if (entryType === 'Milestone') return 'Milestone'
  if (entryType === 'Task') return 'Task'
  return family ? 'Birthday' : 'Meeting'
}

export function EventEditor({
  family,
  initial,
  defaultDate,
  canCompany,
  onSave,
  onClose,
}: {
  family: boolean
  initial?: SisEvent
  defaultDate: string
  canCompany: boolean
  onSave: (draft: EventDraft) => void
  onClose: () => void
}) {
  const { state } = useApp()
  const scopes = family ? FAMILY_SCOPES : EVENT_SCOPES
  const [draft, setDraft] = useState<EventDraft>(
    initial
      ? {
          title: initial.title,
          date: initial.date,
          startTime: initial.startTime,
          endTime: initial.endTime,
          priority: initial.priority,
          category: initial.category,
          entryType: initial.entryType,
          scope: initial.scope,
          visibility: initial.visibility,
          publishAt: initial.publishAt,
        }
      : emptyDraft(defaultDate, family),
  )

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!draft.title.trim()) return
    onSave({
      ...draft,
      title: draft.title.trim(),
      scope: draft.visibility === 'Private (Only Me)' ? 'private' : draft.scope,
    })
  }

  return (
    <Modal title={initial ? 'Edit event' : 'Add event'} onClose={onClose} wide>
      <form className="form-grid" onSubmit={submit}>
        <div className="field">
          <label htmlFor="event-title">Title</label>
          <input
            id="event-title"
            value={draft.title}
            onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
            placeholder={family ? 'Pickup window' : 'Timekeeping exception huddle'}
          />
        </div>
        <div className="form-split">
          <div className="field">
            <label htmlFor="event-date">Date</label>
            <input
              id="event-date"
              type="date"
              value={draft.date}
              onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="event-start">Start</label>
            <input
              id="event-start"
              type="time"
              value={draft.startTime}
              onChange={(event) => setDraft((current) => ({ ...current, startTime: event.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="event-end">End</label>
            <input
              id="event-end"
              type="time"
              value={draft.endTime}
              onChange={(event) => setDraft((current) => ({ ...current, endTime: event.target.value }))}
            />
          </div>
        </div>
        <div className="form-split">
          <div className="field">
            <label htmlFor="event-entry-type">Entry Type</label>
            <select
              id="event-entry-type"
              value={draft.entryType}
              onChange={(event) => {
                const entryType = event.target.value as EntryType
                setDraft((current) => ({
                  ...current,
                  entryType,
                  category: categoryForType(entryType, family),
                }))
              }}
            >
              {ENTRY_TYPES.map((entryType) => (
                <option key={entryType} value={entryType}>
                  {entryType}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="event-priority">Priority</label>
            <select
              id="event-priority"
              value={draft.priority}
              onChange={(event) => setDraft((current) => ({ ...current, priority: event.target.value as Priority }))}
            >
              {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="event-category">Category</label>
            <select
              id="event-category"
              value={draft.category}
              onChange={(event) =>
                setDraft((current) => ({ ...current, category: event.target.value as EventDraft['category'] }))
              }
            >
              {EVENT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="event-scope">Scope / Team</label>
            <select
              id="event-scope"
              value={draft.scope}
              onChange={(event) => setDraft((current) => ({ ...current, scope: event.target.value as EventScope }))}
            >
              {scopes.map((scope) => (
                <option
                  key={scope.id}
                  value={scope.id}
                  disabled={
                    !canCompany &&
                    (scope.id === 'company' ||
                      scope.id === 'operations' ||
                      scope.id === 'payroll' ||
                      scope.id === 'customer-care')
                  }
                >
                  {scopeLabel(scope.id, state.teamLabels)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="event-visibility">Visibility</label>
          <select
            id="event-visibility"
            value={draft.visibility}
            onChange={(event) =>
              setDraft((current) => ({ ...current, visibility: event.target.value as EventVisibility }))
            }
          >
            {VISIBILITIES.map((visibility) => (
              <option key={visibility} value={visibility}>
                {visibility === 'Private (Only Me)' ? 'Private' : visibility}
              </option>
            ))}
          </select>
        </div>
        {draft.visibility === 'Scheduled Publish' ? (
          <div className="field">
            <label htmlFor="event-publish">Publish date and time</label>
            <input
              id="event-publish"
              type="datetime-local"
              value={draft.publishAt ?? ''}
              onChange={(event) => setDraft((current) => ({ ...current, publishAt: event.target.value }))}
            />
          </div>
        ) : null}
        <div className="pill-row">
          <button className="btn" type="submit">
            {initial ? 'Save event' : 'Add event'}
          </button>
          <button className="btn secondary" type="button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  )
}
