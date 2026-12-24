import { needsUpdate, notesOf, updateNeededLabel, workVisibleOnToday } from './workDates'
import type {
  AppNotification,
  ChecklistDraftState,
  ChecklistItem,
  HelpTicket,
  KnowledgePage,
  LiveTask,
  NotificationPrefs,
  OverflowTask,
  SocialPost,
  WorkspaceData,
} from '../types'
import { suggestKnowledgePages } from './knowledge'
import { isSocialEvent, postEventLabel, rsvpOf } from './social'

export const GIFT_ALLOWANCE = 50
export const OVERFLOW_BASE_POINTS = 10
export const HELP_BASE_POINTS = 10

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
  if (origin === 'mention') return '@Mention'
  if (origin === 'social') return 'From Social'
  if (origin === 'reminder') return 'Recurring reminder'
  return 'Personal'
}

export function sourceTabLabel(origin: ChecklistItem['origin']): string {
  if (origin === 'active-work') return 'Active Work'
  if (origin === 'overflow') return 'Overflow'
  if (origin === 'help') return 'Ask for Help'
  if (origin === 'mention') return 'the note'
  if (origin === 'social') return 'Social'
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

export function syncedItemsFor(
  workspace: WorkspaceData,
  viewer: string,
  today: string,
  workspaceKind: 'team' | 'family',
  prefs?: NotificationPrefs,
  notifications: AppNotification[] = [],
): ChecklistItem[] {
  const showUpdates = prefs?.update.checklist !== false
  const tasks = workspace.tasks
    .filter((task) => task.workspace === workspaceKind && task.assignees.includes(viewer) && task.status !== 'done')
    .filter(
      (task) =>
        workVisibleOnToday(task, today) ||
        (showUpdates && needsUpdate(task, today)) ||
        Boolean(task.delegatedNames?.includes(viewer)),
    )
    .map((task) => taskToItem(task, today, showUpdates, viewer))
  const overflow = workspace.overflowTasks
    .filter(
      (task) =>
        task.workspace === workspaceKind &&
        task.status !== 'done' &&
        (task.claimedBy === viewer || (task.helpers ?? []).includes(viewer) || (task.delegatedNames ?? []).includes(viewer)),
    )
    .filter(
      (task) =>
        workVisibleOnToday(task, today) ||
        (showUpdates && needsUpdate(task, today)) ||
        Boolean(task.delegatedNames?.includes(viewer) || (task.helpers ?? []).includes(viewer)),
    )
    .map((task) => overflowToItem(task, today, showUpdates, viewer))
  const helpAssigned = workspace.helpTickets
    .filter(
      (ticket) =>
        ticket.workspace === workspaceKind &&
        ticket.status === 'picked' &&
        (ticket.assignee === viewer || (ticket.helpers ?? []).includes(viewer) || (ticket.delegatedNames ?? []).includes(viewer)),
    )
    .filter(
      (ticket) =>
        workVisibleOnToday(ticket, today) ||
        (showUpdates && needsUpdate(ticket, today)) ||
        Boolean(ticket.delegatedNames?.includes(viewer) || (ticket.helpers ?? []).includes(viewer)),
    )
    .map((ticket) => helpToItem(ticket, today, showUpdates, viewer))
  const helpRequested = workspace.helpTickets
    .filter(
      (ticket) =>
        ticket.workspace === workspaceKind &&
        ticket.from === viewer &&
        (ticket.status === 'open' || ticket.status === 'picked') &&
        !helpAssigned.some((item) => item.sourceId === ticket.id),
    )
    .map((ticket) => requesterHelpToItem(ticket))
  const help = [...helpAssigned, ...helpRequested]
  const mentions =
    prefs?.mentions.checklist === false
      ? []
      : notifications
          .filter((entry) => entry.recipient === viewer && entry.category === 'mentions' && !entry.read)
          .map((entry) => mentionToItem(entry))
  const social = workspace.socialPosts
    .filter((post) => post.workspace === workspaceKind && isSocialEvent(post) && rsvpOf(post, viewer))
    .filter((post) => !post.eventDate || post.eventDate >= today)
    .map((post) => socialToItem(post, workspace.hobbyGroups, viewer))
  return [...mentions, ...social, ...tasks, ...overflow, ...help]
}

function socialToItem(post: SocialPost, groups: WorkspaceData['hobbyGroups'], viewer: string): ChecklistItem {
  const rsvp = rsvpOf(post, viewer) ?? 'interested'
  const when = [post.eventDate, post.eventStart].filter(Boolean).join(' · ')
  return {
    id: `sync-social-${post.id}`,
    title: postEventLabel(post, groups),
    priority: 'P3',
    category: 'Admin',
    visibility: 'Shared',
    dueLabel: when || 'Social event',
    assignee: viewer,
    source: 'Social',
    origin: 'social',
    sourceId: post.id,
    dueDate: post.eventDate,
    socialRsvp: rsvp,
  }
}

function delegatedByFor(item: { delegatedBy?: string; delegatedNames?: string[] }, viewer: string): string | undefined {
  return item.delegatedNames?.includes(viewer) ? item.delegatedBy : undefined
}

function taskToItem(task: LiveTask, today: string, showUpdates: boolean, viewer: string): ChecklistItem {
  return {
    id: `sync-task-${task.id}`,
    title: task.title,
    priority: task.priority,
    category: task.category,
    visibility: 'Shared',
    dueLabel: task.ongoing ? 'Ongoing' : task.dueDate,
    assignee: task.assignees[0] ?? '',
    source: 'Active Work',
    origin: 'active-work',
    sourceId: task.id,
    dueDate: task.dueDate,
    updateNeeded: showUpdates && needsUpdate(task, today) ? updateNeededLabel(task, today) : undefined,
    workKind: 'task',
    delegatedBy: delegatedByFor(task, viewer),
  }
}

function overflowToItem(task: OverflowTask, today: string, showUpdates: boolean, viewer: string): ChecklistItem {
  return {
    id: `sync-overflow-${task.id}`,
    title: task.title,
    priority: task.priority,
    category: task.category,
    visibility: 'Shared',
    dueLabel: task.ongoing ? 'Ongoing' : (task.dueDate ?? 'Today'),
    assignee: task.claimedBy ?? '',
    source: 'Overflow',
    origin: 'overflow',
    sourceId: task.id,
    dueDate: task.dueDate,
    rolledDays: task.rolledDays,
    updateNeeded: showUpdates && needsUpdate({ ...task, notes: notesOf(task) }, today) ? updateNeededLabel(task, today) : undefined,
    workKind: 'overflow',
    delegatedBy: delegatedByFor(task, viewer),
  }
}

function helpToItem(ticket: HelpTicket, today: string, showUpdates: boolean, viewer: string): ChecklistItem {
  return {
    id: `sync-help-${ticket.id}`,
    title: ticket.title,
    priority: ticket.priority,
    category: ticket.category,
    visibility: 'Shared',
    dueLabel: ticket.ongoing ? 'Ongoing' : (ticket.dueDate ?? 'Today'),
    assignee: ticket.assignee ?? '',
    source: 'Ask for Help',
    origin: 'help',
    sourceId: ticket.id,
    dueDate: ticket.dueDate,
    rolledDays: ticket.rolledDays,
    updateNeeded: showUpdates && needsUpdate({ ...ticket, notes: notesOf(ticket) }, today) ? updateNeededLabel(ticket, today) : undefined,
    workKind: 'help',
    delegatedBy: delegatedByFor(ticket, viewer),
  }
}

function requesterHelpToItem(ticket: HelpTicket): ChecklistItem {
  const helpReady = Boolean(ticket.helpUpdatedAt && ticket.helpUpdatedAt > (ticket.helpSeenAt ?? 0))
  return {
    id: `sync-help-own-${ticket.id}`,
    title: ticket.title,
    priority: ticket.priority,
    category: ticket.category,
    visibility: 'Shared',
    dueLabel: ticket.ongoing ? 'Ongoing' : (ticket.dueDate ?? 'Open'),
    assignee: ticket.from,
    source: helpReady ? 'From Ask for Help · New Help Added' : 'From Ask for Help · Waiting on Help',
    origin: 'help',
    sourceId: ticket.id,
    dueDate: ticket.dueDate,
    workKind: 'help',
    requesterHelp: true,
    helpReady,
  }
}

function mentionToItem(entry: AppNotification): ChecklistItem {
  return {
    id: `sync-mention-${entry.id}`,
    title: entry.title,
    priority: 'P3',
    category: 'Admin',
    visibility: 'Private',
    dueLabel: 'Today',
    assignee: entry.recipient,
    source: entry.body,
    origin: 'mention',
    sourceId: entry.workId,
    dueDate: undefined,
    workKind: entry.workKind,
    notificationId: entry.id,
  }
}

export function similarKnowledge(pages: KnowledgePage[], title: string, ignoreId?: string): KnowledgePage | undefined {
  return suggestKnowledgePages(pages, title, '', [], ignoreId)[0]
}

export function giftRemaining(ledger: { giftSpent: number; weekKey: string } | undefined, currentWeek: string): number {
  if (!ledger || ledger.weekKey !== currentWeek) return GIFT_ALLOWANCE
  return Math.max(0, GIFT_ALLOWANCE - ledger.giftSpent)
}
