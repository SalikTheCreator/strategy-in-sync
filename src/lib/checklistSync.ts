import type {
  ChecklistDraftState,
  ChecklistItem,
  HelpTicket,
  KnowledgePage,
  LiveTask,
  OverflowTask,
  WorkspaceData,
} from '../types'

export const GIFT_ALLOWANCE = 50
export const OVERFLOW_BASE_POINTS = 10

export function weekKey(now: number): string {
  const date = new Date(now)
  const day = date.getDay()
  const start = new Date(date)
  start.setDate(date.getDate() - day)
  const year = start.getFullYear()
  const month = String(start.getMonth() + 1).padStart(2, '0')
  const dayNum = String(start.getDate()).padStart(2, '0')
  return `${year}-${month}-${dayNum}`
}

export function sourceLabel(origin: ChecklistItem['origin']): string {
  if (origin === 'active-work') return 'From Active Work'
  if (origin === 'overflow') return 'From Overflow'
  if (origin === 'help') return 'From Ask for Help'
  return 'Personal'
}

export function sourceTabLabel(origin: ChecklistItem['origin']): string {
  if (origin === 'active-work') return 'Active Work'
  if (origin === 'overflow') return 'Overflow'
  if (origin === 'help') return 'Ask for Help'
  return 'Checklists'
}

export function isPersonalItem(item: ChecklistItem): boolean {
  return !item.origin || item.origin === 'personal'
}

export function emptyDraft(): ChecklistDraftState {
  return { edits: {}, order: null, pendingRemoval: [] }
}

export function draftIsDirty(draft: ChecklistDraftState | undefined): boolean {
  if (!draft) return false
  return Boolean(draft.order?.length || draft.pendingRemoval.length || Object.keys(draft.edits).length)
}

export function applyDraft(items: ChecklistItem[], draft: ChecklistDraftState | undefined): ChecklistItem[] {
  if (!draft) return items
  const edited = items.map((item) => {
    const edit = draft.edits[item.id]
    return edit ? { ...item, title: edit.title, priority: edit.priority, category: edit.category } : item
  })
  if (!draft.order?.length) return edited
  const byId = new Map(edited.map((item) => [item.id, item]))
  const ordered = draft.order.map((id) => byId.get(id)).filter((item): item is ChecklistItem => Boolean(item))
  const missing = edited.filter((item) => !draft.order?.includes(item.id))
  return [...ordered, ...missing]
}

export function draftSummary(items: ChecklistItem[], draft: ChecklistDraftState | undefined): string {
  if (!draft) return 'No staged changes.'
  const parts: string[] = []
  const editCount = Object.keys(draft.edits).length
  if (editCount) parts.push(`${editCount} item${editCount === 1 ? '' : 's'} edited`)
  if (draft.order?.length) parts.push('item order changed')
  if (draft.pendingRemoval.length) {
    const titles = draft.pendingRemoval
      .map((id) => items.find((item) => item.id === id)?.title)
      .filter(Boolean)
      .map((title) => `'${title}'`)
    parts.push(
      `${draft.pendingRemoval.length} item${draft.pendingRemoval.length === 1 ? '' : 's'} moved to Personal Archive${
        titles.length ? `: ${titles.join(', ')}` : ''
      }`,
    )
  }
  return parts.join(', ') || 'No staged changes.'
}

function dueVisible(dueDate: string | undefined, today: string): boolean {
  return !dueDate || dueDate <= today
}

export function syncedItemsFor(
  workspace: WorkspaceData,
  viewer: string,
  today: string,
  workspaceKind: 'team' | 'family',
): ChecklistItem[] {
  const tasks = workspace.tasks
    .filter((task) => task.workspace === workspaceKind && task.assignees.includes(viewer) && task.status !== 'done')
    .filter((task) => dueVisible(task.dueDate, today))
    .map((task) => taskToItem(task))
  const overflow = workspace.overflowTasks
    .filter((task) => task.workspace === workspaceKind && task.claimedBy === viewer && task.status === 'claimed')
    .filter((task) => dueVisible(task.dueDate, today))
    .map((task) => overflowToItem(task))
  const help = workspace.helpTickets
    .filter((ticket) => ticket.workspace === workspaceKind && ticket.assignee === viewer && ticket.status === 'picked')
    .filter((ticket) => dueVisible(ticket.dueDate, today))
    .map((ticket) => helpToItem(ticket))
  return [...tasks, ...overflow, ...help]
}

function taskToItem(task: LiveTask): ChecklistItem {
  return {
    id: `sync-task-${task.id}`,
    title: task.title,
    priority: task.priority,
    category: task.category,
    visibility: 'Shared',
    dueLabel: task.dueDate,
    assignee: task.assignees[0] ?? '',
    source: 'Active Work',
    origin: 'active-work',
    sourceId: task.id,
    dueDate: task.dueDate,
  }
}

function overflowToItem(task: OverflowTask): ChecklistItem {
  return {
    id: `sync-overflow-${task.id}`,
    title: task.title,
    priority: task.priority,
    category: task.category,
    visibility: 'Shared',
    dueLabel: task.dueDate ?? 'Today',
    assignee: task.claimedBy ?? '',
    source: 'Overflow',
    origin: 'overflow',
    sourceId: task.id,
    dueDate: task.dueDate,
    rolledDays: task.rolledDays,
  }
}

function helpToItem(ticket: HelpTicket): ChecklistItem {
  return {
    id: `sync-help-${ticket.id}`,
    title: ticket.title,
    priority: ticket.priority,
    category: ticket.category,
    visibility: 'Shared',
    dueLabel: ticket.dueDate ?? 'Today',
    assignee: ticket.assignee ?? '',
    source: 'Ask for Help',
    origin: 'help',
    sourceId: ticket.id,
    dueDate: ticket.dueDate,
    rolledDays: ticket.rolledDays,
  }
}

export function similarKnowledge(pages: KnowledgePage[], title: string, ignoreId?: string): KnowledgePage | undefined {
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
  const needle = normalize(title)
  if (needle.length < 4) return undefined
  return pages.find((page) => {
    if (page.id === ignoreId) return false
    const hay = normalize(page.title)
    if (hay === needle || hay.includes(needle) || needle.includes(hay)) return true
    const left = new Set(needle.split(' ').filter((part) => part.length > 3))
    const overlap = hay.split(' ').filter((part) => left.has(part)).length
    return overlap >= 2
  })
}

export function giftRemaining(ledger: { giftSpent: number; weekKey: string } | undefined, currentWeek: string): number {
  if (!ledger || ledger.weekKey !== currentWeek) return GIFT_ALLOWANCE
  return Math.max(0, GIFT_ALLOWANCE - ledger.giftSpent)
}
