import { useMemo, useState } from 'react'
import { pageSearchText, rankKnowledgePages } from '../lib/knowledge'
import { useApp } from '../state/context'
import type { KnowledgeLinkKind, MainTabId } from '../types'
import { BunnyCharm } from './BunnyMarks'
import { Modal } from './Modal'

export function KnowledgeChips({
  ids,
  returnTab,
  returnSubTab,
  link,
}: {
  ids?: string[]
  returnTab: MainTabId
  returnSubTab?: string
  link?: {
    kind: KnowledgeLinkKind
    id: string
    title: string
    description: string
    category: string
    keywords?: string[]
  }
}) {
  const { state, persona, openKnowledgePage, setKnowledgeLinks } = useApp()
  const workspace = persona?.workspace ?? 'team'
  const pages = state.workspaceData.knowledgePages.filter((page) => page.workspace === workspace)
  const attached = (ids ?? [])
    .map((id) => pages.find((page) => page.id === id))
    .filter((page): page is NonNullable<typeof page> => Boolean(page))
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selected = ids ?? []

  const suggestions = useMemo(() => {
    if (!link) return []
    return rankKnowledgePages(pages, link.title, link.description, link.category, link.keywords ?? [])
  }, [link, pages])

  const visible = pages.filter((page) => !query.trim() || pageSearchText(page).includes(query.trim().toLowerCase()))

  if (!link && !attached.length) return null

  function toggle(pageId: string) {
    if (!link) return
    const next = selected.includes(pageId) ? selected.filter((id) => id !== pageId) : [...selected, pageId]
    setKnowledgeLinks(link.kind, link.id, next)
  }

  return (
    <div className="knowledge-strip">
      <span className="knowledge-strip-label">Knowledge Guides:</span>
      {attached.map((page) => (
        <button
          key={page.id}
          className="knowledge-chip"
          type="button"
          onClick={() => openKnowledgePage(page.id, { returnTab, returnSubTab })}
        >
          <span aria-hidden="true">📘</span> {page.title}
        </button>
      ))}
      {!attached.length ? <span className="muted">None linked yet</span> : null}
      {link ? (
        <button
          className="btn secondary compact"
          type="button"
          onClick={() => {
            setQuery('')
            setOpen(true)
          }}
        >
          + Link Guide
        </button>
      ) : null}
      {open && link ? (
        <Modal title="Link Knowledge Guides" onClose={() => setOpen(false)} wide>
          {suggestions.length ? (
            <div className="item-card">
              <h3>Suggested for this task</h3>
              <div className="stack" style={{ marginTop: 8 }}>
                {suggestions.map((page) => (
                  <button
                    key={page.id}
                    className="storage-pill"
                    type="button"
                    aria-pressed={selected.includes(page.id)}
                    onClick={() => toggle(page.id)}
                  >
                    {selected.includes(page.id) ? '✓ ' : ''}
                    {page.title}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="muted">No close matches yet. Search the library below.</p>
          )}
          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor={`guide-search-${link.id}`}>Search Knowledge Library</label>
            <input
              id={`guide-search-${link.id}`}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search guides"
            />
          </div>
          <div className="stack guide-pick-list">
            {visible.map((page) => (
              <label key={page.id} className="choice-row">
                <input type="checkbox" checked={selected.includes(page.id)} onChange={() => toggle(page.id)} />
                <span>
                  {page.title}
                  <span className="muted"> · {page.category}</span>
                </span>
              </label>
            ))}
            {!visible.length ? (
              <p className="empty">
                <BunnyCharm kind="boba" />
                No guides match this search.
              </p>
            ) : null}
          </div>
          <div className="pill-row" style={{ marginTop: 12 }}>
            <button className="btn" type="button" onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  )
}
