import { useMemo, useState } from 'react'
import { Modal } from '../components/Modal'
import { PointsCard } from '../components/PointsCard'
import { CHECKLIST_CATEGORIES, FAMILY_CHECKLIST_CATEGORIES, PRIORITIES } from '../data'
import { similarKnowledge } from '../lib/checklistSync'
import { formatStamp } from '../lib/time'
import { useApp } from '../state/context'
import type { Category, HelpDraft, Priority } from '../types'

export function HelpPage() {
  const {
    state,
    persona,
    postHelpTicket,
    replyHelpTicket,
    pickupHelpTicket,
    resolveHelpTicket,
    createKnowledgePage,
    setSubTab,
  } = useApp()
  const family = persona?.workspace === 'family'
  const workspace = persona?.workspace ?? 'team'
  const sub = state.subTabs.help ?? 'open'
  const categories = family ? FAMILY_CHECKLIST_CATEGORIES : CHECKLIST_CATEGORIES
  const pages = state.workspaceData.knowledgePages.filter((page) => page.workspace === workspace)
  const [draft, setDraft] = useState<HelpDraft>({
    title: '',
    details: '',
    priority: 'P3',
    category: family ? 'Home' : 'Admin',
  })
  const [openId, setOpenId] = useState<string | null>(null)
  const [reply, setReply] = useState('')
  const [suggestId, setSuggestId] = useState('')
  const [solveId, setSolveId] = useState<string | null>(null)
  const [solveMode, setSolveMode] = useState<'link' | 'create'>('link')
  const [solveKnowledgeId, setSolveKnowledgeId] = useState('')
  const [solveTitle, setSolveTitle] = useState('')
  const [solveBody, setSolveBody] = useState('')

  const tickets = useMemo(() => {
    return state.workspaceData.helpTickets.filter((ticket) => ticket.workspace === workspace && ticket.status !== 'resolved')
  }, [state.workspaceData.helpTickets, workspace])
  const openTicket = tickets.find((ticket) => ticket.id === openId) ?? null
  const solveTicket = tickets.find((ticket) => ticket.id === solveId) ?? null
  const similar = solveMode === 'create' ? similarKnowledge(pages, solveTitle) : undefined

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>{sub === 'ask' ? 'Ask for Help' : 'Open Tickets'}</h2>
          <p>Ask a teammate, attach a guide, and close a ticket only after a Knowledge page is linked or created.</p>
        </div>
      </div>

      <PointsCard />

      {sub === 'ask' ? (
        <form
          className="form-grid"
          style={{ marginTop: 12 }}
          onSubmit={(event) => {
            event.preventDefault()
            if (!draft.title.trim()) return
            postHelpTicket(draft)
            setDraft({ ...draft, title: '', details: '' })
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
          <button className="btn" type="submit">
            + Ask for Help
          </button>
        </form>
      ) : (
        <div className="stack" style={{ marginTop: 12 }}>
          {tickets.map((ticket) => (
            <div key={ticket.id} className={`item-card task-card accent-${ticket.priority.toLowerCase()}`}>
              <div className="task-title-row">
                <span className={`badge ${ticket.priority.toLowerCase()}`}>{ticket.priority}</span>
                <h3>{ticket.title}</h3>
              </div>
              <p className="muted">
                {ticket.from} · {ticket.status === 'picked' ? `picked up by ${ticket.assignee}` : 'open'} · {formatStamp(ticket.createdAt)}
              </p>
              <p style={{ marginTop: 6 }}>{ticket.details}</p>
              {ticket.history?.length ? <p className="muted">{ticket.history.at(-1)?.summary}</p> : null}
              <div className="pill-row" style={{ marginTop: 8 }}>
                {ticket.knowledgeIds.map((id) => {
                  const page = pages.find((entry) => entry.id === id)
                  if (!page) return null
                  return (
                    <span key={id} className="knowledge-chip">
                      {page.title}
                    </span>
                  )
                })}
              </div>
              <div className="pill-row" style={{ marginTop: 10 }}>
                <button className="btn secondary" type="button" onClick={() => setOpenId(ticket.id)}>
                  Open ticket
                </button>
                {ticket.status === 'open' ? (
                  <button className="btn" type="button" onClick={() => pickupHelpTicket(ticket.id)}>
                    Pick up
                  </button>
                ) : null}
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    setSolveId(ticket.id)
                    setSolveMode('link')
                    setSolveKnowledgeId(ticket.knowledgeIds[0] ?? pages[0]?.id ?? '')
                    setSolveTitle(ticket.title)
                    setSolveBody('')
                  }}
                >
                  Mark Solved
                </button>
              </div>
            </div>
          ))}
          {!tickets.length ? <p className="empty">No open help tickets.</p> : null}
        </div>
      )}

      {openTicket ? (
        <Modal title={openTicket.title} onClose={() => setOpenId(null)} wide>
          <p>{openTicket.details}</p>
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
          </div>
        </Modal>
      ) : null}

      {solveTicket ? (
        <Modal title="Make or Link a Knowledge Page" onClose={() => setSolveId(null)}>
          <p className="muted">Mark Solved stays blocked until a Knowledge page is linked or created from the solution.</p>
          <div className="pill-row">
            <button className="storage-pill" type="button" aria-pressed={solveMode === 'link'} onClick={() => setSolveMode('link')}>
              Link existing page
            </button>
            <button className="storage-pill" type="button" aria-pressed={solveMode === 'create'} onClick={() => setSolveMode('create')}>
              Create new page
            </button>
          </div>
          {similar ? <p className="quiet-notice">A similar page already exists: {similar.title}. You can link that page instead.</p> : null}
          {solveMode === 'link' ? (
            <div className="field" style={{ marginTop: 10 }}>
              <label htmlFor="solve-knowledge">Knowledge page</label>
              <select id="solve-knowledge" value={solveKnowledgeId} onChange={(event) => setSolveKnowledgeId(event.target.value)}>
                {pages.map((page) => (
                  <option key={page.id} value={page.id}>
                    {page.title}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <div className="field" style={{ marginTop: 10 }}>
                <label htmlFor="solve-title">New page title</label>
                <input id="solve-title" value={solveTitle} onChange={(event) => setSolveTitle(event.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="solve-body">Solution</label>
                <textarea id="solve-body" rows={4} value={solveBody} onChange={(event) => setSolveBody(event.target.value)} />
              </div>
            </>
          )}
          <div className="pill-row">
            <button
              className="btn"
              type="button"
              onClick={() => {
                const knowledgeId =
                  solveMode === 'create'
                    ? createKnowledgePage({
                        title: solveTitle.trim() || solveTicket.title,
                        summary: solveBody.trim() || solveTicket.title,
                        body: solveBody.trim() || solveTicket.details,
                        category: 'How-Tos',
                        note: 'Created while closing a help ticket',
                      })
                    : solveKnowledgeId
                if (!knowledgeId) return
                resolveHelpTicket(solveTicket.id, knowledgeId, solveBody.trim() || 'Linked a Knowledge page.')
                setSolveId(null)
              }}
            >
              Close ticket
            </button>
            <button className="btn secondary" type="button" onClick={() => setSolveId(null)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}
    </section>
  )
}
