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
  KnowledgeBlock,
  KnowledgeCategory,
  KnowledgePage,
  LeaveEntry,
  LiveChecklist,
  LiveTask,
  OverflowTask,
  PointGift,
  PointLedger,
  PeopleProfile,
  Persona,
  RecurringPattern,
  ResolvedHelp,
  EomPeriod,
  HobbyGroup,
  ShoutOut,
  SocialPost,
  SessionTimeoutOption,
  SisEvent,
  StaffHours,
  TeamId,
  WorkItem,
  AppNotification,
  WorkspaceData,
  WorkspaceKind,
} from './types'
import { seedChatChannels } from './lib/messages'

export const COMPANY = 'Northstar Ops'

export const SESSION_TIMEOUTS: SessionTimeoutOption[] = [
  { id: '15m', label: '15 min — Shared PC', hint: 'Shared office computer', ms: 15 * 60 * 1000 },
  { id: '8h', label: '8 hours — Full Shift', hint: 'One working shift', ms: 8 * 60 * 60 * 1000 },
  { id: '7d', label: '7 days — Trusted Device', hint: 'A device you use often', ms: 7 * 24 * 60 * 60 * 1000 },
  { id: '30d', label: '30 days — Personal/Home', hint: 'Your own computer or phone', ms: 30 * 24 * 60 * 60 * 1000 },
]

export const STORAGE_MODES = [
  {
    id: 'device' as const,
    label: 'Local / Demo Mode',
    hint: 'Zero setup. Instant offline use or 1-click demo personas.',
  },
  {
    id: 'cloud' as const,
    label: 'Cloud Sync',
    hint: 'Free hosted backend. Sign in with email and share an invite code.',
  },
  {
    id: 'local-network' as const,
    label: 'Self-Hosted / LAN',
    hint: 'Run a private server on your PC, home Wi-Fi, or Tailscale.',
  },
  {
    id: 'shared-folder' as const,
    label: 'Shared Folder / Backup',
    hint: 'Export and import a JSON copy for Drive, Dropbox, or Syncthing.',
  },
]

export const ACCENT_PRESETS = [
  { id: 'forest' as const, label: 'Forest Green', swatch: '#1e4d46' },
  { id: 'slate' as const, label: 'Slate Blue', swatch: '#3b5b8c' },
  { id: 'charcoal' as const, label: 'Warm Charcoal', swatch: '#5c5346' },
]

export const TEAMS: { id: TeamId; label: string }[] = [
  { id: 'timekeeping', label: 'Timekeeping' },
  { id: 'incidents', label: 'Incident Desk' },
  { id: 'workboard', label: 'Work Board' },
  { id: 'management', label: 'Management' },
  { id: 'company', label: 'Whole Company' },
]

export const EVENT_SCOPES: { id: EventScope; label: string }[] = [
  { id: 'company', label: 'Whole Company' },
  { id: 'operations', label: 'Operations' },
  { id: 'payroll', label: 'Payroll & Finance' },
  { id: 'customer-care', label: 'Customer Care' },
  { id: 'timekeeping', label: 'Timekeeping' },
  { id: 'incidents', label: 'Incident Desk' },
  { id: 'workboard', label: 'Work Board' },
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
  { id: 'deadlines' as const, label: 'Deadlines & Updates' },
  { id: 'schedules' as const, label: 'Schedules & Reminders' },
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
  'Timekeeping',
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
    teams: ['timekeeping', 'incidents'],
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
    teams: ['timekeeping', 'incidents', 'workboard', 'management'],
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
  { id: 'social' as const, label: 'Social', short: 'Social' },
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
    { id: 'sheet', label: 'Events & Tasks' },
    { id: 'availability', label: 'Team Availability' },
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
    { id: 'open', label: 'Open' },
    { id: 'docs', label: 'Needs Documentation' },
    { id: 'completed', label: 'Completed' },
    { id: 'ask', label: '+ Ask for Help' },
  ],
  overflow: [
    { id: 'open', label: 'Open' },
    { id: 'mine', label: 'Mine' },
    { id: 'done', label: 'Done' },
  ],
  knowledge: [{ id: 'library', label: 'Library' }],
  social: [
    { id: 'messages', label: 'Messages' },
    { id: 'people', label: 'People' },
    { id: 'leaderboard', label: 'Leaderboard' },
    { id: 'gifts', label: 'Gift Points' },
    { id: 'happening', label: "What's Happening" },
    { id: 'recognition', label: 'Recognition' },
  ],
  archive: [
    { id: 'checklists', label: 'Checklists' },
    { id: 'events', label: 'Events' },
    { id: 'tasks', label: 'Tasks' },
    { id: 'help', label: 'Resolved Help' },
    { id: 'knowledge', label: 'Knowledge' },
  ],
  settings: [
    { id: 'storage', label: 'Storage & Sync' },
    { id: 'session', label: 'Session & Devices' },
    { id: 'appearance', label: 'Appearance' },
    { id: 'workspace', label: 'Workspace Mode' },
    { id: 'permissions', label: 'Permissions' },
    { id: 'team', label: 'Team & Roles' },
    { id: 'notifications', label: 'Notifications' },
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
    { id: 'sheet', label: 'Events & Tasks' },
    { id: 'availability', label: 'Team Availability' },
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
    { id: 'open', label: 'Open' },
    { id: 'docs', label: 'Needs Documentation' },
    { id: 'completed', label: 'Completed' },
    { id: 'ask', label: '+ Ask for Help' },
  ],
  overflow: [
    { id: 'open', label: 'Open' },
    { id: 'mine', label: 'Mine' },
    { id: 'done', label: 'Done' },
  ],
  knowledge: [{ id: 'library', label: 'Library' }],
  social: [
    { id: 'messages', label: 'Messages' },
    { id: 'people', label: 'People' },
    { id: 'leaderboard', label: 'Leaderboard' },
    { id: 'gifts', label: 'Gift Points' },
    { id: 'happening', label: "What's Happening" },
    { id: 'recognition', label: 'Recognition' },
  ],
  archive: [
    { id: 'checklists', label: 'Checklists' },
    { id: 'events', label: 'Events' },
    { id: 'tasks', label: 'Tasks' },
    { id: 'help', label: 'Resolved Help' },
    { id: 'knowledge', label: 'Knowledge' },
  ],
  settings: [
    { id: 'storage', label: 'Storage & Sync' },
    { id: 'session', label: 'Session & Devices' },
    { id: 'appearance', label: 'Appearance' },
    { id: 'workspace', label: 'Workspace Mode' },
    { id: 'permissions', label: 'Permissions' },
    { id: 'team', label: 'Team & Roles' },
    { id: 'notifications', label: 'Notifications' },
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
        source: 'Timekeeping queue',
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
        title: 'Confirm Incident Desk notes from last night',
        priority: 'P2',
        category: 'Admin',
        visibility: 'Shared',
        dueLabel: '10:00 AM',
        assignee: 'Priya Patel',
        source: 'Incident Desk',
      },
      {
        id: 't4',
        title: 'Draft punch-rounding enhancement for Thursday review',
        priority: 'P3',
        category: 'System Enhancement',
        visibility: 'Publishes Thu 9 AM',
        dueLabel: 'Thu 9:00 AM',
        assignee: 'Maya Chen',
        source: 'Work Board',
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
        category: 'Timekeeping',
        visibility: 'Shared',
        dueLabel: '1:15 PM',
        assignee: 'Maya Chen',
        source: 'Timekeeping queue',
      },
      {
        id: 'm2',
        title: 'Age open Incident Desk tickets older than 4 hours',
        priority: 'P2',
        category: 'Potential Failure',
        visibility: 'Shared',
        dueLabel: '1:40 PM',
        assignee: 'Samira Vance',
        source: 'Incident Desk',
      },
      {
        id: 'm3',
        title: 'Update Work Board with lunch-cover handoff',
        priority: 'P3',
        category: 'Admin',
        visibility: 'Shared',
        dueLabel: '2:00 PM',
        assignee: 'Jordan Lee',
        source: 'Work Board',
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
        title: 'Reconcile Timekeeping totals with scheduled hours',
        priority: 'P2',
        category: 'Timekeeping',
        visibility: 'Shared',
        dueLabel: '3:30 PM',
        assignee: 'Maya Chen',
        source: 'Timekeeping queue',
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
        title: 'Note Work Board items waiting on Management',
        priority: 'P3',
        category: 'Admin',
        visibility: 'Shared',
        dueLabel: '8:15 AM',
        assignee: 'Priya Patel',
        source: 'Work Board',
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
    team: 'timekeeping',
    start: '2026-12-28',
    end: '2026-12-30',
    status: 'approved',
    note: 'Year-end personal days',
  },
  {
    id: 'l2',
    person: 'Devon Brooks',
    team: 'incidents',
    start: '2026-12-24',
    end: '2026-12-24',
    status: 'pending',
    note: 'Family appointment',
  },
  {
    id: 'l3',
    person: 'Priya Patel',
    team: 'workboard',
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
  { id: 'e2', title: 'Timekeeping exception huddle', date: '2026-12-23', time: '1:00 PM', team: 'timekeeping', kind: 'meeting' },
  { id: 'e3', title: 'Incident Desk aging review', date: '2026-12-23', time: '3:00 PM', team: 'incidents', kind: 'meeting' },
  { id: 'e4', title: 'Work Board grooming', date: '2026-12-24', time: '10:00 AM', team: 'workboard', kind: 'meeting' },
  { id: 'e5', title: 'Holiday coverage plan', date: '2026-12-24', time: '2:00 PM', team: 'company', kind: 'deadline' },
  { id: 'e6', title: 'Shift handoff', date: '2026-12-26', time: '4:00 PM', team: 'timekeeping', kind: 'meeting' },
]

