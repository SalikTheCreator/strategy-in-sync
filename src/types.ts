export type Theme = 'light' | 'dark'
export type AccentId = 'forest' | 'slate' | 'charcoal'
export type WorkspaceMode = 'simple' | 'power'
export type StorageMode = 'device' | 'cloud' | 'local-network'
export type SessionTimeoutId = '15m' | '8h' | '7d' | '30d'
export type PersonaId = 'maya' | 'elena' | 'alex'
export type WorkspaceKind = 'team' | 'family'
export type RoleId = 'employee' | 'manager' | 'admin' | 'personal'
export type Priority = 'P1' | 'P2' | 'P3' | 'P4'
export type Category =
  | 'Potential Failure'
  | 'System Enhancement'
  | 'Timeclock'
  | 'Geofencing'
  | 'Admin'
  | 'Home'
  | 'Family'
export type Visibility = 'Private' | 'Publishes Thu 9 AM' | 'Shared'
export type TeamId = 'timeclock' | 'servicenow' | 'jira' | 'management' | 'company'
export type EventScope =
  | TeamId
  | 'operations'
  | 'payroll'
  | 'customer-care'
  | 'private'
  | 'household'
export type EventCategory = 'System Outage' | 'Meeting' | 'Deadline' | 'Birthday' | 'PTO / Leave' | 'Holiday' | 'Milestone' | 'Task'
export type EntryType = 'Event' | 'Holiday' | 'PTO / Leave' | 'Deadline' | 'Milestone' | 'Task'
export type EventVisibility = 'Shared Now' | 'Private (Only Me)' | 'Scheduled Publish'
export type CalendarPreset = 'all' | 'big' | 'pto' | 'holidays' | 'private'
export type SwapStatus = 'open' | 'offered' | 'pending-poster' | 'approved' | 'denied'
export type ShiftRequestType = 'cover' | 'swap' | 'either'
export type TaskStatus = 'active' | 'blocked' | 'done'
export type ChecklistVisibility = 'Private' | 'Shared Team'
export type LeaveType = 'PTO' | 'Sick' | 'Personal' | 'Family' | 'Unpaid'
export type ArchiveReason = 'completed' | 'deleted'
export type Permission =
  | 'canCreateEvent'
  | 'canCreateCompanyEvent'
  | 'canApprovePTO'
  | 'canApproveSwap'
  | 'canCustomizeCalendar'
  | 'canManageChecklists'
  | 'canDeleteChecklist'
  | 'canRestoreArchive'
  | 'canExportArchive'
  | 'canPurgeArchive'
  | 'canEditSessionPolicy'
export type MainTabId =
  | 'checklists'
  | 'calendar'
  | 'schedule'
  | 'active-work'
  | 'help'
  | 'overflow'
  | 'knowledge'
  | 'archive'
  | 'settings'
export type CalendarScale = 'month' | 'week' | 'day'
export type LeaveStatus = 'approved' | 'pending' | 'denied' | 'needs-coverage'

export type SessionTimeoutOption = {
  id: SessionTimeoutId
  label: string
  hint: string
  ms: number
}

export type Persona = {
  id: PersonaId
  name: string
  firstName: string
  email: string
  username: string
  roleLabel: string
  role: RoleId
  title: string
  defaultMode: WorkspaceMode
  workspace: WorkspaceKind
  teams: TeamId[]
}

export type Session = {
  personaId: PersonaId | 'custom'
  displayName: string
  firstName: string
  email: string
  roleLabel: string
  workspace: WorkspaceKind
  signedInAt: number
  lastActiveAt: number
  timeoutId: SessionTimeoutId
}

export type ChecklistOrigin = 'personal' | 'active-work' | 'overflow' | 'help'

export type ChecklistItem = {
  id: string
  title: string
  priority: Priority
  category: Category
  visibility: Visibility
  dueLabel: string
  assignee: string
  source: string
  origin?: ChecklistOrigin
  sourceId?: string
  dueDate?: string
  rolledDays?: number
  rolloverReason?: string
}

export type Checklist = {
  id: string
  name: string
  items: ChecklistItem[]
}

export type LiveChecklist = {
  id: string
  name: string
  owner: string
  workspace: WorkspaceKind
  visibility: ChecklistVisibility
  windowStart?: string
  windowEnd?: string
  builtIn?: boolean
  items: ChecklistItem[]
}

