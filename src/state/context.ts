import { createContext, useContext } from 'react'
import type {
  AppNotification,
  CalendarPreset,
  ChecklistDraft,
  ChecklistItem,
  ChecklistItemDraft,
  EventDraft,
  HelpDraft,
  KnowledgeDraft,
  KnowledgeLinkKind,
  KnowledgeSession,
  OverflowDraft,
  ShoutOutDraft,
  SocialPostDraft,
  SocialRsvp,
  LeaveStatus,
  NotificationCategory,
  NotificationPrefs,
  WorkDateDraft,
  WorkFocus,
  WorkKind,
  MainTabId,
  Permission,
  PersistedState,
  Persona,
  PersonaId,
  PtoDraft,
  RoleId,
  ShiftPostDraft,
  SwapOfferDraft,
  TaskDraft,
  TaskStatus,
  StorageMode,
  SessionTimeoutId,
  Theme,
  AccentId,
  DesignId,
  StartupTab,
  WorkspaceMode,
  SyncConnection,
  WorkspaceMember,
  WorkspaceData,
  RecurringPatternDraft,
  PeopleProfile,
  ImageSizePreset,
  MessageAutoDelete,
} from '../types'

export type AppContextValue = {
  ready: boolean
  state: PersistedState
  persona: Persona | null
  role: RoleId
  now: number
  signedIn: boolean
  can: (permission: Permission) => boolean
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
  setAccent: (accent: AccentId) => void
  setDesign: (design: DesignId) => void
  setStartupTab: (tab: StartupTab) => void
  setMode: (mode: WorkspaceMode) => void
  setStorageMode: (mode: StorageMode) => void
  setSessionTimeout: (timeout: SessionTimeoutId) => void
  setDemoAllAccess: (enabled: boolean) => void
  connection: SyncConnection
  members: WorkspaceMember[]
  setConnectionField: (
    key: 'supabaseUrl' | 'supabaseAnonKey' | 'serverUrl' | 'workspaceName' | 'inviteCode',
    value: string,
  ) => void
  testConnection: () => Promise<boolean>
  liveSignUp: (input: {
    email: string
    password: string
    displayName: string
    workspaceName?: string
    inviteCode?: string
  }) => Promise<void>
  liveSignIn: (
    email: string,
    password: string,
    displayName?: string,
    extras?: { workspaceName?: string; inviteCode?: string },
  ) => Promise<void>
  inviteWelcome: boolean
  prefillInviteCode: string
  workspaceLabel: string
  canClearWorkspace: boolean
  clearWorkspaceData: () => Promise<void>
  renameWorkspace: (name: string) => Promise<void>
  updateDisplayName: (displayName: string) => Promise<void>
  createLiveWorkspace: (name: string) => Promise<void>
  joinLiveWorkspace: (inviteCode: string) => Promise<void>
  refreshMembers: () => Promise<void>
  changeMemberRole: (userId: string, role: RoleId) => Promise<void>
  removeMember: (userId: string) => Promise<void>
  setTeamLabel: (teamId: string, label: string) => void
  exportWorkspace: () => void
  importWorkspace: (workspaceData: WorkspaceData) => void
  setMainTab: (tab: MainTabId) => void
  setSubTab: (tab: MainTabId, sub: string) => void
  pendingNav: { mainTab?: MainTabId; subTab?: string } | null
  stayOnChecklist: () => void
  discardChecklistAndLeave: () => void
  finishChecklistLeave: () => void
  signInPersona: (id: PersonaId, timeoutId?: SessionTimeoutId) => void
  signInCustom: (username: string, timeoutId?: SessionTimeoutId) => boolean
  signOut: () => void
  toggleChecklistItem: (itemId: string) => void
  addCustomChecklist: (draft: ChecklistDraft | string) => string
  updateChecklist: (checklistId: string, draft: ChecklistDraft) => void
  addChecklistItem: (checklistId: string, draft: ChecklistItemDraft | string) => void
  updateChecklistItem: (checklistId: string, itemId: string, draft: ChecklistItemDraft) => void
  removeChecklistItem: (checklistId: string, itemId: string) => void
  moveChecklistItem: (checklistId: string, itemId: string, direction: -1 | 1) => void
  archiveChecklist: (checklistId: string, reason: 'completed' | 'deleted') => void
  restoreChecklist: (checklistId: string) => void
  addEvent: (draft: EventDraft) => string
  updateEvent: (eventId: string, draft: EventDraft) => void
  archiveEvent: (eventId: string) => void
  restoreEvent: (eventId: string) => void
  requestPto: (draft: PtoDraft) => string
  decidePto: (id: string, decision: LeaveStatus, note: string) => void
  archiveLeave: (leaveId: string) => void
  restoreLeave: (leaveId: string) => void
  setCalendarDefaultPreset: (preset: CalendarPreset) => void
  postShift: (draft: ShiftPostDraft) => string
  offerToCover: (swapId: string) => void
  offerSwap: (swapId: string, draft: SwapOfferDraft) => void
  respondToSwapOffer: (swapId: string, offerId: string, decision: 'accepted' | 'declined') => void
  decideSwap: (swapId: string, offerId: string, decision: 'approved' | 'denied', note: string) => void
  addTask: (draft: TaskDraft) => string
  updateTask: (taskId: string, draft: TaskDraft) => void
  moveTask: (taskId: string, status: TaskStatus, blockedReason?: string) => void
  addTaskNote: (taskId: string, body: string) => void
  addWorkNote: (kind: WorkKind, id: string, body: string) => void
  updateOverflowTask: (taskId: string, draft: WorkDateDraft & { title?: string }) => void
  updateHelpTicket: (ticketId: string, draft: WorkDateDraft & { title?: string; details?: string }) => void
  workFocus: WorkFocus | null
  openWorkItem: (kind: WorkKind, id: string, note?: boolean) => void
  clearWorkFocus: () => void
  knowledgeSession: KnowledgeSession | null
  knowledgePrefill: KnowledgeDraft | null
  openKnowledgePage: (
    pageId: string,
    options?: { mode?: 'read' | 'edit' | 'create'; helpTicketId?: string; returnTab?: MainTabId; returnSubTab?: string; prefill?: KnowledgeDraft },
  ) => void
  startKnowledgeFromHelp: (ticketId: string) => void
  closeKnowledgePage: () => void
  notificationPrefs: NotificationPrefs
  setNotificationPref: (
    category: NotificationCategory,
    key: keyof NotificationPrefs[NotificationCategory],
    value: boolean,
  ) => void
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
  openNotification: (notification: AppNotification) => void
  archiveTask: (taskId: string) => void
  restoreTask: (taskId: string) => void
  stageChecklistEdit: (checklistId: string, itemId: string, draft: ChecklistItemDraft) => void
  stageChecklistMove: (checklistId: string, itemId: string, direction: -1 | 1) => void
  stageChecklistRemove: (checklistId: string, itemId: string) => void
  restoreStagedChecklistItem: (checklistId: string, itemId: string) => void
  discardChecklistDraft: (checklistId: string) => void
  saveChecklistDraft: (checklistId: string) => void
  restoreChecklistItem: (archiveId: string) => void
  rolloverChecklistItem: (item: ChecklistItem, date: string, reason: string) => void
  wrapUpDay: () => void
  completeSyncedItem: (item: ChecklistItem) => void
  createKnowledgePage: (draft: KnowledgeDraft) => string
  updateKnowledgePage: (pageId: string, draft: KnowledgeDraft) => void
  rollbackKnowledgePage: (pageId: string, version: number) => void
  markKnowledgeReviewed: (pageId: string) => void
  archiveKnowledgePage: (pageId: string) => void
  restoreKnowledgePage: (pageId: string) => void
  postOverflowTask: (draft: OverflowDraft) => string
  claimOverflowTask: (taskId: string) => void
  postHelpTicket: (draft: HelpDraft) => string
  replyHelpTicket: (ticketId: string, body: string, knowledgeId?: string) => void
  markHelpSeen: (ticketId: string) => void
  delegateWork: (kind: WorkKind, id: string, names: string[], note: string) => void
  pickupHelpTicket: (ticketId: string) => void
  markHelpSolved: (ticketId: string) => void
  resolveHelpTicket: (ticketId: string, knowledgeId: string, resolution: string) => void
  addKnowledgeCategory: (name: string) => void
  attachKnowledgeToTask: (taskId: string, knowledgeId: string) => void
  setKnowledgeLinks: (kind: KnowledgeLinkKind, id: string, knowledgeIds: string[]) => void
  copyKnowledgeLink: (pageId: string) => void
  giftPoints: (to: string, amount: number, note: string) => void
  createHobbyGroup: (name: string) => string
  postSocialUpdate: (draft: SocialPostDraft) => string
  toggleSocialLike: (postId: string) => void
  toggleSocialRsvp: (postId: string, rsvp: SocialRsvp) => void
  socialFocus: string | null
  openSocialEvent: (postId: string) => void
  clearSocialFocus: () => void
  commentSocialPost: (postId: string, body: string) => void
  postShoutOut: (draft: ShoutOutDraft) => string
  castEomVote: (nominee: string, reason: string) => void
  closeEomVoting: () => void
  startNextEomPeriod: () => void
  undoLastArchive: () => void
  toast: { message: string; undo: boolean } | null
  showToast: (message: string) => void
  dismissToast: () => void
  purgeArchived: (kind: 'checklist' | 'event' | 'leave' | 'task' | 'help' | 'knowledge', id: string) => void
  profileName: string | null
  openProfile: (name: string) => void
  closeProfile: () => void
  messageFocus: string | null
  openDirectMessage: (name: string) => void
  clearMessageFocus: () => void
  sendChatMessage: (channelId: string, body: string, photoUrl?: string) => void
  editChatMessage: (messageId: string, body: string, photoUrl?: string) => void
  deleteChatMessage: (messageId: string) => void
  createGroupChannel: (name: string, memberNames: string[]) => string
  markChannelRead: (channelId: string) => void
  dismissDeletionNotice: (channelId: string) => void
  toggleSaveChatMessage: (messageId: string) => void
  setChannelAutoDelete: (channelId: string, autoDelete: MessageAutoDelete) => void
  setImageSizePreset: (preset: ImageSizePreset) => void
  setDefaultMessageAutoDelete: (autoDelete: MessageAutoDelete) => void
  pruneExpiredChatMessages: () => void
  savePeopleProfile: (profile: PeopleProfile) => void
  saveRecurringPattern: (draft: RecurringPatternDraft, id?: string) => string
  archiveRecurringPattern: (id: string) => void
  savePatternException: (input: { patternId: string; date: string; skip: boolean; startTime?: string; endTime?: string; title?: string }) => void
  toggleReminderCheckoff: (patternId: string, date: string) => void
  fireReminderAlert: (title: string, body: string) => void
}

export const AppContext = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const value = useContext(AppContext)
  if (!value) throw new Error('useApp must be used within AppProvider')
  return value
}
