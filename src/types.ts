export type Theme = 'light' | 'dark'
export type AccentId = 'forest' | 'slate' | 'charcoal'
export type WorkspaceMode = 'simple' | 'power'
export type StorageMode = 'device' | 'cloud' | 'local-network'
export type SessionTimeoutId = '15m' | '8h' | '7d' | '30d'
export type PersonaId = 'maya' | 'elena' | 'alex'
export type WorkspaceKind = 'team' | 'family'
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
export type MainTabId =
  | 'checklists'
  | 'calendar'
  | 'events'
  | 'active-work'
  | 'help'
  | 'overflow'
  | 'knowledge'
  | 'settings'
export type CalendarScale = 'month' | 'week' | 'day'
export type LeaveStatus = 'approved' | 'pending'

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

export type ChecklistItem = {
  id: string
  title: string
  priority: Priority
  category: Category
  visibility: Visibility
  dueLabel: string
  assignee: string
  source: string
}

export type Checklist = {
  id: string
  name: string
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
}

export type CalendarEvent = {
  id: string
  title: string
  date: string
  time: string
  team: TeamId
  kind: 'meeting' | 'leave' | 'family' | 'deadline'
}

export type WorkItem = {
  id: string
  title: string
  owner: string
  team: TeamId
  status: 'queued' | 'active' | 'blocked' | 'done'
  priority: Priority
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

export type AccountSlice = {
  mode: WorkspaceMode
  checklistDone: Record<string, boolean>
  customChecklists: CustomChecklist[]
  extraItems: Record<string, ChecklistItem[]>
  ptoDecisions: Record<string, LeaveStatus | 'denied'>
  mainTab: MainTabId
  subTabs: Record<string, string>
}

export type PersistedState = {
  theme: Theme
  accent: AccentId
  storageMode: StorageMode
  sessionTimeout: SessionTimeoutId
  mode: WorkspaceMode
  session: Session | null
  checklistDone: Record<string, boolean>
  customChecklists: CustomChecklist[]
  extraItems: Record<string, ChecklistItem[]>
  ptoDecisions: Record<string, LeaveStatus | 'denied'>
  mainTab: MainTabId
  subTabs: Record<string, string>
  accounts: Record<string, AccountSlice>
}
