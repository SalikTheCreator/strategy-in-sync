import { useMemo, useState } from 'react'
import { Modal } from '../components/Modal'
import { similarKnowledge } from '../lib/checklistSync'
import { formatStamp } from '../lib/time'
import { useApp } from '../state/context'
import type { KnowledgeDraft, KnowledgePage as KnowledgePageType } from '../types'

const TEAM_CATEGORIES = ['Playbooks', 'How-Tos', 'Contacts']
const FAMILY_CATEGORIES = ['Playbooks', 'How-Tos', 'Contacts']

function emptyDraft(family: boolean): KnowledgeDraft {
  return { title: '', summary: '', body: '', category: family ? 'Playbooks' : 'Playbooks', note: '' }
}

export function KnowledgePage() {
  const { state, persona, createKnowledgePage, updateKnowledgePage, rollbackKnowledgePage, markKnowledgeReviewed } = useApp()
  const family = persona?.workspace === 'family'
  const workspace = persona?.workspace ?? 'team'
  const viewer = persona?.name ?? state.session?.displayName ?? ''
  const categories = family ? FAMILY_CATEGORIES : TEAM_CATEGORIES
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [editor, setEditor] = useState<{ mode: 'create' | 'edit'; page?: KnowledgePageType } | null>(null)
  const [draft, setDraft] = useState<KnowledgeDraft>(emptyDraft(family))
  const [detailId, setDetailId] = useState<string | null>(null)

  const pages = useMemo(() => {
    return state.workspaceData.knowledgePages
      .filter((page) => page.workspace === workspace)
      .filter((page) => (category === 'all' ? true : page.category === category))
      .filter((page) => {
        const hay = `${page.title} ${page.summary} ${page.body} ${page.category}`.toLowerCase()
        return !query || hay.includes(query.toLowerCase())
      })
  }, [category, query, state.workspaceData.knowledgePages, workspace])

  const detail = state.workspaceData.knowledgePages.find((page) => page.id === detailId) ?? null
  const similar = editor ? similarKnowledge(state.workspaceData.knowledgePages.filter((page) => page.workspace === workspace), draft.title, editor.page?.id) : undefined

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Knowledge Library</h2>
          <p>{family ? 'Household guides anyone can search, edit, and roll back.' : 'Northstar Ops guides anyone can search, edit, and roll back.'}</p>
        </div>
        <button
          className="btn"
          type="button"
          onClick={() => {
            setDraft(emptyDraft(family))
            setEditor({ mode: 'create' })
          }}
        >
          + New Knowledge Page
        </button>
      </div>

      <div className="filter-bar">
        <input className="search-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search knowledge" aria-label="Search knowledge" />
        <select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by category">
          <option value="all">All categories</option>
          {categories.map((entry) => (
            <option key={entry} value={entry}>
              {entry}
            </option>
          ))}
        </select>
      </div>

      <div className="stack">
        {pages.map((page) => {
          const authorNotice = page.author === viewer && page.updatedBy !== page.author && page.reviewedVersion < page.version
          return (
            <div key={page.id} className="item-card">
              <div className="row-between">
                <button className="task-open" type="button" onClick={() => setDetailId(page.id)}>
                  <h3>{page.title}</h3>
                  <p className="muted">
                    {page.category} · v{page.version} · {page.author}
                  </p>
                  <p>{page.summary}</p>
                </button>
              </div>
              {authorNotice ? (
                <div className="quiet-notice with-action">
                  <span>Updated since you wrote it</span>
                  <button className="btn secondary compact" type="button" onClick={() => markKnowledgeReviewed(page.id)}>
                    Mark reviewed
                  </button>
                </div>
              ) : null}
            </div>
          )
        })}
        {!pages.length ? <p className="empty">No knowledge pages match this search.</p> : null}
      </div>

      {editor ? (
        <Modal title={editor.mode === 'edit' ? 'Edit Knowledge page' : 'New Knowledge Page'} onClose={() => setEditor(null)} wide>
          {similar ? (
            <p className="quiet-notice">
              A similar page already exists: <strong>{similar.title}</strong>. Consider editing that page instead of creating a duplicate.
            </p>
          ) : null}
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault()
              if (!draft.title.trim() || !draft.body.trim()) return
              if (editor.mode === 'edit' && editor.page) updateKnowledgePage(editor.page.id, draft)
              else createKnowledgePage(draft)
              setEditor(null)
            }}
          >
            <div className="field">
              <label htmlFor="know-title">Title</label>
              <input id="know-title" value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} />
            </div>
            <div className="field">
              <label htmlFor="know-category">Category</label>
              <select id="know-category" value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}>
                {categories.map((entry) => (
                  <option key={entry} value={entry}>
                    {entry}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="know-summary">Summary</label>
              <input id="know-summary" value={draft.summary} onChange={(event) => setDraft((current) => ({ ...current, summary: event.target.value }))} />
            </div>
            <div className="field">
              <label htmlFor="know-body">Page</label>
              <textarea id="know-body" rows={6} value={draft.body} onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))} />
            </div>
            <div className="field">
              <label htmlFor="know-note">Optional edit summary</label>
              <input id="know-note" value={draft.note} onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))} />
            </div>
            <div className="pill-row">
              <button className="btn" type="submit">
                {editor.mode === 'edit' ? 'Save version' : 'Create page'}
              </button>
              <button className="btn secondary" type="button" onClick={() => setEditor(null)}>
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {detail ? (
        <Modal title={detail.title} onClose={() => setDetailId(null)} wide>
          <p className="muted">
            {detail.category} · v{detail.version} · updated by {detail.updatedBy} · {formatStamp(detail.updatedAt)}
          </p>
          {detail.author === viewer && detail.updatedBy !== detail.author && detail.reviewedVersion < detail.version ? (
            <div className="quiet-notice with-action">
              <span>Updated since you wrote it</span>
              <button className="btn secondary compact" type="button" onClick={() => markKnowledgeReviewed(detail.id)}>
                Mark reviewed
              </button>
            </div>
          ) : null}
          <p style={{ marginTop: 10 }}>{detail.body}</p>
          <div className="pill-row" style={{ marginTop: 12 }}>
            <button
              className="btn secondary"
              type="button"
              onClick={() => {
                setDraft({
                  title: detail.title,
                  summary: detail.summary,
                  body: detail.body,
                  category: detail.category,
                  note: '',
                })
                setEditor({ mode: 'edit', page: detail })
                setDetailId(null)
              }}
            >
              Edit
            </button>
          </div>
          <h3 style={{ marginTop: 16 }}>Version History</h3>
          <div className="stack" style={{ marginTop: 8 }}>
            {[...detail.versions].reverse().map((version) => (
              <div key={version.version} className="item-card">
                <p>
                  v{version.version} · {version.author} · {formatStamp(version.at)}
                </p>
                <p className="muted">{version.note}</p>
                {version.version !== detail.version ? (
                  <button className="btn secondary compact" type="button" onClick={() => rollbackKnowledgePage(detail.id, version.version)}>
                    Rollback to this version
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </Modal>
      ) : null}
    </section>
  )
}
