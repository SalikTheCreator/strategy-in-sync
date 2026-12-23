import { addHour, parseClock } from './lib/time'
import type {
  ArchivedTask,
  CalendarEvent,
  Checklist,
  EntryType,
  EventCategory,
  EventScope,
  HelpThread,
  HelpTicket,
  KnowledgeArticle,
  KnowledgePage,
  LeaveEntry,
  LiveChecklist,
  LiveTask,
  OverflowTask,
  PointLedger,
  Persona,
  ResolvedHelp,
  SessionTimeoutOption,
  SisEvent,
  StaffHours,
  TeamId,
  WorkItem,
  WorkspaceData,
  WorkspaceKind,
} from './types'

export const COMPANY = 'Northstar Ops'

export const SESSION_TIMEOUTS: SessionTimeoutOption[] = [
  { id: '15m', label: '15 min — Shared PC', hint: 'Shared office computer', ms: 15 * 60 * 1000 },
  { id: '8h', label: '8 hours — Full Shift', hint: 'One working shift', ms: 8 * 60 * 60 * 1000 },
  { id: '7d', label: '7 days — Trusted Device', hint: 'A device you use often', ms: 7 * 24 * 60 * 60 * 1000 },
  { id: '30d', label: '30 days — Personal/Home', hint: 'Your own computer or phone', ms: 30 * 24 * 60 * 60 * 1000 },
]

export const STORAGE_MODES = [
  { id: 'device' as const, label: 'This Device Only' },
  { id: 'cloud' as const, label: 'Cloud Sync' },
  { id: 'local-network' as const, label: 'Local Network' },
]

export const ACCENT_PRESETS = [
  { id: 'forest' as const, label: 'Forest Green', swatch: '#1e4d46' },
  { id: 'slate' as const, label: 'Slate Blue', swatch: '#3b5b8c' },
  { id: 'charcoal' as const, label: 'Warm Charcoal', swatch: '#5c5346' },
]

export const TEAMS: { id: TeamId; label: string }[] = [
  { id: 'timeclock', label: 'Timeclock' },
  { id: 'servicenow', label: 'ServiceNow' },
  { id: 'jira', label: 'Jira' },
  { id: 'management', label: 'Management' },
  { id: 'company', label: 'Whole Company' },
]

export const EVENT_SCOPES: { id: EventScope; label: string }[] = [
  { id: 'company', label: 'Whole Company' },
  { id: 'operations', label: 'Operations' },
  { id: 'payroll', label: 'Payroll & Finance' },
  { id: 'customer-care', label: 'Customer Care' },
  { id: 'timeclock', label: 'Timeclock' },
  { id: 'servicenow', label: 'ServiceNow' },
  { id: 'jira', label: 'Jira' },
  { id: 'management', label: 'Management' },
  { id: 'private', label: 'Private (Only Me)' },
]

export const FAMILY_SCOPES: { id: EventScope; label: string }[] = [
  { id: 'household', label: 'Household' },
  { id: 'private', label: 'Private (Only Me)' },
]

export const EVENT_CATEGORIES: EventCategory[] = [
  'System Outage',
  'Meeting',
  'Deadline',
  'Birthday',
  'PTO / Leave',
  'Holiday',
  'Milestone',
  'Task',
]

export const ENTRY_TYPES: EntryType[] = ['Event', 'Holiday', 'PTO / Leave', 'Deadline', 'Milestone', 'Task']

export const CALENDAR_PRESETS = [
  { id: 'all' as const, label: 'All' },
  { id: 'big' as const, label: 'Big Events Only' },
  { id: 'pto' as const, label: 'PTO & Coverage' },
  { id: 'holidays' as const, label: 'Holidays' },
  { id: 'private' as const, label: 'Private Only' },
]

export const STAFF_HOURS: StaffHours[] = [
  { name: 'Maya Chen', weeklyHours: 36, capHours: 40 },
  { name: 'Devon Brooks', weeklyHours: 38, capHours: 40 },
  { name: 'Priya Patel', weeklyHours: 32, capHours: 40 },
  { name: 'Jordan Lee', weeklyHours: 34, capHours: 40 },
  { name: 'Samira Vance', weeklyHours: 30, capHours: 40 },
  { name: 'Elena Torres', weeklyHours: 40, capHours: 40 },
  { name: 'Alex Rivera', weeklyHours: 20, capHours: 40 },
]

export function staffHoursFor(name: string): StaffHours {
  return STAFF_HOURS.find((entry) => entry.name === name) ?? { name, weeklyHours: 32, capHours: 40 }
}

export function hoursBetween(startTime: string, endTime: string): number {
  const toMinutes = (value: string) => {
    const [hourRaw, minuteRaw] = value.split(':')
    return Number(hourRaw) * 60 + Number(minuteRaw || 0)
  }
  const delta = toMinutes(endTime) - toMinutes(startTime)
  if (!Number.isFinite(delta) || delta <= 0) return 8
  return Math.round((delta / 60) * 10) / 10
}

export function coverageProjection(name: string, shiftHours = 8) {
  const profile = staffHoursFor(name)
  const projectedHours = profile.weeklyHours + shiftHours
  return {
    ...profile,
    shiftHours,
    projectedHours,
    exceedsCap: projectedHours > profile.capHours,
  }
}

export function swapProjection(offerer: string, poster: string, postedHours: number, returnHours: number) {
  const offererProfile = staffHoursFor(offerer)
  const posterProfile = staffHoursFor(poster)
  const projectedHours = offererProfile.weeklyHours - returnHours + postedHours
  const posterProjectedHours = posterProfile.weeklyHours - postedHours + returnHours
  return {
    weeklyHours: offererProfile.weeklyHours,
    capHours: offererProfile.capHours,
    shiftHours: postedHours,
    projectedHours,
    exceedsCap: projectedHours > offererProfile.capHours,
    posterWeeklyHours: posterProfile.weeklyHours,
    posterCapHours: posterProfile.capHours,
    posterProjectedHours,
    posterExceedsCap: posterProjectedHours > posterProfile.capHours,
  }
}

