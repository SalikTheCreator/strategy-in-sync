export type Theme = 'light' | 'dark'
export type AccentId = 'forest' | 'slate' | 'charcoal'
export type DesignId = 'classic' | 'compact' | 'studio' | 'bunny'
export type StartupTab =
  | 'checklists'
  | 'calendar'
  | 'schedule'
  | 'work'
  | 'help'
  | 'overflow'
  | 'knowledge'
  | 'social'
  | 'last'
export type WorkspaceMode = 'simple' | 'power'
export type StorageMode = 'device' | 'cloud' | 'local-network' | 'shared-folder'
export type SessionTimeoutId = '15m' | '8h' | '7d' | '30d'
export type PersonaId = 'maya' | 'elena' | 'alex'
export type WorkspaceKind = 'team' | 'family'
export type RoleId = 'employee' | 'manager' | 'admin' | 'super_user' | 'personal'
export type Priority = 'P1' | 'P2' | 'P3' | 'P4'
export type Category =
  | 'Potential Failure'
  | 'System Enhancement'
  | 'Timekeeping'
  | 'Geofencing'
  | 'Admin'
  | 'Home'
  | 'Family'
export type Visibility = 'Private' | 'Publishes Thu 9 AM' | 'Shared'
export type TeamId = 'timekeeping' | 'incidents' | 'workboard' | 'management' | 'company'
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
export type CalendarPreset = 'all' | 'big' | 'pto' | 'holidays' | 'private' | 'deadlines' | 'schedules'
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
  | 'canArchiveKnowledge'
  | 'canDelegateWork'
  | 'canEditSessionPolicy'
  | 'canCloseEomVoting'
  | 'canInviteMembers'
  | 'canRemoveMembers'
  | 'canAssignRoles'
  | 'canPromoteAdmins'
  | 'canConfigureTeams'
  | 'canManageSync'
  | 'canExportBackup'
  | 'canOverridePolicies'
export type MainTabId =
  | 'checklists'
  | 'calendar'
  | 'schedule'
  | 'active-work'
  | 'help'
  | 'overflow'
  | 'knowledge'
  | 'social'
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
  userId?: string
  workspaceId?: string
  role?: RoleId
}

export type WorkspaceMember = {
  userId: string
  email: string
  displayName: string
  role: RoleId
  joinedAt: number
}

export type SyncStatus = 'idle' | 'local' | 'connecting' | 'live' | 'saving' | 'error' | 'offline'

export type SyncConnection = {
  mode: StorageMode
  supabaseUrl: string
  supabaseAnonKey: string
  serverUrl: string
  workspaceId: string
  workspaceName: string
  inviteCode: string
  lastRevision: number
  lastSyncedAt: number
  status: SyncStatus
  error: string
}

export type ChecklistOrigin = 'personal' | 'active-work' | 'overflow' | 'help' | 'mention' | 'social' | 'reminder'

export type KnowledgeLinkKind = 'task' | 'help' | 'overflow'

export type SocialRsvp = 'going' | 'interested'

export type WorkKind = 'task' | 'overflow' | 'help'

export type NotificationCategory = 'mentions' | 'update' | 'deadlines' | 'pto' | 'overflow' | 'knowledge' | 'activity' | 'reminders'

export type ChatChannelKind = 'dm' | 'group'

export type ImageSizePreset = 'compact' | 'standard' | 'high'
export type MessageAutoDelete = '24h' | '7d' | '30d' | 'never'

export type ChatChannel = {
  id: string
  name: string
  kind: ChatChannelKind
  memberNames: string[]
  workspace: WorkspaceKind
  createdAt: number
  createdBy: string
  updatedAt: number
  open?: boolean
  autoDelete?: MessageAutoDelete
}

export type ChatMessage = {
  id: string
  channelId: string
  author: string
  body: string
  photoUrl?: string
  mentions?: string[]
  createdAt: number
  updatedAt?: number
  editedAt?: number
  deletedAt?: number
  deletedBy?: string
  savedBy?: string[]
  readBy?: Record<string, number>
  workspace: WorkspaceKind
}

export type ChatRead = {
  id: string
  viewer: string
  channelId: string
  lastReadAt: number
  updatedAt?: number
  deletionNoticeSeenAt?: number
  deletionNoticeAnchorAt?: number
}

