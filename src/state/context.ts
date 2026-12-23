import { createContext, useContext } from 'react'
import type {
  CalendarPreset,
  ChecklistDraft,
  ChecklistItem,
  ChecklistItemDraft,
  EventDraft,
  HelpDraft,
  KnowledgeDraft,
  OverflowDraft,
  LeaveStatus,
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
  WorkspaceMode,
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
  setMode: (mode: WorkspaceMode) => void
  setStorageMode: (mode: StorageMode) => void
  setSessionTimeout: (timeout: SessionTimeoutId) => void
  setDemoAllAccess: (enabled: boolean) => void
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
  postOverflowTask: (draft: OverflowDraft) => string
  claimOverflowTask: (taskId: string) => void
  postHelpTicket: (draft: HelpDraft) => string
  replyHelpTicket: (ticketId: string, body: string, knowledgeId?: string) => void
  pickupHelpTicket: (ticketId: string) => void
  resolveHelpTicket: (ticketId: string, knowledgeId: string, resolution: string) => void
  giftPoints: (to: string, amount: number, note: string) => void
  undoLastArchive: () => void
  toast: { message: string; undo: boolean } | null
  dismissToast: () => void
  purgeArchived: (kind: 'checklist' | 'event' | 'leave' | 'task' | 'help', id: string) => void
}

export const AppContext = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const value = useContext(AppContext)
  if (!value) throw new Error('useApp must be used within AppProvider')
  return value
}
