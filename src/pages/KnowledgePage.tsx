import { useEffect, useMemo, useRef, useState } from 'react'
import { BunnyCharm, BunnyCharmRow } from '../components/BunnyMarks'
import { ImagePreviewCard } from '../components/ImagePreviewCard'
import { Modal } from '../components/Modal'
import {
  blockPlainText,
  blocksToBody,
  defaultKnowledgeCategories,
  diffKnowledgeVersions,
  draftFromPage,
  emptyKnowledgeDraft,
  KNOWLEDGE_TEMPLATES,
  knowledgeBlockLabel,
  newKnowledgeBlock,
  pageSearchText,
  STARTER_PARAGRAPH_PLACEHOLDER,
  starterKnowledgeBlocks,
  suggestKnowledgePages,
  tocFromBlocks,
} from '../lib/knowledge'
import { compressedImageFromFile, imageFilesFromTransfer } from '../lib/imagePaste'
import { formatStamp } from '../lib/time'
import { useApp } from '../state/context'
import type { KnowledgeBlock, KnowledgeDraft, KnowledgeVersion } from '../types'

function KeywordEditor({
  keywords,
  onChange,
}: {
  keywords: string[]
  onChange: (keywords: string[]) => void
}) {
  const [value, setValue] = useState('')
  return (
    <div className="field">
      <label htmlFor="know-keywords">Keywords</label>
      <div className="pill-row">
        {keywords.map((keyword) => (
          <button
            key={keyword}
            className="storage-pill"
            type="button"
            onClick={() => onChange(keywords.filter((entry) => entry !== keyword))}
          >
            {keyword} ×
          </button>
        ))}
      </div>
      <input
        id="know-keywords"
        value={value}
        placeholder="Add a keyword and press Enter"
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          const next = value.trim().toLowerCase().replace(/\s+/g, '-')
          if (!next || keywords.includes(next)) return
          onChange([...keywords, next])
          setValue('')
        }}
      />
    </div>
  )
}

function backLabel(returnTab?: string) {
  if (returnTab === 'active-work') return '← Back to Active Work'
  if (returnTab === 'help') return '← Back to Ask for Help'
  if (returnTab === 'overflow') return '← Back to Overflow'
  if (returnTab === 'checklists') return '← Back to Checklists'
  if (returnTab === 'archive') return '← Back to Archive'
  return '← Back to Knowledge Library'
}

