import { useEffect, useMemo, useState } from 'react'
import { Modal } from '../components/Modal'
import { CHECKLIST_CATEGORIES, FAMILY_CHECKLIST_CATEGORIES, PRIORITIES } from '../data'
import {
  applyDraft,
  draftIsDirty,
  draftSummary,
  isPersonalItem,
  sourceLabel,
  sourceTabLabel,
  syncedItemsFor,
} from '../lib/checklistSync'
import { addDays, formatClock, isoDate } from '../lib/time'
import { checklistVisibleTo, windowLabel } from '../lib/visibility'
import { useApp } from '../state/context'
import type { Category, ChecklistItem, ChecklistVisibility, LiveChecklist, MainTabId, Priority } from '../types'

function visibleItems(items: ChecklistItem[], viewerName: string | undefined) {
  return items.filter((item) => item.visibility !== 'Private' || item.assignee === viewerName)
}

export function ChecklistsPage() {
  const {
    state,
    persona,
    now,
    can,
    toggleChecklistItem,
    addCustomChecklist,
    updateChecklist,
    addChecklistItem,
    archiveChecklist,
    stageChecklistEdit,
    stageChecklistMove,
    stageChecklistRemove,
    restoreStagedChecklistItem,
    discardChecklistDraft,
    saveChecklistDraft,
    rolloverChecklistItem,
    wrapUpDay,
    completeSyncedItem,
    setMainTab,
    pendingNav,
    stayOnChecklist,
    discardChecklistAndLeave,
    finishChecklistLeave,
    createKnowledgePage,
    resolveHelpTicket,
  } = useApp()
  const family = persona?.workspace === 'family'
  const categories = family ? FAMILY_CHECKLIST_CATEGORIES : CHECKLIST_CATEGORIES
  const today = isoDate(new Date(now))
  const tomorrow = isoDate(addDays(new Date(now), 1))
  const [newName, setNewName] = useState('')
  const [newWindowStart, setNewWindowStart] = useState('')
  const [newWindowEnd, setNewWindowEnd] = useState('')
  const [newVisibility, setNewVisibility] = useState<ChecklistVisibility>('Shared Team')
  const [newItem, setNewItem] = useState('')
  const [newPriority, setNewPriority] = useState<Priority>('P3')
  const [newCategory, setNewCategory] = useState<Category>(family ? 'Home' : 'Admin')
  const [menuOpen, setMenuOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [completeOpen, setCompleteOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<ChecklistItem | null>(null)
  const [editName, setEditName] = useState('')
  const [editStart, setEditStart] = useState('')
  const [editEnd, setEditEnd] = useState('')
  const [editVisibility, setEditVisibility] = useState<ChecklistVisibility>('Shared Team')
  const [saveOpen, setSaveOpen] = useState(false)
  const [undoOpen, setUndoOpen] = useState(false)
  const [rolloverItem, setRolloverItem] = useState<ChecklistItem | null>(null)
  const [rolloverDate, setRolloverDate] = useState(tomorrow)
  const [rolloverReason, setRolloverReason] = useState('')
  const [wrapOpen, setWrapOpen] = useState(false)
  const [helpClose, setHelpClose] = useState<ChecklistItem | null>(null)
  const [helpMode, setHelpMode] = useState<'link' | 'create'>('link')
  const [helpKnowledgeId, setHelpKnowledgeId] = useState('')
  const [helpTitle, setHelpTitle] = useState('')
  const [helpBody, setHelpBody] = useState('')

  const workspace = persona?.workspace ?? 'team'
  const viewer = persona?.name ?? state.session?.displayName
  const currentId = state.subTabs.checklists ?? 'today'
  const liveLists = state.workspaceData.checklists.filter(
    (entry) => entry.workspace === workspace && checklistVisibleTo(entry, viewer),
  )
  const draft = state.checklistDrafts[currentId]
  const dirty = draftIsDirty(draft)

  const checklist: LiveChecklist | undefined = useMemo(() => {
    const current = liveLists.find((entry) => entry.id === currentId) ?? liveLists.find((entry) => entry.id === 'today')
    if (!current) return undefined
    const personal = applyDraft(visibleItems(current.items, viewer), draft).filter((item) => {
      if (current.id !== 'today') return true
      return !item.dueDate || item.dueDate <= today
    })
    const synced =
      current.id === 'today' && viewer ? syncedItemsFor(state.workspaceData, viewer, today, workspace) : []
    return { ...current, items: [...personal, ...synced] }
  }, [currentId, draft, liveLists, state.workspaceData, today, viewer, workspace])

  const knowledgePages = state.workspaceData.knowledgePages.filter((page) => page.workspace === workspace)

  useEffect(() => {
    if (!menuOpen) return
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    function handlePointer(event: PointerEvent) {
      const target = event.target
      if (target instanceof Element && target.closest('.menu-wrap')) return
      setMenuOpen(false)
    }
    window.addEventListener('keydown', handleKey)
    window.addEventListener('pointerdown', handlePointer)
    return () => {
      window.removeEventListener('keydown', handleKey)
      window.removeEventListener('pointerdown', handlePointer)
    }
  }, [menuOpen])

  if (currentId === 'new') {
    return (
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>New Checklist</h2>
            <p>Name a list, add an optional time window, and choose Private or Shared Team.</p>
          </div>
        </div>
        <form
          className="form-grid"
          onSubmit={(event) => {
            event.preventDefault()
            const name = newName.trim()
            if (!name) return
            addCustomChecklist({
              name,
              windowStart: newWindowStart || undefined,
              windowEnd: newWindowEnd || undefined,
              visibility: newVisibility,
            })
            setNewName('')
            setNewWindowStart('')
            setNewWindowEnd('')
          }}
        >
          <div className="field">
            <label htmlFor="checklist-name">Checklist name</label>
            <input
              id="checklist-name"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder={family ? 'Afternoon pickup' : '1PM–2PM'}
            />
          </div>
          <div className="form-split">
            <div className="field">
              <label htmlFor="checklist-start">Window start</label>
              <input id="checklist-start" type="time" value={newWindowStart} onChange={(event) => setNewWindowStart(event.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="checklist-end">Window end</label>
              <input id="checklist-end" type="time" value={newWindowEnd} onChange={(event) => setNewWindowEnd(event.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="checklist-visibility">Visibility</label>
              <select
                id="checklist-visibility"
                value={newVisibility}
                onChange={(event) => setNewVisibility(event.target.value as ChecklistVisibility)}
              >
                <option value="Shared Team">Shared Team</option>
                <option value="Private">Private</option>
              </select>
            </div>
          </div>
          <button className="btn" type="submit">
            Create checklist
          </button>
        </form>
      </section>
    )
  }

  const items = checklist?.items ?? []
  const personalItems = items.filter(isPersonalItem)
  const openCount = items.filter((item) => {
    if (!isPersonalItem(item)) return true
    return !state.checklistDone[item.id]
  }).length
  const activeWindow = windowLabel(
    checklist?.windowStart ? formatClock(checklist.windowStart) : undefined,
    checklist?.windowEnd ? formatClock(checklist.windowEnd) : undefined,
  )
  const pending = new Set(draft?.pendingRemoval ?? [])

  function openSource(item: ChecklistItem) {
    const tab: MainTabId = item.origin === 'overflow' ? 'overflow' : item.origin === 'help' ? 'help' : 'active-work'
    setMainTab(tab)
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>{checklist?.name ?? 'Today'}</h2>
          <p>
            Personal items can be edited here. Synced work stays tied to its source tab. {openCount} open
            {activeWindow ? ` · ${activeWindow}` : ''}
            {checklist?.visibility === 'Private' ? ' · Private' : ' · Shared Team'}
          </p>
        </div>
        {checklist ? (
          <div className="pill-row">
            {currentId === 'today' ? (
              <button className="btn secondary" type="button" onClick={() => setWrapOpen(true)}>
                Wrap Up Day (Rollover)
              </button>
            ) : null}
            {can('canManageChecklists') ? (
              <button
                className="btn secondary"
                type="button"
                onClick={() => {
                  setEditName(checklist.name)
                  setEditStart(checklist.windowStart ?? '')
                  setEditEnd(checklist.windowEnd ?? '')
                  setEditVisibility(checklist.visibility)
                  setEditOpen(true)
                }}
              >
                Edit
              </button>
            ) : null}
            <div className="menu-wrap">
              <button className="btn secondary" type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
                Manage ▾
              </button>
              {menuOpen ? (
                <div className="menu-pop">
                  <button
                    type="button"
                    onClick={() => {
                      setCompleteOpen(true)
                      setMenuOpen(false)
                    }}
                  >
                    Complete & Archive Checklist
                  </button>
                  {can('canDeleteChecklist') ? (
                    <button
                      className="menu-danger"
                      type="button"
                      onClick={() => {
                        setDeleteOpen(true)
                        setMenuOpen(false)
                      }}
                    >
                      Delete Checklist
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {dirty ? (
        <div className="save-bar">
          <strong>Unsaved checklist changes</strong>
          <div className="pill-row">
            <button className="btn" type="button" onClick={() => setSaveOpen(true)}>
              Save Changes
            </button>
            <button className="btn secondary" type="button" onClick={() => setUndoOpen(true)}>
              Undo All
            </button>
          </div>
        </div>
      ) : null}

      <div className="checklist">
        {items.map((item, index) => {
          const personal = isPersonalItem(item)
          const done = personal ? Boolean(state.checklistDone[item.id]) : false
          const pendingRemoval = pending.has(item.id)
          return (
            <div key={item.id} className={`check-row ${done ? 'done' : ''} ${pendingRemoval ? 'pending-removal' : ''} ${personal ? '' : 'synced'}`}>
              <input
                className="check-box"
                type="checkbox"
                checked={done}
                disabled={pendingRemoval}
                onChange={() => {
                  if (personal) toggleChecklistItem(item.id)
                  else if (item.origin === 'help') {
                    setHelpClose(item)
                    setHelpMode('link')
                    setHelpKnowledgeId(knowledgePages[0]?.id ?? '')
                    setHelpTitle(item.title)
                    setHelpBody('')
                  } else completeSyncedItem(item)
                }}
                aria-label={personal ? item.title : `Check off ${item.title}`}
              />
              <span>
                <span className="check-title">{item.title}</span>
                {pendingRemoval ? <span className="pending-pill">Pending removal</span> : null}
                {item.rolledDays ? <span className="rollover-pill">Rolled over ({item.rolledDays}d)</span> : null}
                <span className="badge-row">
                  <span className={`badge ${item.priority.toLowerCase()}`}>{item.priority}</span>
                  <span className="tag">{item.category}</span>
                  <span className={`source-badge ${item.origin ?? 'personal'}`}>{sourceLabel(item.origin)}</span>
                </span>
                <span className="item-tools">
                  {personal && !pendingRemoval ? (
                    <>
                      <button className="btn ghost" type="button" onClick={() => setEditingItem(item)}>
                        Edit
                      </button>
                      <button
                        className="btn ghost"
                        type="button"
                        disabled={index === 0 || !isPersonalItem(items[index - 1] ?? item)}
                        onClick={() => checklist && stageChecklistMove(checklist.id, item.id, -1)}
                      >
                        Up
                      </button>
                      <button
                        className="btn ghost"
                        type="button"
                        disabled={index >= personalItems.length - 1}
                        onClick={() => checklist && stageChecklistMove(checklist.id, item.id, 1)}
                      >
                        Down
                      </button>
                      <button className="btn ghost" type="button" onClick={() => checklist && stageChecklistRemove(checklist.id, item.id)}>
                        Remove
                      </button>
                    </>
                  ) : null}
                  {personal && pendingRemoval ? (
                    <button className="btn secondary compact" type="button" onClick={() => checklist && restoreStagedChecklistItem(checklist.id, item.id)}>
                      Restore
                    </button>
                  ) : null}
                  {!personal ? (
                    <>
                      <button className="btn secondary compact" type="button" onClick={() => openSource(item)}>
                        Open in {sourceTabLabel(item.origin)} →
                      </button>
                      <button
                        className="btn secondary compact"
                        type="button"
                        onClick={() => {
                          if (item.origin === 'help') {
                            setHelpClose(item)
                            setHelpKnowledgeId(knowledgePages[0]?.id ?? '')
                            setHelpTitle(item.title)
                          } else completeSyncedItem(item)
                        }}
                      >
                        Check off
                      </button>
                    </>
                  ) : null}
                  {!pendingRemoval ? (
                    <button
                      className="btn ghost"
                      type="button"
                      onClick={() => {
                        setRolloverItem(item)
                        setRolloverDate(tomorrow)
                        setRolloverReason('')
                      }}
                    >
                      Push to Tomorrow / Move Date
                    </button>
                  ) : null}
                </span>
              </span>
            </div>
          )
        })}
        {!items.length ? <p className="empty">This checklist is empty. Add the first item below.</p> : null}
      </div>

      <form
        className="add-row wrap"
        onSubmit={(event) => {
          event.preventDefault()
          const title = newItem.trim()
          if (!title || !checklist) return
          addChecklistItem(checklist.id, { title, priority: newPriority, category: newCategory })
          setNewItem('')
        }}
      >
        <input value={newItem} onChange={(event) => setNewItem(event.target.value)} placeholder="Add a personal item" aria-label="Add an item" />
        <select value={newPriority} onChange={(event) => setNewPriority(event.target.value as Priority)} aria-label="Item priority">
          {PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {priority}
            </option>
          ))}
        </select>
        <select value={newCategory} onChange={(event) => setNewCategory(event.target.value as Category)} aria-label="Item category">
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
        <button className="btn secondary" type="submit">
          Add
        </button>
      </form>

      {editOpen && checklist ? (
        <Modal title="Edit checklist" onClose={() => setEditOpen(false)}>
          <div className="field">
            <label htmlFor="edit-checklist-name">Name</label>
            <input id="edit-checklist-name" value={editName} onChange={(event) => setEditName(event.target.value)} />
          </div>
          <div className="pill-row">
            <button
              className="btn"
              type="button"
              onClick={() => {
                updateChecklist(checklist.id, {
                  name: editName.trim() || checklist.name,
                  windowStart: editStart || undefined,
                  windowEnd: editEnd || undefined,
                  visibility: editVisibility,
                })
                setEditOpen(false)
              }}
            >
              Save
            </button>
            <button className="btn secondary" type="button" onClick={() => setEditOpen(false)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}

      {editingItem && checklist ? (
        <Modal title="Edit item" onClose={() => setEditingItem(null)}>
          <div className="field">
            <label htmlFor="edit-item-title">Title</label>
            <input
              id="edit-item-title"
              value={editingItem.title}
              onChange={(event) => setEditingItem({ ...editingItem, title: event.target.value })}
            />
          </div>
          <div className="form-split">
            <div className="field">
              <label htmlFor="edit-item-priority">Priority</label>
              <select
                id="edit-item-priority"
                value={editingItem.priority}
                onChange={(event) => setEditingItem({ ...editingItem, priority: event.target.value as Priority })}
              >
                {PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="edit-item-category">Category</label>
              <select
                id="edit-item-category"
                value={editingItem.category}
                onChange={(event) => setEditingItem({ ...editingItem, category: event.target.value as Category })}
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="pill-row">
            <button
              className="btn"
              type="button"
              onClick={() => {
                stageChecklistEdit(checklist.id, editingItem.id, {
                  title: editingItem.title.trim() || editingItem.title,
                  priority: editingItem.priority,
                  category: editingItem.category,
                })
                setEditingItem(null)
              }}
            >
              Stage edit
            </button>
            <button className="btn secondary" type="button" onClick={() => setEditingItem(null)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}

      {saveOpen && checklist ? (
        <Modal title="Save Changes" onClose={() => setSaveOpen(false)}>
          <p>{draftSummary(liveLists.find((entry) => entry.id === checklist.id)?.items ?? [], draft)}</p>
          <p className="muted">Removed personal items move to Archive → Checklists and can be restored later.</p>
          <div className="pill-row" style={{ marginTop: 14 }}>
            <button
              className="btn"
              type="button"
              onClick={() => {
                saveChecklistDraft(checklist.id)
                setSaveOpen(false)
                if (pendingNav) finishChecklistLeave()
              }}
            >
              Confirm Save
            </button>
            <button className="btn secondary" type="button" onClick={() => setSaveOpen(false)}>
              Stay Here
            </button>
          </div>
        </Modal>
      ) : null}

      {undoOpen && checklist ? (
        <Modal title="Undo All" onClose={() => setUndoOpen(false)}>
          <p>Discard these staged changes?</p>
          <p className="muted">{draftSummary(liveLists.find((entry) => entry.id === checklist.id)?.items ?? [], draft)}</p>
          <div className="pill-row" style={{ marginTop: 14 }}>
            <button
              className="btn"
              type="button"
              onClick={() => {
                discardChecklistDraft(checklist.id)
                setUndoOpen(false)
              }}
            >
              Discard changes
            </button>
            <button className="btn secondary" type="button" onClick={() => setUndoOpen(false)}>
              Keep editing
            </button>
          </div>
        </Modal>
      ) : null}

      {pendingNav ? (
        <Modal title="Unsaved checklist changes" onClose={stayOnChecklist}>
          <p>This checklist still has unsaved changes. Save them, undo and leave, or stay here.</p>
          <p className="muted">{draftSummary(liveLists.find((entry) => entry.id === currentId)?.items ?? [], draft)}</p>
          <div className="pill-row" style={{ marginTop: 14 }}>
            <button className="btn" type="button" onClick={() => setSaveOpen(true)}>
              Save Changes
            </button>
            <button className="btn secondary" type="button" onClick={discardChecklistAndLeave}>
              Undo & Leave
            </button>
            <button className="btn secondary" type="button" onClick={stayOnChecklist}>
              Stay Here
            </button>
          </div>
        </Modal>
      ) : null}

      {rolloverItem ? (
        <Modal title="Push to Tomorrow / Move Date" onClose={() => setRolloverItem(null)}>
          <div className="pill-row">
            <button className="btn secondary" type="button" onClick={() => setRolloverDate(tomorrow)}>
              Tomorrow
            </button>
          </div>
          <div className="field" style={{ marginTop: 10 }}>
            <label htmlFor="rollover-date">Move to date</label>
            <input id="rollover-date" type="date" value={rolloverDate} onChange={(event) => setRolloverDate(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="rollover-reason">Optional reason</label>
            <input id="rollover-reason" value={rolloverReason} onChange={(event) => setRolloverReason(event.target.value)} />
          </div>
          <div className="pill-row">
            <button
              className="btn"
              type="button"
              onClick={() => {
                rolloverChecklistItem(rolloverItem, rolloverDate, rolloverReason.trim())
                setRolloverItem(null)
              }}
            >
              Move item
            </button>
            <button className="btn secondary" type="button" onClick={() => setRolloverItem(null)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}

      {wrapOpen ? (
        <Modal title="Wrap Up Day (Rollover)" onClose={() => setWrapOpen(false)}>
          <p>Checked personal items move to Personal Archive. Unchecked items roll to tomorrow so nothing is forgotten.</p>
          <div className="pill-row" style={{ marginTop: 14 }}>
            <button
              className="btn"
              type="button"
              onClick={() => {
                wrapUpDay()
                setWrapOpen(false)
              }}
            >
              Wrap up day
            </button>
            <button className="btn secondary" type="button" onClick={() => setWrapOpen(false)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}

      {helpClose ? (
        <Modal title="Make or Link a Knowledge Page" onClose={() => setHelpClose(null)}>
          <p className="muted">A help ticket can close only after you link an existing page or create a new one from the solution.</p>
          <div className="pill-row">
            <button className="storage-pill" type="button" aria-pressed={helpMode === 'link'} onClick={() => setHelpMode('link')}>
              Link existing page
            </button>
            <button className="storage-pill" type="button" aria-pressed={helpMode === 'create'} onClick={() => setHelpMode('create')}>
              Create new page
            </button>
          </div>
          {helpMode === 'link' ? (
            <div className="field" style={{ marginTop: 10 }}>
              <label htmlFor="help-knowledge">Knowledge page</label>
              <select id="help-knowledge" value={helpKnowledgeId} onChange={(event) => setHelpKnowledgeId(event.target.value)}>
                {knowledgePages.map((page) => (
                  <option key={page.id} value={page.id}>
                    {page.title}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <div className="field" style={{ marginTop: 10 }}>
                <label htmlFor="help-know-title">New page title</label>
                <input id="help-know-title" value={helpTitle} onChange={(event) => setHelpTitle(event.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="help-know-body">Solution</label>
                <textarea id="help-know-body" rows={4} value={helpBody} onChange={(event) => setHelpBody(event.target.value)} />
              </div>
            </>
          )}
          <div className="pill-row">
            <button
              className="btn"
              type="button"
              onClick={() => {
                if (!helpClose.sourceId) return
                const knowledgeId =
                  helpMode === 'create'
                    ? createKnowledgePage({
                        title: helpTitle.trim() || helpClose.title,
                        summary: helpBody.trim() || helpClose.title,
                        body: helpBody.trim() || helpClose.title,
                        category: family ? 'How-Tos' : 'How-Tos',
                        note: 'Created while closing a help ticket',
                      })
                    : helpKnowledgeId
                if (!knowledgeId) return
                resolveHelpTicket(helpClose.sourceId, knowledgeId, helpBody.trim() || 'Closed from Today checklist')
                setHelpClose(null)
              }}
            >
              Close ticket
            </button>
            <button className="btn secondary" type="button" onClick={() => setHelpClose(null)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}

      {completeOpen && checklist ? (
        <Modal title="Complete checklist" onClose={() => setCompleteOpen(false)}>
          <p className="muted">Completing this checklist moves it to Archive → Checklists. You can restore it later.</p>
          <div className="pill-row" style={{ marginTop: 14 }}>
            <button
              className="btn"
              type="button"
              onClick={() => {
                archiveChecklist(checklist.id, 'completed')
                setCompleteOpen(false)
              }}
            >
              Complete & Archive
            </button>
            <button className="btn secondary" type="button" onClick={() => setCompleteOpen(false)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}

      {deleteOpen && checklist ? (
        <Modal title="Delete checklist" onClose={() => setDeleteOpen(false)}>
          <p className="muted">Deleting this checklist moves it to Personal Archive. Restore it later from Archive → Checklists.</p>
          <div className="pill-row" style={{ marginTop: 14 }}>
            <button
              className="btn"
              type="button"
              onClick={() => {
                archiveChecklist(checklist.id, 'deleted')
                setDeleteOpen(false)
              }}
            >
              Move to Archive
            </button>
            <button className="btn secondary" type="button" onClick={() => setDeleteOpen(false)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}
    </section>
  )
}