export const FAMILY_EVENTS: CalendarEvent[] = [
  { id: 'fe1', title: 'School drop-off', date: '2026-12-23', time: '7:50 AM', team: 'company', kind: 'family' },
  { id: 'fe2', title: 'Pickup window', date: '2026-12-23', time: '3:15 PM', team: 'company', kind: 'family' },
  { id: 'fe3', title: 'Community center class', date: '2026-12-24', time: '5:30 PM', team: 'company', kind: 'meeting' },
  { id: 'fe4', title: 'Grocery run', date: '2026-12-26', time: '10:00 AM', team: 'company', kind: 'family' },
  { id: 'fe5', title: 'New Year’s Eve plan', date: '2026-12-31', time: '6:00 PM', team: 'company', kind: 'deadline' },
]

export const WORK_ITEMS: WorkItem[] = [
  { id: 'w1', title: 'Store 14 geofence misses', owner: 'Devon Brooks', team: 'timekeeping', status: 'active', priority: 'P1' },
  { id: 'w2', title: 'Overnight punch exceptions', owner: 'Maya Chen', team: 'timekeeping', status: 'active', priority: 'P1' },
  { id: 'w3', title: 'Incident notes backlog', owner: 'Priya Patel', team: 'incidents', status: 'queued', priority: 'P2' },
  { id: 'w4', title: 'Board filter cleanup', owner: 'Jordan Lee', team: 'workboard', status: 'blocked', priority: 'P3' },
  { id: 'w5', title: 'Coverage roster draft', owner: 'Elena Torres', team: 'management', status: 'queued', priority: 'P2' },
  { id: 'w6', title: 'Morning queue sweep', owner: 'Samira Vance', team: 'incidents', status: 'done', priority: 'P2' },
  { id: 'w7', title: 'Park personal punch notes', owner: 'Maya Chen', team: 'timekeeping', status: 'queued', priority: 'P4' },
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
    category: family ? 'Home' : item.team === 'timekeeping' ? 'Timekeeping' : item.team === 'workboard' ? 'System Enhancement' : 'Admin',
    status,
    blockedReason: status === 'blocked' ? (family ? 'Waiting on a ride' : 'Waiting on store confirmation') : undefined,
    assignees: [item.owner],
    reportingManager: family ? 'Alex Rivera' : 'Elena Torres',
    team: item.team,
    dueDate: `2026-12-${String(23 + (index % 6)).padStart(2, '0')}`,
    startDate: '2026-12-22',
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
    knowledgeIds:
      item.id === 'w1' ? ['k5'] : item.id === 'w2' ? ['k2'] : item.id === 'fw1' ? ['fk1'] : [],
    workspace,
  }
}

const NOTE_STAMP = Date.parse('2026-12-22T16:20:00')

export const SEED_TASK_DATES: Record<
  string,
  Partial<Pick<LiveTask, 'startDate' | 'dueDate' | 'ongoing' | 'updateDueDate' | 'updateDueTime' | 'notes'>>