export const REPORTING_MANAGERS = ['Elena Torres', 'Jordan Lee'] as const

export const SHIFT_REQUEST_TYPES = [
  { id: 'cover' as const, label: 'Cover Only' },
  { id: 'swap' as const, label: 'Swap Only' },
  { id: 'either' as const, label: 'Either (Cover or Swap)' },
]

export const CHECKLIST_CATEGORIES = [
  'Potential Failure',
  'System Enhancement',
  'Timeclock',
  'Geofencing',
  'Admin',
] as const

export const FAMILY_CHECKLIST_CATEGORIES = ['Home', 'Family'] as const

export const PRIORITIES = ['P1', 'P2', 'P3', 'P4'] as const

export const LEAVE_TYPES = ['PTO', 'Sick', 'Personal', 'Family', 'Unpaid'] as const

export const PERSONAS: Persona[] = [
  {
    id: 'maya',
    name: 'Maya Chen',
    firstName: 'Maya',
    email: 'maya.chen@northstarops.example',
    username: 'maya',
    roleLabel: 'Everyday Employee',
    role: 'employee',
    title: 'Operations associate',
    defaultMode: 'simple',
    workspace: 'team',
    teams: ['timeclock', 'servicenow'],
  },
  {
    id: 'elena',
    name: 'Elena Torres',
    firstName: 'Elena',
    email: 'elena.torres@northstarops.example',
    username: 'elena',
    roleLabel: 'Team Manager',
    role: 'manager',
    title: 'Shift manager',
    defaultMode: 'power',
    workspace: 'team',
    teams: ['timeclock', 'servicenow', 'jira', 'management'],
  },
  {
    id: 'alex',
    name: 'Alex Rivera',
    firstName: 'Alex',
    email: 'alex.rivera@northstarops.example',
    username: 'alex',
    roleLabel: 'Personal / Family',
    role: 'personal',
    title: 'Household workspace',
    defaultMode: 'simple',
    workspace: 'family',
    teams: ['company'],
  },
]

export const TEAMMATES = [
  'Maya Chen',
  'Elena Torres',
  'Devon Brooks',
  'Priya Patel',
  'Jordan Lee',
  'Samira Vance',
  'Alex Rivera',
]

export const MAIN_TABS = [
  { id: 'checklists' as const, label: 'Checklists', short: 'Lists' },
  { id: 'calendar' as const, label: 'Calendar', short: 'Calendar' },
  { id: 'schedule' as const, label: 'Schedule', short: 'Schedule' },
  { id: 'active-work' as const, label: 'Active Work', short: 'Work' },
  { id: 'help' as const, label: 'Ask for Help', short: 'Help' },
  { id: 'overflow' as const, label: 'Overflow', short: 'Overflow' },
  { id: 'knowledge' as const, label: 'Knowledge', short: 'Knowledge' },
  { id: 'archive' as const, label: 'Archive', short: 'Archive' },
]

export const FAMILY_SUB_TABS: Record<string, { id: string; label: string }[]> = {
  checklists: [
    { id: 'today', label: 'Today' },
    { id: 'midday', label: 'Midday' },
    { id: 'afternoon', label: 'Afternoon' },
    { id: 'standup', label: 'Morning Plan' },
    { id: 'new', label: '+ New Checklist' },
  ],
  calendar: [],
  schedule: [
    { id: 'sheet', label: 'Schedule Sheet' },
    { id: 'pto', label: 'PTO & Leave' },
    { id: 'swaps', label: 'Shift Swaps' },
    { id: 'approvals', label: 'Approvals' },
  ],
  'active-work': [
    { id: 'all', label: 'All Tasks' },
    { id: 'active', label: 'Active' },
    { id: 'blocked', label: 'Blocked' },
    { id: 'done', label: 'Done Today' },
  ],
  help: [
    { id: 'open', label: 'Open Tickets' },
    { id: 'ask', label: '+ Ask for Help' },
  ],
  overflow: [
    { id: 'open', label: 'Open' },
    { id: 'mine', label: 'Mine' },
    { id: 'done', label: 'Done' },
  ],
  knowledge: [{ id: 'library', label: 'Library' }],
  archive: [
    { id: 'checklists', label: 'Checklists' },
    { id: 'events', label: 'Events' },
    { id: 'tasks', label: 'Tasks' },
    { id: 'help', label: 'Resolved Help' },
  ],
  settings: [
    { id: 'storage', label: 'Storage & Sync' },
    { id: 'session', label: 'Session & Devices' },
    { id: 'appearance', label: 'Appearance' },
    { id: 'workspace', label: 'Workspace Mode' },
    { id: 'permissions', label: 'Permissions' },
  ],
}

export const SUB_TABS: Record<string, { id: string; label: string }[]> = {
  checklists: [
    { id: 'today', label: 'Today' },
    { id: 'midday', label: '1PM–2PM Checklist' },
    { id: 'afternoon', label: '3PM Checklist' },
    { id: 'standup', label: 'Morning Standup' },
    { id: 'new', label: '+ New Checklist' },
  ],
  calendar: [],
  schedule: [
    { id: 'sheet', label: 'Schedule Sheet' },
    { id: 'pto', label: 'PTO & Leave' },
    { id: 'swaps', label: 'Shift Swaps' },
    { id: 'approvals', label: 'Approvals' },
  ],
  'active-work': [
    { id: 'all', label: 'All Tasks' },
    { id: 'active', label: 'Active' },
    { id: 'blocked', label: 'Blocked' },
    { id: 'done', label: 'Done Today' },
  ],
  help: [
    { id: 'open', label: 'Open Tickets' },
    { id: 'ask', label: '+ Ask for Help' },
  ],
  overflow: [
    { id: 'open', label: 'Open' },
    { id: 'mine', label: 'Mine' },
    { id: 'done', label: 'Done' },
  ],
  knowledge: [{ id: 'library', label: 'Library' }],
  archive: [
    { id: 'checklists', label: 'Checklists' },
    { id: 'events', label: 'Events' },
    { id: 'tasks', label: 'Tasks' },
    { id: 'help', label: 'Resolved Help' },
  ],
  settings: [
    { id: 'storage', label: 'Storage & Sync' },
    { id: 'session', label: 'Session & Devices' },
    { id: 'appearance', label: 'Appearance' },
    { id: 'workspace', label: 'Workspace Mode' },
    { id: 'permissions', label: 'Permissions' },
  ],
}