export type CategoryNotificationPrefs = {
  bell: boolean
  checklist: boolean
  push: boolean
  sound: boolean
}

export type NotificationPrefs = Record<NotificationCategory, CategoryNotificationPrefs>

export type WorkFocus = {
  kind: WorkKind
  id: string
  note?: boolean
}

export type AppNotification = {
  id: string
  recipient: string
  category: NotificationCategory
  title: string
  body: string
  createdAt: number
  read: boolean
  tab: MainTabId
  subTab?: string
  workKind?: WorkKind
  workId?: string
  noteId?: string
  channelId?: string
}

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
  updateNeeded?: string
  workKind?: WorkKind
  notificationId?: string
  socialRsvp?: SocialRsvp
  delegatedBy?: string
  requesterHelp?: boolean
  helpReady?: boolean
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
  mentions?: string[]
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
  startDate?: string
  ongoing?: boolean
  updateDueDate?: string
  updateDueTime?: string
  notes: TaskNote[]
  history: TaskRevision[]
  createdAt: number
  updatedAt: number
  createdBy: string
  delegatedBy?: string
  delegatedNames?: string[]
  knowledgeIds?: string[]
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

export type KnowledgeBlockType = 'h1' | 'h2' | 'h3' | 'paragraph' | 'bullets' | 'steps' | 'callout' | 'image'

export type KnowledgeBlock = {
  id: string
  type: KnowledgeBlockType
  text: string
  items?: string[]
  caption?: string
  src?: string
}

export type KnowledgeVersion = {
  version: number
  title: string
  summary: string
  body: string
  category: string
  keywords?: string[]
  blocks?: KnowledgeBlock[]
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
  keywords?: string[]
  blocks?: KnowledgeBlock[]
  author: string
  createdAt: number
  updatedAt: number
  updatedBy: string
  version: number
  versions: KnowledgeVersion[]
  reviewedVersion: number
  workspace: WorkspaceKind
}

export type ArchivedKnowledgePage = KnowledgePage & {
  archivedAt: number
  archivedBy: string
}

export type KnowledgeCategory = {
  name: string
  workspace: WorkspaceKind
}

export type KnowledgeSession = {
  pageId?: string
  mode: 'read' | 'edit' | 'create'
  helpTicketId?: string
  returnTab?: MainTabId
  returnSubTab?: string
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
  startDate?: string
  ongoing?: boolean
  updateDueDate?: string
  updateDueTime?: string
  notes?: TaskNote[]
  rolledDays?: number
  history?: SourceHistoryEntry[]
  helpers?: string[]
  delegatedBy?: string
  delegatedNames?: string[]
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
  status: 'open' | 'picked' | 'needs-docs' | 'resolved'
  solvedBy?: string
  solvedAt?: number
  replies: HelpReply[]
  knowledgeIds: string[]
  bounty?: number
  createdAt: number
  dueDate?: string
  startDate?: string
  ongoing?: boolean
  updateDueDate?: string
  updateDueTime?: string
  notes?: TaskNote[]
  rolledDays?: number
  history?: SourceHistoryEntry[]
  helpers?: string[]
  delegatedBy?: string
  delegatedNames?: string[]
  helpUpdatedAt?: number
  helpSeenAt?: number
  workspace: WorkspaceKind
}

export type PointLedger = {
  name: string
  earned: number
  giftSpent: number
  weekKey: string
}

export type RecurrenceKind = 'work' | 'reminder'
export type RepeatRule = 'once' | 'daily' | 'weekly' | 'biweekly' | 'monthly'
export type PatternVisibility = 'Private (Only Me)' | 'Shared'

export type RecurringPattern = {
  id: string
  title: string
  kind: RecurrenceKind
  repeat: RepeatRule
  weekdays: number[]
  startDate: string
  startTime: string
  endTime: string
  untilCancelled: boolean
  endDate?: string
  visibility: PatternVisibility
  owner: string
  workspace: WorkspaceKind
  archived?: boolean
  createdAt: number
  updatedAt: number
  createdBy: string
}

export type PatternException = {
  id: string
  patternId: string
  date: string
  skip: boolean
  startTime?: string
  endTime?: string
  title?: string
  updatedAt: number
  updatedBy: string
}