> = {
  w1: {
    startDate: '2026-12-22',
    dueDate: '2026-12-28',
    updateDueDate: '2026-12-24',
    updateDueTime: '10:00',
    notes: [
      {
        id: 'note-w1-1',
        body: 'Store 14 still has two unmatched geofence misses. Waiting on coverage sign-off.',
        author: 'Devon Brooks',
        createdAt: NOTE_STAMP,
        mentions: [],
      },
    ],
  },
  w2: {
    startDate: '2026-12-23',
    dueDate: '2026-12-30',
    updateDueDate: '2026-12-23',
    updateDueTime: '16:00',
  },
  w3: {
    startDate: '2026-12-20',
    dueDate: '',
    ongoing: true,
  },
  w4: {
    startDate: '2026-12-21',
    dueDate: '2026-12-29',
    updateDueDate: '2026-12-26',
    updateDueTime: '09:00',
  },
  w5: {
    startDate: '2026-12-22',
    dueDate: '2026-12-27',
    notes: [
      {
        id: 'note-w5-1',
        body: 'Roster draft is with the floor leads. Next check-in after the Thursday publish.',
        author: 'Elena Torres',
        createdAt: NOTE_STAMP + 3_600_000,
        mentions: [],
      },
    ],
  },
  w6: {
    startDate: '2026-12-23',
    dueDate: '2026-12-23',
  },
  w7: {
    startDate: '2026-12-23',
    dueDate: '2026-12-24',
    updateDueDate: '2026-12-23',
    updateDueTime: '14:00',
  },
  fw1: {
    startDate: '2026-12-22',
    dueDate: '',
    ongoing: true,
  },
  fw2: {
    startDate: '2026-12-21',
    dueDate: '2026-12-28',
  },
  fw3: {
    startDate: '2026-12-23',
    dueDate: '2026-12-26',
    updateDueDate: '2026-12-23',
    updateDueTime: '16:00',
  },
  fw6: {
    startDate: '2026-12-23',
    dueDate: '2026-12-24',
    updateDueDate: '2026-12-23',
    updateDueTime: '10:00',
  },
}

export function applySeedTaskDates(task: LiveTask): LiveTask {
  const seed = SEED_TASK_DATES[task.id]
  if (!seed) return task
  return {
    ...task,
    ...seed,
    notes: seed.notes ?? task.notes,
  }
}