const teamChecklists: Checklist[] = [
  {
    id: 'today',
    name: 'Today',
    items: [
      {
        id: 't1',
        title: 'Clear overnight punch exceptions before the floor opens',
        priority: 'P1',
        category: 'Potential Failure',
        visibility: 'Shared',
        dueLabel: '8:30 AM',
        assignee: 'Maya Chen',
        source: 'Timeclock queue',
      },
      {
        id: 't2',
        title: 'Recheck missed geofence punches for Store 14',
        priority: 'P1',
        category: 'Geofencing',
        visibility: 'Shared',
        dueLabel: '9:00 AM',
        assignee: 'Devon Brooks',
        source: 'Geofence monitor',
      },
      {
        id: 't3',
        title: 'Confirm ServiceNow incident notes from last night',
        priority: 'P2',
        category: 'Admin',
        visibility: 'Shared',
        dueLabel: '10:00 AM',
        assignee: 'Priya Patel',
        source: 'ServiceNow',
      },
      {
        id: 't4',
        title: 'Draft punch-rounding enhancement for Thursday review',
        priority: 'P3',
        category: 'System Enhancement',
        visibility: 'Publishes Thu 9 AM',
        dueLabel: 'Thu 9:00 AM',
        assignee: 'Maya Chen',
        source: 'Jira',
      },
      {
        id: 't5',
        title: 'File personal shift notes',
        priority: 'P4',
        category: 'Admin',
        visibility: 'Private',
        dueLabel: 'End of shift',
        assignee: 'Maya Chen',
        source: 'Personal',
      },
    ],
  },
  {
    id: 'midday',
    name: '1PM–2PM Checklist',
    items: [
      {
        id: 'm1',
        title: 'Sweep midday missed punches',
        priority: 'P1',
        category: 'Timeclock',
        visibility: 'Shared',
        dueLabel: '1:15 PM',
        assignee: 'Maya Chen',
        source: 'Timeclock queue',
      },
      {
        id: 'm2',
        title: 'Age open ServiceNow tickets older than 4 hours',
        priority: 'P2',
        category: 'Potential Failure',
        visibility: 'Shared',
        dueLabel: '1:40 PM',
        assignee: 'Samira Vance',
        source: 'ServiceNow',
      },
      {
        id: 'm3',
        title: 'Update Jira board with lunch-cover handoff',
        priority: 'P3',
        category: 'Admin',
        visibility: 'Shared',
        dueLabel: '2:00 PM',
        assignee: 'Jordan Lee',
        source: 'Jira',
      },
    ],
  },
  {
    id: 'afternoon',
    name: '3PM Checklist',
    items: [
      {
        id: 'a1',
        title: 'Confirm late-shift geofence coverage',
        priority: 'P1',
        category: 'Geofencing',
        visibility: 'Shared',
        dueLabel: '3:10 PM',
        assignee: 'Devon Brooks',
        source: 'Geofence monitor',
      },
      {
        id: 'a2',
        title: 'Reconcile Timeclock totals with scheduled hours',
        priority: 'P2',
        category: 'Timeclock',
        visibility: 'Shared',
        dueLabel: '3:30 PM',
        assignee: 'Maya Chen',
        source: 'Timeclock queue',
      },
      {
        id: 'a3',
        title: 'Park unfinished enhancement notes for tomorrow',
        priority: 'P4',
        category: 'System Enhancement',
        visibility: 'Private',
        dueLabel: '3:50 PM',
        assignee: 'Maya Chen',
        source: 'Personal',
      },
    ],
  },
  {
    id: 'standup',
    name: 'Morning Standup',
    items: [
      {
        id: 's1',
        title: 'Share overnight blockers with Elena',
        priority: 'P1',
        category: 'Admin',
        visibility: 'Shared',
        dueLabel: '8:05 AM',
        assignee: 'Maya Chen',
        source: 'Standup',
      },
      {
        id: 's2',
        title: 'Call out Store 14 geofence risk',
        priority: 'P2',
        category: 'Geofencing',
        visibility: 'Shared',
        dueLabel: '8:10 AM',
        assignee: 'Devon Brooks',
        source: 'Standup',
      },
      {
        id: 's3',
        title: 'Note Jira items waiting on Management',
        priority: 'P3',
        category: 'Admin',
        visibility: 'Shared',
        dueLabel: '8:15 AM',
        assignee: 'Priya Patel',
        source: 'Jira',
      },
    ],
  },
]

