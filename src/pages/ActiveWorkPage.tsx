import { useEffect, useMemo, useState } from 'react'
import { Modal } from '../components/Modal'
import {
  CHECKLIST_CATEGORIES,
  FAMILY_CHECKLIST_CATEGORIES,
  PRIORITIES,
  REPORTING_MANAGERS,
  TEAMS,
  TEAMMATES,
  teamLabel,
} from '../data'
import { formatStamp, isoDate } from '../lib/time'
import { useApp } from '../state/context'
import type { Category, LiveTask, Priority, TaskDraft, TaskStatus, TeamId } from '../types'

const STATUS_LABEL: Record<TaskStatus, string> = {
  active: 'Active',
  blocked: 'Blocked',
  done: 'Done Today',
}

function initials(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function emptyDraft(family: boolean, viewer: string, team: TeamId, today: string): TaskDraft {
  return {
    title: '',
    description: '',
    priority: 'P3',
    category: family ? 'Home' : 'Admin',
    status: 'active',
    assignees: viewer ? [viewer] : [],
    reportingManager: family ? 'Alex Rivera' : 'Elena Torres',
    team,
    dueDate: today,
  }
}

function draftFromTask(task: LiveTask): TaskDraft {
  return {
    title: task.title,
    description: task.description,
    priority: task.priority,
    category: task.category,
    status: task.status,
    blockedReason: task.blockedReason,
    assignees: task.assignees,
    reportingManager: task.reportingManager,
    team: task.team,
    dueDate: task.dueDate,
  }
}

function TaskForm({
  family,
  draft,
  setDraft,
  people,
  onSubmit,
  onClose,
  submitLabel,
}: {
  family: boolean
  draft: TaskDraft
  setDraft: (next: TaskDraft | ((current: TaskDraft) => TaskDraft)) => void
  people: string[]
  onSubmit: () => void
  onClose: () => void
  submitLabel: string
}) {
  const categories = family ? FAMILY_CHECKLIST_CATEGORIES : CHECKLIST_CATEGORIES
  return (
    <form
      className="form-grid"
      onSubmit={(event) => {
        event.preventDefault()
        if (!draft.title.trim() || !draft.assignees.length) return
        if (draft.status === 'blocked' && !draft.blockedReason?.trim()) return
        onSubmit()
      }}
    >
      <div className="field">
        <label htmlFor="task-title">Title</label>
        <input
          id="task-title"
          value={draft.title}
          onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
        />
      </div>
      <div className="field">
        <label htmlFor="task-description">Description</label>
        <textarea
          id="task-description"
          rows={3}
          value={draft.description}
          onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
        />
      </div>
      <div className="form-split">
        <div className="field">
          <label htmlFor="task-priority">Priority</label>
          <select
            id="task-priority"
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
          <label htmlFor="task-category">Category</label>
          <select
            id="task-category"
            value={draft.category}
            onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value as Category }))}
          >
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="task-status">Status</label>
          <select
            id="task-status"
            value={draft.status}
            onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value as TaskStatus }))}
          >
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
            <option value="done">Done Today</option>
          </select>
        </div>
      </div>
      {draft.status === 'blocked' ? (
        <div className="field">
          <label htmlFor="task-blocked">Blocked reason</label>
          <input
            id="task-blocked"
            value={draft.blockedReason ?? ''}
            onChange={(event) => setDraft((current) => ({ ...current, blockedReason: event.target.value }))}
            placeholder="One line on what is holding this up"
          />
        </div>
      ) : null}
      <div className="field">
        <span className="field-label">Assignees</span>
        <div className="assignee-picks">
          {people.map((name) => (
            <label key={name} className="choice-row">
              <input
                type="checkbox"
                checked={draft.assignees.includes(name)}
                onChange={() =>
                  setDraft((current) => ({
                    ...current,
                    assignees: current.assignees.includes(name)
                      ? current.assignees.filter((entry) => entry !== name)
                      : [...current.assignees, name],
                  }))
                }
              />
              {name}
            </label>
          ))}
        </div>
      </div>
      <div className="form-split">
        <div className="field">
          <label htmlFor="task-manager">Reporting Manager</label>
          <select
            id="task-manager"
            value={draft.reportingManager}
            onChange={(event) => setDraft((current) => ({ ...current, reportingManager: event.target.value }))}
          >
            {(family ? ['Alex Rivera'] : [...REPORTING_MANAGERS]).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
        {!family ? (
          <div className="field">
            <label htmlFor="task-team">Team</label>
            <select
              id="task-team"
              value={draft.team}
              onChange={(event) => setDraft((current) => ({ ...current, team: event.target.value as TeamId }))}
            >
              {TEAMS.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.label}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="field">
          <label htmlFor="task-due">Due Date</label>
          <input
            id="task-due"
            type="date"
            value={draft.dueDate}
            onChange={(event) => setDraft((current) => ({ ...current, dueDate: event.target.value }))}
          />
        </div>
      </div>
      <div className="pill-row">
        <button className="btn" type="submit">
          {submitLabel}
        </button>
        <button className="btn secondary" type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export function ActiveWorkPage() {
  const { state, persona, now, addTask, updateTask, moveTask, addTaskNote, archiveTask, setSubTab } = useApp()
  const family = persona?.workspace === 'family'
  const workspace = persona?.workspace ?? 'team'
  const viewer = persona?.name ?? state.session?.displayName ?? ''
  const sub = state.subTabs['active-work'] ?? 'all'
  const today = isoDate(new Date(now))
  const people = family ? ['Alex Rivera', 'Household'] : TEAMMATES.filter((name) => name !== 'Alex Rivera')

  const [assignedToMe, setAssignedToMe] = useState(state.mode === 'simple')
  const [query, setQuery] = useState('')
  const statusFilter: 'all' | TaskStatus = sub === 'active' || sub === 'blocked' || sub === 'done' ? sub : 'all'
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all')
  const [assigneeFilter, setAssigneeFilter] = useState('all')
  const [managerFilter, setManagerFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [teamFilter, setTeamFilter] = useState('all')
  const [sortBy, setSortBy] = useState<'priority' | 'due' | 'manager' | 'updated'>('priority')
  const [editor, setEditor] = useState<{ mode: 'add' | 'edit'; task?: LiveTask } | null>(null)
  const [draft, setDraft] = useState<TaskDraft>(emptyDraft(family, viewer, persona?.teams[0] ?? 'company', today))
  const [detailId, setDetailId] = useState<string | null>(null)
  const [menuId, setMenuId] = useState<string | null>(null)
  useEffect(() => {
    if (!menuId) return
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuId(null)
    }
    function handlePointer(event: PointerEvent) {
      const target = event.target
      if (target instanceof Element && target.closest('.menu-wrap')) return
      setMenuId(null)
    }
    window.addEventListener('keydown', handleKey)
    window.addEventListener('pointerdown', handlePointer)
    return () => {
      window.removeEventListener('keydown', handleKey)
      window.removeEventListener('pointerdown', handlePointer)
    }
  }, [menuId])
  const [blockTarget, setBlockTarget] = useState<LiveTask | null>(null)
  const [blockReason, setBlockReason] = useState('')
  const [noteDraft, setNoteDraft] = useState('')

  const tasks = useMemo(() => {
    return state.workspaceData.tasks.filter((task) => task.workspace === workspace)
  }, [state.workspaceData.tasks, workspace])

  const detail = tasks.find((task) => task.id === detailId) ?? null

  const visible = tasks
    .filter((task) => {
      if (sub === 'active' || sub === 'blocked' || sub === 'done') {
        if (task.status !== sub) return false
      }
      if (statusFilter !== 'all' && task.status !== statusFilter) return false
      if (assignedToMe && !task.assignees.includes(viewer)) return false
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false
      if (assigneeFilter !== 'all' && !task.assignees.includes(assigneeFilter)) return false
      if (managerFilter !== 'all' && task.reportingManager !== managerFilter) return false
      if (categoryFilter !== 'all' && task.category !== categoryFilter) return false
      if (teamFilter !== 'all' && task.team !== teamFilter) return false
      const haystack = `${task.title} ${task.description} ${task.assignees.join(' ')} ${task.reportingManager} ${task.category}`.toLowerCase()
      if (query && !haystack.includes(query.toLowerCase())) return false
      return true
    })
    .sort((a, b) => {
      if (sortBy === 'due') return a.dueDate.localeCompare(b.dueDate)
      if (sortBy === 'manager') return a.reportingManager.localeCompare(b.reportingManager)
      if (sortBy === 'updated') return b.updatedAt - a.updatedAt
      return a.priority.localeCompare(b.priority) || a.dueDate.localeCompare(b.dueDate)
    })

  function openEditor(mode: 'add' | 'edit', task?: LiveTask) {
    setDraft(task ? draftFromTask(task) : emptyDraft(family, viewer, persona?.teams[0] ?? 'company', today))
    setEditor({ mode, task })
  }

  function requestMove(task: LiveTask, status: TaskStatus) {
    if (status === 'blocked') {
      setBlockTarget(task)
      setBlockReason(task.blockedReason ?? '')
      return
    }
    moveTask(task.id, status)
    if (sub === 'active' || sub === 'blocked' || sub === 'done') setSubTab('active-work', status)
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Active Work</h2>
          <p>
            {family
              ? 'Household tasks with priority, assignees, and a clear blocked reason when something is waiting.'
              : 'Team tasks with priority, assignees, and a clear blocked reason when something is waiting.'}
          </p>
        </div>
        <button className="btn" type="button" onClick={() => openEditor('add')}>
          + New Task
        </button>
      </div>

      <div className="filter-bar">
        <button className="storage-pill" type="button" aria-pressed={assignedToMe} onClick={() => setAssignedToMe((value) => !value)}>
          Assigned to Me
        </button>
        <input
          className="search-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search tasks"
          aria-label="Search tasks"
        />
        <select
          value={statusFilter}
          onChange={(event) => {
            setSubTab('active-work', event.target.value)
          }}
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="blocked">Blocked</option>
          <option value="done">Done Today</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(event) => setPriorityFilter(event.target.value as 'all' | Priority)}
          aria-label="Filter by priority"
        >
          <option value="all">All priorities</option>
          {PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {priority}
            </option>
          ))}
        </select>
        <select value={assigneeFilter} onChange={(event) => setAssigneeFilter(event.target.value)} aria-label="Filter by assignee">
          <option value="all">All assignees</option>
          {people.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select value={managerFilter} onChange={(event) => setManagerFilter(event.target.value)} aria-label="Filter by reporting manager">
          <option value="all">All managers</option>
          {(family ? ['Alex Rivera'] : [...REPORTING_MANAGERS]).map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} aria-label="Filter by category">
          <option value="all">All categories</option>
          {(family ? FAMILY_CHECKLIST_CATEGORIES : CHECKLIST_CATEGORIES).map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
        {!family ? (
          <select value={teamFilter} onChange={(event) => setTeamFilter(event.target.value)} aria-label="Filter by team">
            <option value="all">All teams</option>
            {TEAMS.map((team) => (
              <option key={team.id} value={team.id}>
                {team.label}
              </option>
            ))}
          </select>
        ) : null}
        <select value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)} aria-label="Sort tasks">
          <option value="priority">Priority (P1 first)</option>
          <option value="due">Due Date</option>
          <option value="manager">Reporting Manager</option>
          <option value="updated">Recently Updated</option>
        </select>
      </div>

      <div className="stack">
        {visible.map((task) => (
          <div key={task.id} className={`item-card task-card accent-${task.priority.toLowerCase()}`}>
            <button className="task-open" type="button" onClick={() => setDetailId(task.id)}>
              <div className="task-title-row">
                <span className={`badge ${task.priority.toLowerCase()}`}>{task.priority}</span>
                <h3>{task.title}</h3>
              </div>
              {task.status === 'blocked' && task.blockedReason ? (
                <p className="blocked-callout">Blocked: {task.blockedReason}</p>
              ) : null}
              <p className="muted">
                {STATUS_LABEL[task.status]} · {task.category} · {family ? 'Household' : teamLabel(task.team)} · Due {task.dueDate} ·{' '}
                {task.reportingManager}
              </p>
              <div className="assignee-row">
                {task.assignees.map((name) => (
                  <span key={name} className="assignee-chip" title={name}>
                    {initials(name)}
                  </span>
                ))}
              </div>
            </button>
            <div className="row-between" style={{ marginTop: 10 }}>
              <select
                value={task.status}
                aria-label={`Move ${task.title}`}
                onChange={(event) => requestMove(task, event.target.value as TaskStatus)}
              >
                <option value="active">Active</option>
                <option value="blocked">Blocked</option>
                <option value="done">Done Today</option>
              </select>
              <div className="menu-wrap">
                <button
                  className="btn secondary compact more-btn"
                  type="button"
                  aria-label="More actions"
                  aria-expanded={menuId === task.id}
                  onClick={() => setMenuId((current) => (current === task.id ? null : task.id))}
                >
                  More ▾
                </button>
                {menuId === task.id ? (
                  <div className="menu-pop">
                    <button
                      type="button"
                      onClick={() => {
                        openEditor('edit', task)
                        setMenuId(null)
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        archiveTask(task.id)
                        setMenuId(null)
                      }}
                    >
                      Archive Task
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        ))}
        {!visible.length ? <p className="empty">No tasks match these filters.</p> : null}
      </div>

      {editor ? (
        <Modal title={editor.mode === 'edit' ? 'Edit task' : 'New task'} onClose={() => setEditor(null)} wide>
          <TaskForm
            family={family}
            draft={draft}
            setDraft={setDraft}
            people={people}
            submitLabel={editor.mode === 'edit' ? 'Save task' : 'Create task'}
            onClose={() => setEditor(null)}
            onSubmit={() => {
              if (editor.mode === 'edit' && editor.task) updateTask(editor.task.id, draft)
              else addTask(draft)
              setEditor(null)
            }}
          />
        </Modal>
      ) : null}

      {detail ? (
        <Modal title={detail.title} onClose={() => setDetailId(null)} wide>
          <div className="task-title-row">
            <span className={`badge ${detail.priority.toLowerCase()}`}>{detail.priority}</span>
            <span className="tag">{STATUS_LABEL[detail.status]}</span>
            <span className="tag">{detail.category}</span>
          </div>
          {detail.status === 'blocked' && detail.blockedReason ? (
            <p className="blocked-callout">Blocked: {detail.blockedReason}</p>
          ) : null}
          <p style={{ marginTop: 10 }}>{detail.description || 'No description yet.'}</p>
          <p className="muted" style={{ marginTop: 8 }}>
            {family ? 'Household' : teamLabel(detail.team)} · Due {detail.dueDate} · Reports to {detail.reportingManager}
          </p>
          <div className="assignee-row" style={{ marginTop: 10 }}>
            {detail.assignees.map((name) => (
              <span key={name} className="assignee-chip named" title={name}>
                {initials(name)} · {name}
              </span>
            ))}
          </div>
          <div className="pill-row" style={{ marginTop: 12 }}>
            <button
              className="btn secondary"
              type="button"
              onClick={() => {
                openEditor('edit', detail)
                setDetailId(null)
              }}
            >
              Edit
            </button>
            <select
              value={detail.status}
              aria-label="Move task status"
              onChange={(event) => requestMove(detail, event.target.value as TaskStatus)}
            >
              <option value="active">Active</option>
              <option value="blocked">Blocked</option>
              <option value="done">Done Today</option>
            </select>
          </div>

          <h3 style={{ marginTop: 18 }}>Progress Notes</h3>
          <div className="stack" style={{ marginTop: 8 }}>
            {detail.notes.map((note) => (
              <div key={note.id} className="item-card">
                <p>{note.body}</p>
                <p className="muted">
                  {note.author} · {formatStamp(note.createdAt)}
                </p>
              </div>
            ))}
            {!detail.notes.length ? <p className="muted">No progress notes yet.</p> : null}
          </div>
          <div className="field" style={{ marginTop: 10 }}>
            <label htmlFor="task-note">Add a note</label>
            <textarea id="task-note" rows={2} value={noteDraft} onChange={(event) => setNoteDraft(event.target.value)} />
          </div>
          <button
            className="btn"
            type="button"
            onClick={() => {
              addTaskNote(detail.id, noteDraft)
              setNoteDraft('')
            }}
          >
            Add note
          </button>

          <h3 style={{ marginTop: 18 }}>Revision History</h3>
          <div className="stack" style={{ marginTop: 8 }}>
            {[...detail.history].reverse().map((entry) => (
              <div key={`${entry.version}-${entry.at}`} className="item-card">
                <p>
                  v{entry.version} · {entry.author} · {formatStamp(entry.at)}
                </p>
                <p className="muted">{entry.summary}</p>
              </div>
            ))}
          </div>
        </Modal>
      ) : null}

      {blockTarget ? (
        <Modal title="Blocked reason" onClose={() => setBlockTarget(null)}>
          <div className="field">
            <label htmlFor="block-reason">What is holding this up?</label>
            <input
              id="block-reason"
              value={blockReason}
              onChange={(event) => setBlockReason(event.target.value)}
              placeholder="One line reason"
            />
          </div>
          <div className="pill-row">
            <button
              className="btn"
              type="button"
              onClick={() => {
                if (!blockReason.trim()) return
                moveTask(blockTarget.id, 'blocked', blockReason.trim())
                if (sub === 'active' || sub === 'blocked' || sub === 'done') setSubTab('active-work', 'blocked')
                setBlockTarget(null)
                setBlockReason('')
              }}
            >
              Mark Blocked
            </button>
            <button className="btn secondary" type="button" onClick={() => setBlockTarget(null)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}
    </section>
  )
}