export function seedTasks(): LiveTask[] {
  return [
    ...WORK_ITEMS.map((item, index) => applySeedTaskDates(taskFromSeed(item, 'team', index))),
    ...FAMILY_WORK.map((item, index) => applySeedTaskDates(taskFromSeed(item, 'family', index))),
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
  { id: 'k3', title: 'Who to ask', section: 'Contacts', summary: 'Timekeeping, Incident Desk, Work Board, and Management owners.' },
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

const LEGACY_TEAM_IDS: Record<string, TeamId> = {
  timeclock: 'timekeeping',
  servicenow: 'incidents',
  jira: 'workboard',
}

export function canonicalTeamId(id: string): string {
  return LEGACY_TEAM_IDS[id] ?? id
}

export function canonicalScope(id: string): string {
  if (id === 'operations' || id === 'payroll' || id === 'customer-care' || id === 'private' || id === 'household') {
    return id
  }
  return canonicalTeamId(id)
}

export function teamLabel(id: string, labels: Record<string, string> = {}): string {
  const canonical = canonicalTeamId(id)
  const custom = labels[canonical]?.trim() || labels[id]?.trim()
  if (custom) return custom
  return TEAMS.find((team) => team.id === canonical)?.label ?? id
}

export function scopeLabel(id: string, labels: Record<string, string> = {}): string {
  const canonical = canonicalScope(id)
  if (TEAMS.some((team) => team.id === canonical) || LEGACY_TEAM_IDS[id]) {
    return teamLabel(canonical, labels)
  }
  return [...EVENT_SCOPES, ...FAMILY_SCOPES].find((scope) => scope.id === canonical)?.label ?? id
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

function kb(id: string, type: KnowledgeBlock['type'], text: string, extra: Partial<KnowledgeBlock> = {}): KnowledgeBlock {
  return { id, type, text, ...extra }
}

function knowledgeBody(blocks: KnowledgeBlock[]): string {
  return blocks
    .map((block) => {
      if (block.type === 'bullets' || block.type === 'steps') return (block.items ?? []).join('\n')
      if (block.type === 'image') return [block.caption, block.text].filter(Boolean).join(' ')
      return block.text
    })
    .filter(Boolean)
    .join('\n\n')
}

function knowledgeFromSeed(
  id: string,
  title: string,
  category: string,
  summary: string,
  blocks: KnowledgeBlock[],
  author: string,
  workspace: WorkspaceKind,
  keywords: string[],
): KnowledgePage {
  const cleanBlocks =
    blocks[0]?.type === 'h1' && blocks[0].text.trim() === title.trim() ? blocks.slice(1) : blocks
  const body = knowledgeBody(cleanBlocks)
  return {
    id,
    title,
    summary,
    body,
    category,
    keywords,
    blocks: cleanBlocks,
    author,
    createdAt: KNOWLEDGE_STAMP,
    updatedAt: KNOWLEDGE_STAMP,
    updatedBy: author,
    version: 1,
    versions: [{ version: 1, title, summary, body, category, keywords, blocks: cleanBlocks, author, at: KNOWLEDGE_STAMP, note: 'Created page' }],
    reviewedVersion: 1,
    workspace,
  }
}

export function seedKnowledgeCategories(): KnowledgeCategory[] {
  return [
    ...['Scheduling', 'Timekeeping', 'Access & Permissions', 'Playbooks', 'Contacts & Escalations'].map((name) => ({
      name,
      workspace: 'team' as const,
    })),
    ...['Playbooks', 'How-Tos', 'Contacts'].map((name) => ({ name, workspace: 'family' as const })),
  ]
}

function payrollCloseRunbook(): KnowledgePage {
  const v1 = [
    kb('k6-h1-why', 'h1', 'Why Friday close matters'),
    kb('k6-h2-protect', 'h2', 'What this close protects'),
    kb(
      'k6-p-protect',
      'paragraph',
      'The Friday payroll close is the last clean look at Northstar Ops hours before the pay file leaves the building. A missed punch, an open overtime flag, or a silent exception can change someone’s paycheck.',
    ),
    kb('k6-h3-owner', 'h3', 'Who owns the close'),
    kb(
      'k6-p-owner',
      'paragraph',
      'The Timekeeping lead runs the close. A second teammate reads the exception list out loud before the file is sent.',
    ),
    kb('k6-callout-why', 'callout', 'Do not send the close file while any P1 exception is still open.'),
    kb('k6-h1-before', 'h1', 'Before you start'),
    kb('k6-h2-gather', 'h2', 'Gather the files'),
    kb('k6-steps-gather', 'steps', '', {
      items: [
        'Open the week’s punch export for every store.',
        'Open the exception queue and sort it by priority.',
        'Open the approved leave list so PTO is not treated as a missed punch.',
      ],
    }),
    kb('k6-h2-clock', 'h2', 'Confirm the clock'),
    kb('k6-h3-geo', 'h3', 'Store 14 geofence'),
    kb(
      'k6-p-geo',
      'paragraph',
      'Check Store 14 first. Geofence misses there often look like missed punches until the radius note is read.',
    ),
    kb('k6-h1-queue', 'h1', 'Work the exception queue'),
    kb('k6-h2-punch', 'h2', 'Missed punches'),
    kb('k6-steps-punch', 'steps', '', {
      items: [
        'Open the missed-punch exception.',
        'Confirm the badge time with the teammate or the shift lead.',
        'Correct the punch and leave a one-line note.',
      ],
    }),
    kb('k6-h2-ot', 'h2', 'Overtime flags'),
    kb(
      'k6-p-ot',
      'paragraph',
      'Review every overtime flag before close. If the extra time was approved, mark the flag reviewed and keep the approval note attached.',
    ),
    kb('k6-h1-send', 'h1', 'Send the close and hand off'),
    kb('k6-h2-audit', 'h2', 'Final read-through'),
    kb('k6-steps-audit', 'steps', '', {
      items: [
        'Read the remaining exception count out loud.',
        'Confirm the close file total matches the reviewed hours.',
        'Send the file and post the close note in the Timekeeping channel.',
      ],
    }),
  ]
  const v2 = [
    ...v1.slice(0, 16),
    kb(
      'k6-p-ot',
      'paragraph',
      'Review every overtime flag before close. Approved extra time stays with its approval note. Unapproved extra time stays open until a manager confirms it.',
    ),
    kb('k6-h3-ot-unapproved', 'h3', 'If overtime was not approved'),
    kb('k6-steps-ot', 'steps', '', {
      items: [
        'Leave the overtime flag open.',
        'Ask the manager who owned that shift.',
        'Do not fold unapproved overtime into the close file.',
      ],
    }),
    kb('k6-callout-ot', 'callout', 'An open overtime flag is a close blocker, even if the punch itself looks clean.'),
    ...v1.slice(17),
    kb('k6-callout-audit', 'callout', 'If the exception count and the close file disagree, stop and recount before anyone sends the file.'),
  ]
  const v3 = [
    ...v2.slice(0, 4),
    kb(
      'k6-p-owner',
      'paragraph',
      'The Timekeeping lead runs the close. A second teammate reads the exception list out loud and initials the close note before the file is sent.',
    ),
    ...v2.slice(5, 15),
    kb('k6-h3-left', 'h3', 'If the teammate already left'),
    kb(
      'k6-p-left',
      'paragraph',
      'If the teammate has already left, ask the shift lead to confirm the badge time. Write the lead’s name in the exception note so Monday’s review can find it.',
    ),
    ...v2.slice(15),
    kb(
      'k6-p-send',
      'paragraph',
      'Send the close only after the second reader agrees the exception list is clear. Then leave Monday a short handoff so the next shift does not reopen a finished punch.',
    ),
    kb('k6-h3-monday', 'h3', 'What to leave for Monday'),
    kb('k6-bullets-monday', 'bullets', '', {
      items: [
        'The close time and the name of the second reader.',
        'Any punch that was corrected after the teammate left.',
        'Any overtime flag that still needs a manager.',
      ],
    }),
    kb('k6-callout-monday', 'callout', 'Monday’s opening sweep should start with this handoff, not with a fresh guess at Friday’s exceptions.'),
  ]
  const title = 'End-of-Week Payroll Close & Exception Runbook'
  const summary = 'A Friday close guide for missed punches, overtime flags, and the final payroll audit.'
  const keywords = ['payroll-close', 'exceptions', 'missed-punch', 'overtime', 'audit']
  return {
    id: 'k6',
    title,
    summary,
    body: knowledgeBody(v3),
    category: 'Timekeeping',
    keywords,
    blocks: v3,
    author: 'Elena Torres',
    createdAt: KNOWLEDGE_STAMP,
    updatedAt: KNOWLEDGE_STAMP + 14_400_000,
    updatedBy: 'Elena Torres',
    version: 3,
    versions: [
      {
        version: 1,
        title,
        summary: 'A first Friday close checklist for Northstar Ops Timekeeping.',
        body: knowledgeBody(v1),
        category: 'Timekeeping',
        keywords,
        blocks: v1,
        author: 'Maya Chen',
        at: KNOWLEDGE_STAMP,
        note: 'Created page',
      },
      {
        version: 2,
        title,
        summary,
        body: knowledgeBody(v2),
        category: 'Timekeeping',
        keywords,
        blocks: v2,
        author: 'Elena Torres',
        at: KNOWLEDGE_STAMP + 7_200_000,
        note: 'Added overtime blockers and the audit stop rule',
      },
      {
        version: 3,
        title,
        summary,
        body: knowledgeBody(v3),
        category: 'Timekeeping',
        keywords,
        blocks: v3,
        author: 'Elena Torres',
        at: KNOWLEDGE_STAMP + 14_400_000,
        note: 'Added the after-hours punch note and Monday handoff',
      },
    ],
    reviewedVersion: 3,
    workspace: 'team',
  }
}

export function seedKnowledgePages(): KnowledgePage[] {
  const k2v1 = [
    kb('k2-h2-before', 'h2', 'Before you start'),
    kb('k2-p1', 'paragraph', 'Use this guide when a teammate is missing a clock-in or clock-out and payroll close is still ahead.'),
    kb('k2-callout', 'callout', 'Confirm the badge time with the teammate before you change the punch.'),
    kb('k2-h2-steps', 'h2', 'Correction steps'),
    kb('k2-steps', 'steps', '', {
      items: [
        'Open the Timekeeping exception for the missed punch.',
        'Confirm the badge time with the teammate.',
        'Correct the punch and leave a one-line note.',
      ],
    }),
  ]
  const k2v2 = [
    ...k2v1,
    kb('k2-h3-close', 'h3', 'If payroll close is today'),
    kb('k2-p2', 'paragraph', 'Tell payroll after the correction so the close file includes the fixed punch.'),
    kb('k2-h2-after', 'h2', 'After you save'),
    kb('k2-bullets', 'bullets', '', {
      items: ['Leave the exception note visible for the next shift.', 'Watch for a second missed punch on the same badge.'],
    }),
  ]
  const k2 = knowledgeFromSeed(
    'k2',
    'Missed punch correction',
    'Timekeeping',
    'Steps to fix a punch before payroll close.',
    k2v2,
    'Maya Chen',
    'team',
    ['missed-punch', 'payroll-close', 'timekeeping'],
  )
  return [
    knowledgeFromSeed(
      'k1',
      'Opening the floor',
      'Playbooks',
      'The first 30 minutes of a Northstar Ops shift.',
      [
        kb('k1-h1', 'h1', 'Opening the floor'),
        kb('k1-h2-start', 'h2', 'First checks'),
        kb('k1-p1', 'paragraph', 'Start with the overnight punch queue, then confirm Store 14 geofence status before standup.'),
        kb('k1-callout', 'callout', 'Share blockers in standup before the floor opens. Do not wait for the midday sweep.'),
        kb('k1-h2-steps', 'h2', 'Opening steps'),
        kb('k1-steps', 'steps', '', {
          items: [
            'Review overnight punch exceptions.',
            'Confirm Store 14 geofence status.',
            'Post blockers for standup.',
          ],
        }),
        kb('k1-h3-onboard', 'h3', 'Onboarding note'),
        kb('k1-p2', 'paragraph', 'New teammates should shadow the opening sweep once before running it alone.'),
      ],
      'Elena Torres',
      'team',
      ['onboarding', 'geofence', 'missed-punch'],
    ),
    {
      ...k2,
      updatedBy: 'Elena Torres',
      updatedAt: KNOWLEDGE_STAMP + 7_200_000,
      version: 2,
      reviewedVersion: 1,
      body: knowledgeBody(k2v2.filter((block) => !(block.type === 'h1' && block.text === 'Missed punch correction'))),
      blocks: k2v2.filter((block) => !(block.type === 'h1' && block.text === 'Missed punch correction')),
      versions: [
        {
          version: 1,
          title: 'Missed punch correction',
          summary: 'Steps to fix a punch before payroll close.',
          body: knowledgeBody(k2v1),
          category: 'Timekeeping',
          keywords: ['missed-punch', 'payroll-close'],
          blocks: k2v1,
          author: 'Maya Chen',
          at: KNOWLEDGE_STAMP,
          note: 'Created page',
        },
        {
          version: 2,
          title: 'Missed punch correction',
          summary: 'Steps to fix a punch before payroll close.',
          body: knowledgeBody(k2v2),
          category: 'Timekeeping',
          keywords: ['missed-punch', 'payroll-close', 'timekeeping'],
          blocks: k2v2,
          author: 'Elena Torres',
          at: KNOWLEDGE_STAMP + 7_200_000,
          note: 'Added payroll-close reminder',
        },
      ],
    },
    knowledgeFromSeed(
      'k3',
      'Who to ask',
      'Contacts & Escalations',
      'Timekeeping, Incident Desk, Work Board, and Management owners.',
      [
        kb('k3-h1', 'h1', 'Who to ask'),
        kb('k3-h2-owners', 'h2', 'Team owners'),
        kb('k3-bullets', 'bullets', '', {
          items: [
            'Timekeeping questions go to Maya Chen.',
            'Incident Desk aging goes to Priya Patel.',
            'Work Board hygiene goes to Jordan Lee.',
          ],
        }),
        kb('k3-h2-escalate', 'h2', 'Escalations'),
        kb('k3-h3-coverage', 'h3', 'Coverage and publish'),
        kb('k3-p1', 'paragraph', 'Coverage and Thursday publish go to Elena Torres.'),
        kb('k3-callout', 'callout', 'If the owner is off shift, leave a dated note and ask Management for a same-day backup.'),
      ],
      'Elena Torres',
      'team',
      ['onboarding', 'shift-swap'],
    ),
    knowledgeFromSeed(
      'k4',
      'Thursday publish window',
      'Scheduling',
      'What stays private until Thursday 9 AM.',
      [
        kb('k4-h1', 'h1', 'Thursday publish window'),
        kb('k4-h2-private', 'h2', 'What stays private'),
        kb('k4-p1', 'paragraph', 'Items marked Publishes Thu 9 AM stay hidden until that window.'),
        kb('k4-h2-steps', 'h2', 'Publish steps'),
        kb('k4-steps', 'steps', '', {
          items: [
            'Keep draft notes private until Management publishes them.',
            'Confirm the Thursday 9 AM window with the coverage owner.',
            'Share the published roster after the window opens.',
          ],
        }),
        kb('k4-h3-swap', 'h3', 'Shift-swap timing'),
        kb('k4-callout', 'callout', 'A shift-swap that lands after Thursday 9 AM still needs Management approval before it appears on the shared roster.'),
      ],
      'Elena Torres',
      'team',
      ['shift-swap', 'overtime'],
    ),
    knowledgeFromSeed(
      'k5',
      'Store 14 geofence check',
      'Timekeeping',
      'How to recheck missed geofence punches for Store 14.',
      [
        kb('k5-h1', 'h1', 'Store 14 geofence check'),
        kb('k5-h2-prep', 'h2', 'Open the monitor'),
        kb('k5-p1', 'paragraph', 'Filter the geofence monitor to Store 14 before the midday sweep.'),
        kb('k5-h2-steps', 'h2', 'Recheck steps'),
        kb('k5-steps', 'steps', '', {
          items: [
            'Open the geofence monitor.',
            'Filter Store 14.',
            'Confirm each missed punch against the schedule.',
            'Log the correction before the midday sweep.',
          ],
        }),
        kb('k5-h3-radius', 'h3', 'If the radius looks wrong'),
        kb('k5-callout', 'callout', 'Do not widen the geofence yourself. Ask the Timekeeping owner and leave the current radius in the note.'),
      ],
      'Devon Brooks',
      'team',
      ['geofence', 'missed-punch'],
    ),
    payrollCloseRunbook(),
    knowledgeFromSeed(
      'fk1',
      'Weeknight rhythm',
      'Playbooks',
      'Pickup, dinner, and a quiet hour after school.',
      [
        kb('fk1-h1', 'h1', 'Weeknight rhythm'),
        kb('fk1-h2-pickup', 'h2', 'Pickup'),
        kb('fk1-steps', 'steps', '', {
          items: ['Leave with a 10-minute buffer.', 'Set out snacks.', 'Keep one quiet hour after homework starts.'],
        }),
        kb('fk1-callout', 'callout', 'If pickup changes, update the household note before 3 PM.'),
      ],
      'Alex Rivera',
      'family',
      ['onboarding'],
    ),
    knowledgeFromSeed(
      'fk2',
      'Pack the night before',
      'How-Tos',
      'Lunches, folders, and weather layers ready by 8 PM.',
      [
        kb('fk2-h1', 'h1', 'Pack the night before'),
        kb('fk2-h2-steps', 'h2', 'Evening steps'),
        kb('fk2-steps', 'steps', '', {
          items: ['Pack lunches.', 'Check backpacks.', 'Set weather layers by the door before 8 PM.'],
        }),
      ],
      'Alex Rivera',
      'family',
      ['onboarding'],
    ),
    knowledgeFromSeed(
      'fk3',
      'Household contacts',
      'Contacts',
      'School office, community center, and neighbors.',
      [
        kb('fk3-h1', 'h1', 'Household contacts'),
        kb('fk3-h2-who', 'h2', 'Who handles what'),
        kb('fk3-bullets', 'bullets', '', {
          items: [
            'School office handles pickup changes.',
            'Community center handles classes and invoices.',
            'Neighbors can help with a same-day ride.',
          ],
        }),
      ],
      'Alex Rivera',
      'family',
      ['onboarding'],
    ),
    knowledgeFromSeed(
      'fk4',
      'Weekend reset',
      'Playbooks',
      'Groceries, laundry, and one shared family plan.',
      [
        kb('fk4-h1', 'h1', 'Weekend reset'),
        kb('fk4-h2-steps', 'h2', 'Weekend steps'),
        kb('fk4-steps', 'steps', '', {
          items: [
            'Write the grocery list Friday evening.',
            'Run laundry Saturday morning.',
            'Agree on one shared weekend plan.',
          ],
        }),
      ],
      'Alex Rivera',
      'family',
      ['onboarding'],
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
      team: 'timekeeping',
      knowledgeIds: ['k5'],
      bounty: 15,
      postedBy: 'Elena Torres',
      status: 'open',
      createdAt: KNOWLEDGE_STAMP,
      dueDate: '2026-12-24',
      startDate: '2026-12-23',
      updateDueDate: '2026-12-23',
      updateDueTime: '15:00',
      notes: [],
      history: [],
      workspace: 'team',
    },
    {
      id: 'ov2',
      title: 'Confirm late-shift radio batteries',
      priority: 'P3',
      category: 'Timekeeping',
      team: 'timekeeping',
      knowledgeIds: ['k1'],
      bounty: 0,
      postedBy: 'Devon Brooks',
      status: 'open',
      createdAt: KNOWLEDGE_STAMP + 3_600_000,
      dueDate: '',
      startDate: '2026-12-22',
      ongoing: true,
      notes: [],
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
      dueDate: '2026-12-27',
      startDate: '2026-12-23',
      notes: [],
      history: [],
      workspace: 'family',
    },
    {
      id: 'ov-done-1',
      title: 'Reset lobby radio chargers',
      priority: 'P3',
      category: 'Admin',
      team: 'timekeeping',
      knowledgeIds: ['k1'],
      bounty: 0,
      postedBy: 'Elena Torres',
      claimedBy: 'Maya Chen',
      status: 'done',
      createdAt: KNOWLEDGE_STAMP - 86_400_000,
      completedAt: KNOWLEDGE_STAMP - 80_000_000,
      dueDate: '2026-12-22',
      notes: [],
      history: [],
      workspace: 'team',
    },
    {
      id: 'ov-done-2',
      title: 'File weekend coverage notes',
      priority: 'P4',
      category: 'Admin',
      team: 'management',
      knowledgeIds: ['k1'],
      bounty: 10,
      postedBy: 'Jordan Lee',
      claimedBy: 'Elena Torres',
      status: 'done',
      createdAt: KNOWLEDGE_STAMP - 90_000_000,
      completedAt: KNOWLEDGE_STAMP - 70_000_000,
      dueDate: '2026-12-21',
      notes: [],
      history: [],
      workspace: 'team',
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
      category: 'Timekeeping',
      from: 'Maya Chen',
      status: 'open',
      replies: [],
      knowledgeIds: ['k2'],
      bounty: 10,
      createdAt: KNOWLEDGE_STAMP,
      dueDate: '2026-12-23',
      startDate: '2026-12-23',
      updateDueDate: '2026-12-23',
      updateDueTime: '11:00',
      notes: [],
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
      bounty: 15,
      createdAt: KNOWLEDGE_STAMP + 1_800_000,
      dueDate: '2026-12-30',
      startDate: '2026-12-22',
      notes: [],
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
      bounty: 5,
      createdAt: KNOWLEDGE_STAMP,
      dueDate: '2026-12-24',
      startDate: '2026-12-23',
      updateDueDate: '2026-12-23',
      updateDueTime: '17:00',
      notes: [],
      history: [],
      workspace: 'family',
    },
  ]
}

export function seedPointLedgers(): PointLedger[] {
  return [
    { name: 'Maya Chen', earned: 50, giftSpent: 0, weekKey: '2026-12-20' },
    { name: 'Elena Torres', earned: 70, giftSpent: 25, weekKey: '2026-12-20' },
    { name: 'Devon Brooks', earned: 30, giftSpent: 0, weekKey: '2026-12-20' },
    { name: 'Priya Patel', earned: 35, giftSpent: 5, weekKey: '2026-12-20' },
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
    'timekeeping',
    'P2',
    'Finished after standup and parked for the next similar shift.',
    ARCHIVE_STAMP,
    'Maya Chen',
    'team',
  ),
  archivedTaskFromSeed(
    'at2',
    'Export aging Incident Desk notes',
    'Priya Patel',
    'incidents',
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
    resolution: 'Use the Timekeeping correction playbook before payroll close.',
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
    archivedKnowledgePages: [],
    purgedKnowledgeIds: [],
    knowledgeCategories: seedKnowledgeCategories(),
    overflowTasks: seedOverflowTasks(),
    helpTickets: seedHelpTickets(),
    pointLedgers: seedPointLedgers(),
    pointGifts: seedPointGifts(),
    notifications: seedNotifications(),
    hobbyGroups: seedHobbyGroups(),
    socialPosts: seedSocialPosts(),
    shoutOuts: seedShoutOuts(),
    eomPeriods: seedEomPeriods(),
    eomVotes: [],
    recurringPatterns: seedRecurringPatterns(),
    patternExceptions: seedPatternExceptions(),
    reminderCheckoffs: [],
    peopleProfiles: seedPeopleProfiles(),
    chatChannels: seedChatChannels(),
    chatMessages: [],
    chatReads: [],
    imageSizePreset: 'standard',
    defaultMessageAutoDelete: '30d',
    presenceByUser: {},
  }
}

const PATTERN_STAMP = Date.parse('2026-12-01T08:00:00')

export function seedRecurringPatterns(): RecurringPattern[] {
  return [
    {
      id: 'pat-maya-shift',
      title: 'Maya — Weekday Shift',
      kind: 'work',
      repeat: 'weekly',
      weekdays: [1, 2, 3, 4, 5],
      startDate: '2026-12-01',
      startTime: '09:00',
      endTime: '17:00',
      untilCancelled: true,
      visibility: 'Shared',
      owner: 'Maya Chen',
      workspace: 'team',
      createdAt: PATTERN_STAMP,
      updatedAt: PATTERN_STAMP,
      createdBy: 'Maya Chen',
    },
    {
      id: 'pat-maya-meds',
      title: 'Take medication',
      kind: 'reminder',
      repeat: 'daily',
      weekdays: [],
      startDate: '2026-12-01',
      startTime: '09:00',
      endTime: '09:00',
      untilCancelled: true,
      visibility: 'Private (Only Me)',
      owner: 'Maya Chen',
      workspace: 'team',
      createdAt: PATTERN_STAMP,
      updatedAt: PATTERN_STAMP,
      createdBy: 'Maya Chen',
    },
    {
      id: 'pat-elena-shift',
      title: 'Elena — Manager Shift',
      kind: 'work',
      repeat: 'weekly',
      weekdays: [1, 2, 3, 4, 5],
      startDate: '2026-12-01',
      startTime: '08:00',
      endTime: '16:00',
      untilCancelled: true,
      visibility: 'Shared',
      owner: 'Elena Torres',
      workspace: 'team',
      createdAt: PATTERN_STAMP,
      updatedAt: PATTERN_STAMP,
      createdBy: 'Elena Torres',
    },
    {
      id: 'pat-devon-shift',
      title: 'Devon — Incident Desk',
      kind: 'work',
      repeat: 'weekly',
      weekdays: [2, 3, 4, 5, 6],
      startDate: '2026-12-01',
      startTime: '10:00',
      endTime: '18:00',
      untilCancelled: true,
      visibility: 'Shared',
      owner: 'Devon Brooks',
      workspace: 'team',
      createdAt: PATTERN_STAMP,
      updatedAt: PATTERN_STAMP,
      createdBy: 'Elena Torres',
    },
    {
      id: 'pat-priya-shift',
      title: 'Priya — Work Board',
      kind: 'work',
      repeat: 'weekly',
      weekdays: [1, 2, 3, 4],
      startDate: '2026-12-01',
      startTime: '09:00',
      endTime: '15:00',
      untilCancelled: true,
      visibility: 'Shared',
      owner: 'Priya Patel',
      workspace: 'team',
      createdAt: PATTERN_STAMP,
      updatedAt: PATTERN_STAMP,
      createdBy: 'Elena Torres',
    },
    {
      id: 'pat-jordan-shift',
      title: 'Jordan — Admin Coverage',
      kind: 'work',
      repeat: 'weekly',
      weekdays: [1, 3, 5],
      startDate: '2026-12-01',
      startTime: '09:00',
      endTime: '17:00',
      untilCancelled: true,
      visibility: 'Shared',
      owner: 'Jordan Lee',
      workspace: 'team',
      createdAt: PATTERN_STAMP,
      updatedAt: PATTERN_STAMP,
      createdBy: 'Jordan Lee',
    },
  ]
}

export function seedPatternExceptions() {
  return [
    {
      id: 'pat-maya-shift:2026-12-31',
      patternId: 'pat-maya-shift',
      date: '2026-12-31',
      skip: false,
      startTime: '10:00',
      endTime: '16:00',
      title: 'Maya — Short Thursday',
      updatedAt: PATTERN_STAMP,
      updatedBy: 'Maya Chen',
    },
  ]
}

export function seedPeopleProfiles(): PeopleProfile[] {
  return [
    { id: 'Maya Chen', name: 'Maya Chen', role: 'employee', team: 'timekeeping', timeZone: 'America/Indiana/Indianapolis', bio: 'Weekday timekeeping coverage.', updatedAt: PATTERN_STAMP },
    { id: 'Elena Torres', name: 'Elena Torres', role: 'manager', team: 'management', timeZone: 'America/Indiana/Indianapolis', bio: 'Shift manager for Northstar Ops.', updatedAt: PATTERN_STAMP },
    { id: 'Devon Brooks', name: 'Devon Brooks', role: 'employee', team: 'incidents', timeZone: 'America/Los_Angeles', bio: 'Incident desk, Pacific hours.', updatedAt: PATTERN_STAMP },
    { id: 'Priya Patel', name: 'Priya Patel', role: 'employee', team: 'workboard', timeZone: 'America/Indiana/Indianapolis', bio: 'Work board and follow-ups.', updatedAt: PATTERN_STAMP },
    { id: 'Jordan Lee', name: 'Jordan Lee', role: 'admin', team: 'management', timeZone: 'America/Chicago', bio: 'Workspace admin and coverage.', updatedAt: PATTERN_STAMP },
    { id: 'Samira Vance', name: 'Samira Vance', role: 'employee', team: 'incidents', timeZone: 'America/New_York', bio: 'Incident support.', updatedAt: PATTERN_STAMP },
    { id: 'Alex Rivera', name: 'Alex Rivera', role: 'personal', team: 'company', timeZone: 'America/Indiana/Indianapolis', bio: 'Household workspace.', updatedAt: PATTERN_STAMP },
  ]
}

const SOCIAL_STAMP = Date.parse('2026-12-22T18:30:00')

export function seedPointGifts(): PointGift[] {
  return [
    {
      id: 'gift-seed-1',
      from: 'Elena Torres',
      to: 'Maya Chen',
      amount: 10,
      note: 'Thanks for covering the overnight punch sweep.',
      at: SOCIAL_STAMP,
      workspace: 'team' as const,
    },
    {
      id: 'gift-seed-2',
      from: 'Priya Patel',
      to: 'Devon Brooks',
      amount: 5,
      note: 'Appreciate the Store 14 follow-up.',
      at: SOCIAL_STAMP + 3_600_000,
      workspace: 'team' as const,
    },
  ]
}

export function seedHobbyGroups(): HobbyGroup[] {
  const clubs = ['General', 'Gaming', 'Cooking', 'Anime', 'Movies & Shows', 'K-Dramas', 'Sports']
  const idFor = (name: string, prefix: string) => `${prefix}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`
  return [
    ...clubs.map((name) => ({ id: idFor(name, 'hg'), name, workspace: 'team' as const })),
    ...clubs.map((name) => ({ id: idFor(name, 'fhg'), name, workspace: 'family' as const })),
  ]
}

export function seedSocialPosts(): SocialPost[] {
  return [
    {
      id: 'sp-general',
      groupId: 'hg-general',
      title: 'Break room cocoa',
      body: 'There is a fresh pot of cocoa in the break room if anyone wants a warm cup between tasks.',
      author: 'Samira Vance',
      createdAt: SOCIAL_STAMP,
      going: [],
      interested: [],
      likes: ['Maya Chen'],
      comments: [],
      workspace: 'team' as const,
    },
    {
      id: 'sp1',
      groupId: 'hg-gaming',
      title: 'Friday co-op night',
      body: 'Anyone up for a relaxed co-op session after the late shift? Bring a snack and jump in whenever you can.',
      author: 'Devon Brooks',
      createdAt: SOCIAL_STAMP + 1_000_000,
      eventTitle: 'Friday Co-Op Night',
      eventDate: '2026-12-25',
      eventStart: '19:00',
      eventEnd: '21:00',
      location: 'Northstar Ops break room',
      going: ['Devon Brooks'],
      interested: ['Priya Patel'],
      likes: ['Maya Chen', 'Priya Patel'],
      comments: [{ id: 'sc1', author: 'Maya Chen', body: 'I can join after 7.', createdAt: SOCIAL_STAMP + 1_800_000 }],
      workspace: 'team' as const,
    },
    {
      id: 'sp2',
      groupId: 'hg-cooking',
      title: 'Sunday soup swap',
      body: 'I am bringing a pot of ginger lentil soup. Drop a favorite winter recipe if you want to trade.',
      author: 'Priya Patel',
      createdAt: SOCIAL_STAMP + 2_000_000,
      eventTitle: 'Sunday Soup Swap',
      eventDate: '2026-12-27',
      eventStart: '12:00',
      eventEnd: '13:30',
      location: 'Northstar Ops kitchen',
      going: ['Priya Patel'],
      interested: [],
      likes: ['Elena Torres'],
      comments: [],
      workspace: 'team' as const,
    },
    {
      id: 'sp-anime',
      groupId: 'hg-anime',
      title: 'Friday Anime Night!',
      body: 'We are watching the winter premiere together. Come for the first episode, stay for the snack table.',
      author: 'Jordan Lee',
      createdAt: SOCIAL_STAMP + 3_000_000,
      eventTitle: 'Friday Anime Night!',
      eventDate: '2026-12-25',
      eventStart: '18:30',
      eventEnd: '20:30',
      location: 'Northstar Ops lounge',
      going: ['Jordan Lee'],
      interested: ['Elena Torres'],
      likes: ['Maya Chen'],
      comments: [],
      workspace: 'team' as const,
    },
    {
      id: 'sp4',
      groupId: 'hg-movies-shows',
      title: 'December movie pick',
      body: 'This month we are watching a short mystery. No spoilers until the Thursday lunch chat.',
      author: 'Samira Vance',
      createdAt: SOCIAL_STAMP + 5_000_000,
      going: [],
      interested: [],
      likes: ['Maya Chen'],
      comments: [{ id: 'sc2', author: 'Elena Torres', body: 'Saving a seat for anyone who wants to join.', createdAt: SOCIAL_STAMP + 6_000_000 }],
      workspace: 'team' as const,
    },
    {
      id: 'sp-kdrama',
      groupId: 'hg-k-dramas',
      title: 'K-drama lunch club',
      body: 'Drop the show you are halfway through. We can trade episode counts without spoilers.',
      author: 'Priya Patel',
      createdAt: SOCIAL_STAMP + 6_500_000,
      going: [],
      interested: [],
      likes: [],
      comments: [],
      workspace: 'team' as const,
    },
    {
      id: 'sp3',
      groupId: 'hg-sports',
      title: 'Saturday river walk',
      body: 'Easy pace along the river path at 9 AM. Coffee afterward if the weather holds.',
      author: 'Jordan Lee',
      createdAt: SOCIAL_STAMP + 4_000_000,
      eventTitle: 'Saturday River Walk',
      eventDate: '2026-12-26',
      eventStart: '09:00',
      eventEnd: '10:30',
      location: 'River path trailhead',
      going: [],
      interested: ['Samira Vance'],
      likes: ['Samira Vance'],
      comments: [],
      workspace: 'team' as const,
    },
    {
      id: 'sp5',
      groupId: 'hg-general',
      title: 'Pet photo Friday',
      body: 'Share a photo of the coworker who keeps you company at home. My dog already claimed the sunny chair.',
      author: 'Maya Chen',
      createdAt: SOCIAL_STAMP + 7_000_000,
      going: [],
      interested: [],
      likes: ['Devon Brooks', 'Jordan Lee'],
      comments: [],
      workspace: 'team' as const,
    },
    {
      id: 'fsp1',
      groupId: 'fhg-cooking',
      title: 'Weeknight pasta night',
      body: 'Trying a simple tomato pasta on Thursday. Happy to share leftovers.',
      author: 'Alex Rivera',
      createdAt: SOCIAL_STAMP,
      going: [],
      interested: [],
      likes: [],
      comments: [],
      workspace: 'family' as const,
    },
  ]
}

export function seedShoutOuts(): ShoutOut[] {
  return [
    {
      id: 'so1',
      from: 'Elena Torres',
      to: 'Maya Chen',
      category: 'Calm Under Pressure',
      body: 'Maya kept the overnight punch queue steady and handed off a clear note before open.',
      createdAt: SOCIAL_STAMP,
      workspace: 'team' as const,
    },
    {
      id: 'so2',
      from: 'Maya Chen',
      to: 'Priya Patel',
      category: 'Great Mentor',
      body: 'Priya walked me through the incident notes backlog without rushing the details.',
      createdAt: SOCIAL_STAMP + 2_400_000,
      workspace: 'team' as const,
    },
    {
      id: 'fso1',
      from: 'Household',
      to: 'Alex Rivera',
      category: 'Team Player',
      body: 'Alex lined up pickup and still made time for the weekend plan.',
      createdAt: SOCIAL_STAMP,
      workspace: 'family' as const,
    },
  ]
}

export function seedEomPeriods(): EomPeriod[] {
  return [
    {
      id: 'eom-2026-12',
      label: 'December 2026 Voting Open',
      status: 'open' as const,
      highlights: [],
      workspace: 'team' as const,
    },
    {
      id: 'feom-2026-12',
      label: 'December 2026 Voting Open',
      status: 'open' as const,
      highlights: [],
      workspace: 'family' as const,
    },
  ]
}

export function seedNotifications(): AppNotification[] {
  return [
    {
      id: 'n-pto-maya',
      recipient: 'Maya Chen',
      category: 'pto' as const,
      title: 'Friday coverage still open',
      body: 'A Timekeeping cover request is waiting on the Schedule board.',
      createdAt: Date.parse('2026-12-23T07:40:00'),
      read: false,
      tab: 'schedule' as const,
      subTab: 'swaps',
    },
    {
      id: 'n-know-maya',
      recipient: 'Maya Chen',
      category: 'knowledge' as const,
      title: 'Missed punch guide was updated',
      body: 'Knowledge Library has a new version of the missed punch steps.',
      createdAt: Date.parse('2026-12-22T18:10:00'),
      read: false,
      tab: 'knowledge' as const,
    },
    {
      id: 'n-pto-alex',
      recipient: 'Alex Rivera',
      category: 'pto' as const,
      title: 'Household pickup note',
      body: 'Thursday pickup still needs a backup name.',
      createdAt: Date.parse('2026-12-23T07:15:00'),
      read: false,
      tab: 'schedule' as const,
      subTab: 'pto',
    },
  ]
}