const familyChecklists: Checklist[] = [
  {
    id: 'today',
    name: 'Today',
    items: [
      {
        id: 'ft1',
        title: 'Pack lunches and check backpacks',
        priority: 'P1',
        category: 'Family',
        visibility: 'Shared',
        dueLabel: '7:20 AM',
        assignee: 'Alex Rivera',
        source: 'Household',
      },
      {
        id: 'ft2',
        title: 'Confirm after-school pickup window',
        priority: 'P1',
        category: 'Family',
        visibility: 'Shared',
        dueLabel: '2:45 PM',
        assignee: 'Alex Rivera',
        source: 'Family calendar',
      },
      {
        id: 'ft3',
        title: 'Pay the community center invoice',
        priority: 'P2',
        category: 'Home',
        visibility: 'Private',
        dueLabel: 'Today',
        assignee: 'Alex Rivera',
        source: 'Home',
      },
      {
        id: 'ft4',
        title: 'Sketch weekend grocery list',
        priority: 'P3',
        category: 'Home',
        visibility: 'Shared',
        dueLabel: 'Evening',
        assignee: 'Alex Rivera',
        source: 'Household',
      },
      {
        id: 'ft5',
        title: 'Water the balcony plants',
        priority: 'P4',
        category: 'Home',
        visibility: 'Private',
        dueLabel: 'Anytime',
        assignee: 'Alex Rivera',
        source: 'Home',
      },
    ],
  },
  {
    id: 'midday',
    name: 'Midday',
    items: [
      {
        id: 'fm1',
        title: 'Start the slow cooker for dinner',
        priority: 'P2',
        category: 'Home',
        visibility: 'Shared',
        dueLabel: '1:15 PM',
        assignee: 'Alex Rivera',
        source: 'Household',
      },
      {
        id: 'fm2',
        title: 'Reply to the school volunteer note',
        priority: 'P3',
        category: 'Family',
        visibility: 'Shared',
        dueLabel: '1:45 PM',
        assignee: 'Alex Rivera',
        source: 'Family',
      },
    ],
  },
  {
    id: 'afternoon',
    name: 'Afternoon',
    items: [
      {
        id: 'fa1',
        title: 'Leave for pickup with a 10-minute buffer',
        priority: 'P1',
        category: 'Family',
        visibility: 'Shared',
        dueLabel: '3:05 PM',
        assignee: 'Alex Rivera',
        source: 'Family calendar',
      },
      {
        id: 'fa2',
        title: 'Set out snacks and homework folders',
        priority: 'P3',
        category: 'Home',
        visibility: 'Shared',
        dueLabel: '3:40 PM',
        assignee: 'Alex Rivera',
        source: 'Household',
      },
    ],
  },
  {
    id: 'standup',
    name: 'Morning Plan',
    items: [
      {
        id: 'fs1',
        title: 'Share today’s pickup plan with the household',
        priority: 'P2',
        category: 'Family',
        visibility: 'Shared',
        dueLabel: '7:40 AM',
        assignee: 'Alex Rivera',
        source: 'Family',
      },
      {
        id: 'fs2',
        title: 'Check weather for the walk to school',
        priority: 'P4',
        category: 'Home',
        visibility: 'Private',
        dueLabel: '7:45 AM',
        assignee: 'Alex Rivera',
        source: 'Home',
      },
    ],
  },
]

export function checklistsFor(workspace: 'team' | 'family'): Checklist[] {
  return workspace === 'family' ? familyChecklists : teamChecklists
}

export const LEAVE: LeaveEntry[] = [
  {
    id: 'l1',
    person: 'Maya Chen',
    team: 'timeclock',
    start: '2026-12-28',
    end: '2026-12-30',
    status: 'approved',
    note: 'Year-end personal days',
  },
  {
    id: 'l2',
    person: 'Devon Brooks',
    team: 'servicenow',
    start: '2026-12-24',
    end: '2026-12-24',
    status: 'pending',
    note: 'Family appointment',
  },
  {
    id: 'l3',
    person: 'Priya Patel',
    team: 'jira',
    start: '2026-12-31',
    end: '2026-12-31',
    status: 'approved',
    note: 'New Year’s Eve',
  },
  {
    id: 'l4',
    person: 'Jordan Lee',
    team: 'management',
    start: '2026-12-26',
    end: '2026-12-26',
    status: 'pending',
    note: 'Travel day',
  },
  {
    id: 'l5',
    person: 'Samira Vance',
    team: 'company',
    start: '2026-12-25',
    end: '2026-12-25',
    status: 'approved',
    note: 'Company holiday coverage swap',
  },
  {
    id: 'l6',
    person: 'Elena Torres',
    team: 'management',
    start: '2026-12-29',
    end: '2026-12-29',
    status: 'pending',
    note: 'Afternoon personal time',
  },
]

export const FAMILY_LEAVE: LeaveEntry[] = [
  {
    id: 'fl1',
    person: 'Alex Rivera',
    team: 'company',
    start: '2026-12-26',
    end: '2026-12-27',
    status: 'approved',
    note: 'Family visit',
  },
  {
    id: 'fl2',
    person: 'Household',
    team: 'company',
    start: '2026-12-31',
    end: '2026-12-31',
    status: 'pending',
    note: 'New Year’s Eve plan',
  },
]

export const TEAM_EVENTS: CalendarEvent[] = [
  { id: 'e1', title: 'Morning standup', date: '2026-12-23', time: '8:00 AM', team: 'management', kind: 'meeting' },
  { id: 'e2', title: 'Timeclock exception huddle', date: '2026-12-23', time: '1:00 PM', team: 'timeclock', kind: 'meeting' },
  { id: 'e3', title: 'ServiceNow aging review', date: '2026-12-23', time: '3:00 PM', team: 'servicenow', kind: 'meeting' },
  { id: 'e4', title: 'Jira board grooming', date: '2026-12-24', time: '10:00 AM', team: 'jira', kind: 'meeting' },
  { id: 'e5', title: 'Holiday coverage plan', date: '2026-12-24', time: '2:00 PM', team: 'company', kind: 'deadline' },
  { id: 'e6', title: 'Shift handoff', date: '2026-12-26', time: '4:00 PM', team: 'timeclock', kind: 'meeting' },
]

export const FAMILY_EVENTS: CalendarEvent[] = [
  { id: 'fe1', title: 'School drop-off', date: '2026-12-23', time: '7:50 AM', team: 'company', kind: 'family' },
  { id: 'fe2', title: 'Pickup window', date: '2026-12-23', time: '3:15 PM', team: 'company', kind: 'family' },
  { id: 'fe3', title: 'Community center class', date: '2026-12-24', time: '5:30 PM', team: 'company', kind: 'meeting' },
  { id: 'fe4', title: 'Grocery run', date: '2026-12-26', time: '10:00 AM', team: 'company', kind: 'family' },
  { id: 'fe5', title: 'New Year’s Eve plan', date: '2026-12-31', time: '6:00 PM', team: 'company', kind: 'deadline' },
]

