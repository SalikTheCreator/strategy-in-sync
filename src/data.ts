import type {
  CalendarEvent,
  Checklist,
  HelpThread,
  KnowledgeArticle,
  LeaveEntry,
  Persona,
  SessionTimeoutOption,
  TeamId,
  WorkItem,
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

export const PERSONAS: Persona[] = [
  {
    id: 'maya',
    name: 'Maya Chen',
    firstName: 'Maya',
    email: 'maya.chen@northstarops.example',
    username: 'maya',
    roleLabel: 'Everyday Employee',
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
  { id: 'events' as const, label: 'Events', short: 'Events' },
  { id: 'active-work' as const, label: 'Active Work', short: 'Work' },
  { id: 'help' as const, label: 'Ask for Help', short: 'Help' },
  { id: 'overflow' as const, label: 'Overflow', short: 'Overflow' },
  { id: 'knowledge' as const, label: 'Knowledge', short: 'Knowledge' },
]

export const FAMILY_SUB_TABS: Record<string, { id: string; label: string }[]> = {
  checklists: [
    { id: 'today', label: 'Today' },
    { id: 'midday', label: 'Midday' },
    { id: 'afternoon', label: 'Afternoon' },
    { id: 'standup', label: 'Morning Plan' },
    { id: 'new', label: '+ New Checklist' },
  ],
  calendar: [
    { id: 'view', label: 'Calendar View' },
    { id: 'rows', label: 'Data Input (Rows)' },
    { id: 'pto', label: 'Time Off' },
  ],
  events: [
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'team', label: 'Household' },
    { id: 'milestones', label: 'Milestones' },
    { id: 'new', label: '+ New Event' },
  ],
  'active-work': [
    { id: 'mine', label: 'My List' },
    { id: 'board', label: 'Household Board' },
    { id: 'blocked', label: 'Waiting' },
    { id: 'done', label: 'Done Today' },
  ],
  help: [
    { id: 'new', label: 'New Request' },
    { id: 'open', label: 'Open Threads' },
    { id: 'mentors', label: 'Household' },
    { id: 'faq', label: 'FAQ' },
  ],
  overflow: [
    { id: 'inbox', label: 'Inbox' },
    { id: 'later', label: 'Later' },
    { id: 'delegated', label: 'Shared Out' },
    { id: 'archive', label: 'Archive' },
  ],
  knowledge: [
    { id: 'playbooks', label: 'Home Playbooks' },
    { id: 'howtos', label: 'How-Tos' },
    { id: 'contacts', label: 'Contacts' },
    { id: 'search', label: 'Search' },
  ],
  settings: [
    { id: 'storage', label: 'Storage & Sync' },
    { id: 'session', label: 'Session & Devices' },
    { id: 'appearance', label: 'Appearance' },
    { id: 'workspace', label: 'Workspace Mode' },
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
  calendar: [
    { id: 'view', label: 'Calendar View' },
    { id: 'rows', label: 'Data Input (Rows)' },
    { id: 'pto', label: 'PTO Requests' },
  ],
  events: [
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'team', label: 'Team Events' },
    { id: 'milestones', label: 'Milestones' },
    { id: 'new', label: '+ New Event' },
  ],
  'active-work': [
    { id: 'mine', label: 'My Queue' },
    { id: 'board', label: 'Team Board' },
    { id: 'blocked', label: 'Blocked' },
    { id: 'done', label: 'Done Today' },
  ],
  help: [
    { id: 'new', label: 'New Request' },
    { id: 'open', label: 'Open Threads' },
    { id: 'mentors', label: 'Mentors' },
    { id: 'faq', label: 'FAQ' },
  ],
  overflow: [
    { id: 'inbox', label: 'Inbox' },
    { id: 'later', label: 'Later' },
    { id: 'delegated', label: 'Delegated' },
    { id: 'archive', label: 'Archive' },
  ],
  knowledge: [
    { id: 'playbooks', label: 'Playbooks' },
    { id: 'howtos', label: 'How-Tos' },
    { id: 'contacts', label: 'Contacts' },
    { id: 'search', label: 'Search' },
  ],
  settings: [
    { id: 'storage', label: 'Storage & Sync' },
    { id: 'session', label: 'Session & Devices' },
    { id: 'appearance', label: 'Appearance' },
    { id: 'workspace', label: 'Workspace Mode' },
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
]

export const FAMILY_WORK: WorkItem[] = [
  { id: 'fw1', title: 'Pickup plan', owner: 'Alex Rivera', team: 'company', status: 'active', priority: 'P1' },
  { id: 'fw2', title: 'Community center invoice', owner: 'Alex Rivera', team: 'company', status: 'queued', priority: 'P2' },
  { id: 'fw3', title: 'Weekend groceries', owner: 'Household', team: 'company', status: 'queued', priority: 'P3' },
  { id: 'fw4', title: 'School forms', owner: 'Alex Rivera', team: 'company', status: 'done', priority: 'P2' },
  { id: 'fw5', title: 'Library books waiting on a ride', owner: 'Household', team: 'company', status: 'blocked', priority: 'P3' },
]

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
