import { entryTypeFor, seedHelpTickets, seedKnowledgePages, seedOverflowTasks, seedPointLedgers, seedTasks, seedWorkspaceData } from '../data'
import type {
  AccountSlice,
  ArchivedTask,
  CalendarPreset,
  ChecklistDraftState,
  ChecklistItem,
  CustomChecklist,
  KnowledgePage,
  LiveChecklist,
  LiveTask,
  MainTabId,
  PersistedState,
  ShiftSwap,
  SisEvent,
  WorkspaceData,
} from '../types'

const KEY = 'sis.v1'

export const DEFAULT_SUB_TABS: Record<string, string> = {
  checklists: 'today',
  calendar: 'view',
  schedule: 'sheet',
  'active-work': 'all',
  help: 'open',
  overflow: 'open',
  knowledge: 'library',
  archive: 'checklists',
  settings: 'storage',
}

export function emptyAccount(mode: AccountSlice['mode'] = 'simple'): AccountSlice {
  return {
    mode,
    checklistDone: {},
    customChecklists: [],
    extraItems: {},
    ptoDecisions: {},
    mainTab: 'checklists',
    subTabs: { ...DEFAULT_SUB_TABS },
    checklistDrafts: {},
  }
}

export function emptyWorkspace(): WorkspaceData {
  return seedWorkspaceData()
}

export const DEFAULT_STATE: PersistedState = {
  theme: 'light',
  accent: 'forest',
  storageMode: 'device',
  sessionTimeout: '7d',
  mode: 'simple',
  session: null,
  demoAllAccess: true,
  checklistDone: {},
  customChecklists: [],
  extraItems: {},
  ptoDecisions: {},
  mainTab: 'checklists',
  subTabs: { ...DEFAULT_SUB_TABS },
  accounts: {},
  workspaceData: emptyWorkspace(),
  checklistDrafts: {},
}

function migrateSubTabs(subTabs: Record<string, string> | undefined): Record<string, string> {
  const next = { ...DEFAULT_SUB_TABS, ...subTabs }
  if (next.calendar === 'rows' || next.calendar === 'list') {
    next.schedule = 'sheet'
    next.calendar = 'view'
  }
  if (next.calendar === 'pto') {
    next.schedule = 'pto'
    next.calendar = 'view'
  }
  if (next['active-work'] === 'mine' || next['active-work'] === 'board') next['active-work'] = 'all'
  if (next.help === 'new' || next.help === 'mentors' || next.help === 'faq') next.help = next.help === 'new' ? 'ask' : 'open'
  if (next.overflow === 'inbox' || next.overflow === 'later' || next.overflow === 'delegated' || next.overflow === 'archive') {
    next.overflow = 'open'
  }
  if (next.knowledge === 'playbooks' || next.knowledge === 'howtos' || next.knowledge === 'contacts' || next.knowledge === 'search') {
    next.knowledge = 'library'
  }
  return next
}

function normalizeChecklistItem(item: ChecklistItem): ChecklistItem {
  return {
    ...item,
    origin: item.origin ?? 'personal',
    dueDate: item.dueDate ?? '2026-12-23',
  }
}

function normalizeKnowledge(page: KnowledgePage): KnowledgePage {
  return {
    ...page,
    versions: page.versions?.length
      ? page.versions
      : [
          {
            version: page.version ?? 1,
            title: page.title,
            summary: page.summary,
            body: page.body,
            category: page.category,
            author: page.author,
            at: page.updatedAt ?? Date.now(),
            note: 'Created page',
          },
        ],
    version: page.version ?? 1,
    reviewedVersion: page.reviewedVersion ?? page.version ?? 1,
  }
}

function normalizeDrafts(drafts: Record<string, ChecklistDraftState> | undefined): Record<string, ChecklistDraftState> {
  if (!drafts) return {}
  return Object.fromEntries(
    Object.entries(drafts).map(([id, draft]) => [
      id,
      {
        edits: draft.edits ?? {},
        order: draft.order ?? null,
        pendingRemoval: draft.pendingRemoval ?? [],
      },
    ]),
  )
}

function normalizeTask(task: Partial<LiveTask> & { id: string; title: string; owner?: string; note?: string }): LiveTask {
  const assignees = task.assignees?.length ? task.assignees : task.owner ? [task.owner] : ['Unassigned']
  const status = task.status === 'blocked' || task.status === 'done' ? task.status : 'active'
  return {
    id: task.id,
    title: task.title,
    description: task.description ?? task.note ?? '',
    priority: task.priority ?? 'P3',
    category: task.category ?? 'Admin',
    status,
    blockedReason: task.blockedReason,
    assignees,
    reportingManager: task.reportingManager ?? 'Elena Torres',
    team: task.team ?? 'company',
    dueDate: task.dueDate ?? '2026-12-23',
    notes: task.notes ?? [],
    history: task.history?.length
      ? task.history
      : [
          {
            version: 1,
            author: task.createdBy ?? assignees[0] ?? 'Northstar Ops',
            at: task.createdAt ?? Date.now(),
            summary: 'Created task',
            changes: [{ field: 'status', from: '—', to: status }],
          },
        ],
    createdAt: task.createdAt ?? Date.now(),
    updatedAt: task.updatedAt ?? Date.now(),
    createdBy: task.createdBy ?? assignees[0] ?? 'Northstar Ops',
    workspace: task.workspace ?? 'team',
  }
}

