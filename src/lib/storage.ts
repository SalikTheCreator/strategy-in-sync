import {
  applySeedTaskDates,
  entryTypeFor,
  seedHelpTickets,
  seedKnowledgeCategories,
  seedKnowledgePages,
  seedEomPeriods,
  seedHobbyGroups,
  seedPatternExceptions,
  seedPeopleProfiles,
  seedRecurringPatterns,
  seedNotifications,
  seedOverflowTasks,
  seedPointGifts,
  seedPointLedgers,
  seedShoutOuts,
  seedSocialPosts,
  seedTasks,
  seedWorkspaceData,
  SEED_TASK_DATES,
  canonicalScope,
  canonicalTeamId,
} from '../data'
import { seedChatChannels } from './messages'
import { normalizeStampMap } from './presence'
import { normalizeImageSizePreset, normalizeMessageAutoDelete } from './storageGuard'
import type {
  AccountSlice,
  ArchivedTask,
  CalendarPreset,
  ChecklistDraftState,
  ChecklistItem,
  CustomChecklist,
  KnowledgePage,
  HelpTicket,
  LiveChecklist,
  LiveTask,
  MainTabId,
  HobbyGroup,
  OverflowTask,
  PersistedState,
  SocialPost,
  ShiftSwap,
  SisEvent,
  TaskNote,
  TeamId,
  EventScope,
  LeaveEntry,
  PeopleProfile,
  WorkspaceData,
} from '../types'
import { defaultNotificationPrefs, normalizeNotificationPrefs } from './notifications'
import { migrateKnowledgeCategory, normalizeBlocks, blocksToBody } from './knowledge'
import { normalizeStartupTab } from './startupTab'

const KEY = 'sis.v1'

export const DEFAULT_SUB_TABS: Record<string, string> = {
  checklists: 'today',
  calendar: 'view',
  schedule: 'sheet',
  'active-work': 'all',
  help: 'open',
  overflow: 'open',
  knowledge: 'library',
  social: 'messages',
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
    notificationPrefs: defaultNotificationPrefs(),
  }
}

export function emptyWorkspace(): WorkspaceData {
  return seedWorkspaceData()
}

export function blankWorkspaceData(workspaceName?: string): WorkspaceData {
  return {
    workspaceName,
    clearedAt: Date.now(),
    events: [],
    leaveRequests: [],
    checklists: [],
    archivedChecklists: [],
    archivedEvents: [],
    archivedLeave: [],
    archivedTasks: [],
    resolvedHelp: [],
    shiftSwaps: [],
    tasks: [],
    calendarDefaultPreset: 'all',
    archivedChecklistItems: [],
    knowledgePages: [],
    archivedKnowledgePages: [],
    purgedKnowledgeIds: [],
    knowledgeCategories: seedKnowledgeCategories(),
    overflowTasks: [],
    helpTickets: [],
    pointLedgers: [],
    pointGifts: [],
    notifications: [],
    hobbyGroups: seedHobbyGroups(),
    socialPosts: [],
    shoutOuts: [],
    eomPeriods: seedEomPeriods(),
    eomVotes: [],
    recurringPatterns: [],
    patternExceptions: [],
    reminderCheckoffs: [],
    peopleProfiles: [],
    chatChannels: seedChatChannels(),
    chatMessages: [],
    chatReads: [],
    imageSizePreset: 'standard',
    defaultMessageAutoDelete: '30d',
    presenceByUser: {},
  }
}