export type ReminderCheckoff = {
  id: string
  patternId: string
  date: string
  owner: string
  doneAt: number
}

export type PeopleProfile = {
  id: string
  name: string
  role: RoleId
  team: TeamId
  timeZone: string
  bio: string
  updatedAt: number
}

export type PatternOccurrence = {
  id: string
  patternId: string
  date: string
  title: string
  kind: RecurrenceKind
  startTime: string
  endTime: string
  visibility: PatternVisibility
  owner: string
  exception: boolean
  skip: boolean
}

export type RecurringPatternDraft = {
  title: string
  kind: RecurrenceKind
  repeat: RepeatRule
  weekdays: number[]
  startDate: string
  startTime: string
  endTime: string
  untilCancelled: boolean
  endDate: string
  visibility: PatternVisibility
  owner: string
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
  keywords: string[]
  blocks: KnowledgeBlock[]
  note: string
}

export type WorkDateDraft = {
  startDate: string
  dueDate: string
  ongoing: boolean
  updateDueDate: string
  updateDueTime: string
}

export type OverflowDraft = {
  title: string
  priority: Priority
  category: Category
  team: TeamId
  knowledgeIds: string[]
  bounty: number
} & WorkDateDraft

export type HelpDraft = {
  title: string
  details: string
  priority: Priority
  category: Category
  bounty: number
} & WorkDateDraft

export type HobbyGroup = {
  id: string
  name: string
  workspace: WorkspaceKind
}

export type SocialComment = {
  id: string
  author: string
  body: string
  createdAt: number
}

export type SocialPost = {
  id: string
  groupId: string
  title: string
  body: string
  author: string
  createdAt: number
  photoUrl?: string
  eventTitle?: string
  eventDate?: string
  eventStart?: string
  eventEnd?: string
  location?: string
  going: string[]
  interested: string[]
  likes: string[]
  comments: SocialComment[]
  workspace: WorkspaceKind
}

export type ShoutOut = {
  id: string
  from: string
  to: string
  category?: string
  body: string
  createdAt: number
  workspace: WorkspaceKind
}

export type EomPeriod = {
  id: string
  label: string
  status: 'open' | 'closed'
  winner?: string
  highlights: string[]
  workspace: WorkspaceKind
}

export type EomVote = {
  id: string
  periodId: string
  voter: string
  nominee: string
  reason?: string
  workspace: WorkspaceKind
}

export type SocialPostDraft = {
  groupId: string
  title: string
  body: string
  photoUrl: string
  attachEvent: boolean
  eventTitle: string
  eventDate: string
  eventStart: string
  eventEnd: string
  location: string
}

export type ShoutOutDraft = {
  to: string
  category: string
  body: string
}

export type WorkspaceData = {
  workspaceName?: string
  clearedAt?: number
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
  archivedKnowledgePages: ArchivedKnowledgePage[]
  purgedKnowledgeIds: string[]
  knowledgeCategories: KnowledgeCategory[]
  overflowTasks: OverflowTask[]
  helpTickets: HelpTicket[]
  pointLedgers: PointLedger[]
  pointGifts: PointGift[]
  notifications: AppNotification[]
  hobbyGroups: HobbyGroup[]
  socialPosts: SocialPost[]
  shoutOuts: ShoutOut[]
  eomPeriods: EomPeriod[]
  eomVotes: EomVote[]
  recurringPatterns: RecurringPattern[]
  patternExceptions: PatternException[]
  reminderCheckoffs: ReminderCheckoff[]
  peopleProfiles: PeopleProfile[]
  chatChannels: ChatChannel[]
  chatMessages: ChatMessage[]
  chatReads: ChatRead[]
  imageSizePreset?: ImageSizePreset
  defaultMessageAutoDelete?: MessageAutoDelete
  presenceByUser?: Record<string, number>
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
  notificationPrefs: NotificationPrefs
}

export type PersistedState = {
  theme: Theme
  accent: AccentId
  design: DesignId
  startupTab: StartupTab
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
  teamLabels: Record<string, string>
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
  startDate: string
  ongoing: boolean
  updateDueDate: string
  updateDueTime: string
  knowledgeIds: string[]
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