function normalizeArchivedTask(task: ArchivedTask): ArchivedTask {
  return {
    ...normalizeTask(task),
    archivedAt: task.archivedAt,
    archivedBy: task.archivedBy,
    note: task.note,
    owner: task.owner ?? task.assignees?.[0],
  }
}

function normalizeSwap(swap: ShiftSwap): ShiftSwap {
  return {
    ...swap,
    startTime: swap.startTime ?? '09:00',
    endTime: swap.endTime ?? '17:00',
    note: swap.note ?? '',
    requestType: swap.requestType ?? (swap.leaveId ? 'cover' : 'either'),
    offers: (swap.offers ?? []).map((offer) => ({
      ...offer,
      kind: offer.kind ?? 'cover',
    })),
  }
}

function migrateMainTab(tab: string | undefined): MainTabId {
  if (tab === 'events') return 'schedule'
  if (
    tab === 'checklists' ||
    tab === 'calendar' ||
    tab === 'schedule' ||
    tab === 'active-work' ||
    tab === 'help' ||
    tab === 'overflow' ||
    tab === 'knowledge' ||
    tab === 'archive' ||
    tab === 'settings'
  ) {
    return tab
  }
  return 'checklists'
}

function normalizeEvent(event: SisEvent): SisEvent {
  return {
    ...event,
    entryType: event.entryType ?? entryTypeFor(event.category, event.title),
    category: event.category ?? 'Meeting',
  }
}

function normalizePreset(value: string | undefined): CalendarPreset {
  if (value === 'big' || value === 'pto' || value === 'holidays' || value === 'private' || value === 'all') return value
  return 'all'
}

function normalizeAccount(slice: Partial<AccountSlice> | undefined, mode: AccountSlice['mode']): AccountSlice {
  const base = emptyAccount(mode)
  if (!slice) return base
  return {
    ...base,
    ...slice,
    mainTab: migrateMainTab(slice.mainTab),
    subTabs: migrateSubTabs(slice.subTabs),
    checklistDone: slice.checklistDone ?? {},
    customChecklists: (slice.customChecklists ?? []).map((entry) => ({
      ...entry,
      owner: entry.owner ?? 'maya',
    })),
    extraItems: slice.extraItems ?? {},
    ptoDecisions: slice.ptoDecisions ?? {},
    checklistDrafts: normalizeDrafts(slice.checklistDrafts),
  }
}

function customToLive(entry: CustomChecklist, workspace: LiveChecklist['workspace']): LiveChecklist {
  return {
    id: entry.id,
    name: entry.name,
    owner: entry.owner,
    workspace,
    visibility: 'Private',
    items: entry.items,
  }
}