export const DEFAULT_STATE: PersistedState = {
  theme: 'light',
  accent: 'forest',
  design: 'classic',
  startupTab: 'checklists',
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
  teamLabels: {},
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

const LEGACY_CLUBS: Record<string, string> = {
  'hg-1': 'hg-gaming',
  'hg-2': 'hg-cooking',
  'hg-3': 'hg-sports',
  'hg-4': 'hg-movies-shows',
  'hg-5': 'hg-general',
  'fhg-1': 'fhg-gaming',
  'fhg-2': 'fhg-cooking',
  'fhg-3': 'fhg-sports',
  'fhg-4': 'fhg-movies-shows',
  'fhg-5': 'fhg-general',
}

function normalizeHobbyGroups(groups: HobbyGroup[] | undefined): HobbyGroup[] {
  const seeds = seedHobbyGroups()
  if (!groups?.length) return seeds
  const migrated = groups
    .filter((group) => !LEGACY_CLUBS[group.id])
    .map((group) => ({ ...group, name: group.name.trim() || 'Club' }))
  const next = [...migrated]
  for (const seed of seeds) {
    if (!next.some((group) => group.id === seed.id || (group.workspace === seed.workspace && group.name === seed.name))) {
      next.push(seed)
    }
  }
  return next
}

function normalizeSocialPosts(posts: SocialPost[] | undefined): SocialPost[] {
  const seeds = seedSocialPosts()
  const source = posts?.length ? posts : seeds
  const normalized: SocialPost[] = source.map((post) => {
    const seed = seeds.find((entry) => entry.id === post.id)
    return {
      ...post,
      groupId: LEGACY_CLUBS[post.groupId] ?? post.groupId,
      photoUrl: post.photoUrl,
      eventTitle: post.eventTitle ?? seed?.eventTitle ?? (post.eventDate ? post.title : undefined),
      eventDate: post.eventDate ?? seed?.eventDate,
      eventStart: post.eventStart ?? seed?.eventStart,
      eventEnd: post.eventEnd ?? seed?.eventEnd,
      location: post.location ?? seed?.location,
      going: post.going ?? seed?.going ?? [],
      interested: post.interested ?? seed?.interested ?? [],
      likes: post.likes ?? [],
      comments: post.comments ?? [],
    }
  })
  for (const seed of seeds) {
    if (!normalized.some((post) => post.id === seed.id)) normalized.push(seed)
  }
  return normalized
}

function stripTitleHeading(blocks: KnowledgePage['blocks'], title: string) {
  const list = blocks ?? []
  if (list[0]?.type === 'h1' && list[0].text.trim() === title.trim()) return list.slice(1)
  return list
}

function normalizeKnowledge(page: KnowledgePage): KnowledgePage {
  const seed = seedKnowledgePages().find((entry) => entry.id === page.id)
  const source = !page.blocks?.length && seed ? { ...seed, reviewedVersion: page.reviewedVersion ?? seed.reviewedVersion } : page
  const blocks = stripTitleHeading(normalizeBlocks(source), source.title)
  const category = migrateKnowledgeCategory(source.category, source.workspace ?? 'team')
  return {
    ...source,
    category,
    keywords: source.keywords ?? seed?.keywords ?? [],
    blocks,
    body: blocksToBody(blocks) || source.body,
    versions: (source.versions?.length
      ? source.versions
      : [
          {
            version: source.version ?? 1,
            title: source.title,
            summary: source.summary,
            body: source.body,
            category,
            keywords: source.keywords ?? [],
            blocks,
            author: source.author,
            at: source.updatedAt ?? Date.now(),
            note: 'Created page',
          },
        ]
    ).map((version) => {
      const versionBlocks = stripTitleHeading(version.blocks?.length ? version.blocks : blocks, version.title || source.title)
      return {
        ...version,
        category: migrateKnowledgeCategory(version.category, source.workspace ?? 'team'),
        keywords: version.keywords ?? source.keywords ?? [],
        blocks: versionBlocks,
        body: blocksToBody(versionBlocks) || version.body,
      }
    }),
    version: source.version ?? 1,
    reviewedVersion: source.reviewedVersion ?? source.version ?? 1,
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

function normalizeNotes(notes: TaskNote[] | undefined): TaskNote[] {
  return (notes ?? []).map((note) => ({
    ...note,
    mentions: note.mentions ?? [],
  }))
}

function migrateTaskDates(task: LiveTask): LiveTask {
  if (task.startDate !== undefined || task.ongoing !== undefined || task.updateDueDate !== undefined) {
    return { ...task, notes: normalizeNotes(task.notes) }
  }
  if (!SEED_TASK_DATES[task.id]) return { ...task, notes: normalizeNotes(task.notes) }
  return applySeedTaskDates({ ...task, notes: task.notes?.length ? task.notes : [] })
}

function migrateTeam(id: string | undefined): TeamId {
  return canonicalTeamId(id ?? 'company') as TeamId
}

function migrateScope(id: string | undefined): EventScope {
  return canonicalScope(id ?? 'company') as EventScope
}

function migrateTeamLabels(labels: Record<string, string> | undefined): Record<string, string> {
  const next: Record<string, string> = {}
  for (const [id, label] of Object.entries(labels ?? {})) {
    const canonical = canonicalTeamId(id)
    if (!next[canonical]) next[canonical] = label
  }
  return next
}

function migrateLeave<T extends LeaveEntry>(entry: T): T {
  return { ...entry, team: migrateTeam(entry.team) }
}

function migrateProfile(profile: PeopleProfile): PeopleProfile {
  return { ...profile, team: migrateTeam(profile.team) }
}

function migrateOverflowDates(task: OverflowTask): OverflowTask {
  const seed = seedOverflowTasks().find((entry) => entry.id === task.id)
  const dated =
    task.startDate !== undefined || task.ongoing !== undefined || task.updateDueDate !== undefined || !seed
      ? task
      : {
          ...task,
          startDate: seed.startDate,
          dueDate: seed.dueDate,
          ongoing: seed.ongoing,
          updateDueDate: seed.updateDueDate,
          updateDueTime: seed.updateDueTime,
        }
  return { ...dated, team: migrateTeam(dated.team), history: dated.history ?? [], notes: normalizeNotes(dated.notes) }
}

function migrateHelpDates(ticket: HelpTicket): HelpTicket {
  const seed = seedHelpTickets().find((entry) => entry.id === ticket.id)
  const dated =
    ticket.startDate !== undefined || ticket.ongoing !== undefined || ticket.updateDueDate !== undefined || !seed
      ? ticket
      : {
          ...ticket,
          startDate: seed.startDate,
          dueDate: seed.dueDate,
          ongoing: seed.ongoing,
          updateDueDate: seed.updateDueDate,
          updateDueTime: seed.updateDueTime,
        }
  return {
    ...dated,
    bounty: dated.bounty ?? seed?.bounty ?? 0,
    history: dated.history ?? [],
    replies: dated.replies ?? [],
    notes: normalizeNotes(dated.notes),
    knowledgeIds: dated.knowledgeIds ?? seed?.knowledgeIds ?? [],
  }
}

function normalizeTask(task: Partial<LiveTask> & { id: string; title: string; owner?: string; note?: string }): LiveTask {
  const assignees = task.assignees?.length ? task.assignees : task.owner ? [task.owner] : ['Unassigned']
  const status = task.status === 'blocked' || task.status === 'done' ? task.status : 'active'
  return migrateTaskDates({
    id: task.id,
    title: task.title,
    description: task.description ?? task.note ?? '',
    priority: task.priority ?? 'P3',
    category: task.category ?? 'Admin',
    status,
    blockedReason: task.blockedReason,
    assignees,
    reportingManager: task.reportingManager ?? 'Elena Torres',
    team: migrateTeam(task.team),
    dueDate: task.dueDate ?? '2026-12-23',
    startDate: task.startDate,
    ongoing: task.ongoing,
    updateDueDate: task.updateDueDate,
    updateDueTime: task.updateDueTime,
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
    knowledgeIds: task.knowledgeIds ?? seedTasks().find((entry) => entry.id === task.id)?.knowledgeIds ?? [],
    delegatedBy: task.delegatedBy,
    delegatedNames: task.delegatedNames,
    workspace: task.workspace ?? 'team',
  })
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
    team: migrateTeam(swap.team),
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
    tab === 'social' ||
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
    scope: migrateScope(event.scope),
  }
}

function normalizePreset(value: string | undefined): CalendarPreset {
  if (
    value === 'big' ||
    value === 'pto' ||
    value === 'holidays' ||
    value === 'private' ||
    value === 'all' ||
    value === 'deadlines' ||
    value === 'schedules'
  ) {
    return value
  }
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
    notificationPrefs: normalizeNotificationPrefs(slice.notificationPrefs),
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

function normalizeClearedWorkspace(raw: Partial<WorkspaceData>): WorkspaceData {
  const archivedIds = new Set((raw.archivedKnowledgePages ?? []).map((page) => page.id))
  const purgedIds = new Set(raw.purgedKnowledgeIds ?? [])
  return {
    workspaceName: raw.workspaceName,
    clearedAt: raw.clearedAt,
    events: (raw.events ?? []).map(normalizeEvent),
    leaveRequests: (raw.leaveRequests ?? []).map(migrateLeave),
    checklists: (raw.checklists ?? []).map((list) => ({
      ...list,
      items: list.items.map(normalizeChecklistItem),
    })),
    archivedChecklists: (raw.archivedChecklists ?? []).map((list) => ({
      ...list,
      items: list.items.map(normalizeChecklistItem),
    })),
    archivedEvents: (raw.archivedEvents ?? []).map((entry) => ({
      ...normalizeEvent(entry),
      archivedAt: entry.archivedAt,
      archivedBy: entry.archivedBy,
    })),
    archivedLeave: (raw.archivedLeave ?? []).map(migrateLeave),
    archivedTasks: (raw.archivedTasks ?? []).map(normalizeArchivedTask),
    resolvedHelp: raw.resolvedHelp ?? [],
    shiftSwaps: (raw.shiftSwaps ?? []).map(normalizeSwap),
    tasks: (raw.tasks ?? []).map(normalizeTask),
    calendarDefaultPreset: normalizePreset(raw.calendarDefaultPreset),
    archivedChecklistItems: raw.archivedChecklistItems ?? [],
    archivedKnowledgePages: (raw.archivedKnowledgePages ?? []).map((page) => ({
      ...normalizeKnowledge(page),
      archivedAt: page.archivedAt ?? Date.now(),
      archivedBy: page.archivedBy ?? page.updatedBy ?? page.author,
    })),
    purgedKnowledgeIds: raw.purgedKnowledgeIds ?? [],
    knowledgePages: (raw.knowledgePages ?? [])
      .map(normalizeKnowledge)
      .filter((page) => !archivedIds.has(page.id) && !purgedIds.has(page.id)),
    knowledgeCategories: raw.knowledgeCategories?.length ? raw.knowledgeCategories : seedKnowledgeCategories(),
    overflowTasks: (raw.overflowTasks ?? []).map(migrateOverflowDates),
    helpTickets: (raw.helpTickets ?? []).map(migrateHelpDates),
    pointLedgers: raw.pointLedgers ?? [],
    pointGifts: raw.pointGifts ?? [],
    notifications: (raw.notifications ?? []).map((entry) => ({ ...entry, read: Boolean(entry.read) })),
    hobbyGroups: raw.hobbyGroups?.length ? raw.hobbyGroups : seedHobbyGroups(),
    socialPosts: raw.socialPosts ?? [],
    shoutOuts: raw.shoutOuts ?? [],
    eomPeriods: raw.eomPeriods?.length ? raw.eomPeriods : seedEomPeriods(),
    eomVotes: raw.eomVotes ?? [],
    recurringPatterns: raw.recurringPatterns ?? [],
    patternExceptions: raw.patternExceptions ?? [],
    reminderCheckoffs: raw.reminderCheckoffs ?? [],
    peopleProfiles: (raw.peopleProfiles ?? []).map(migrateProfile),
    chatChannels: (raw.chatChannels?.length ? raw.chatChannels : seedChatChannels()).map((channel) => ({
      ...channel,
      autoDelete: channel.autoDelete ? normalizeMessageAutoDelete(channel.autoDelete) : undefined,
    })),
    chatMessages: (raw.chatMessages ?? []).map((message) => ({
      ...message,
      body: message.deletedAt ? '' : message.body,
      photoUrl: message.deletedAt ? undefined : message.photoUrl,
      savedBy: [...new Set((message.savedBy ?? []).filter(Boolean))],
      readBy: normalizeStampMap(message.readBy),
    })),
    chatReads: raw.chatReads ?? [],
    imageSizePreset: normalizeImageSizePreset(raw.imageSizePreset),
    defaultMessageAutoDelete: normalizeMessageAutoDelete(raw.defaultMessageAutoDelete),
    presenceByUser: normalizeStampMap(raw.presenceByUser),
  }
}

function normalizeWorkspace(
  raw: Partial<WorkspaceData> | undefined,
  accounts: Record<string, AccountSlice>,
  ptoDecisions: Record<string, AccountSlice['ptoDecisions'][string]>,
): WorkspaceData {
  if (raw?.clearedAt) return normalizeClearedWorkspace(raw)
  const seed = seedWorkspaceData()
  const base: WorkspaceData = {
    workspaceName: raw?.workspaceName,
    clearedAt: raw?.clearedAt,
    events: (raw?.events ?? seed.events).map(normalizeEvent),
    leaveRequests: (raw?.leaveRequests ?? seed.leaveRequests).map(migrateLeave),
    checklists: (raw?.checklists ?? seed.checklists).map((list) => ({
      ...list,
      items: list.items.map(normalizeChecklistItem),
    })),
    archivedChecklists: (raw?.archivedChecklists ?? []).map((list) => ({
      ...list,
      items: list.items.map(normalizeChecklistItem),
    })),
    archivedEvents: (raw?.archivedEvents ?? []).map((entry) => ({ ...normalizeEvent(entry), archivedAt: entry.archivedAt, archivedBy: entry.archivedBy })),
    archivedLeave: (raw?.archivedLeave ?? []).map(migrateLeave),
    archivedTasks: (raw?.archivedTasks ?? seed.archivedTasks).map(normalizeArchivedTask),
    resolvedHelp: raw?.resolvedHelp ?? seed.resolvedHelp,
    shiftSwaps: (raw?.shiftSwaps ?? seed.shiftSwaps).map(normalizeSwap),
    tasks: (raw?.tasks ?? seedTasks()).map(normalizeTask),
    calendarDefaultPreset: normalizePreset(raw?.calendarDefaultPreset),
    archivedChecklistItems: raw?.archivedChecklistItems ?? [],
    archivedKnowledgePages: (raw?.archivedKnowledgePages ?? []).map((page) => ({
      ...normalizeKnowledge(page),
      archivedAt: page.archivedAt ?? Date.now(),
      archivedBy: page.archivedBy ?? page.updatedBy ?? page.author,
    })),
    purgedKnowledgeIds: raw?.purgedKnowledgeIds ?? [],
    knowledgePages: (() => {
      const archivedIds = new Set((raw?.archivedKnowledgePages ?? []).map((page) => page.id))
      const purgedIds = new Set(raw?.purgedKnowledgeIds ?? [])
      const pages = (raw?.knowledgePages ?? seedKnowledgePages())
        .map(normalizeKnowledge)
        .filter((page) => !archivedIds.has(page.id) && !purgedIds.has(page.id))
      const known = new Set([...pages.map((page) => page.id), ...archivedIds, ...purgedIds])
      for (const seed of seedKnowledgePages()) {
        if (!known.has(seed.id)) pages.push(normalizeKnowledge(seed))
      }
      return pages
    })(),
    knowledgeCategories: raw?.knowledgeCategories ?? seedKnowledgeCategories(),
    overflowTasks: (raw?.overflowTasks ?? seedOverflowTasks()).map(migrateOverflowDates),
    helpTickets: (raw?.helpTickets ?? seedHelpTickets()).map(migrateHelpDates),
    pointLedgers: raw?.pointLedgers ?? seedPointLedgers(),
    pointGifts: raw?.pointGifts ?? seedPointGifts(),
    notifications: (raw?.notifications ?? seedNotifications()).map((entry) => ({ ...entry, read: Boolean(entry.read) })),
    hobbyGroups: normalizeHobbyGroups(raw?.hobbyGroups),
    socialPosts: normalizeSocialPosts(raw?.socialPosts),
    shoutOuts: raw?.shoutOuts ?? seedShoutOuts(),
    eomPeriods: raw?.eomPeriods ?? seedEomPeriods(),
    eomVotes: raw?.eomVotes ?? [],
    recurringPatterns: raw?.recurringPatterns ?? seedRecurringPatterns(),
    patternExceptions: raw?.patternExceptions ?? seedPatternExceptions(),
    reminderCheckoffs: raw?.reminderCheckoffs ?? [],
    peopleProfiles: (raw?.peopleProfiles ?? seedPeopleProfiles()).map(migrateProfile),
    chatChannels: (raw?.chatChannels?.length ? raw.chatChannels : seedChatChannels()).map((channel) => ({
      ...channel,
      autoDelete: channel.autoDelete ? normalizeMessageAutoDelete(channel.autoDelete) : undefined,
    })),
    chatMessages: (raw?.chatMessages ?? []).map((message) => ({
      ...message,
      body: message.deletedAt ? '' : message.body,
      photoUrl: message.deletedAt ? undefined : message.photoUrl,
      savedBy: [...new Set((message.savedBy ?? []).filter(Boolean))],
      readBy: normalizeStampMap(message.readBy),
    })),
    chatReads: raw?.chatReads ?? [],
    imageSizePreset: normalizeImageSizePreset(raw?.imageSizePreset),
    defaultMessageAutoDelete: normalizeMessageAutoDelete(raw?.defaultMessageAutoDelete),
    presenceByUser: normalizeStampMap(raw?.presenceByUser),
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
    const design =
      parsed.design === 'compact' || parsed.design === 'studio' || parsed.design === 'bunny' ? parsed.design : 'classic'
    const storageMode =
      parsed.storageMode === 'cloud' || parsed.storageMode === 'local-network' || parsed.storageMode === 'shared-folder'
        ? parsed.storageMode
        : 'device'
    const live = storageMode === 'cloud' || storageMode === 'local-network'
    return {
      ...DEFAULT_STATE,
      ...parsed,
      accent,
      design,
      startupTab: normalizeStartupTab(parsed.startupTab),
      storageMode,
      demoAllAccess: live ? false : parsed.demoAllAccess !== false,
      teamLabels: migrateTeamLabels(parsed.teamLabels),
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

const DEMO_SNAPSHOT_KEY = 'sis.demo.snapshot'

export function snapshotDemoWorkspace(state: PersistedState): void {
  localStorage.setItem(
    DEMO_SNAPSHOT_KEY,
    JSON.stringify({
      workspaceData: state.workspaceData,
      accounts: state.accounts,
      demoAllAccess: state.demoAllAccess,
    }),
  )
}

export function restoreDemoWorkspace(): Pick<PersistedState, 'workspaceData' | 'accounts' | 'demoAllAccess'> | null {
  try {
    const raw = localStorage.getItem(DEMO_SNAPSHOT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PersistedState>
    if (!parsed.workspaceData) return null
    return {
      workspaceData: parsed.workspaceData,
      accounts: parsed.accounts ?? {},
      demoAllAccess: parsed.demoAllAccess !== false,
    }
  } catch {
    return null
  }
}

export function accountKey(personaId: string | undefined, email: string | undefined): string {
  if (!personaId) return 'anon'
  return personaId === 'custom' ? `custom:${email ?? 'guest'}` : personaId
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}
