import { useState } from 'react'
import { availabilityStatus, canEditPattern, patternSummary } from '../lib/recurrence'
import { useWorkspacePeople } from '../lib/roster'
import { isoDate } from '../lib/time'
import { useApp } from '../state/context'
import type { RecurringPatternDraft } from '../types'
import { OccurrenceModal } from './OccurrenceModal'
import { draftFromPattern, emptyPatternDraft, PatternEditor } from './PatternEditor'
import { PersonName } from './PersonName'

export function TeamAvailabilityPanel() {
  const {
    state,
    persona,
    role,
    now,
    openProfile,
    openDirectMessage,
    saveRecurringPattern,
    archiveRecurringPattern,
    savePatternException,
  } = useApp()
  const viewer = persona?.name ?? state.session?.displayName ?? ''
  const today = isoDate(new Date(now))
  const demo = state.demoAllAccess
  const [editor, setEditor] = useState<{ draft: RecurringPatternDraft; id?: string } | null>(null)
  const [occurrenceKey, setOccurrenceKey] = useState<string | null>(null)
  const people = useWorkspacePeople()
  const patterns = (state.workspaceData.recurringPatterns ?? []).filter((pattern) => !pattern.archived && pattern.workspace === (persona?.workspace ?? 'team'))
  const selected = occurrenceKey
    ? (() => {
        const [patternId, date] = occurrenceKey.split(':')
        const pattern = patterns.find((entry) => entry.id === patternId)
        if (!pattern || !date) return null
        return { pattern, date }
      })()
    : null

  return (
    <div className="stack">
      <div className="row-between">
        <p className="muted">See who is working, off shift, or on approved PTO. Open a name for the full profile.</p>
        <button
          className="btn"
          type="button"
          onClick={() => setEditor({ draft: emptyPatternDraft(viewer, today) })}
        >
          + Add / Edit My Schedule Pattern
        </button>
      </div>

      {people.map((name) => {
        const status = availabilityStatus(state.workspaceData, name, today, new Date(now))
        const work = patterns.filter((pattern) => pattern.owner === name && pattern.kind === 'work' && (pattern.visibility === 'Shared' || name === viewer))
        return (
          <div key={name} className="item-card">
            <div className="row-between">
              <div>
                <h3>
                  <PersonName name={name} />
                </h3>
                <p className="muted">{status}</p>
              </div>
              <div className="pill-row">
                <button className="btn secondary compact" type="button" onClick={() => openProfile(name)}>
                  View Profile
                </button>
                {name !== viewer ? (
                  <button className="btn compact" type="button" onClick={() => openDirectMessage(name)}>
                    Message
                  </button>
                ) : null}
              </div>
            </div>
            {work.length ? (
              work.map((pattern) => (
                <button
                  key={pattern.id}
                  className="pattern-line"
                  type="button"
                  onClick={() => setOccurrenceKey(`${pattern.id}:${today}`)}
                >
                  {pattern.title} · {patternSummary(pattern)}
                </button>
              ))
            ) : (
              <p className="muted">No shared work pattern.</p>
            )}
          </div>
        )
      })}

      <div className="item-card">
        <h3>Patterns & Availability</h3>
        {patterns
          .filter((pattern) => pattern.visibility === 'Shared' || pattern.owner === viewer)
          .map((pattern) => (
            <div key={pattern.id} className="row-between" style={{ marginTop: 8 }}>
              <span>
                {pattern.title} · {pattern.owner} · {pattern.kind === 'reminder' ? 'Reminder' : 'Work'}
              </span>
              {canEditPattern(role, viewer, pattern.owner, demo) ? (
                <button className="btn secondary compact" type="button" onClick={() => setEditor({ id: pattern.id, draft: draftFromPattern(pattern) })}>
                  Edit
                </button>
              ) : null}
            </div>
          ))}
      </div>

      {editor ? (
        <PatternEditor
          title={editor.id ? 'Edit pattern' : 'Add schedule pattern'}
          draft={editor.draft}
          owners={canEditPattern(role, viewer, viewer, demo) && (role !== 'employee' || demo) ? people : [viewer]}
          onChange={(draft) => setEditor({ ...editor, draft })}
          onSave={() => {
            saveRecurringPattern(editor.draft, editor.id)
            setEditor(null)
          }}
          onClose={() => setEditor(null)}
        />
      ) : null}

      {selected ? (
        <OccurrenceModal
          occurrence={{
            id: `${selected.pattern.id}:${selected.date}`,
            patternId: selected.pattern.id,
            date: selected.date,
            title: selected.pattern.title,
            kind: selected.pattern.kind,
            startTime: selected.pattern.startTime,
            endTime: selected.pattern.endTime,
            visibility: selected.pattern.visibility,
            owner: selected.pattern.owner,
            exception: false,
            skip: false,
          }}
          canEdit={canEditPattern(role, viewer, selected.pattern.owner, demo)}
          onSaveDay={(startTime, endTime) => {
            savePatternException({ patternId: selected.pattern.id, date: selected.date, skip: false, startTime, endTime })
            setOccurrenceKey(null)
          }}
          onSkipDay={() => {
            savePatternException({ patternId: selected.pattern.id, date: selected.date, skip: true })
            setOccurrenceKey(null)
          }}
          onEditPattern={() => {
            setEditor({ id: selected.pattern.id, draft: draftFromPattern(selected.pattern) })
            setOccurrenceKey(null)
          }}
          onDeletePattern={() => {
            archiveRecurringPattern(selected.pattern.id)
            setOccurrenceKey(null)
          }}
          onClose={() => setOccurrenceKey(null)}
        />
      ) : null}
    </div>
  )
}