export const WORK_ITEMS: WorkItem[] = [
  { id: 'w1', title: 'Store 14 geofence misses', owner: 'Devon Brooks', team: 'timeclock', status: 'active', priority: 'P1' },
  { id: 'w2', title: 'Overnight punch exceptions', owner: 'Maya Chen', team: 'timeclock', status: 'active', priority: 'P1' },
  { id: 'w3', title: 'Incident notes backlog', owner: 'Priya Patel', team: 'servicenow', status: 'queued', priority: 'P2' },
  { id: 'w4', title: 'Board filter cleanup', owner: 'Jordan Lee', team: 'jira', status: 'blocked', priority: 'P3' },
  { id: 'w5', title: 'Coverage roster draft', owner: 'Elena Torres', team: 'management', status: 'queued', priority: 'P2' },
  { id: 'w6', title: 'Morning queue sweep', owner: 'Samira Vance', team: 'servicenow', status: 'done', priority: 'P2' },
  { id: 'w7', title: 'Park personal punch notes', owner: 'Maya Chen', team: 'timeclock', status: 'queued', priority: 'P4' },
]

export const FAMILY_WORK: WorkItem[] = [
  { id: 'fw1', title: 'Pickup plan', owner: 'Alex Rivera', team: 'company', status: 'active', priority: 'P1' },
  { id: 'fw2', title: 'Community center invoice', owner: 'Alex Rivera', team: 'company', status: 'queued', priority: 'P2' },
  { id: 'fw3', title: 'Weekend groceries', owner: 'Household', team: 'company', status: 'queued', priority: 'P3' },
  { id: 'fw4', title: 'School forms', owner: 'Alex Rivera', team: 'company', status: 'done', priority: 'P2' },
  { id: 'fw5', title: 'Library books waiting on a ride', owner: 'Household', team: 'company', status: 'blocked', priority: 'P3' },
  { id: 'fw6', title: 'Water the balcony plants', owner: 'Alex Rivera', team: 'company', status: 'queued', priority: 'P4' },
]

const TASK_STAMP = Date.parse('2026-12-23T08:00:00')

function taskFromSeed(item: WorkItem, workspace: WorkspaceKind, index: number): LiveTask {
  const family = workspace === 'family'
  const status = item.status === 'queued' ? 'active' : item.status === 'done' ? 'done' : item.status
  return {
    id: item.id,
    title: item.title,
    description: family
      ? `${item.title} stays visible to the household until it is done.`
      : `${item.title} is on the Northstar Ops board for ${item.owner}.`,
    priority: item.priority,
    category: family ? 'Home' : item.team === 'timeclock' ? 'Timeclock' : item.team === 'jira' ? 'System Enhancement' : 'Admin',
    status,
    blockedReason: status === 'blocked' ? (family ? 'Waiting on a ride' : 'Waiting on store confirmation') : undefined,
    assignees: [item.owner],
    reportingManager: family ? 'Alex Rivera' : 'Elena Torres',
    team: item.team,
    dueDate: `2026-12-${String(23 + (index % 6)).padStart(2, '0')}`,
    notes: [],
    history: [
      {
        version: 1,
        author: item.owner,
        at: TASK_STAMP + index * 60_000,
        summary: 'Created task',
        changes: [{ field: 'status', from: '—', to: status }],
      },
    ],
    createdAt: TASK_STAMP + index * 60_000,
    updatedAt: TASK_STAMP + index * 60_000,
    createdBy: item.owner,
    workspace,
  }
}

export function seedTasks(): LiveTask[] {
  return [
    ...WORK_ITEMS.map((item, index) => taskFromSeed(item, 'team', index)).map((task) =>
      task.id === 'w2' ? { ...task, dueDate: '2026-12-23' } : task,
    ),
    ...FAMILY_WORK.map((item, index) => taskFromSeed(item, 'family', index)),
  ]
}

export const HELP_THREADS: HelpThread[] = [
  { id: 'h1', title: 'How do I correct a missed punch?', from: 'Maya Chen', status: 'open', updated: '12 min ago' },
  { id: 'h2', title: 'Geofence radius for Store 14', from: 'Devon Brooks', status: 'waiting', updated: '1 hr ago' },
  { id: 'h3', title: 'Who owns Thursday publish?', from: 'Priya Patel', status: 'resolved', updated: 'Yesterday' },
]

export const KNOWLEDGE: KnowledgeArticle[] = [
  { id: 'k1', title: 'Opening the floor', section: 'Playbooks', summary: 'The first 30 minutes of a Northstar Ops shift.' },
  { id: 'k2', title: 'Missed punch correction', section: 'How-Tos', summary: 'Steps to fix a punch before payroll close.' },
  { id: 'k3', title: 'Who to ask', section: 'Contacts', summary: 'Timeclock, ServiceNow, Jira, and Management owners.' },
  { id: 'k4', title: 'Thursday publish window', section: 'Playbooks', summary: 'What stays private until Thursday 9 AM.' },
]

export const FAMILY_KNOWLEDGE: KnowledgeArticle[] = [
  { id: 'fk1', title: 'Weeknight rhythm', section: 'Playbooks', summary: 'Pickup, dinner, and a quiet hour after school.' },
  { id: 'fk2', title: 'Pack the night before', section: 'How-Tos', summary: 'Lunches, folders, and weather layers ready by 8 PM.' },
  { id: 'fk3', title: 'Household contacts', section: 'Contacts', summary: 'School office, community center, and neighbors.' },
  { id: 'fk4', title: 'Weekend reset', section: 'Playbooks', summary: 'Groceries, laundry, and one shared family plan.' },
]

export function subTabsFor(workspace: 'team' | 'family') {
  return workspace === 'family' ? FAMILY_SUB_TABS : SUB_TABS
}