export type LeaveEntry = {
  id: string
  person: string
  team: TeamId
  start: string
  end: string
  status: LeaveStatus
  note: string
  leaveType?: LeaveType
  requestedAt?: number
  decidedAt?: number
  decidedBy?: string
  decisionNote?: string
  demoOverride?: boolean
  workspace?: WorkspaceKind
}

export type CalendarEvent = {
  id: string
  title: string
  date: string
  time: string
  team: TeamId
  kind: 'meeting' | 'leave' | 'family' | 'deadline'
}

export type SisEvent = {
  id: string
  title: string
  date: string
  startTime: string
  endTime: string
  priority: Priority
  category: EventCategory
  entryType: EntryType
  scope: EventScope
  visibility: EventVisibility
  publishAt?: string
  owner: string
  workspace: WorkspaceKind
  leaveId?: string
  swapId?: string
}

export type StaffHours = {
  name: string
  weeklyHours: number
  capHours: number
}

export type ShiftOffer = {
  id: string
  name: string
  kind: 'cover' | 'swap'
  weeklyHours: number
  capHours: number
  shiftHours: number
  projectedHours: number
  exceedsCap: boolean
  returnDate?: string
  returnStartTime?: string
  returnEndTime?: string
  returnNote?: string
  posterWeeklyHours?: number
  posterCapHours?: number
  posterProjectedHours?: number
  posterExceedsCap?: boolean
  offeredAt: number
  status: 'pending' | 'pending-poster' | 'approved' | 'denied'
}

export type ShiftSwap = {
  id: string
  leaveId?: string
  person: string
  team: TeamId
  start: string
  end: string
  startTime: string
  endTime: string
  note: string
  requestType: ShiftRequestType
  status: SwapStatus
  offers: ShiftOffer[]
  createdAt: number
  decidedAt?: number
  decidedBy?: string
  decisionNote?: string
  demoOverride?: boolean
  workspace: WorkspaceKind
}

export type WorkItem = {
  id: string
  title: string
  owner: string
  team: TeamId
  status: 'queued' | 'active' | 'blocked' | 'done'
  priority: Priority
}

export type TaskNote = {
  id: string
  body: string
  author: string
  createdAt: number
}

export type TaskChange = {
  field: string
  from: string
  to: string
}

export type TaskRevision = {
  version: number
  author: string
  at: number
  summary: string
  changes: TaskChange[]
}

export type LiveTask = {
  id: string
  title: string
  description: string
  priority: Priority
  category: Category
  status: TaskStatus
  blockedReason?: string
  assignees: string[]
  reportingManager: string
  team: TeamId
  dueDate: string
  notes: TaskNote[]
  history: TaskRevision[]
  createdAt: number
  updatedAt: number
  createdBy: string
  workspace: WorkspaceKind
}

export type HelpThread = {
  id: string
  title: string
  from: string
  status: 'open' | 'waiting' | 'resolved'
  updated: string
}

export type KnowledgeArticle = {
  id: string
  title: string
  section: string
  summary: string
}

export type CustomChecklist = {
  id: string
  name: string
  owner: string
  items: ChecklistItem[]
}

export type ArchivedChecklist = LiveChecklist & {
  archivedAt: number
  archivedBy: string
  archiveReason: ArchiveReason
}

export type ArchivedEvent = SisEvent & {
  archivedAt: number
  archivedBy: string
}

export type ArchivedLeave = LeaveEntry & {
  archivedAt: number
  archivedBy: string
}

export type ArchivedTask = LiveTask & {
  archivedAt: number
  archivedBy: string
  note?: string
  owner?: string
}

export type ResolvedHelp = {
  id: string
  title: string
  from: string
  resolvedBy: string
  resolution: string
  resolvedAt: number
  workspace: WorkspaceKind
  knowledgeId?: string
  details?: string
}

export type ArchivedChecklistItem = {
  id: string
  checklistId: string
  checklistName: string
  item: ChecklistItem
  archivedAt: number
  archivedBy: string
  reason: 'removed' | 'completed'
  workspace: WorkspaceKind
}

export type KnowledgeVersion = {
  version: number
  title: string
  summary: string
  body: string
  category: string
  author: string
  at: number
  note: string
}

export type KnowledgePage = {
  id: string
  title: string
  summary: string
  body: string
  category: string
  author: string
  createdAt: number
  updatedAt: number
  updatedBy: string
  version: number
  versions: KnowledgeVersion[]
  reviewedVersion: number
  workspace: WorkspaceKind
}

export type SourceHistoryEntry = {
  at: number
  author: string
  summary: string
}

