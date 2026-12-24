import { useEffect, useMemo, useState } from 'react'
import { BunnyCharm, BunnyCharmRow } from '../components/BunnyMarks'
import { BountyField } from '../components/BountyField'
import { DateFields } from '../components/DateFields'
import { DelegateModal } from '../components/DelegateModal'
import { KnowledgeChips } from '../components/KnowledgeChips'
import { Modal } from '../components/Modal'
import { NotePreview, NotesPanel } from '../components/NotesPanel'
import { WorkDatePills } from '../components/WorkDates'
import { CHECKLIST_CATEGORIES, FAMILY_CHECKLIST_CATEGORIES, PRIORITIES, TEAMMATES } from '../data'
import { giftRemaining, weekKey } from '../lib/checklistSync'
import { isDemoOverride } from '../lib/permissions'
import { formatStamp, isoDate } from '../lib/time'
import { dateDraftFrom, emptyDateDraft, notesOf } from '../lib/workDates'
import { useApp } from '../state/context'
import type { Category, HelpDraft, HelpTicket, Priority, WorkDateDraft } from '../types'

function emptyHelpDraft(family: boolean, today: string): HelpDraft {
  return {
    title: '',
    details: '',
    priority: 'P3',
    category: family ? 'Home' : 'Admin',
    bounty: 0,
    ...emptyDateDraft(today),
  }
}