export function findPersona(query: string): Persona | undefined {
  const value = query.trim().toLowerCase()
  return PERSONAS.find(
    (persona) =>
      persona.username === value ||
      persona.email === value ||
      persona.name.toLowerCase() === value ||
      persona.firstName.toLowerCase() === value,
  )
}

export function timeoutById(id: string): SessionTimeoutOption {
  return SESSION_TIMEOUTS.find((option) => option.id === id) ?? SESSION_TIMEOUTS[2]
}

export function teamLabel(id: TeamId): string {
  return TEAMS.find((team) => team.id === id)?.label ?? id
}

export function scopeLabel(id: EventScope): string {
  return [...EVENT_SCOPES, ...FAMILY_SCOPES].find((scope) => scope.id === id)?.label ?? id
}

export function entryTypeFor(category: EventCategory, title = ''): EntryType {
  if (category === 'PTO / Leave') return 'PTO / Leave'
  if (category === 'Holiday' || title.toLowerCase().includes('holiday')) return 'Holiday'
  if (category === 'Milestone') return 'Milestone'
  if (category === 'Deadline') return 'Deadline'
  if (category === 'Task') return 'Task'
  return 'Event'
}

function eventFromSeed(event: CalendarEvent, workspace: WorkspaceKind, owner: string): SisEvent {
  const startTime = parseClock(event.time)
  const category: EventCategory =
    event.kind === 'deadline' ? 'Deadline' : event.kind === 'leave' ? 'PTO / Leave' : 'Meeting'
  return {
    id: event.id,
    title: event.title,
    date: event.date,
    startTime,
    endTime: addHour(startTime),
    priority: event.kind === 'deadline' ? 'P2' : 'P3',
    category,
    entryType: entryTypeFor(category, event.title),
    scope: workspace === 'family' ? 'household' : event.team,
    visibility: 'Shared Now',
    owner,
    workspace,
  }
}

const SEED_MARKERS: SisEvent[] = [
  {
    id: 'hol1',
    title: 'Company holiday',
    date: '2026-12-25',
    startTime: '00:00',
    endTime: '23:59',
    priority: 'P2',
    category: 'Holiday',
    entryType: 'Holiday',
    scope: 'company',
    visibility: 'Shared Now',
    owner: 'Northstar Ops',
    workspace: 'team',
  },
  {
    id: 'ms1',
    title: 'Year-end close',
    date: '2026-12-31',
    startTime: '16:00',
    endTime: '17:00',
    priority: 'P1',
    category: 'Milestone',
    entryType: 'Milestone',
    scope: 'company',
    visibility: 'Shared Now',
    owner: 'Northstar Ops',
    workspace: 'team',
  },
  {
    id: 'task1',
    title: 'Post holiday coverage roster',
    date: '2026-12-24',
    startTime: '11:00',
    endTime: '12:00',
    priority: 'P2',
    category: 'Task',
    entryType: 'Task',
    scope: 'management',
    visibility: 'Shared Now',
    owner: 'Elena Torres',
    workspace: 'team',
  },
  {
    id: 'fhol1',
    title: 'Household holiday',
    date: '2026-12-25',
    startTime: '00:00',
    endTime: '23:59',
    priority: 'P2',
    category: 'Holiday',
    entryType: 'Holiday',
    scope: 'household',
    visibility: 'Shared Now',
    owner: 'Alex Rivera',
    workspace: 'family',
  },
  {
    id: 'priv1',
    title: 'Personal focus block',
    date: '2026-12-23',
    startTime: '15:30',
    endTime: '16:30',
    priority: 'P4',
    category: 'Meeting',
    entryType: 'Event',
    scope: 'private',
    visibility: 'Private (Only Me)',
    owner: 'Maya Chen',
    workspace: 'team',
  },
  {
    id: 'priv2',
    title: 'Manager prep notes',
    date: '2026-12-23',
    startTime: '16:30',
    endTime: '17:00',
    priority: 'P3',
    category: 'Meeting',
    entryType: 'Event',
    scope: 'private',
    visibility: 'Private (Only Me)',
    owner: 'Elena Torres',
    workspace: 'team',
  },
]

function checklistFromSeed(list: Checklist, workspace: WorkspaceKind, owner: string): LiveChecklist {
  return {
    id: list.id,
    name: list.name,
    owner,
    workspace,
    visibility: 'Shared Team',
    builtIn: true,
    items: list.items.map((item) => ({
      ...item,
      origin: 'personal' as const,
      dueDate: '2026-12-23',
    })),
  }
}

const KNOWLEDGE_STAMP = Date.parse('2026-12-22T09:00:00')

function knowledgeFromSeed(
  id: string,
  title: string,
  category: string,
  summary: string,
  body: string,
  author: string,
  workspace: WorkspaceKind,
): KnowledgePage {
  return {
    id,
    title,
    summary,
    body,
    category,
    author,
    createdAt: KNOWLEDGE_STAMP,
    updatedAt: KNOWLEDGE_STAMP,
    updatedBy: author,
    version: 1,
    versions: [{ version: 1, title, summary, body, category, author, at: KNOWLEDGE_STAMP, note: 'Created page' }],
    reviewedVersion: 1,
    workspace,
  }
}

