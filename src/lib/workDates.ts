import { formatClock, formatNoteDay, formatShortDate, isoDate } from './time'
import type {
  AppNotification,
  HelpTicket,
  LiveTask,
  OverflowTask,
  Priority,
  TaskNote,
  WorkDateDraft,
  WorkKind,
  WorkspaceData,
} from '../types'

export type DatedWork = {
  id: string
  title: string
  priority: Priority
  dueDate?: string
  startDate?: string
  ongoing?: boolean
  updateDueDate?: string
  updateDueTime?: string
  notes?: TaskNote[]
  team?: LiveTask['team']
  status?: string
}

export type CalendarWorkMark = {
  id: string
  date: string
  kind: 'deadline' | 'update'
  title: string
  label: string
  priority: Priority
  source: WorkKind
  sourceId: string
  team?: LiveTask['team']
}

export function emptyDateDraft(today: string): WorkDateDraft {
  return {
    startDate: today,
    dueDate: today,
    ongoing: false,
    updateDueDate: '',
    updateDueTime: '',
  }
}

export function dateDraftFrom(item: DatedWork, today: string): WorkDateDraft {
  return {
    startDate: item.startDate ?? '',
    dueDate: item.ongoing ? '' : (item.dueDate ?? today),
    ongoing: Boolean(item.ongoing),
    updateDueDate: item.updateDueDate ?? '',
    updateDueTime: item.updateDueTime ?? '',
  }
}

export function applyDateDraft<T extends DatedWork>(item: T, draft: WorkDateDraft): T {
  return {
    ...item,
    startDate: draft.startDate || undefined,
    dueDate: draft.ongoing ? item.dueDate || draft.dueDate : draft.dueDate,
    ongoing: draft.ongoing,
    updateDueDate: draft.updateDueDate || undefined,
    updateDueTime: draft.updateDueDate ? draft.updateDueTime || '16:00' : undefined,
  }
}

export function notesOf(item: { notes?: TaskNote[] }): TaskNote[] {
  return item.notes ?? []
}

export function latestNote(notes: TaskNote[]): TaskNote | undefined {
  return [...notes].sort((a, b) => b.createdAt - a.createdAt)[0]
}

export function noteDay(createdAt: number): string {
  return isoDate(new Date(createdAt))
}

export function hasNoteOnDay(notes: TaskNote[], day: string): boolean {
  return notes.some((note) => noteDay(note.createdAt) === day)
}

export function needsUpdate(
  item: { updateDueDate?: string; notes?: TaskNote[]; status?: string },
  today: string,
): boolean {
  if (!item.updateDueDate || item.updateDueDate > today) return false
  if (item.status === 'done' || item.status === 'resolved') return false
  return !hasNoteOnDay(notesOf(item), today)
}

export function updateNeededLabel(item: { updateDueDate?: string; updateDueTime?: string }, today: string): string {
  const time = item.updateDueTime ? formatClock(item.updateDueTime) : 'end of day'
  if (item.updateDueDate && item.updateDueDate < today) {
    return `Update Needed (by ${formatShortDate(item.updateDueDate)} · ${time})`
  }
  return `Update Needed (by ${time})`
}

export function deadlineLabel(item: DatedWork): string {
  if (item.ongoing) return 'Ongoing'
  if (!item.dueDate) return 'No deadline'
  return `Deadline ${formatShortDate(item.dueDate)}`
}

export function updateDueLabel(item: DatedWork): string | undefined {
  if (!item.updateDueDate) return undefined
  const time = item.updateDueTime ? ` · ${formatClock(item.updateDueTime)}` : ''
  return `Update Due ${formatShortDate(item.updateDueDate)}${time}`
}

export function mentionNames(family: boolean, roster?: string[]): string[] {
  if (roster?.length) return roster
  if (family) return ['Alex Rivera', 'Household']
  return ['Maya Chen', 'Elena Torres', 'Devon Brooks', 'Priya Patel', 'Jordan Lee', 'Samira Vance']
}

export function parseMentions(body: string, names: string[]): string[] {
  const found: string[] = []
  const ordered = [...names].sort((a, b) => b.length - a.length)
  for (const name of ordered) {
    if (body.includes(`@${name}`) && !found.includes(name)) found.push(name)
  }
  return found
}

export function groupNotesByDay(notes: TaskNote[]): { day: string; label: string; notes: TaskNote[] }[] {
  const groups = new Map<string, TaskNote[]>()
  for (const note of [...notes].sort((a, b) => b.createdAt - a.createdAt)) {
    const day = noteDay(note.createdAt)
    const list = groups.get(day) ?? []
    list.push(note)
    groups.set(day, list)
  }
  return [...groups.entries()].map(([day, entries]) => ({
    day,
    label: formatNoteDay(day),
    notes: entries.sort((a, b) => a.createdAt - b.createdAt),
  }))
}