export type OverflowTask = {
  id: string
  title: string
  priority: Priority
  category: Category
  team: TeamId
  knowledgeIds: string[]
  bounty: number
  postedBy: string
  claimedBy?: string
  status: 'open' | 'claimed' | 'done'
  createdAt: number
  completedAt?: number
  dueDate?: string
  rolledDays?: number
  history?: SourceHistoryEntry[]
  workspace: WorkspaceKind
}

export type HelpReply = {
  id: string
  author: string
  body: string
  knowledgeId?: string
  createdAt: number
}

export type HelpTicket = {
  id: string
  title: string
  details: string
  priority: Priority
  category: Category
  from: string
  assignee?: string
  status: 'open' | 'picked' | 'resolved'
  replies: HelpReply[]
  knowledgeIds: string[]
  createdAt: number
  dueDate?: string
  rolledDays?: number
  history?: SourceHistoryEntry[]
  workspace: WorkspaceKind
}

export type PointLedger = {
  name: string
  earned: number
  giftSpent: number
  weekKey: string
}

export type PointGift = {
  id: string
  from: string
  to: string
  amount: number
  note: string
  at: number
  workspace: WorkspaceKind
}

export type ChecklistDraftState = {
  edits: Record<string, ChecklistItemDraft>
  order: string[] | null
  pendingRemoval: string[]
}

export type KnowledgeDraft = {
  title: string
  summary: string
  body: string
  category: string
  note: string
}

export type OverflowDraft = {
  title: string
  priority: Priority
  category: Category
  team: TeamId
  knowledgeIds: string[]
  bounty: number
}

export type HelpDraft = {
  title: string
  details: string
  priority: Priority
  category: Category
}

export type WorkspaceData = {
  events: SisEvent[]
  leaveRequests: LeaveEntry[]
  checklists: LiveChecklist[]
  archivedChecklists: ArchivedChecklist[]
  archivedEvents: ArchivedEvent[]
  archivedLeave: ArchivedLeave[]
  archivedTasks: ArchivedTask[]
  resolvedHelp: ResolvedHelp[]
  shiftSwaps: ShiftSwap[]
  tasks: LiveTask[]
  calendarDefaultPreset: CalendarPreset
  archivedChecklistItems: ArchivedChecklistItem[]
  knowledgePages: KnowledgePage[]
  overflowTasks: OverflowTask[]
  helpTickets: HelpTicket[]
  pointLedgers: PointLedger[]
  pointGifts: PointGift[]
}

export type AccountSlice = {
  mode: WorkspaceMode
  checklistDone: Record<string, boolean>
  customChecklists: CustomChecklist[]
  extraItems: Record<string, ChecklistItem[]>
  ptoDecisions: Record<string, LeaveStatus>
  mainTab: MainTabId
  subTabs: Record<string, string>
  checklistDrafts: Record<string, ChecklistDraftState>
}

export type PersistedState = {
  theme: Theme
  accent: AccentId
  storageMode: StorageMode
  sessionTimeout: SessionTimeoutId
  mode: WorkspaceMode
  session: Session | null
  demoAllAccess: boolean
  checklistDone: Record<string, boolean>
  customChecklists: CustomChecklist[]
  extraItems: Record<string, ChecklistItem[]>
  ptoDecisions: Record<string, LeaveStatus>
  mainTab: MainTabId
  subTabs: Record<string, string>
  accounts: Record<string, AccountSlice>
  workspaceData: WorkspaceData
  checklistDrafts: Record<string, ChecklistDraftState>
}

export type EventDraft = {
  title: string
  date: string
  startTime: string
  endTime: string
  priority: Priority
  category: EventCategory
  entryType: EntryType
  scope: EventScope
  visibility: EventVisibility
  publishAt?: string
}

export type PtoDraft = {
  person: string
  team: TeamId
  start: string
  end: string
  leaveType: LeaveType
  note: string
}

export type ChecklistDraft = {
  name: string
  windowStart?: string
  windowEnd?: string
  visibility: ChecklistVisibility
}

export type ChecklistItemDraft = {
  title: string
  priority: Priority
  category: Category
}

export type TaskDraft = {
  title: string
  description: string
  priority: Priority
  category: Category
  status: TaskStatus
  blockedReason?: string
  assignees: string[]
  reportingManager: string
  team: TeamId
  dueDate: string
}

export type ShiftPostDraft = {
  date: string
  startTime: string
  endTime: string
  team: TeamId
  person: string
  note: string
  requestType: ShiftRequestType
}

export type SwapOfferDraft = {
  returnDate: string
  returnStartTime: string
  returnEndTime: string
  returnNote: string
}
