import { addDays, datesInRange, isoDate, parseIso, startOfWeek } from './time'
import type {
  LeaveEntry,
  PatternException,
  PatternOccurrence,
  PeopleProfile,
  RecurringPattern,
  ReminderCheckoff,
  RoleId,
  WorkspaceData,
} from '../types'

export const WEEKDAY_PILLS = [
  { id: 0, label: 'Sun' },
  { id: 1, label: 'Mon' },
  { id: 2, label: 'Tue' },
  { id: 3, label: 'Wed' },
  { id: 4, label: 'Thu' },
  { id: 5, label: 'Fri' },
  { id: 6, label: 'Sat' },
] as const

export const TIME_ZONES = [
  { id: 'America/Indiana/Indianapolis', label: 'America/Indiana/Indianapolis (ET)' },
  { id: 'America/New_York', label: 'America/New_York (ET)' },
  { id: 'America/Chicago', label: 'America/Chicago (CT)' },
  { id: 'America/Denver', label: 'America/Denver (MT)' },
  { id: 'America/Los_Angeles', label: 'America/Los_Angeles (PT)' },
] as const

export function occursOn(pattern: RecurringPattern, date: string): boolean {
  if (pattern.archived) return false
  if (date < pattern.startDate) return false
  if (!pattern.untilCancelled && pattern.endDate && date > pattern.endDate) return false
  const day = parseIso(date)
  const start = parseIso(pattern.startDate)
  if (pattern.repeat === 'once') return date === pattern.startDate
  if (pattern.repeat === 'daily') return true
  if (pattern.repeat === 'weekly') return pattern.weekdays.includes(day.getDay())
  if (pattern.repeat === 'biweekly') {
    if (!pattern.weekdays.includes(day.getDay())) return false
    const weeks = Math.round((startOfWeek(day).getTime() - startOfWeek(start).getTime()) / (7 * 86_400_000))
    return weeks % 2 === 0
  }
  if (pattern.repeat === 'monthly') return day.getDate() === start.getDate()
  return false
}

export function exceptionFor(exceptions: PatternException[], patternId: string, date: string): PatternException | undefined {
  return exceptions.find((entry) => entry.patternId === patternId && entry.date === date)
}

export function occurrenceFor(
  pattern: RecurringPattern,
  date: string,
  exceptions: PatternException[],
): PatternOccurrence | null {
  if (!occursOn(pattern, date)) return null
  const exception = exceptionFor(exceptions, pattern.id, date)
  return {
    id: `${pattern.id}:${date}`,
    patternId: pattern.id,
    date,
    title: exception?.title || pattern.title,
    kind: pattern.kind,
    startTime: exception?.startTime || pattern.startTime,
    endTime: exception?.endTime || pattern.endTime,
    visibility: pattern.visibility,
    owner: pattern.owner,
    exception: Boolean(exception),
    skip: Boolean(exception?.skip),
  }
}

export function patternVisibleTo(pattern: RecurringPattern, viewer: string | undefined): boolean {
  if (pattern.archived) return false
  if (pattern.visibility === 'Private (Only Me)') return pattern.owner === viewer
  return true
}

export function expandOccurrences(
  patterns: RecurringPattern[],
  exceptions: PatternException[],
  start: string,
  end: string,
  viewer: string | undefined,
  workspace: RecurringPattern['workspace'],
): PatternOccurrence[] {
  const dates = datesInRange(start, end)
  const visible = patterns.filter((pattern) => pattern.workspace === workspace && patternVisibleTo(pattern, viewer))
  const rows: PatternOccurrence[] = []
  for (const pattern of visible) {
    for (const date of dates) {
      const occurrence = occurrenceFor(pattern, date, exceptions)
      if (occurrence && !occurrence.skip) rows.push(occurrence)
    }
  }
  return rows
}

export function canEditPattern(role: RoleId, viewer: string, owner: string, demoAllAccess: boolean): boolean {
  if (demoAllAccess) return true
  if (viewer === owner) return true
  return role === 'manager' || role === 'admin' || role === 'super_user' || role === 'personal'
}

export function weekDates(anchor: string): string[] {
  const start = startOfWeek(parseIso(anchor))
  return Array.from({ length: 7 }, (_, index) => isoDate(addDays(start, index)))
}

export function approvedPtoOn(leave: LeaveEntry[], name: string, date: string): LeaveEntry | undefined {
  return leave.find(
    (entry) =>
      entry.person === name &&
      entry.status === 'approved' &&
      date >= entry.start &&
      date <= entry.end,
  )
}

export function workOccurrencesFor(
  workspace: WorkspaceData,
  name: string,
  date: string,
): PatternOccurrence[] {
  return (workspace.recurringPatterns ?? [])
    .filter((pattern) => pattern.owner === name && pattern.kind === 'work' && pattern.workspace === 'team' && !pattern.archived)
    .map((pattern) => occurrenceFor(pattern, date, workspace.patternExceptions ?? []))
    .filter((entry): entry is PatternOccurrence => Boolean(entry))
}

export function availabilityStatus(
  workspace: WorkspaceData,
  name: string,
  date: string,
  now: Date,
): 'Working Now' | 'Off Shift' | 'On Approved PTO' {
  if (approvedPtoOn(workspace.leaveRequests ?? [], name, date)) return 'On Approved PTO'
  const shifts = workOccurrencesFor(workspace, name, date).filter((entry) => !entry.skip)
  if (!shifts.length) return 'Off Shift'
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const today = isoDate(now)
  if (date !== today) return 'Off Shift'
  return shifts.some((shift) => clock >= shift.startTime && clock <= shift.endTime) ? 'Working Now' : 'Off Shift'
}

export function patternSummary(pattern: RecurringPattern): string {
  const days =
    pattern.repeat === 'weekly' || pattern.repeat === 'biweekly'
      ? pattern.weekdays
          .slice()
          .sort()
          .map((day) => WEEKDAY_PILLS.find((entry) => entry.id === day)?.label)
          .filter(Boolean)
          .join('/')
      : pattern.repeat === 'daily'
        ? 'Daily'
        : pattern.repeat === 'monthly'
          ? 'Monthly'
          : 'Once'
  const until = pattern.untilCancelled ? 'until cancelled' : pattern.endDate ? `until ${pattern.endDate}` : ''
  return `${days} · ${pattern.startTime}–${pattern.endTime}${until ? ` · ${until}` : ''}`
}

export function reminderDone(
  checkoffs: ReminderCheckoff[],
  patternId: string,
  date: string,
  owner: string,
): boolean {
  return checkoffs.some((entry) => entry.patternId === patternId && entry.date === date && entry.owner === owner)
}

export function localTimeLabel(timeZone: string, now: number): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(now))
  } catch {
    return new Date(now).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  }
}

export function profileFor(profiles: PeopleProfile[], name: string): PeopleProfile | undefined {
  return profiles.find((entry) => entry.name === name)
}

export function timeZoneLabel(timeZone: string): string {
  return TIME_ZONES.find((entry) => entry.id === timeZone)?.label ?? timeZone
}