export function seedKnowledgePages(): KnowledgePage[] {
  return [
    knowledgeFromSeed(
      'k1',
      'Opening the floor',
      'Playbooks',
      'The first 30 minutes of a Northstar Ops shift.',
      'Check the overnight punch queue, confirm Store 14 geofence status, and share blockers in standup before the floor opens.',
      'Elena Torres',
      'team',
    ),
    {
      ...knowledgeFromSeed(
        'k2',
        'Missed punch correction',
        'How-Tos',
        'Steps to fix a punch before payroll close.',
        'Open the Timeclock exception, confirm the badge time with the teammate, correct the punch, and leave a one-line note before payroll close.',
        'Maya Chen',
        'team',
      ),
      updatedBy: 'Elena Torres',
      updatedAt: KNOWLEDGE_STAMP + 7_200_000,
      version: 2,
      reviewedVersion: 1,
      versions: [
        {
          version: 1,
          title: 'Missed punch correction',
          summary: 'Steps to fix a punch before payroll close.',
          body: 'Open the Timeclock exception, confirm the badge time with the teammate, correct the punch, and leave a one-line note before payroll close.',
          category: 'How-Tos',
          author: 'Maya Chen',
          at: KNOWLEDGE_STAMP,
          note: 'Created page',
        },
        {
          version: 2,
          title: 'Missed punch correction',
          summary: 'Steps to fix a punch before payroll close.',
          body: 'Open the Timeclock exception, confirm the badge time with the teammate, correct the punch, leave a one-line note, and tell payroll if close is today.',
          category: 'How-Tos',
          author: 'Elena Torres',
          at: KNOWLEDGE_STAMP + 7_200_000,
          note: 'Added payroll-close reminder',
        },
      ],
      body: 'Open the Timeclock exception, confirm the badge time with the teammate, correct the punch, leave a one-line note, and tell payroll if close is today.',
    },
    knowledgeFromSeed(
      'k3',
      'Who to ask',
      'Contacts',
      'Timeclock, ServiceNow, Jira, and Management owners.',
      'Timeclock questions go to Maya Chen. ServiceNow aging goes to Priya Patel. Jira board hygiene goes to Jordan Lee. Coverage and Thursday publish go to Elena Torres.',
      'Elena Torres',
      'team',
    ),
    knowledgeFromSeed(
      'k4',
      'Thursday publish window',
      'Playbooks',
      'What stays private until Thursday 9 AM.',
      'Items marked Publishes Thu 9 AM stay hidden until that window. Keep draft notes private until Management publishes them.',
      'Elena Torres',
      'team',
    ),
    knowledgeFromSeed(
      'k5',
      'Store 14 geofence check',
      'How-Tos',
      'How to recheck missed geofence punches for Store 14.',
      'Open the geofence monitor, filter Store 14, confirm each missed punch against the schedule, and log the correction before the midday sweep.',
      'Devon Brooks',
      'team',
    ),
    knowledgeFromSeed(
      'fk1',
      'Weeknight rhythm',
      'Playbooks',
      'Pickup, dinner, and a quiet hour after school.',
      'Leave for pickup with a 10-minute buffer, set out snacks, and keep one quiet hour after homework starts.',
      'Alex Rivera',
      'family',
    ),
    knowledgeFromSeed(
      'fk2',
      'Pack the night before',
      'How-Tos',
      'Lunches, folders, and weather layers ready by 8 PM.',
      'Pack lunches, check backpacks, and set weather layers by the door before 8 PM.',
      'Alex Rivera',
      'family',
    ),
    knowledgeFromSeed(
      'fk3',
      'Household contacts',
      'Contacts',
      'School office, community center, and neighbors.',
      'School office handles pickup changes. Community center handles classes and invoices. Neighbors can help with a same-day ride.',
      'Alex Rivera',
      'family',
    ),
    knowledgeFromSeed(
      'fk4',
      'Weekend reset',
      'Playbooks',
      'Groceries, laundry, and one shared family plan.',
      'Write the grocery list Friday evening, run laundry Saturday morning, and agree on one shared weekend plan.',
      'Alex Rivera',
      'family',
    ),
  ]
}

export function seedOverflowTasks(): OverflowTask[] {
  return [
    {
      id: 'ov1',
      title: 'Store 14 radio check',
      priority: 'P2',
      category: 'Admin',
      team: 'timeclock',
      knowledgeIds: ['k5'],
      bounty: 15,
      postedBy: 'Elena Torres',
      status: 'open',
      createdAt: KNOWLEDGE_STAMP,
      dueDate: '2026-12-23',
      history: [],
      workspace: 'team',
    },
    {
      id: 'ov2',
      title: 'Confirm late-shift radio batteries',
      priority: 'P3',
      category: 'Timeclock',
      team: 'timeclock',
      knowledgeIds: ['k1'],
      bounty: 0,
      postedBy: 'Devon Brooks',
      status: 'open',
      createdAt: KNOWLEDGE_STAMP + 3_600_000,
      dueDate: '2026-12-23',
      history: [],
      workspace: 'team',
    },
    {
      id: 'fov1',
      title: 'Look up weekend museum hours',
      priority: 'P3',
      category: 'Family',
      team: 'company',
      knowledgeIds: ['fk4'],
      bounty: 5,
      postedBy: 'Alex Rivera',
      status: 'open',
      createdAt: KNOWLEDGE_STAMP,
      dueDate: '2026-12-23',
      history: [],
      workspace: 'family',
    },
  ]
}

export function seedHelpTickets(): HelpTicket[] {
  return [
    {
      id: 'h1',
      title: 'How do I correct a missed punch?',
      details: 'A morning punch is missing and payroll close is today.',
      priority: 'P1',
      category: 'Timeclock',
      from: 'Maya Chen',
      status: 'open',
      replies: [],
      knowledgeIds: ['k2'],
      createdAt: KNOWLEDGE_STAMP,
      dueDate: '2026-12-23',
      history: [],
      workspace: 'team',
    },
    {
      id: 'h2',
      title: 'Geofence radius for Store 14',
      details: 'Need the current Store 14 geofence radius before the midday sweep.',
      priority: 'P2',
      category: 'Geofencing',
      from: 'Devon Brooks',
      status: 'open',
      replies: [],
      knowledgeIds: ['k5'],
      createdAt: KNOWLEDGE_STAMP + 1_800_000,
      dueDate: '2026-12-23',
      history: [],
      workspace: 'team',
    },
    {
      id: 'fh1',
      title: 'Who is covering Thursday pickup?',
      details: 'Need a backup if the school note changes.',
      priority: 'P2',
      category: 'Family',
      from: 'Alex Rivera',
      status: 'open',
      replies: [],
      knowledgeIds: ['fk1'],
      createdAt: KNOWLEDGE_STAMP,
      dueDate: '2026-12-23',
      history: [],
      workspace: 'family',
    },
  ]
}