function AutoTextarea({
  id,
  className,
  value,
  placeholder,
  onChange,
}: {
  id?: string
  className?: string
  value: string
  placeholder?: string
  onChange: (value: string) => void
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [value])
  return (
    <textarea
      ref={ref}
      id={id}
      className={className}
      rows={1}
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

function BlockView({ block }: { block: KnowledgeBlock }) {
  if (block.type === 'h1') return <h2 id={block.id} className="knowledge-h1">{block.text}</h2>
  if (block.type === 'h2') return <h3 id={block.id}>{block.text}</h3>
  if (block.type === 'h3') return <h4 id={block.id}>{block.text}</h4>
  if (block.type === 'callout') return <aside className="knowledge-callout">{block.text}</aside>
  if (block.type === 'bullets') {
    return (
      <ul>
        {(block.items ?? []).map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    )
  }
  if (block.type === 'steps') {
    return (
      <ol>
        {(block.items ?? []).map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ol>
    )
  }
  if (block.type === 'image') {
    return (
      <figure className="knowledge-figure">
        {block.src ? <img src={block.src} alt={block.caption || block.text || 'Knowledge screenshot'} /> : null}
        {block.caption ? <figcaption>{block.caption}</figcaption> : null}
      </figure>
    )
  }
  return <p>{block.text}</p>
}

function DiffBlock({ block }: { block: KnowledgeBlock }) {
  return <p>{blockPlainText(block) || 'Empty block'}</p>
}

function TocNav({ blocks }: { blocks: KnowledgeBlock[] }) {
  const toc = tocFromBlocks(blocks)
  const [open, setOpen] = useState(false)
  return (
    <nav className={`knowledge-toc${open ? ' open' : ''}`} aria-label="Table of Contents">
      <p className="leader-rank">Table of Contents</p>
      <button
        className="knowledge-toc-toggle"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        Table of Contents ({toc.length} sections) {open ? '▴' : '▾'}
      </button>
      <div className="knowledge-toc-list">
        {toc.map((entry) => (
          <button
            key={entry.id}
            className={`toc-link level-${entry.level}`}
            type="button"
            onClick={() => {
              setOpen(false)
              window.requestAnimationFrame(() => {
                window.requestAnimationFrame(() => {
                  document.getElementById(entry.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                })
              })
            }}
          >
            {entry.text}
          </button>
        ))}
        {!toc.length ? <p className="muted">Headings appear here as you add them.</p> : null}
      </div>
    </nav>
  )
}

export function KnowledgePage() {
  const {
    state,
    persona,
    knowledgeSession,
    knowledgePrefill,
    can,
    createKnowledgePage,
    updateKnowledgePage,
    rollbackKnowledgePage,
    markKnowledgeReviewed,
    archiveKnowledgePage,
    openKnowledgePage,
    closeKnowledgePage,
    startKnowledgeFromHelp,
    copyKnowledgeLink,
    addKnowledgeCategory,
    attachKnowledgeToTask,
    showToast,
    workspaceLabel,
  } = useApp()
  const family = persona?.workspace === 'family'
  const workspace = persona?.workspace ?? 'team'
  const viewer = persona?.name ?? state.session?.displayName ?? ''
  const categories = useMemo(() => {
    const storedCategories = state.workspaceData.knowledgeCategories
      .filter((entry) => entry.workspace === workspace)
      .map((entry) => entry.name)
    return storedCategories.length ? storedCategories : defaultKnowledgeCategories(workspace)
  }, [state.workspaceData.knowledgeCategories, workspace])
  const workspacePages = state.workspaceData.knowledgePages.filter((page) => page.workspace === workspace)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [keyword, setKeyword] = useState('all')
  const [newCategory, setNewCategory] = useState('')
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyVersion, setHistoryVersion] = useState(1)
  const [attachTaskId, setAttachTaskId] = useState('')
  const [imageError, setImageError] = useState('')
  const [templatesOpen, setTemplatesOpen] = useState(false)
  const [manageOpen, setManageOpen] = useState(false)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [draft, setDraft] = useState<KnowledgeDraft>(emptyKnowledgeDraft(categories[0] ?? 'Playbooks'))
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null)
  const [pendingCaptionId, setPendingCaptionId] = useState<string | null>(null)
  const [dropActive, setDropActive] = useState(false)
  const draftRef = useRef(draft)
  const focusedBlockRef = useRef<string | null>(null)

  const page = knowledgeSession?.pageId
    ? workspacePages.find((entry) => entry.id === knowledgeSession.pageId) ?? null
    : null
  const creating = knowledgeSession?.mode === 'create'
  const editing = knowledgeSession?.mode === 'edit'
  const keywords = [...new Set(workspacePages.flatMap((entry) => entry.keywords ?? []))].sort()
  const tasks = state.workspaceData.tasks.filter((task) => task.workspace === workspace && task.status !== 'done')

  useEffect(() => {
    if (knowledgeSession?.mode === 'create') {
      setDraft(knowledgePrefill ?? emptyKnowledgeDraft(categories[0] ?? 'Playbooks'))
      return
    }
    if (knowledgeSession?.mode === 'edit' && knowledgeSession.pageId) {
      const current = workspacePages.find((entry) => entry.id === knowledgeSession.pageId)
      if (current) setDraft(draftFromPage(current))
    }
  }, [knowledgePrefill, knowledgeSession?.mode, knowledgeSession?.pageId])

  useEffect(() => {
    draftRef.current = draft
  }, [draft])

  useEffect(() => {
    focusedBlockRef.current = focusedBlockId
  }, [focusedBlockId])

  useEffect(() => {
    if (page) setHistoryVersion(page.version)
  }, [page?.id, page?.version])

  useEffect(() => {
    if (!pendingCaptionId) return
    const field = document.getElementById(`img-caption-${pendingCaptionId}`)
    field?.focus()
    setPendingCaptionId(null)
  }, [pendingCaptionId, draft.blocks])

  useEffect(() => {
    if (!(editing && page)) return
    function onPaste(event: ClipboardEvent) {
      const file = imageFilesFromTransfer(event.clipboardData)[0]
      if (!file) return
      event.preventDefault()
      void placeScreenshotFile(file, null, true)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [editing, page?.id])

  const pages = useMemo(() => {
    return workspacePages
      .filter((entry) => (category === 'all' ? true : entry.category === category))
      .filter((entry) => (keyword === 'all' ? true : (entry.keywords ?? []).includes(keyword)))
      .filter((entry) => !query || pageSearchText(entry).includes(query.toLowerCase()))
  }, [category, keyword, query, workspacePages])

  const suggestions = creating
    ? suggestKnowledgePages(workspacePages, draft.title, `${draft.summary} ${draft.keywords.join(' ')}`, draft.keywords, page?.id)
    : []

  function updateBlock(id: string, patch: Partial<KnowledgeBlock>) {
    setDraft((current) => ({
      ...current,
      blocks: current.blocks.map((block) => (block.id === id ? { ...block, ...patch } : block)),
    }))
  }

  function applyScreenshot(src: string, targetBlockId: string | null, announce: boolean) {
    const current = draftRef.current
    const targeted = targetBlockId ? current.blocks.find((block) => block.id === targetBlockId) : null
    const focused = focusedBlockRef.current ? current.blocks.find((block) => block.id === focusedBlockRef.current) : null
    const fill = targeted?.type === 'image' ? targeted : focused?.type === 'image' && !focused.src ? focused : null
    if (fill) {
      setDraft((draftState) => ({
        ...draftState,
        blocks: draftState.blocks.map((block) => (block.id === fill.id ? { ...block, src } : block)),
      }))
      setFocusedBlockId(fill.id)
      setPendingCaptionId(fill.id)
    } else {
      const block = { ...newKnowledgeBlock('image'), src }
      setDraft((draftState) => {
        const index = focusedBlockRef.current ? draftState.blocks.findIndex((entry) => entry.id === focusedBlockRef.current) : -1
        const blocks = [...draftState.blocks]
        if (index >= 0) blocks.splice(index + 1, 0, block)
        else blocks.push(block)
        return { ...draftState, blocks }
      })
      setFocusedBlockId(block.id)
      setPendingCaptionId(block.id)
    }
    setImageError('')
    if (announce) showToast('Screenshot pasted')
  }

  async function placeScreenshotFile(file: File, targetBlockId: string | null, announce = false) {
    try {
      const src = await compressedImageFromFile(file)
      applyScreenshot(src, targetBlockId, announce)
    } catch (error) {
      setImageError(error instanceof Error ? error.message : 'Could not add that screenshot.')
    }
  }

  function moveBlock(id: string, direction: -1 | 1) {
    setDraft((current) => {
      const index = current.blocks.findIndex((block) => block.id === id)
      const next = index + direction
      if (index < 0 || next < 0 || next >= current.blocks.length) return current
      const blocks = [...current.blocks]
      const [moved] = blocks.splice(index, 1)
      blocks.splice(next, 0, moved)
      return { ...current, blocks }
    })
  }

  function createPage() {
    if (!draft.title.trim()) return
    const hasWrittenBlocks = draft.blocks.some((block) => block.text.trim() || (block.items ?? []).some((item) => item.trim()) || block.src)
    const blocks = hasWrittenBlocks ? draft.blocks : starterKnowledgeBlocks()
    const id = createKnowledgePage({
      ...draft,
      blocks,
      body: blocksToBody(blocks),
      note: 'Created page',
    })
    openKnowledgePage(id, {
      mode: 'edit',
      helpTicketId: knowledgeSession?.helpTicketId,
      returnTab: knowledgeSession?.returnTab,
      returnSubTab: knowledgeSession?.returnSubTab,
    })
  }

  function saveDraft() {
    if (!draft.title.trim() || !page) return
    const next = { ...draft, body: blocksToBody(draft.blocks) }
    updateKnowledgePage(page.id, next)
    if (knowledgeSession?.helpTicketId) {
      closeKnowledgePage()
      return
    }
    openKnowledgePage(page.id, { mode: 'read', returnTab: knowledgeSession?.returnTab, returnSubTab: knowledgeSession?.returnSubTab })
  }

  function applyTemplate(templateId: (typeof KNOWLEDGE_TEMPLATES)[number]['id']) {
    const template = KNOWLEDGE_TEMPLATES.find((entry) => entry.id === templateId)
    if (!template) return
    const starter = template.blocks()
    setDraft((current) => {
      const blank = current.blocks.every(
        (block) => !block.text.trim() && !(block.items ?? []).some((item) => item.trim()) && !block.src,
      )
      return { ...current, blocks: blank ? starter : [...current.blocks, ...starter] }
    })
    setTemplatesOpen(false)
  }

  if (creating) {
    return (
      <section className="panel knowledge-workspace">
        <button className="btn secondary compact" type="button" onClick={() => closeKnowledgePage()}>
          {backLabel(knowledgeSession?.returnTab)}
        </button>
        <div className="knowledge-create">
          <div className="panel-head" style={{ marginTop: 12 }}>
            <div>
              <h2>
                Create Page <BunnyCharmRow kinds={['bunny', 'star']} />
              </h2>
              <p>Name the page first. You can write the full guide on the next screen.</p>
            </div>
          </div>
          {suggestions.length ? (
            <div className="item-card duplicate-card">
              <h3>These existing pages may already cover this topic</h3>
              <div className="stack" style={{ marginTop: 8 }}>
                {suggestions.map((entry) => (
                  <div key={entry.id} className="row-between">
                    <span>{entry.title}</span>
                    <button className="btn secondary compact" type="button" onClick={() => openKnowledgePage(entry.id, { mode: 'edit' })}>
                      Open & Edit Existing
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          <div className="form-grid" style={{ marginTop: 12 }}>
            <div className="field">
              <label htmlFor="know-title">Title</label>
              <input id="know-title" value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} />
            </div>
            <div className="field">
              <label htmlFor="know-summary">Short Description</label>
              <input id="know-summary" value={draft.summary} onChange={(event) => setDraft((current) => ({ ...current, summary: event.target.value }))} />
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
            <KeywordEditor keywords={draft.keywords} onChange={(next) => setDraft((current) => ({ ...current, keywords: next }))} />
          </div>
          <div className="pill-row" style={{ marginTop: 16 }}>
            <button className="btn" type="button" onClick={createPage} disabled={!draft.title.trim()}>
              Create Page
            </button>
            <button className="btn secondary" type="button" onClick={() => closeKnowledgePage()}>
              Cancel
            </button>
          </div>
        </div>
      </section>
    )
  }

  if (editing && page) {
    return (
      <section className="panel knowledge-workspace">
        <button
          className="btn secondary compact"
          type="button"
          onClick={() => openKnowledgePage(page.id, { returnTab: knowledgeSession?.returnTab, returnSubTab: knowledgeSession?.returnSubTab })}
        >
          ← Back to page
        </button>
        <div className="knowledge-editor-shell knowledge-layout">
          <div className="knowledge-reader">
            <TocNav blocks={draft.blocks} />
            <div
              className={`knowledge-canvas${dropActive ? ' drop-target' : ''}`}
              onDragOver={(event) => {
                if (![...event.dataTransfer.types].includes('Files')) return
                event.preventDefault()
                setDropActive(true)
              }}
              onDragLeave={(event) => {
                if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
                setDropActive(false)
              }}
              onDrop={(event) => {
                if (!imageFilesFromTransfer(event.dataTransfer).length) return
                event.preventDefault()
                setDropActive(false)
                const file = imageFilesFromTransfer(event.dataTransfer)[0]
                if (!file) return
                const block = (event.target as HTMLElement | null)?.closest?.('[data-block-id]')
                const blockId = block instanceof HTMLElement ? block.dataset.blockId ?? null : null
                const target = blockId ? draftRef.current.blocks.find((entry) => entry.id === blockId) : null
                void placeScreenshotFile(file, target?.type === 'image' ? blockId : null)
              }}
            >
              <div className="knowledge-format-bar" role="toolbar" aria-label="Formatting">
                <span className="knowledge-add-label">Add block:</span>
                {(
                  [
                    ['h1', '+ H1'],
                    ['h2', '+ H2'],
                    ['h3', '+ H3'],
                    ['paragraph', '+ Paragraph'],
                    ['bullets', '+ Bullets'],
                    ['steps', '+ Steps'],
                    ['callout', '+ Tip Box'],
                    ['image', '+ Screenshot'],
                  ] as const
                ).map(([type, label]) => (
                  <button
                    key={type}
                    className="btn secondary compact"
                    type="button"
                    onClick={() => setDraft((current) => ({ ...current, blocks: [...current.blocks, newKnowledgeBlock(type)] }))}
                  >
                    {label}
                  </button>
                ))}
                <div className="knowledge-template-menu">
                  <button className="btn secondary compact" type="button" aria-expanded={templatesOpen} onClick={() => setTemplatesOpen((open) => !open)}>
                    Quick Templates ▾
                  </button>
                  {templatesOpen ? (
                    <div className="knowledge-template-list">
                      {KNOWLEDGE_TEMPLATES.map((template) => (
                        <button key={template.id} className="btn secondary compact" type="button" onClick={() => applyTemplate(template.id)}>
                          {template.label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
                <span className="paste-hint">Tip: Press Ctrl+V to paste a screenshot</span>
              </div>
              <input
                className="knowledge-doc-title"
                aria-label="Page title"
                value={draft.title}
                onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
              />
              <div className="form-grid knowledge-doc-meta">
                <div className="field">
                  <label htmlFor="know-summary-edit">Short Description</label>
                  <input
                    id="know-summary-edit"
                    value={draft.summary}
                    onChange={(event) => setDraft((current) => ({ ...current, summary: event.target.value }))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="know-category-edit">Category</label>
                  <select
                    id="know-category-edit"
                    value={draft.category}
                    onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}
                  >
                    {categories.map((entry) => (
                      <option key={entry} value={entry}>
                        {entry}
                      </option>
                    ))}
                  </select>
                </div>
                <KeywordEditor keywords={draft.keywords} onChange={(next) => setDraft((current) => ({ ...current, keywords: next }))} />
              </div>
              {draft.blocks.map((block, index) => (
                <div
                  key={block.id}
                  className="doc-block"
                  data-block-id={block.id}
                  onFocusCapture={() => setFocusedBlockId(block.id)}
                >
                  <div className="doc-block-head">
                    <span className="doc-block-pill">{knowledgeBlockLabel(block.type)}</span>
                    <div className="doc-block-tools">
                      <button className="btn secondary compact" type="button" onClick={() => moveBlock(block.id, -1)} disabled={index === 0} aria-label="Move up">
                        ↑
                      </button>
                      <button
                        className="btn secondary compact"
                        type="button"
                        onClick={() => moveBlock(block.id, 1)}
                        disabled={index === draft.blocks.length - 1}
                        aria-label="Move down"
                      >
                        ↓
                      </button>
                      <button
                        className="btn secondary compact"
                        type="button"
                        onClick={() => setDraft((current) => ({ ...current, blocks: current.blocks.filter((entry) => entry.id !== block.id) }))}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  {block.type === 'h1' || block.type === 'h2' || block.type === 'h3' ? (
                    <AutoTextarea
                      id={block.id}
                      className={`doc-heading ${block.type}`}
                      value={block.text}
                      placeholder={block.type === 'h1' ? 'Section heading' : block.type === 'h2' ? 'Subsection heading' : 'Small heading'}
                      onChange={(value) => updateBlock(block.id, { text: value })}
                    />
                  ) : null}
                  {block.type === 'paragraph' ? (
                    <AutoTextarea
                      className="doc-field"
                      value={block.text}
                      placeholder={STARTER_PARAGRAPH_PLACEHOLDER}
                      onChange={(value) => updateBlock(block.id, { text: value })}
                    />
                  ) : null}
                  {block.type === 'callout' ? (
                    <div className="doc-callout">
                      <AutoTextarea
                        value={block.text}
                        placeholder="Write the tip"
                        onChange={(value) => updateBlock(block.id, { text: value })}
                      />
                    </div>
                  ) : null}
                  {block.type === 'bullets' || block.type === 'steps' ? (
                    <ol className="doc-list">
                      {(block.items?.length ? block.items : ['']).map((item, itemIndex) => (
                        <li key={`${block.id}-${itemIndex}`}>
                          <span className="doc-marker">{block.type === 'steps' ? `${itemIndex + 1}.` : '•'}</span>
                          <AutoTextarea
                            className="doc-field"
                            value={item}
                            placeholder={block.type === 'steps' ? 'Step' : 'Bullet'}
                            onChange={(value) => {
                              const items = [...(block.items?.length ? block.items : [''])]
                              items[itemIndex] = value
                              updateBlock(block.id, { items })
                            }}
                          />
                        </li>
                      ))}
                      <li>
                        <span className="doc-marker" />
                        <button
                          className="btn secondary compact"
                          type="button"
                          onClick={() => updateBlock(block.id, { items: [...(block.items ?? []), ''] })}
                        >
                          {block.type === 'steps' ? '+ Add step' : '+ Add bullet'}
                        </button>
                      </li>
                    </ol>
                  ) : null}
                  {block.type === 'image' ? (
                    <div
                      className="doc-image"
                      onDragOver={(event) => {
                        if (![...event.dataTransfer.types].includes('Files')) return
                        event.preventDefault()
                        event.stopPropagation()
                        setDropActive(true)
                      }}
                      onDrop={(event) => {
                        if (!imageFilesFromTransfer(event.dataTransfer).length) return
                        event.preventDefault()
                        event.stopPropagation()
                        setDropActive(false)
                        const file = imageFilesFromTransfer(event.dataTransfer)[0]
                        if (file) void placeScreenshotFile(file, block.id)
                      }}
                    >
                      {block.src ? (
                        <ImagePreviewCard
                          src={block.src}
                          alt={block.caption || 'Knowledge screenshot'}
                          removeLabel="✕ Remove image"
                          replaceLabel="Replace image"
                          onReplace={() => {
                            const input = document.getElementById(`img-file-${block.id}`)
                            if (input instanceof HTMLInputElement) input.click()
                          }}
                          onRemove={() => {
                            updateBlock(block.id, { src: '' })
                            const input = document.getElementById(`img-file-${block.id}`)
                            if (input instanceof HTMLInputElement) input.value = ''
                          }}
                        />
                      ) : null}
                      <div className="field">
                        <label htmlFor={`img-file-${block.id}`}>Upload screenshot</label>
                        <input
                          id={`img-file-${block.id}`}
                          type="file"
                          accept="image/*"
                          onChange={(event) => {
                            const file = event.target.files?.[0]
                            if (!file) return
                            void placeScreenshotFile(file, block.id)
                          }}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`img-url-${block.id}`}>Or paste an image URL</label>
                        <input
                          id={`img-url-${block.id}`}
                          value={block.src?.startsWith('data:') ? '' : (block.src ?? '')}
                          onChange={(event) => updateBlock(block.id, { src: event.target.value })}
                        />
                      </div>
                      <input
                        id={`img-caption-${block.id}`}
                        className="doc-caption"
                        value={block.caption ?? ''}
                        placeholder="Caption"
                        onChange={(event) => updateBlock(block.id, { caption: event.target.value })}
                      />
                      {imageError ? <p className="quiet-notice">{imageError}</p> : null}
                    </div>
                  ) : null}
                </div>
              ))}
              <div className="field" style={{ marginTop: 12 }}>
                <label htmlFor="know-note">What did you change?</label>
                <input
                  id="know-note"
                  value={draft.note}
                  placeholder="Optional one-line summary"
                  onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))}
                />
              </div>
              <div className="pill-row" style={{ marginTop: 12 }}>
                <button className="btn" type="button" onClick={saveDraft}>
                  Save New Version
                </button>
                <button className="btn secondary" type="button" onClick={() => openKnowledgePage(page.id)}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    )
  }

  if (page) {
    const blocks = page.blocks?.length ? page.blocks : []
    const authorNotice = page.author === viewer && page.updatedBy !== page.author && page.reviewedVersion < page.version
    const selected = page.versions.find((version) => version.version === historyVersion) ?? page.versions[page.versions.length - 1]
    const previous = selected ? page.versions.find((version) => version.version === selected.version - 1) : undefined
    const diffRows = selected ? diffKnowledgeVersions(previous, selected) : []
    const changedRows = diffRows.filter((row) => row.kind !== 'same')
    const unchangedRows = diffRows.filter((row) => row.kind === 'same')
    const addedCount = changedRows.filter((row) => row.kind === 'added').length
    const removedCount = changedRows.filter((row) => row.kind === 'removed').length
    const modifiedCount = changedRows.filter((row) => row.kind === 'modified').length
    return (
      <section className="panel knowledge-workspace">
        <button className="btn secondary compact" type="button" onClick={() => closeKnowledgePage()}>
          {backLabel(knowledgeSession?.returnTab)}
        </button>
        <div className="knowledge-layout">
        <div className="knowledge-reader">
          <TocNav blocks={blocks} />
          <article className="knowledge-article">
            <div className="row-between">
              <div>
                <span className="tag">{page.category}</span>
                <h2>
                  {page.title} <BunnyCharmRow kinds={['bunny', 'heart']} />
                </h2>
                <p className="muted">
                  v{page.version} · updated by {page.updatedBy} · {formatStamp(page.updatedAt)}
                </p>
              </div>
              <div className="pill-row">
                <button className="btn secondary compact" type="button" onClick={() => copyKnowledgeLink(page.id)}>
                  Share / Copy Link
                </button>
                <button
                  className="btn secondary compact"
                  type="button"
                  onClick={() => {
                    setHistoryVersion(page.version)
                    setHistoryOpen(true)
                  }}
                >
                  History (v{page.version})
                </button>
                <button className="btn" type="button" onClick={() => openKnowledgePage(page.id, { mode: 'edit' })}>
                  Edit Page
                </button>
                {can('canArchiveKnowledge') ? (
                  <div className="knowledge-manage">
                    <button
                      className="btn secondary compact"
                      type="button"
                      aria-expanded={manageOpen}
                      onClick={() => setManageOpen((open) => !open)}
                    >
                      Manage ▾
                    </button>
                    {manageOpen ? (
                      <div className="knowledge-manage-menu">
                        <button
                          className="btn secondary compact knowledge-archive-action"
                          type="button"
                          onClick={() => {
                            setManageOpen(false)
                            setArchiveOpen(true)
                          }}
                        >
                          Archive Page
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
            <div className="pill-row" style={{ marginTop: 8 }}>
              {(page.keywords ?? []).map((entry) => (
                <span key={entry} className="tag">
                  {entry}
                </span>
              ))}
            </div>
            {authorNotice ? (
              <div className="quiet-notice with-action">
                <span>Updated since you wrote it</span>
                <button className="btn secondary compact" type="button" onClick={() => markKnowledgeReviewed(page.id)}>
                  Mark reviewed
                </button>
              </div>
            ) : null}
            <p style={{ marginTop: 10 }}>{page.summary}</p>
            <div className="knowledge-body">
              {blocks.map((block) => (
                <BlockView key={block.id} block={block} />
              ))}
            </div>
            <div className="knowledge-attach">
              <div className="field">
                <label htmlFor="attach-task">Attach to Active Task</label>
                <select id="attach-task" value={attachTaskId} onChange={(event) => setAttachTaskId(event.target.value)}>
                  <option value="">Choose a task</option>
                  {tasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.title}
                    </option>
                  ))}
                </select>
              </div>
              <button
                className="btn secondary"
                type="button"
                onClick={() => {
                  if (!attachTaskId) return
                  attachKnowledgeToTask(attachTaskId, page.id)
                }}
              >
                Attach to Active Task
              </button>
            </div>
          </article>
        </div>
        </div>
        {archiveOpen ? (
          <Modal title="Archive Page" onClose={() => setArchiveOpen(false)}>
            <p>
              Archive <strong>{page.title}</strong>? It leaves the live Knowledge Library and moves to Archive → Knowledge, where you can restore it later.
            </p>
            <div className="pill-row" style={{ marginTop: 14 }}>
              <button
                className="btn knowledge-archive-action"
                type="button"
                onClick={() => {
                  archiveKnowledgePage(page.id)
                  setArchiveOpen(false)
                  closeKnowledgePage()
                }}
              >
                Archive Page
              </button>
              <button className="btn secondary" type="button" onClick={() => setArchiveOpen(false)}>
                Cancel
              </button>
            </div>
          </Modal>
        ) : null}
        {historyOpen && selected ? (
          <>
            <button className="notify-backdrop" type="button" aria-label="Close history" onClick={() => setHistoryOpen(false)} />
            <aside className="notify-drawer history-drawer" aria-label="Version history">
              <div className="row-between">
                <h3>History (v{page.version})</h3>
                <button className="icon-btn" type="button" aria-label="Close" onClick={() => setHistoryOpen(false)}>
                  ×
                </button>
              </div>
              <div className="version-pills">
                {[...page.versions].reverse().map((version) => (
                  <button
                    key={version.version}
                    className="storage-pill"
                    type="button"
                    aria-pressed={version.version === selected.version}
                    onClick={() => setHistoryVersion(version.version)}
                  >
                    v{version.version}
                  </button>
                ))}
              </div>
              <HistoryMeta version={selected} previous={previous} />
              <p className="diff-summary">
                {changedRows.length
                  ? `${addedCount} added · ${modifiedCount} changed · ${removedCount} removed`
                  : 'No text changes from the previous version'}
              </p>
              <div className="stack" style={{ marginTop: 12 }}>
                {changedRows.map((row, index) => {
                  if (row.kind === 'added') {
                    return (
                      <div key={`${row.block.id}-added-${index}`} className="diff-row added">
                        <span className="diff-label">+ Added</span>
                        <DiffBlock block={row.block} />
                      </div>
                    )
                  }
                  if (row.kind === 'removed') {
                    return (
                      <div key={`${row.block.id}-removed-${index}`} className="diff-row removed">
                        <span className="diff-label">- Removed</span>
                        <DiffBlock block={row.block} />
                      </div>
                    )
                  }
                  if (row.kind !== 'modified') return null
                  return (
                    <div key={`${row.after.id}-modified-${index}`} className="diff-row modified">
                      <span className="diff-label">Modified</span>
                      <p>
                        {row.tokens.map((token, tokenIndex) => (
                          <span key={`${token.kind}-${tokenIndex}`} className={`diff-token ${token.kind === 'same' ? '' : token.kind}`}>
                            {token.text}
                          </span>
                        ))}
                      </p>
                    </div>
                  )
                })}
                {unchangedRows.length ? <p className="muted">Unchanged in this version</p> : null}
                {unchangedRows.map((row, index) =>
                  row.kind === 'same' ? (
                    <div key={`${row.block.id}-same-${index}`} className="diff-row">
                      <DiffBlock block={row.block} />
                    </div>
                  ) : null,
                )}
              </div>
              {selected.version !== page.version ? (
                <button
                  className="btn"
                  type="button"
                  style={{ marginTop: 14 }}
                  onClick={() => {
                    rollbackKnowledgePage(page.id, selected.version)
                    setHistoryOpen(false)
                  }}
                >
                  Rollback to this version
                </button>
              ) : null}
            </aside>
          </>
        ) : null}
      </section>
    )
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>
            Knowledge Library <BunnyCharmRow kinds={['boba', 'kitty', 'star']} />
          </h2>
          <p>{family ? 'Household guides anyone can search, edit, and roll back.' : `${workspaceLabel} guides anyone can search, edit, and roll back.`}</p>
        </div>
        <button
          className="btn"
          type="button"
          onClick={() => {
            setDraft(emptyKnowledgeDraft(categories[0] ?? 'Playbooks'))
            openKnowledgePage('', { mode: 'create', prefill: emptyKnowledgeDraft(categories[0] ?? 'Playbooks') })
          }}
        >
          + New Knowledge Page
        </button>
      </div>

      <div className="filter-bar">
        <input className="search-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search knowledge" aria-label="Search knowledge" />
      </div>
      <div className="pill-row" style={{ marginBottom: 10 }}>
        <button className="storage-pill" type="button" aria-pressed={category === 'all'} onClick={() => setCategory('all')}>
          All
        </button>
        {categories.map((entry) => (
          <button key={entry} className="storage-pill" type="button" aria-pressed={category === entry} onClick={() => setCategory(entry)}>
            {entry}
          </button>
        ))}
        <button className="storage-pill" type="button" onClick={() => setCategoryOpen((open) => !open)}>
          + New Category
        </button>
      </div>
      {categoryOpen ? (
        <form
          className="pill-row"
          style={{ marginBottom: 10 }}
          onSubmit={(event) => {
            event.preventDefault()
            if (!newCategory.trim()) return
            addKnowledgeCategory(newCategory)
            setCategory(newCategory.trim())
            setNewCategory('')
            setCategoryOpen(false)
          }}
        >
          <input value={newCategory} onChange={(event) => setNewCategory(event.target.value)} placeholder="Category name" aria-label="New category name" />
          <button className="btn secondary compact" type="submit">
            Add category
          </button>
        </form>
      ) : null}
      <div className="pill-row" style={{ marginBottom: 12 }}>
        <button className="storage-pill" type="button" aria-pressed={keyword === 'all'} onClick={() => setKeyword('all')}>
          All keywords
        </button>
        {keywords.map((entry) => (
          <button key={entry} className="storage-pill" type="button" aria-pressed={keyword === entry} onClick={() => setKeyword(entry)}>
            {entry}
          </button>
        ))}
      </div>

      <div className="stack">
        {pages.map((entry) => {
          const authorNotice = entry.author === viewer && entry.updatedBy !== entry.author && entry.reviewedVersion < entry.version
          return (
            <div key={entry.id} className="item-card">
              <button className="task-open" type="button" onClick={() => openKnowledgePage(entry.id)}>
                <h3>{entry.title}</h3>
                <p className="muted">
                  {entry.category} · v{entry.version} · {entry.author}
                </p>
                <p>{entry.summary}</p>
                <div className="pill-row" style={{ marginTop: 8 }}>
                  {(entry.keywords ?? []).map((item) => (
                    <span key={item} className="tag">
                      {item}
                    </span>
                  ))}
                </div>
              </button>
              {authorNotice ? (
                <div className="quiet-notice with-action">
                  <span>Updated since you wrote it</span>
                  <button className="btn secondary compact" type="button" onClick={() => markKnowledgeReviewed(entry.id)}>
                    Mark reviewed
                  </button>
                </div>
              ) : null}
            </div>
          )
        })}
        {!pages.length ? (
          <p className="empty">
            <BunnyCharm kind="kitty" />
            No knowledge pages match this search.
          </p>
        ) : null}
      </div>
      {knowledgeSession?.helpTicketId ? (
        <button className="btn secondary" type="button" onClick={() => startKnowledgeFromHelp(knowledgeSession.helpTicketId!)}>
          Continue ticket documentation
        </button>
      ) : null}
    </section>
  )
}

function HistoryMeta({ version, previous }: { version: KnowledgeVersion; previous?: KnowledgeVersion }) {
  return (
    <div>
      <p>
        v{version.version} · {version.author} · {formatStamp(version.at)}
      </p>
      <p className="muted">{version.note}</p>
      <p className="muted">{previous ? `Compared with v${previous.version}` : 'First version'}</p>
    </div>
  )
}
