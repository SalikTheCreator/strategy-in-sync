import { useEffect, useMemo, useRef, useState } from 'react'
import { formatNoteStamp, formatShortDate } from '../lib/time'
import { useWorkspacePeople } from '../lib/roster'
import { groupNotesByDay, latestNote, mentionNames, parseMentions } from '../lib/workDates'
import type { TaskNote } from '../types'

export function NotePreview({ notes, onOpen }: { notes: TaskNote[]; onOpen: () => void }) {
  const latest = latestNote(notes)
  const preview = latest
    ? `Latest (${formatShortDate(latest.createdAt ? isoDay(latest.createdAt) : '')} · ${latest.author.split(' ')[0]}): "${trimPreview(latest.body)}"`
    : ''
  return (
    <div className="note-preview-row">
      <button className="btn secondary compact notes-btn" type="button" onClick={onOpen}>
        Notes ({notes.length})
      </button>
      {latest ? (
        <button className="note-preview" type="button" onClick={onOpen}>
          {preview}
        </button>
      ) : (
        <span className="muted note-preview-empty">No dated notes yet</span>
      )}
    </div>
  )
}

function isoDay(value: number): string {
  const date = new Date(value)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function trimPreview(body: string): string {
  const clean = body.replace(/\s+/g, ' ').trim()
  return clean.length > 72 ? `${clean.slice(0, 69)}...` : clean
}

export function MentionText({ body, family }: { body: string; family: boolean }) {
  const roster = useWorkspacePeople()
  const names = mentionNames(family, roster)
  const parts = useMemo(() => splitMentions(body, names), [body, names])
  return (
    <p className="note-body">
      {parts.map((part, index) =>
        part.mention ? (
          <span key={`${part.text}-${index}`} className="mention-chip">
            {part.text}
          </span>
        ) : (
          <span key={`${part.text}-${index}`}>{part.text}</span>
        ),
      )}
    </p>
  )
}

function splitMentions(body: string, names: string[]): { text: string; mention: boolean }[] {
  const ordered = [...names].sort((a, b) => b.length - a.length)
  const parts: { text: string; mention: boolean }[] = []
  let rest = body
  while (rest.length) {
    let hit: { index: number; name: string } | null = null
    for (const name of ordered) {
      const index = rest.indexOf(`@${name}`)
      if (index >= 0 && (!hit || index < hit.index)) hit = { index, name }
    }
    if (!hit) {
      parts.push({ text: rest, mention: false })
      break
    }
    if (hit.index > 0) parts.push({ text: rest.slice(0, hit.index), mention: false })
    parts.push({ text: `@${hit.name}`, mention: true })
    rest = rest.slice(hit.index + hit.name.length + 1)
  }
  return parts
}

export function NotesPanel({
  notes,
  family,
  focusComposer,
  onSubmit,
}: {
  notes: TaskNote[]
  family: boolean
  focusComposer?: boolean
  onSubmit: (body: string) => void
}) {
  const groups = groupNotesByDay(notes)
  const [openDays, setOpenDays] = useState<Record<string, boolean>>({})
  const [draft, setDraft] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [mentionQuery, setMentionQuery] = useState('')
  const areaRef = useRef<HTMLTextAreaElement | null>(null)
  const roster = useWorkspacePeople()
  const people = mentionNames(family, roster)
  const matches = people.filter((name) => name.toLowerCase().includes(mentionQuery.toLowerCase()))

  useEffect(() => {
    if (!groups.length) return
    setOpenDays((current) => {
      if (Object.keys(current).length) return current
      return { [groups[0].day]: true }
    })
  }, [groups])

  useEffect(() => {
    if (focusComposer) areaRef.current?.focus()
  }, [focusComposer])

  function insertMention(name: string) {
    const area = areaRef.current
    const value = draft
    const cursor = area?.selectionStart ?? value.length
    const before = value.slice(0, cursor)
    const after = value.slice(cursor)
    const at = before.lastIndexOf('@')
    const nextBefore = at >= 0 && !before.slice(at).includes(' ') ? `${before.slice(0, at)}@${name} ` : `${before}@${name} `
    const next = `${nextBefore}${after}`
    setDraft(next)
    setPickerOpen(false)
    setMentionQuery('')
    window.setTimeout(() => areaRef.current?.focus(), 0)
  }

  function handleChange(value: string) {
    setDraft(value)
    const cursor = areaRef.current?.selectionStart ?? value.length
    const before = value.slice(0, cursor)
    const match = before.match(/@([A-Za-z]*)$/)
    if (match) {
      setPickerOpen(true)
      setMentionQuery(match[1] ?? '')
    } else {
      setPickerOpen(false)
      setMentionQuery('')
    }
  }

  return (
    <div className="notes-panel">
      <h3>Dated Notes</h3>
      <div className="stack" style={{ marginTop: 8 }}>
        {groups.map((group, index) => {
          const open = openDays[group.day] ?? index === 0
          return (
            <div key={group.day} className="note-day">
              <button
                className="note-day-toggle"
                type="button"
                aria-expanded={open}
                onClick={() => setOpenDays((current) => ({ ...current, [group.day]: !open }))}
              >
                {group.label}
                <span className="muted">{group.notes.length}</span>
              </button>
              {open
                ? group.notes.map((note) => (
                    <div key={note.id} className="item-card note-card">
                      <MentionText body={note.body} family={family} />
                      <p className="muted">
                        {note.author} · {formatNoteStamp(note.createdAt)}
                      </p>
                    </div>
                  ))
                : null}
            </div>
          )
        })}
        {!notes.length ? <p className="muted">No dated notes yet.</p> : null}
      </div>

      <div className="field note-composer" style={{ marginTop: 12 }}>
        <label htmlFor="work-note">Add a dated note</label>
        <textarea
          id="work-note"
          ref={areaRef}
          rows={3}
          value={draft}
          onChange={(event) => handleChange(event.target.value)}
          placeholder="What changed today?"
        />
        <div className="pill-row" style={{ marginTop: 8 }}>
          <button className="btn secondary compact" type="button" onClick={() => setPickerOpen((open) => !open)}>
            @ Mention
          </button>
          <button
            className="btn"
            type="button"
            onClick={() => {
              if (!draft.trim()) return
              onSubmit(draft.trim())
              setDraft('')
              setPickerOpen(false)
            }}
          >
            Add note
          </button>
        </div>
        {pickerOpen ? (
          <div className="mention-picker" role="listbox" aria-label="Teammate picker">
            {matches.map((name) => (
              <button key={name} type="button" onClick={() => insertMention(name)}>
                @{name}
              </button>
            ))}
            {!matches.length ? <p className="muted">No matching teammates.</p> : null}
          </div>
        ) : null}
        {draft.trim() && parseMentions(draft, people).length ? (
          <p className="muted">Mentions will notify {parseMentions(draft, people).join(', ')}.</p>
        ) : null}
      </div>
    </div>
  )
}