export function HelpPage() {
  const {
    state,
    persona,
    now,
    postHelpTicket,
    replyHelpTicket,
    pickupHelpTicket,
    markHelpSolved,
    resolveHelpTicket,
    startKnowledgeFromHelp,
    updateHelpTicket,
    addWorkNote,
    delegateWork,
    markHelpSeen,
    can,
    role,
    setSubTab,
    workFocus,
    clearWorkFocus,
    openKnowledgePage,
  } = useApp()
  const family = persona?.workspace === 'family'
  const workspace = persona?.workspace ?? 'team'
  const today = isoDate(new Date(now))
  const sub = state.subTabs.help ?? 'open'
  const categories = family ? FAMILY_CHECKLIST_CATEGORIES : CHECKLIST_CATEGORIES
  const viewer = persona?.name ?? state.session?.displayName ?? ''
  const people = (family ? ['Alex Rivera', 'Household'] : TEAMMATES.filter((name) => name !== 'Alex Rivera')).filter((name) => name !== viewer)
  const delegateOverride = isDemoOverride(role, 'canDelegateWork', state.demoAllAccess)
  const pages = state.workspaceData.knowledgePages.filter((page) => page.workspace === workspace)
  const remaining = giftRemaining(
    state.workspaceData.pointLedgers.find((entry) => entry.name === viewer),
    weekKey(now),
  )
  const [draft, setDraft] = useState<HelpDraft>(emptyHelpDraft(family, today))
  const [openId, setOpenId] = useState<string | null>(null)
  const [focusNote, setFocusNote] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState<WorkDateDraft>(emptyDateDraft(today))
  const [reply, setReply] = useState('')
  const [suggestId, setSuggestId] = useState('')
  const [docId, setDocId] = useState<string | null>(null)
  const [docQuery, setDocQuery] = useState('')
  const [docKnowledgeId, setDocKnowledgeId] = useState('')
  const [docNotes, setDocNotes] = useState('')
  const [delegateId, setDelegateId] = useState<string | null>(null)

  function showTicket(id: string) {
    setOpenId(id)
    markHelpSeen(id)
  }

  useEffect(() => {
    if (workFocus?.kind !== 'help') return
    const ticket = state.workspaceData.helpTickets.find((entry) => entry.id === workFocus.id)
    setOpenId(ticket?.status === 'needs-docs' ? null : workFocus.id)
    if (ticket && ticket.status !== 'needs-docs') markHelpSeen(ticket.id)
    setFocusNote(Boolean(workFocus.note))
    setSubTab('help', ticket?.status === 'needs-docs' ? 'docs' : 'open')
    clearWorkFocus()
  }, [clearWorkFocus, markHelpSeen, setSubTab, state.workspaceData.helpTickets, workFocus])

  const tickets = useMemo(() => {
    return state.workspaceData.helpTickets.filter((ticket) => ticket.workspace === workspace)
  }, [state.workspaceData.helpTickets, workspace])
  const openTickets = tickets.filter((ticket) => ticket.status === 'open' || ticket.status === 'picked')
  const docsTickets = tickets.filter((ticket) => ticket.status === 'needs-docs')
  const completed = state.workspaceData.resolvedHelp.filter((entry) => entry.workspace === workspace)
  const openTicket = tickets.find((ticket) => ticket.id === openId) ?? null
  const editing = tickets.find((ticket) => ticket.id === editId) ?? null
  const delegating = tickets.find((ticket) => ticket.id === delegateId) ?? null
  const docTicket = docsTickets.find((ticket) => ticket.id === docId) ?? null
  const filteredPages = pages.filter((page) => !docQuery || `${page.title} ${page.summary}`.toLowerCase().includes(docQuery.toLowerCase()))

  function openEdit(ticket: HelpTicket) {
    setEditDraft(dateDraftFrom(ticket, today))
    setEditId(ticket.id)
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>
            {sub === 'ask' ? 'Ask for Help' : sub === 'docs' ? 'Needs Documentation' : sub === 'completed' ? 'Completed' : 'Open'}{' '}
            <BunnyCharmRow kinds={['kitty', 'star']} />
          </h2>
          <p>
            {sub === 'docs'
              ? 'Solved tickets stay here until a Knowledge page and resolution notes are linked.'
              : 'Ask a teammate, solve the ticket, then document the answer in Knowledge.'}
          </p>
        </div>
        {sub !== 'ask' ? (
          <button className="btn" type="button" onClick={() => setSubTab('help', 'ask')}>
            + Ask for Help
          </button>
        ) : null}
      </div>

      {sub === 'ask' ? (
        <form
          className="form-grid"
          style={{ marginTop: 12 }}
          onSubmit={(event) => {
            event.preventDefault()
            if (!draft.title.trim()) return
            postHelpTicket(draft)
            setDraft(emptyHelpDraft(family, today))
            setSubTab('help', 'open')
          }}
        >
          <div className="field">
            <label htmlFor="help-title">Title</label>
            <input id="help-title" value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} />
          </div>
          <div className="field">
            <label htmlFor="help-details">Details</label>
            <textarea id="help-details" rows={4} value={draft.details} onChange={(event) => setDraft((current) => ({ ...current, details: event.target.value }))} />
          </div>
          <div className="form-split">
            <div className="field">
              <label htmlFor="help-priority">Priority</label>
              <select id="help-priority" value={draft.priority} onChange={(event) => setDraft((current) => ({ ...current, priority: event.target.value as Priority }))}>
                {PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="help-category">Category</label>
              <select id="help-category" value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value as Category }))}>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <DateFields prefix="help" draft={draft} onChange={(dates) => setDraft((current) => ({ ...current, ...dates }))} />
          <BountyField
            id="help-bounty"
            value={draft.bounty}
            remaining={remaining}
            onChange={(bounty) => setDraft((current) => ({ ...current, bounty }))}
          />
          <button className="btn" type="submit">
            + Ask for Help
          </button>
        </form>
      ) : null}

      {sub === 'open' ? (
        <div className="stack" style={{ marginTop: 12 }}>
          {openTickets.map((ticket) => (
            <div key={ticket.id} className={`item-card task-card accent-${ticket.priority.toLowerCase()}`}>
              <button className="task-open" type="button" onClick={() => showTicket(ticket.id)}>
                <div className="task-title-row">
                  <span className={`badge ${ticket.priority.toLowerCase()}`}>{ticket.priority}</span>
                  <h3>{ticket.title}</h3>
                </div>
                <p className="muted">
                  {ticket.from} · {ticket.status === 'picked' ? `picked up by ${ticket.assignee}` : 'open'} · {formatStamp(ticket.createdAt)}
                </p>
                {ticket.bounty ? <span className="bounty-pill">{ticket.bounty} pt bounty</span> : null}
                <p style={{ marginTop: 6 }}>{ticket.details}</p>
                <WorkDatePills item={ticket} today={today} />
                {ticket.helpers?.length ? <p className="muted">Helpers: {ticket.helpers.join(', ')}</p> : null}
                {ticket.delegatedBy ? <span className="delegated-pill">Delegated by {ticket.delegatedBy}</span> : null}
              </button>
              <NotePreview notes={notesOf(ticket)} onOpen={() => showTicket(ticket.id)} />
              <KnowledgeChips
                ids={ticket.knowledgeIds}
                returnTab="help"
                returnSubTab="open"
                link={{
                  kind: 'help',
                  id: ticket.id,
                  title: ticket.title,
                  description: ticket.details,
                  category: ticket.category,
                }}
              />
              <div className="pill-row" style={{ marginTop: 10 }}>
                <button className="btn secondary" type="button" onClick={() => showTicket(ticket.id)}>
                  Open ticket
                </button>
                <button className="btn secondary" type="button" onClick={() => openEdit(ticket)}>
                  Edit dates
                </button>
                {can('canDelegateWork') ? (
                  <button className="btn secondary" type="button" onClick={() => setDelegateId(ticket.id)}>
                    Delegate
                    {delegateOverride ? <span className="demo-override"> Demo Override</span> : null}
                  </button>
                ) : null}
                {ticket.status === 'open' ? (
                  <button className="btn" type="button" onClick={() => pickupHelpTicket(ticket.id)}>
                    Pick up
                  </button>
                ) : null}
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    markHelpSolved(ticket.id)
                    setSubTab('help', 'docs')
                  }}
                >
                  Mark Solved
                </button>
              </div>
            </div>
          ))}
          {!openTickets.length ? (
            <p className="empty">
              <BunnyCharm kind="bunny" />
              No open help tickets.
            </p>
          ) : null}
        </div>
      ) : null}

      {sub === 'docs' ? (
        <div className="stack" style={{ marginTop: 12 }}>
          {docsTickets.map((ticket) => (
            <div key={ticket.id} className={`item-card task-card accent-${ticket.priority.toLowerCase()}`}>
              <div className="task-title-row">
                <span className={`badge ${ticket.priority.toLowerCase()}`}>{ticket.priority}</span>
                <h3>{ticket.title}</h3>
              </div>
              <p className="muted">
                Solved by {ticket.solvedBy ?? ticket.assignee ?? ticket.from}
                {ticket.solvedAt ? ` · ${formatStamp(ticket.solvedAt)}` : ''}
              </p>
              {ticket.bounty ? <span className="bounty-pill">{ticket.bounty} pt bounty</span> : null}
              <p style={{ marginTop: 6 }}>{ticket.details}</p>
              <KnowledgeChips
                ids={ticket.knowledgeIds}
                returnTab="help"
                returnSubTab="docs"
                link={{
                  kind: 'help',
                  id: ticket.id,
                  title: ticket.title,
                  description: ticket.details,
                  category: ticket.category,
                }}
              />
              <div className="pill-row" style={{ marginTop: 10 }}>
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    setDocId(ticket.id)
                    setDocQuery('')
                    setDocKnowledgeId(ticket.knowledgeIds[ticket.knowledgeIds.length - 1] ?? '')
                    setDocNotes('')
                  }}
                >
                  Document this ticket
                </button>
              </div>
            </div>
          ))}
          {!docsTickets.length ? (
            <p className="empty">
              <BunnyCharm kind="boba" />
              No solved tickets need documentation.
            </p>
          ) : null}
        </div>
      ) : null}

      {sub === 'completed' ? (
        <div className="stack" style={{ marginTop: 12 }}>
          {completed.map((entry) => (
            <div key={entry.id} className="item-card">
              <h3>{entry.title}</h3>
              <p className="muted">
                {entry.from} · resolved by {entry.resolvedBy} · {formatStamp(entry.resolvedAt)}
              </p>
              <p style={{ marginTop: 6 }}>{entry.resolution}</p>
              {entry.knowledgeId ? (
                <button
                  className="knowledge-chip"
                  type="button"
                  onClick={() => openKnowledgePage(entry.knowledgeId!, { returnTab: 'help', returnSubTab: 'completed' })}
                >
                  {pages.find((page) => page.id === entry.knowledgeId)?.title ?? 'Knowledge page'}
                </button>
              ) : null}
            </div>
          ))}
          {!completed.length ? (
            <p className="empty">
              <BunnyCharm kind="kitty" />
              No completed help tickets yet.
            </p>
          ) : null}
        </div>
      ) : null}

      {openTicket ? (
        <Modal
          title={openTicket.title}
          onClose={() => {
            setOpenId(null)
            setFocusNote(false)
          }}
          wide
        >
          <p>{openTicket.details}</p>
          <WorkDatePills item={openTicket} today={today} />
          <KnowledgeChips
            ids={openTicket.knowledgeIds}
            returnTab="help"
            returnSubTab="open"
            link={{
              kind: 'help',
              id: openTicket.id,
              title: openTicket.title,
              description: openTicket.details,
              category: openTicket.category,
            }}
          />
          <div className="stack" style={{ marginTop: 10 }}>
            {openTicket.replies.map((entry) => (
              <div key={entry.id} className="item-card">
                <p>{entry.body}</p>
                <p className="muted">
                  {entry.author} · {formatStamp(entry.createdAt)}
                  {entry.knowledgeId ? ` · ${pages.find((page) => page.id === entry.knowledgeId)?.title ?? 'Knowledge page'}` : ''}
                </p>
              </div>
            ))}
          </div>
          <div className="field" style={{ marginTop: 10 }}>
            <label htmlFor="help-reply">Reply</label>
            <textarea id="help-reply" rows={3} value={reply} onChange={(event) => setReply(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="help-suggest">Suggest Knowledge Page</label>
            <select id="help-suggest" value={suggestId} onChange={(event) => setSuggestId(event.target.value)}>
              <option value="">Choose a page</option>
              {pages.map((page) => (
                <option key={page.id} value={page.id}>
                  {page.title}
                </option>
              ))}
            </select>
          </div>
          <div className="pill-row">
            <button
              className="btn"
              type="button"
              onClick={() => {
                replyHelpTicket(openTicket.id, reply)
                setReply('')
              }}
            >
              Post reply
            </button>
            <button
              className="btn secondary"
              type="button"
              onClick={() => {
                if (!suggestId) return
                replyHelpTicket(openTicket.id, '', suggestId)
                setSuggestId('')
              }}
            >
              Suggest Knowledge Page
            </button>
            <button className="btn secondary" type="button" onClick={() => openEdit(openTicket)}>
              Edit dates
            </button>
            {can('canDelegateWork') ? (
              <button className="btn secondary" type="button" onClick={() => setDelegateId(openTicket.id)}>
                Delegate
                {delegateOverride ? <span className="demo-override"> Demo Override</span> : null}
              </button>
            ) : null}
          </div>
          {openTicket.delegatedBy ? <p className="muted">Delegated by {openTicket.delegatedBy}</p> : null}
          {openTicket.helpers?.length ? <p className="muted">Helpers: {openTicket.helpers.join(', ')}</p> : null}
          <div style={{ marginTop: 16 }}>
            <NotesPanel
              notes={notesOf(openTicket)}
              family={family}
              focusComposer={focusNote}
              onSubmit={(body) => addWorkNote('help', openTicket.id, body)}
            />
          </div>
        </Modal>
      ) : null}

      {delegating ? (
        <DelegateModal
          title={delegating.title}
          people={people}
          demoOverride={delegateOverride}
          onClose={() => setDelegateId(null)}
          onSubmit={(names, note) => {
            delegateWork('help', delegating.id, names, note)
            setDelegateId(null)
          }}
        />
      ) : null}

      {editing ? (
        <Modal title="Edit ticket dates" onClose={() => setEditId(null)}>
          <DateFields prefix="help-edit" draft={editDraft} onChange={setEditDraft} />
          <div className="pill-row" style={{ marginTop: 12 }}>
            <button
              className="btn"
              type="button"
              onClick={() => {
                updateHelpTicket(editing.id, editDraft)
                setEditId(null)
              }}
            >
              Save dates
            </button>
            <button className="btn secondary" type="button" onClick={() => setEditId(null)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}

      {docTicket ? (
        <Modal title="Document this ticket" onClose={() => setDocId(null)} wide>
          <p className="muted">Link an existing guide or create a new Knowledge page, then add resolution notes to complete the ticket.</p>
          <div className="pill-row" style={{ marginTop: 10 }}>
            <button className="btn secondary" type="button" onClick={() => startKnowledgeFromHelp(docTicket.id)}>
              Create New Knowledge Page from This Ticket
            </button>
          </div>
          <div className="field" style={{ marginTop: 10 }}>
            <label htmlFor="doc-search">Link Existing Knowledge Page</label>
            <input
              id="doc-search"
              value={docQuery}
              onChange={(event) => setDocQuery(event.target.value)}
              placeholder="Search guides"
            />
          </div>
          <div className="stack">
            {filteredPages.map((page) => (
              <button
                key={page.id}
                className="storage-pill"
                type="button"
                aria-pressed={docKnowledgeId === page.id}
                onClick={() => setDocKnowledgeId(page.id)}
              >
                {page.title}
              </button>
            ))}
          </div>
          <div className="field" style={{ marginTop: 10 }}>
            <label htmlFor="doc-notes">Resolution Notes</label>
            <textarea id="doc-notes" rows={4} value={docNotes} onChange={(event) => setDocNotes(event.target.value)} />
          </div>
          <div className="pill-row">
            <button
              className="btn"
              type="button"
              onClick={() => {
                if (!docKnowledgeId || !docNotes.trim()) return
                resolveHelpTicket(docTicket.id, docKnowledgeId, docNotes.trim())
                setDocId(null)
                setSubTab('help', 'completed')
              }}
            >
              Confirm documentation
            </button>
            <button className="btn secondary" type="button" onClick={() => setDocId(null)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}
    </section>
  )
}