export function seedPointLedgers(): PointLedger[] {
  return [
    { name: 'Maya Chen', earned: 40, giftSpent: 0, weekKey: '2026-12-20' },
    { name: 'Elena Torres', earned: 70, giftSpent: 15, weekKey: '2026-12-20' },
    { name: 'Devon Brooks', earned: 25, giftSpent: 0, weekKey: '2026-12-20' },
    { name: 'Priya Patel', earned: 35, giftSpent: 0, weekKey: '2026-12-20' },
    { name: 'Jordan Lee', earned: 30, giftSpent: 0, weekKey: '2026-12-20' },
    { name: 'Samira Vance', earned: 20, giftSpent: 0, weekKey: '2026-12-20' },
    { name: 'Alex Rivera', earned: 15, giftSpent: 0, weekKey: '2026-12-20' },
    { name: 'Household', earned: 5, giftSpent: 0, weekKey: '2026-12-20' },
  ]
}

const ARCHIVE_STAMP = Date.parse('2026-12-22T17:10:00')

function archivedTaskFromSeed(
  id: string,
  title: string,
  owner: string,
  team: LiveTask['team'],
  priority: LiveTask['priority'],
  note: string,
  archivedAt: number,
  archivedBy: string,
  workspace: WorkspaceKind,
): ArchivedTask {
  const live = taskFromSeed({ id, title, owner, team, status: 'done', priority }, workspace, 0)
  return {
    ...live,
    description: note,
    note,
    owner,
    archivedAt,
    archivedBy,
  }
}

export const SEED_ARCHIVED_TASKS: ArchivedTask[] = [
  archivedTaskFromSeed(
    'at1',
    'Close Monday opening sweep',
    'Maya Chen',
    'timeclock',
    'P2',
    'Finished after standup and parked for the next similar shift.',
    ARCHIVE_STAMP,
    'Maya Chen',
    'team',
  ),
  archivedTaskFromSeed(
    'at2',
    'Export aging ServiceNow notes',
    'Priya Patel',
    'servicenow',
    'P3',
    'Completed Friday afternoon.',
    ARCHIVE_STAMP + 3_600_000,
    'Priya Patel',
    'team',
  ),
  archivedTaskFromSeed(
    'at3',
    'Refresh holiday coverage roster',
    'Elena Torres',
    'management',
    'P2',
    'Roster posted for the week of Dec 22.',
    ARCHIVE_STAMP + 7_200_000,
    'Elena Torres',
    'team',
  ),
  archivedTaskFromSeed(
    'fat1',
    'Last week’s grocery run',
    'Alex Rivera',
    'company',
    'P3',
    'Closed Sunday evening.',
    ARCHIVE_STAMP,
    'Alex Rivera',
    'family',
  ),
  archivedTaskFromSeed(
    'fat2',
    'Return library books',
    'Household',
    'company',
    'P4',
    'Dropped off after school.',
    ARCHIVE_STAMP + 3_600_000,
    'Alex Rivera',
    'family',
  ),
]

export const SEED_RESOLVED_HELP: ResolvedHelp[] = [
  {
    id: 'rh1',
    title: 'Who owns Thursday publish?',
    from: 'Priya Patel',
    resolvedBy: 'Elena Torres',
    resolution: 'Management owns the Thursday 9 AM publish window.',
    resolvedAt: ARCHIVE_STAMP,
    workspace: 'team',
  },
  {
    id: 'rh2',
    title: 'How do I correct a missed punch?',
    from: 'Maya Chen',
    resolvedBy: 'Elena Torres',
    resolution: 'Use the Timeclock correction playbook before payroll close.',
    resolvedAt: ARCHIVE_STAMP + 5_400_000,
    workspace: 'team',
  },
  {
    id: 'frh1',
    title: 'Who is covering Thursday pickup?',
    from: 'Alex Rivera',
    resolvedBy: 'Household',
    resolution: 'Pickup stays with Alex unless the school note changes.',
    resolvedAt: ARCHIVE_STAMP,
    workspace: 'family',
  },
  {
    id: 'frh2',
    title: 'Community center invoice question',
    from: 'Household',
    resolvedBy: 'Alex Rivera',
    resolution: 'Invoice is due Friday; pay from the household account.',
    resolvedAt: ARCHIVE_STAMP + 2_400_000,
    workspace: 'family',
  },
]

export function seedWorkspaceData(): WorkspaceData {
  const teamLeave = LEAVE.map((entry) => ({ ...entry, leaveType: 'PTO' as const, workspace: 'team' as const }))
  const familyLeave = FAMILY_LEAVE.map((entry) => ({
    ...entry,
    leaveType: 'Family' as const,
    workspace: 'family' as const,
  }))
  return {
    events: [
      ...TEAM_EVENTS.map((event) => eventFromSeed(event, 'team', 'Northstar Ops')),
      ...FAMILY_EVENTS.map((event) => eventFromSeed(event, 'family', 'Alex Rivera')),
      ...SEED_MARKERS,
    ],
    leaveRequests: [...teamLeave, ...familyLeave],
    checklists: [
      ...checklistsFor('team').map((list) => checklistFromSeed(list, 'team', 'Northstar Ops')),
      ...checklistsFor('family').map((list) => checklistFromSeed(list, 'family', 'Alex Rivera')),
    ],
    archivedChecklists: [],
    archivedEvents: [],
    archivedLeave: [],
    archivedTasks: SEED_ARCHIVED_TASKS,
    resolvedHelp: SEED_RESOLVED_HELP,
    shiftSwaps: [],
    tasks: seedTasks(),
    calendarDefaultPreset: 'all',
    archivedChecklistItems: [],
    knowledgePages: seedKnowledgePages(),
    overflowTasks: seedOverflowTasks(),
    helpTickets: seedHelpTickets(),
    pointLedgers: seedPointLedgers(),
    pointGifts: [],
  }
}