function normalizeWorkspace(
  raw: Partial<WorkspaceData> | undefined,
  accounts: Record<string, AccountSlice>,
  ptoDecisions: Record<string, AccountSlice['ptoDecisions'][string]>,
): WorkspaceData {
  const seed = seedWorkspaceData()
  const base: WorkspaceData = {
    events: (raw?.events ?? seed.events).map(normalizeEvent),
    leaveRequests: raw?.leaveRequests ?? seed.leaveRequests,
    checklists: (raw?.checklists ?? seed.checklists).map((list) => ({
      ...list,
      items: list.items.map(normalizeChecklistItem),
    })),
    archivedChecklists: (raw?.archivedChecklists ?? []).map((list) => ({
      ...list,
      items: list.items.map(normalizeChecklistItem),
    })),
    archivedEvents: (raw?.archivedEvents ?? []).map((entry) => ({ ...normalizeEvent(entry), archivedAt: entry.archivedAt, archivedBy: entry.archivedBy })),
    archivedLeave: raw?.archivedLeave ?? [],
    archivedTasks: (raw?.archivedTasks ?? seed.archivedTasks).map(normalizeArchivedTask),
    resolvedHelp: raw?.resolvedHelp ?? seed.resolvedHelp,
    shiftSwaps: (raw?.shiftSwaps ?? seed.shiftSwaps).map(normalizeSwap),
    tasks: (raw?.tasks ?? seedTasks()).map(normalizeTask),
    calendarDefaultPreset: normalizePreset(raw?.calendarDefaultPreset),
    archivedChecklistItems: raw?.archivedChecklistItems ?? [],
    knowledgePages: (raw?.knowledgePages ?? seedKnowledgePages()).map(normalizeKnowledge),
    overflowTasks: (raw?.overflowTasks ?? seedOverflowTasks()).map((task) => ({ ...task, history: task.history ?? [] })),
    helpTickets: (raw?.helpTickets ?? seedHelpTickets()).map((ticket) => ({ ...ticket, history: ticket.history ?? [], replies: ticket.replies ?? [] })),
    pointLedgers: raw?.pointLedgers ?? seedPointLedgers(),
    pointGifts: raw?.pointGifts ?? [],
  }

  if (!raw?.tasks) {
    const knownTasks = new Set([...base.tasks, ...base.archivedTasks].map((entry) => entry.id))
    for (const task of seed.tasks) {
      if (!knownTasks.has(task.id)) base.tasks.push(task)
    }
  }

  const knownEvents = new Set([...base.events, ...base.archivedEvents].map((entry) => entry.id))
  for (const marker of seed.events) {
    if (
      (marker.entryType === 'Holiday' ||
        marker.entryType === 'Milestone' ||
        marker.entryType === 'Task' ||
        marker.id.startsWith('priv')) &&
      !knownEvents.has(marker.id)
    ) {
      base.events.push(marker)
    }
  }

  const known = new Set([
    ...base.checklists.map((entry) => entry.id),
    ...base.archivedChecklists.map((entry) => entry.id),
  ])
  for (const [key, slice] of Object.entries(accounts)) {
    const workspace = key === 'alex' ? 'family' : 'team'
    for (const custom of slice.customChecklists) {
      if (known.has(custom.id)) continue
      base.checklists.push(customToLive(custom, workspace))
      known.add(custom.id)
    }
    for (const [listId, extras] of Object.entries(slice.extraItems)) {
      base.checklists = base.checklists.map((list) =>
        list.id === listId && list.workspace === workspace
          ? { ...list, items: [...list.items, ...extras.filter((item) => !list.items.some((existing) => existing.id === item.id))] }
          : list,
      )
    }
  }

  const decisions = { ...ptoDecisions }
  for (const slice of Object.values(accounts)) {
    Object.assign(decisions, slice.ptoDecisions)
  }
  base.leaveRequests = base.leaveRequests.map((entry) => {
    const decision = decisions[entry.id]
    if (!decision || decision === entry.status) return entry
    if (entry.decidedAt) return entry
    return { ...entry, status: decision }
  })

  return base
}

export function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...DEFAULT_STATE, subTabs: { ...DEFAULT_SUB_TABS }, accounts: {}, workspaceData: emptyWorkspace() }
    const parsed = JSON.parse(raw) as Partial<PersistedState>
    const accounts = { ...(parsed.accounts ?? {}) }
    if (!parsed.accounts && (parsed.checklistDone || parsed.customChecklists)) {
      accounts.maya = normalizeAccount(
        {
          mode: parsed.mode,
          checklistDone: parsed.checklistDone,
          customChecklists: parsed.customChecklists,
          extraItems: parsed.extraItems,
          ptoDecisions: parsed.ptoDecisions,
          mainTab: parsed.mainTab,
          subTabs: parsed.subTabs,
        },
        parsed.mode ?? 'simple',
      )
    }
    const normalizedAccounts = Object.fromEntries(
      Object.entries(accounts).map(([key, slice]) => [key, normalizeAccount(slice, slice.mode ?? 'simple')]),
    )
    const accent =
      parsed.accent === 'slate' || parsed.accent === 'charcoal' || parsed.accent === 'forest'
        ? parsed.accent
        : 'forest'
    return {
      ...DEFAULT_STATE,
      ...parsed,
      accent,
      demoAllAccess: parsed.demoAllAccess !== false,
      accounts: normalizedAccounts,
      mainTab: migrateMainTab(parsed.mainTab),
      subTabs: migrateSubTabs(parsed.subTabs),
      checklistDone: parsed.checklistDone ?? {},
      customChecklists: parsed.customChecklists ?? [],
      extraItems: parsed.extraItems ?? {},
      ptoDecisions: parsed.ptoDecisions ?? {},
      checklistDrafts: {},
      workspaceData: normalizeWorkspace(parsed.workspaceData, normalizedAccounts, parsed.ptoDecisions ?? {}),
    }
  } catch {
    return { ...DEFAULT_STATE, subTabs: { ...DEFAULT_SUB_TABS }, accounts: {}, workspaceData: emptyWorkspace() }
  }
}

export function saveState(state: PersistedState): void {
  localStorage.setItem(KEY, JSON.stringify(state))
}

export function accountKey(personaId: string | undefined, email: string | undefined): string {
  if (!personaId) return 'anon'
  return personaId === 'custom' ? `custom:${email ?? 'guest'}` : personaId
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}