export function workVisibleOnToday(item: DatedWork, today: string): boolean {
  if (item.ongoing) return true
  if (item.updateDueDate && item.updateDueDate <= today) return true
  return !item.dueDate || item.dueDate <= today
}

function markFrom(item: DatedWork, source: WorkKind): CalendarWorkMark[] {
  if (item.status === 'done' || item.status === 'resolved') return []
  const marks: CalendarWorkMark[] = []
  if (!item.ongoing && item.dueDate) {
    marks.push({
      id: `${source}-${item.id}-deadline`,
      date: item.dueDate,
      kind: 'deadline',
      title: item.title,
      label: `Deadline · ${item.title}`,
      priority: item.priority,
      source,
      sourceId: item.id,
      team: item.team,
    })
  }
  if (item.updateDueDate) {
    const time = item.updateDueTime ? ` ${formatClock(item.updateDueTime)}` : ''
    marks.push({
      id: `${source}-${item.id}-update`,
      date: item.updateDueDate,
      kind: 'update',
      title: item.title,
      label: `Update Due${time} · ${item.title}`,
      priority: item.priority,
      source,
      sourceId: item.id,
      team: item.team,
    })
  }
  return marks
}

export function calendarWorkMarks(workspace: WorkspaceData, workspaceKind: 'team' | 'family'): CalendarWorkMark[] {
  const tasks = workspace.tasks
    .filter((task) => task.workspace === workspaceKind)
    .flatMap((task) => markFrom(task, 'task'))
  const overflow = workspace.overflowTasks
    .filter((task) => task.workspace === workspaceKind && task.status !== 'done')
    .flatMap((task) => markFrom(task, 'overflow'))
  const help = workspace.helpTickets
    .filter((ticket) => ticket.workspace === workspaceKind && ticket.status !== 'resolved')
    .flatMap((ticket) => markFrom(ticket, 'help'))
  return [...tasks, ...overflow, ...help]
}

export function findWork(
  workspace: WorkspaceData,
  kind: WorkKind,
  id: string,
): LiveTask | OverflowTask | HelpTicket | undefined {
  if (kind === 'task') return workspace.tasks.find((entry) => entry.id === id)
  if (kind === 'overflow') return workspace.overflowTasks.find((entry) => entry.id === id)
  return workspace.helpTickets.find((entry) => entry.id === id)
}

export function tabForWork(kind: WorkKind): 'active-work' | 'overflow' | 'help' {
  if (kind === 'overflow') return 'overflow'
  if (kind === 'help') return 'help'
  return 'active-work'
}

export function reminderNotifications(
  workspace: WorkspaceData,
  viewer: string,
  today: string,
  workspaceKind: 'team' | 'family',
  existing: AppNotification[],
): AppNotification[] {
  const known = new Set(existing.map((entry) => entry.id))
  const created: AppNotification[] = []
  const stamp = Date.parse(`${today}T08:00:00`)

  function consider(
    kind: WorkKind,
    item: DatedWork & { assignees?: string[]; claimedBy?: string; assignee?: string },
    assigned: boolean,
  ) {
    if (!assigned) return
    if (needsUpdate(item, today)) {
      const id = `upd-${kind}-${item.id}-${today}`
      if (!known.has(id)) {
        created.push({
          id,
          recipient: viewer,
          category: 'update',
          title: `Update Needed · ${item.title}`,
          body: updateNeededLabel(item, today),
          createdAt: stamp,
          read: false,
          tab: tabForWork(kind),
          workKind: kind,
          workId: item.id,
        })
      }
    }
    if (!item.ongoing && item.dueDate && item.dueDate <= addDay(today, 1) && item.status !== 'done' && item.status !== 'resolved') {
      const id = `dl-${kind}-${item.id}-${item.dueDate}`
      if (!known.has(id)) {
        created.push({
          id,
          recipient: viewer,
          category: 'deadlines',
          title: `Deadline · ${item.title}`,
          body: item.dueDate === today ? 'Deadline is today.' : `Deadline ${formatShortDate(item.dueDate)}.`,
          createdAt: stamp,
          read: false,
          tab: tabForWork(kind),
          workKind: kind,
          workId: item.id,
        })
      }
    }
  }

  for (const task of workspace.tasks.filter((entry) => entry.workspace === workspaceKind && entry.status !== 'done')) {
    consider('task', task, task.assignees.includes(viewer))
  }
  for (const task of workspace.overflowTasks.filter((entry) => entry.workspace === workspaceKind && entry.status === 'claimed')) {
    consider('overflow', task, task.claimedBy === viewer)
  }
  for (const ticket of workspace.helpTickets.filter((entry) => entry.workspace === workspaceKind && entry.status === 'picked')) {
    consider('help', ticket, ticket.assignee === viewer)
  }
  return created
}

function addDay(day: string, amount: number): string {
  const date = new Date(`${day}T00:00:00`)
  date.setDate(date.getDate() + amount)
  return isoDate(date)
}
