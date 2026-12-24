import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { coverageProjection, findPersona, hoursBetween, PERSONAS, swapProjection, timeoutById } from '../data'
import {
  draftIsDirty,
  emptyDraft,
  giftRemaining,
  HELP_BASE_POINTS,
  OVERFLOW_BASE_POINTS,
  weekKey,
} from '../lib/checklistSync'
import { can as canDo, effectiveDemoAllAccess, isDemoOverride, isLiveSyncMode, ROLE_LABELS, roleFor } from '../lib/permissions'
import { normalizeNotificationPrefs } from '../lib/notifications'
import { accountKey, blankWorkspaceData, emptyAccount, emptyWorkspace, loadState, newId, restoreDemoWorkspace, saveState, snapshotDemoWorkspace } from '../lib/storage'
import { applyInviteToConnection, consumeInviteFromLocation } from '../lib/inviteLink'
import { firstNameFrom, resolvedWorkspaceName } from '../lib/workspaceIdentity'
import {
  markSessionStarted,
  markStartupTabChanged,
  shouldApplyStartupTab,
  startupTabToMainTab,
} from '../lib/startupTab'
import { addDays, isoDate } from '../lib/time'
import { blocksToBody, emptyKnowledgeDraft, knowledgeCategoryForHelp, normalizeBlocks } from '../lib/knowledge'
import { mentionNames, parseMentions, reminderNotifications, tabForWork } from '../lib/workDates'
import { rosterNames } from '../lib/roster'
import { dmChannelId, pruneExpiredChatMessages, seedChatChannels } from '../lib/messages'
import { PRESENCE_HEARTBEAT_MS } from '../lib/presence'
import { setActiveImageSizePreset, setImageCompressNotice } from '../lib/imagePaste'
import { normalizeImageSizePreset, normalizeMessageAutoDelete } from '../lib/storageGuard'
import { canEditPattern } from '../lib/recurrence'
import {
  buildBackup,
  createSelfHostedAdapter,
  createSupabaseAdapter,
  downloadBackup,
  loadConnection,
  loadToken,
  isEmptyRemotePayload,
  mergeWorkspaceData,
  saveConnection,
  saveToken,
} from '../lib/sync'
import type { SyncAdapter } from '../lib/sync/types'
import type {
  AccountSlice,
  AppNotification,
  ChecklistDraft,
  ChecklistItem,
  ChecklistItemDraft,
  CalendarPreset,
  EventDraft,
  KnowledgeDraft,
  KnowledgeSession,
  LeaveStatus,
  LiveChecklist,
  MainTabId,
  NotificationCategory,
  Permission,
  PersistedState,
  Persona,
  PersonaId,
  Session,
  SessionTimeoutId,
  StartupTab,
  LiveTask,
  PointLedger,
  ShoutOutDraft,
  SocialPostDraft,
  ShiftPostDraft,
  ShiftSwap,
  SisEvent,
  SwapOfferDraft,
  TaskDraft,
  TaskNote,
  TaskRevision,
  TaskStatus,
  WorkDateDraft,
  WorkFocus,
  WorkKind,
  WorkspaceData,
  WorkspaceKind,
  RoleId,
  StorageMode,
  SyncConnection,
  WorkspaceMember,
} from '../types'
import { AppContext, type AppContextValue } from './context'

function sessionExpired(session: Session, now: number): boolean {
  const timeout = timeoutById(session.timeoutId)
  return now - session.lastActiveAt > timeout.ms
}

function applyStartupTab(state: PersistedState): PersistedState {
  if (!shouldApplyStartupTab()) return state
  const tab = startupTabToMainTab(state.startupTab)
  if (!tab) return state
  if (!state.session) return { ...state, mainTab: tab }
  const key = currentKey(state.session)
  const slice = state.accounts[key]
  if (!slice) return { ...state, mainTab: tab }
  return withSlice(state, state.session, { ...slice, mainTab: tab })
}

function hydrateState(): PersistedState {
  const invite = consumeInviteFromLocation()
  const loaded = loadState()
  const expired = Boolean(loaded.session && sessionExpired(loaded.session, Date.now()))
  const next = expired ? { ...loaded, session: null, mainTab: 'checklists' as const } : loaded
  const launched = applyStartupTab(next)
  if (invite && !launched.session) return { ...launched, storageMode: invite.storageMode }
  return launched
}

function launchTab(startupTab: StartupTab, fallback: MainTabId = 'checklists'): MainTabId {
  return startupTabToMainTab(startupTab) ?? fallback
}

function personaFromSession(session: Session | null): Persona | null {
  if (!session) return null
  if (session.personaId === 'custom') {
    return {
      id: 'maya',
      name: session.displayName,
      firstName: session.firstName || firstNameFrom(session.displayName),
      email: session.email,
      username: session.email,
      roleLabel: session.roleLabel,
      role: session.role ?? (session.workspace === 'family' ? 'personal' : 'employee'),
      title: 'Workspace member',
      defaultMode: 'simple',
      workspace: session.workspace,
      teams: ['timekeeping', 'incidents'],
    }
  }
  const persona = PERSONAS.find((entry) => entry.id === session.personaId) ?? null
  if (!persona) return null
  if (session.displayName && session.displayName !== persona.name) {
    return { ...persona, name: session.displayName, firstName: session.firstName || firstNameFrom(session.displayName) }
  }
  return persona
}

function currentKey(session: Session | null): string {
  return accountKey(session?.personaId, session?.email)
}

function sliceFor(state: PersistedState, session: Session | null, fallbackMode: AccountSlice['mode']): AccountSlice {
  const key = currentKey(session)
  return state.accounts[key] ?? emptyAccount(fallbackMode)
}

function withSlice(state: PersistedState, session: Session | null, slice: AccountSlice): PersistedState {
  const key = currentKey(session)
  return {
    ...state,
    mode: slice.mode,
    checklistDone: slice.checklistDone,
    customChecklists: slice.customChecklists,
    extraItems: slice.extraItems,
    ptoDecisions: slice.ptoDecisions,
    mainTab: slice.mainTab,
    subTabs: slice.subTabs,
    checklistDrafts: slice.checklistDrafts ?? {},
    accounts: { ...state.accounts, [key]: slice },
  }
}

function nextEomPeriod(currentLabel: string | undefined, now: number, workspace: WorkspaceKind) {
  const months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ]
  const match = currentLabel?.match(/^(January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})/)
  const base = match ? new Date(Number(match[2]), months.indexOf(match[1]) + 1, 1) : new Date(now)
  if (!match) base.setMonth(base.getMonth() + 1)
  const month = months[base.getMonth()]
  const year = base.getFullYear()
  const monthNum = String(base.getMonth() + 1).padStart(2, '0')
  return {
    id: `${workspace === 'family' ? 'feom' : 'eom'}-${year}-${monthNum}`,
    label: `${month} ${year} Voting Open`,
    status: 'open' as const,
    highlights: [] as string[],
    workspace,
  }
}

function ledgerFor(workspace: WorkspaceData, name: string, now: number): PointLedger {
  const currentWeek = weekKey(now)
  const existing = workspace.pointLedgers.find((entry) => entry.name === name)
  if (!existing) return { name, earned: 0, giftSpent: 0, weekKey: currentWeek }
  if (existing.weekKey !== currentWeek) return { ...existing, giftSpent: 0, weekKey: currentWeek }
  return existing
}

function makeNote(body: string, author: string, family: boolean, roster?: string[]): TaskNote {
  return {
    id: newId('note'),
    body: body.trim(),
    author,
    createdAt: Date.now(),
    mentions: parseMentions(body, mentionNames(family, roster)),
  }
}

function uniqueNames(names: Array<string | undefined>): string[] {
  return [...new Set(names.filter((name): name is string => Boolean(name)))]
}

function activityAlerts(
  recipients: string[],
  actor: string,
  title: string,
  body: string,
  kind: WorkKind,
  workId: string,
): AppNotification[] {
  return uniqueNames(recipients)
    .filter((name) => name !== actor)
    .map((name) => ({
      id: newId('ntf'),
      recipient: name,
      category: 'activity' as const,
      title,
      body,
      createdAt: Date.now(),
      read: false,
      tab: tabForWork(kind),
      workKind: kind,
      workId,
    }))
}

function helpRecipients(ticket: { from: string; assignee?: string; helpers?: string[] }): string[] {
  return uniqueNames([ticket.from, ticket.assignee, ...(ticket.helpers ?? [])])
}

function overflowRecipients(task: { postedBy: string; claimedBy?: string; helpers?: string[] }): string[] {
  return uniqueNames([task.postedBy, task.claimedBy, ...(task.helpers ?? [])])
}

function mentionAlerts(
  note: TaskNote,
  kind: WorkKind,
  workId: string,
  title: string,
): AppNotification[] {
  return (note.mentions ?? [])
    .filter((name) => name !== note.author)
    .map((name) => ({
      id: newId('ntf'),
      recipient: name,
      category: 'mentions' as const,
      title: `@Mentioned by ${note.author} — Review Note`,
      body: `${title}: ${note.body}`,
      createdAt: note.createdAt,
      read: false,
      tab: tabForWork(kind),
      workKind: kind,
      workId,
      noteId: note.id,
    }))
}

function dateFields(draft: WorkDateDraft) {
  return {
    startDate: draft.startDate || undefined,
    dueDate: draft.ongoing ? draft.dueDate : draft.dueDate,
    ongoing: draft.ongoing,
    updateDueDate: draft.updateDueDate || undefined,
    updateDueTime: draft.updateDueDate ? draft.updateDueTime || '16:00' : undefined,
  }
}

function writeLedger(workspace: WorkspaceData, ledger: PointLedger): PointLedger[] {
  const others = workspace.pointLedgers.filter((entry) => entry.name !== ledger.name)
  return [...others, ledger]
}

function appendTaskHistory(task: LiveTask, author: string, summary: string, changes: LiveTask['history'][number]['changes']): LiveTask {
  const version = (task.history.at(-1)?.version ?? 0) + 1
  return {
    ...task,
    updatedAt: Date.now(),
    history: [...task.history, { version, author, at: Date.now(), summary, changes }],
  }
}

function asChecklistDraft(draft: ChecklistDraft | string): ChecklistDraft {
  return typeof draft === 'string' ? { name: draft, visibility: 'Shared Team' } : draft
}

function asItemDraft(draft: ChecklistItemDraft | string, session: Session): ChecklistItemDraft {
  if (typeof draft !== 'string') return draft
  return {
    title: draft,
    priority: 'P3',
    category: session.workspace === 'family' ? 'Home' : 'Admin',
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(hydrateState)
  const [now, setNow] = useState(() => Date.now())
  const [toast, setToast] = useState<{ message: string; undo: boolean } | null>(null)
  const [lastArchive, setLastArchive] = useState<{ kind: 'event' | 'leave' | 'task'; id: string } | null>(null)
  const [pendingNav, setPendingNav] = useState<{ mainTab?: MainTabId; subTab?: string } | null>(null)
  const [workFocus, setWorkFocus] = useState<WorkFocus | null>(null)
  const [knowledgeSession, setKnowledgeSession] = useState<KnowledgeSession | null>(null)
  const [knowledgePrefill, setKnowledgePrefill] = useState<KnowledgeDraft | null>(null)
  const [socialFocus, setSocialFocus] = useState<string | null>(null)
  const [profileName, setProfileName] = useState<string | null>(null)
  const [messageFocus, setMessageFocus] = useState<string | null>(null)
  const inviteLaunch = consumeInviteFromLocation()
  const [inviteWelcome] = useState(() => Boolean(inviteLaunch && !loadState().session))
  const [connection, setConnection] = useState<SyncConnection>(() => {
    const loaded = loadConnection()
    if (inviteLaunch && !loadState().session) return applyInviteToConnection(loaded, inviteLaunch)
    return loaded
  })
  const [members, setMembers] = useState<WorkspaceMember[]>([])
  const applyingRemote = useRef(false)
  const saveTimer = useRef<number | null>(null)
  const tokenRef = useRef(loadToken())
  const lastAppliedRevision = useRef(0)
  const lastSavedJson = useRef('')
  const stopSyncRef = useRef<(() => void) | null>(null)
  const workspaceRef = useRef(state.workspaceData)
  const workspaceNameRef = useRef(state.workspaceData.workspaceName || connection.workspaceName || '')
  useEffect(() => {
    setActiveImageSizePreset(normalizeImageSizePreset(state.workspaceData.imageSizePreset))
  }, [state.workspaceData.imageSizePreset])

  useEffect(() => {
    setImageCompressNotice((message) => setToast({ message, undo: false }))
    return () => setImageCompressNotice(null)
  }, [])

  useEffect(() => {
    workspaceRef.current = state.workspaceData
    if (!workspaceNameRef.current && state.workspaceData.workspaceName?.trim()) {
      workspaceNameRef.current = state.workspaceData.workspaceName.trim()
    }
  }, [state.workspaceData])

  const expired = Boolean(state.session && sessionExpired(state.session, now))
  const liveSession = expired ? null : state.session
  const persona = useMemo(() => personaFromSession(liveSession), [liveSession])
  const liveSlice = sliceFor(state, liveSession, persona?.defaultMode ?? 'simple')
  const role = roleFor(persona, liveSession)
  const demoOpen = effectiveDemoAllAccess(state.storageMode, state.demoAllAccess)
  const canEditStorageLimits = role === 'admin' || role === 'super_user' || role === 'personal' || demoOpen

  useEffect(() => {
    if (!liveSession) return
    const prune = () => {
      setState((current) => {
        const next = pruneExpiredChatMessages(current.workspaceData)
        return next === current.workspaceData ? current : { ...current, workspaceData: next }
      })
    }
    prune()
    const timer = window.setInterval(prune, 30000)
    return () => window.clearInterval(timer)
  }, [liveSession])

  const adapterFor = useCallback(
    (mode: StorageMode, current: SyncConnection): SyncAdapter | null => {
      if (mode === 'local-network') return createSelfHostedAdapter(current.serverUrl)
      if (mode === 'cloud') {
        try {
          return createSupabaseAdapter(current.supabaseUrl, current.supabaseAnonKey)
        } catch {
          return null
        }
      }
      return null
    },
    [],
  )

  useEffect(() => {
    if (!liveSession || !persona) return
    const today = isoDate(new Date())
    setState((current) => {
      const created = reminderNotifications(
        current.workspaceData,
        persona.name,
        today,
        persona.workspace,
        current.workspaceData.notifications ?? [],
      )
      if (!created.length) return current
      return {
        ...current,
        workspaceData: {
          ...current.workspaceData,
          notifications: [...created, ...(current.workspaceData.notifications ?? [])],
        },
      }
    })
  }, [liveSession, persona?.name, persona?.workspace, state.workspaceData.helpTickets, state.workspaceData.overflowTasks, state.workspaceData.tasks])

  useEffect(() => {
    markSessionStarted()
  }, [])

  useEffect(() => {
    saveState(expired ? { ...state, session: null } : state)
  }, [expired, state])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 7000)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme
    document.documentElement.dataset.accent = state.accent
    document.documentElement.dataset.design = state.design
    document.documentElement.style.colorScheme = state.theme
  }, [state.accent, state.design, state.theme])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 10_000)
    return () => window.clearInterval(timer)
  }, [])

  const touch = useCallback(() => {
    setState((current) => {
      if (!current.session) return current
      return {
        ...current,
        session: { ...current.session, lastActiveAt: Date.now() },
      }
    })
  }, [])

  useEffect(() => {
    if (!liveSession) return
    const onActivity = () => touch()
    window.addEventListener('pointerdown', onActivity)
    window.addEventListener('keydown', onActivity)
    return () => {
      window.removeEventListener('pointerdown', onActivity)
      window.removeEventListener('keydown', onActivity)
    }
  }, [liveSession, touch])

  const updateSlice = useCallback((updater: (slice: AccountSlice, session: Session) => AccountSlice) => {
    setState((current) => {
      if (!current.session) return current
      const personaMatch = personaFromSession(current.session)
      const slice = sliceFor(current, current.session, personaMatch?.defaultMode ?? 'simple')
      return withSlice(current, current.session, updater(slice, current.session))
    })
  }, [])

  const updateWorkspace = useCallback((updater: (workspace: WorkspaceData, session: Session) => WorkspaceData) => {
    setState((current) => {
      if (!current.session) return current
      const next = updater(current.workspaceData, current.session)
      if (next === current.workspaceData) return current
      return { ...current, workspaceData: next }
    })
  }, [])

  useEffect(() => {
    if (!liveSession) return
    const touchPresence = () => {
      if (document.visibilityState !== 'visible') return
      updateWorkspace((workspace, session) => {
        const stamp = Date.now()
        const previous = workspace.presenceByUser?.[session.displayName] ?? 0
        if (stamp - previous < 12_000) return workspace
        return {
          ...workspace,
          presenceByUser: { ...(workspace.presenceByUser ?? {}), [session.displayName]: stamp },
        }
      })
    }
    touchPresence()
    const onFocus = () => touchPresence()
    const onVisible = () => {
      if (document.visibilityState === 'visible') touchPresence()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisible)
    const timer = window.setInterval(touchPresence, PRESENCE_HEARTBEAT_MS)
    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisible)
      window.clearInterval(timer)
    }
  }, [liveSession, updateWorkspace])

  useEffect(() => {
    if (!liveSession) return
    function readHash() {
      const match = window.location.hash.match(/^#knowledge\/([^/?#]+)/)
      if (!match) return
      setKnowledgeSession((current) =>
        current?.pageId === match[1] ? current : { pageId: match[1], mode: 'read', returnTab: 'knowledge', returnSubTab: 'library' },
      )
      updateSlice((slice) => ({ ...slice, mainTab: 'knowledge', subTabs: { ...slice.subTabs, knowledge: 'library' } }))
    }
    readHash()
    window.addEventListener('hashchange', readHash)
    return () => window.removeEventListener('hashchange', readHash)
  }, [liveSession, updateSlice])

  const allowed = useCallback(
    (permission: Permission) => canDo(role, permission, demoOpen),
    [role, demoOpen],
  )

  const signInPersona = useCallback((id: PersonaId, timeoutId?: SessionTimeoutId) => {
    const nextPersona = PERSONAS.find((entry) => entry.id === id)
    if (!nextPersona) return
    const stamp = Date.now()
    setState((current) => {
      const session: Session = {
        personaId: nextPersona.id,
        displayName: nextPersona.name,
        firstName: nextPersona.firstName,
        email: nextPersona.email,
        roleLabel: nextPersona.roleLabel,
        workspace: nextPersona.workspace,
        signedInAt: stamp,
        lastActiveAt: stamp,
        timeoutId: timeoutId ?? current.sessionTimeout,
      }
      const existing = current.accounts[nextPersona.id]
      const slice = existing ?? emptyAccount(nextPersona.defaultMode)
      return withSlice(
        {
          ...current,
          sessionTimeout: timeoutId ?? current.sessionTimeout,
          session,
        },
        session,
        { ...slice, mainTab: launchTab(current.startupTab), subTabs: { ...slice.subTabs, checklists: 'today' } },
      )
    })
  }, [])

  const signInCustom = useCallback(
    (username: string, timeoutId?: SessionTimeoutId) => {
      const match = findPersona(username)
      if (match) {
        signInPersona(match.id, timeoutId)
        return true
      }
      const trimmed = username.trim()
      if (!trimmed) return false
      const firstName = trimmed.split(/[.@\s]/)[0] || 'Guest'
      const displayName = firstName.charAt(0).toUpperCase() + firstName.slice(1)
      const stamp = Date.now()
      setState((current) => {
        const session: Session = {
          personaId: 'custom',
          displayName,
          firstName: displayName,
          email: trimmed.includes('@') ? trimmed : `${trimmed}@northstarops.example`,
          roleLabel: 'Everyday Employee',
          workspace: 'team',
          signedInAt: stamp,
          lastActiveAt: stamp,
          timeoutId: timeoutId ?? current.sessionTimeout,
        }
        const key = currentKey(session)
        const slice = current.accounts[key] ?? emptyAccount('simple')
        return withSlice(
          {
            ...current,
            sessionTimeout: timeoutId ?? current.sessionTimeout,
            session,
          },
          session,
          { ...slice, mainTab: launchTab(current.startupTab) },
        )
      })
      return true
    },
    [signInPersona],
  )

  const patchConnection = useCallback((patch: Partial<SyncConnection>) => {
    setConnection((current) => {
      const next = { ...current, ...patch }
      const unchanged = (Object.keys(patch) as (keyof SyncConnection)[]).every((key) => current[key] === next[key])
      if (unchanged) return current
      saveConnection(next)
      return next
    })
  }, [])

  const applyLiveSession = useCallback(
    (input: {
      userId: string
      email: string
      displayName: string
      role: RoleId
      workspaceId: string
      workspaceName: string
      inviteCode?: string
      token: string
    }) => {
      tokenRef.current = input.token
      saveToken(input.token)
      const stamp = Date.now()
      const firstName = input.displayName.split(/\s+/)[0] || 'Member'
      setState((current) => {
        const session: Session = {
          personaId: 'custom',
          displayName: input.displayName,
          firstName,
          email: input.email,
          roleLabel: ROLE_LABELS[input.role],
          workspace: 'team',
          signedInAt: stamp,
          lastActiveAt: stamp,
          timeoutId: current.sessionTimeout,
          userId: input.userId,
          workspaceId: input.workspaceId,
          role: input.role,
        }
        const key = currentKey(session)
        const slice = current.accounts[key] ?? emptyAccount(input.role === 'employee' ? 'simple' : 'power')
        return withSlice({ ...current, session, demoAllAccess: false }, session, {
          ...slice,
          mainTab: launchTab(current.startupTab),
        })
      })
      workspaceNameRef.current = input.workspaceName
      patchConnection({
        workspaceId: input.workspaceId,
        workspaceName: input.workspaceName,
        inviteCode: input.inviteCode ?? '',
        status: 'connecting',
        error: '',
      })
      setState((current) => ({
        ...current,
        workspaceData: { ...current.workspaceData, workspaceName: input.workspaceName },
      }))
    },
    [patchConnection],
  )

  const pullRemoteState = useCallback(async () => {
    const adapter = adapterFor(state.storageMode, connection)
    const token = tokenRef.current
    if (!adapter?.loadState || !token || !connection.workspaceId) return
    const remote = await adapter.loadState(token, connection.workspaceId)
    const payload = remote.payload as Partial<WorkspaceData>
    if (isEmptyRemotePayload(payload)) {
      if (adapter.saveState) {
        const saved = await adapter.saveState(token, connection.workspaceId, remote.revision, workspaceRef.current)
        lastAppliedRevision.current = saved.revision
        lastSavedJson.current = JSON.stringify(workspaceRef.current)
        patchConnection({
          lastRevision: saved.revision,
          lastSyncedAt: Date.now(),
          status: 'live',
          error: '',
        })
      }
      return
    }
    if (remote.revision <= lastAppliedRevision.current) {
      patchConnection({ status: 'live', error: '' })
      return
    }
    applyingRemote.current = true
    lastAppliedRevision.current = remote.revision
    const canonicalName = workspaceNameRef.current.trim()
    const merged = {
      ...mergeWorkspaceData(workspaceRef.current, payload),
      workspaceName: canonicalName || payload.workspaceName || workspaceRef.current.workspaceName,
    }
    setState((current) => ({
      ...current,
      workspaceData: {
        ...mergeWorkspaceData(current.workspaceData, payload),
        workspaceName: canonicalName || current.workspaceData.workspaceName || payload.workspaceName,
      },
    }))
    lastSavedJson.current =
      (workspaceRef.current.clearedAt ?? 0) > (payload.clearedAt ?? 0) ? '' : JSON.stringify(merged)
    if (merged.workspaceName) patchConnection({ workspaceName: merged.workspaceName })
    window.setTimeout(() => {
      applyingRemote.current = false
    }, 80)
    patchConnection({
      lastRevision: remote.revision,
      lastSyncedAt: Date.now(),
      status: 'live',
      error: '',
    })
  }, [adapterFor, connection.workspaceId, connection.serverUrl, connection.supabaseUrl, connection.supabaseAnonKey, patchConnection, state.storageMode])

  const refreshMembers = useCallback(async () => {
    const adapter = adapterFor(state.storageMode, connection)
    const token = tokenRef.current
    if (!adapter?.listMembers || !token || !connection.workspaceId) return
    const result = await adapter.listMembers(token, connection.workspaceId)
    setMembers((current) => (JSON.stringify(current) === JSON.stringify(result.members) ? current : result.members))
    if (result.inviteCode) patchConnection({ inviteCode: result.inviteCode })
    if (result.workspaceName) {
      workspaceNameRef.current = result.workspaceName
      patchConnection({ workspaceName: result.workspaceName })
      setState((current) =>
        current.workspaceData.workspaceName === result.workspaceName
          ? current
          : { ...current, workspaceData: { ...current.workspaceData, workspaceName: result.workspaceName } },
      )
    }
    const me = result.members.find((entry) => entry.userId === liveSession?.userId)
    if (me && liveSession && (me.role !== liveSession.role || me.displayName !== liveSession.displayName)) {
      setState((current) =>
        current.session
          ? {
              ...current,
              session: {
                ...current.session,
                role: me.role,
                roleLabel: ROLE_LABELS[me.role],
                displayName: me.displayName || current.session.displayName,
                firstName: firstNameFrom(me.displayName || current.session.displayName),
              },
            }
          : current,
      )
    }
  }, [adapterFor, connection, liveSession, patchConnection, state.storageMode])

  const testConnection = useCallback(async () => {
    const adapter = adapterFor(state.storageMode, connection)
    if (!adapter?.health) return false
    try {
      const ok = await adapter.health()
      patchConnection({ status: ok ? 'idle' : 'error', error: ok ? '' : 'Could not reach that backend.' })
      return ok
    } catch (error) {
      patchConnection({ status: 'error', error: error instanceof Error ? error.message : 'Connection failed.' })
      return false
    }
  }, [adapterFor, connection, patchConnection, state.storageMode])

  const liveSignUp = useCallback(
    async (input: {
      email: string
      password: string
      displayName: string
      workspaceName?: string
      inviteCode?: string
    }) => {
      const adapter = adapterFor(state.storageMode, connection)
      if (!adapter?.signUp) throw new Error('Choose Cloud Sync or Self-Hosted first.')
      const result = await adapter.signUp(input)
      const workspace = result.workspace ?? result.workspaces?.[0]
      if (!workspace) throw new Error('Signed up, but no workspace was returned.')
      applyLiveSession({
        userId: result.user.id,
        email: result.user.email,
        displayName: input.displayName.trim() || result.user.displayName,
        role: result.role ?? workspace.role ?? (input.inviteCode ? 'employee' : 'super_user'),
        workspaceId: workspace.id,
        workspaceName: workspace.name || input.workspaceName || '',
        inviteCode: workspace.inviteCode,
        token: result.token,
      })
    },
    [adapterFor, applyLiveSession, connection, state.storageMode],
  )

  const liveSignIn = useCallback(
    async (email: string, password: string, displayName?: string, extras?: { workspaceName?: string; inviteCode?: string }) => {
      const adapter = adapterFor(state.storageMode, connection)
      if (!adapter?.signIn) throw new Error('Choose Cloud Sync or Self-Hosted first.')
      const inviteCode = extras?.inviteCode?.trim() || connection.inviteCode.trim()
      const typedWorkspaceName = extras?.workspaceName?.trim() || ''
      const storedWorkspaceName = connection.workspaceName.trim()
      const workspaceName =
        typedWorkspaceName || (storedWorkspaceName && storedWorkspaceName !== 'Northstar Ops' ? storedWorkspaceName : '')
      const result = await adapter.signIn(email, password, displayName, { workspaceName, inviteCode })
      let workspace = result.workspaces?.[0] ?? result.workspace
      if (!workspace && inviteCode && adapter.joinWorkspace) {
        workspace = await adapter.joinWorkspace(
          result.token,
          inviteCode,
          displayName?.trim() || result.user.displayName,
          result.user.email,
        )
      }
      if (!workspace && adapter.createWorkspace) {
        workspace = await adapter.createWorkspace(
          result.token,
          workspaceName || 'Workspace',
          displayName?.trim() || result.user.displayName,
          result.user.email,
        )
      }
      if (!workspace) throw new Error('No workspace found. Create one or join with an invite code.')
      applyLiveSession({
        userId: result.user.id,
        email: result.user.email,
        displayName: displayName?.trim() || result.user.displayName,
        role: workspace.role ?? 'employee',
        workspaceId: workspace.id,
        workspaceName: workspace.name || workspaceName,
        inviteCode: workspace.inviteCode,
        token: result.token,
      })
    },
    [adapterFor, applyLiveSession, connection, state.storageMode],
  )

  const createLiveWorkspace = useCallback(
    async (name: string) => {
      const adapter = adapterFor(state.storageMode, connection)
      const token = tokenRef.current
      if (!adapter?.createWorkspace || !token || !liveSession) throw new Error('Sign in first.')
      const workspace = await adapter.createWorkspace(token, name, liveSession.displayName, liveSession.email)
      applyLiveSession({
        userId: liveSession.userId ?? '',
        email: liveSession.email,
        displayName: liveSession.displayName,
        role: 'super_user',
        workspaceId: workspace.id,
        workspaceName: workspace.name,
        inviteCode: workspace.inviteCode,
        token,
      })
    },
    [adapterFor, applyLiveSession, connection, liveSession, state.storageMode],
  )

  const joinLiveWorkspace = useCallback(
    async (inviteCode: string) => {
      const adapter = adapterFor(state.storageMode, connection)
      const token = tokenRef.current
      if (!adapter?.joinWorkspace || !token || !liveSession) throw new Error('Sign in first.')
      const workspace = await adapter.joinWorkspace(token, inviteCode, liveSession.displayName, liveSession.email)
      applyLiveSession({
        userId: liveSession.userId ?? '',
        email: liveSession.email,
        displayName: liveSession.displayName,
        role: workspace.role ?? 'employee',
        workspaceId: workspace.id,
        workspaceName: workspace.name,
        inviteCode: workspace.inviteCode,
        token,
      })
    },
    [adapterFor, applyLiveSession, connection, liveSession, state.storageMode],
  )

  const changeMemberRole = useCallback(
    async (userId: string, nextRole: RoleId) => {
      const adapter = adapterFor(state.storageMode, connection)
      const token = tokenRef.current
      if (!adapter?.setMemberRole || !token || !connection.workspaceId) return
      await adapter.setMemberRole(token, connection.workspaceId, userId, nextRole)
      await refreshMembers()
    },
    [adapterFor, connection, refreshMembers, state.storageMode],
  )

  const removeMember = useCallback(
    async (userId: string) => {
      const adapter = adapterFor(state.storageMode, connection)
      const token = tokenRef.current
      if (!adapter?.removeMember || !token || !connection.workspaceId) return
      await adapter.removeMember(token, connection.workspaceId, userId)
      await refreshMembers()
    },
    [adapterFor, connection, refreshMembers, state.storageMode],
  )

  const canClearWorkspace = role === 'super_user' || (!isLiveSyncMode(state.storageMode) && state.demoAllAccess)

  const clearWorkspaceData = useCallback(async () => {
    if (!canClearWorkspace) throw new Error('Only a Super User can clear workspace data.')
    const blank = {
      ...blankWorkspaceData(state.workspaceData.workspaceName || connection.workspaceName),
      imageSizePreset: normalizeImageSizePreset(state.workspaceData.imageSizePreset),
      defaultMessageAutoDelete: normalizeMessageAutoDelete(state.workspaceData.defaultMessageAutoDelete),
    }
    workspaceRef.current = blank
    lastSavedJson.current = ''
    setState((current) => {
      const accounts = Object.fromEntries(
        Object.entries(current.accounts).map(([key, slice]) => [
          key,
          { ...slice, checklistDone: {}, customChecklists: [], extraItems: {}, ptoDecisions: {}, checklistDrafts: {} },
        ]),
      )
      return {
        ...current,
        accounts,
        workspaceData: blank,
        checklistDone: {},
        customChecklists: [],
        extraItems: {},
        ptoDecisions: {},
        checklistDrafts: {},
      }
    })
    if (isLiveSyncMode(state.storageMode) && liveSession?.workspaceId && tokenRef.current) {
      const adapter = adapterFor(state.storageMode, connection)
      if (adapter?.saveState) {
        const saved = await adapter.saveState(tokenRef.current, liveSession.workspaceId, connection.lastRevision, blank)
        lastSavedJson.current = JSON.stringify(blank)
        lastAppliedRevision.current = saved.revision
        patchConnection({ lastRevision: saved.revision, lastSyncedAt: Date.now(), status: 'live', error: '' })
      }
    }
    setToast({ message: 'Workspace data cleared. Your account, members, and invite code are unchanged.', undo: false })
  }, [adapterFor, canClearWorkspace, connection, liveSession?.workspaceId, patchConnection, state.storageMode, state.workspaceData.defaultMessageAutoDelete, state.workspaceData.imageSizePreset, state.workspaceData.workspaceName])

  const renameWorkspace = useCallback(
    async (name: string) => {
      const nextName = name.trim()
      if (!nextName) throw new Error('Enter a workspace name.')
      const live = isLiveSyncMode(state.storageMode)
      if (live && role !== 'admin' && role !== 'super_user') throw new Error('Only Admins and Super Users can rename the workspace.')
      if (!live && !state.demoAllAccess && role !== 'admin' && role !== 'super_user' && role !== 'personal') {
        throw new Error('Only Admins and Super Users can rename the workspace.')
      }
      const previousName = workspaceNameRef.current || state.workspaceData.workspaceName || connection.workspaceName
      workspaceNameRef.current = nextName
      setState((current) => ({ ...current, workspaceData: { ...current.workspaceData, workspaceName: nextName } }))
      patchConnection({ workspaceName: nextName })
      if (live && liveSession?.workspaceId && tokenRef.current) {
        const adapter = adapterFor(state.storageMode, connection)
        if (adapter?.renameWorkspace) {
          try {
            const workspace = await adapter.renameWorkspace(tokenRef.current, liveSession.workspaceId, nextName)
            const savedName = workspace.name?.trim() || nextName
            workspaceNameRef.current = savedName
            setState((current) => ({ ...current, workspaceData: { ...current.workspaceData, workspaceName: savedName } }))
            patchConnection({ workspaceName: savedName })
          } catch (error) {
            workspaceNameRef.current = previousName
            setState((current) => ({ ...current, workspaceData: { ...current.workspaceData, workspaceName: previousName } }))
            patchConnection({ workspaceName: previousName })
            throw error
          }
        }
      }
      setToast({ message: `Workspace renamed to ${nextName}.`, undo: false })
    },
    [adapterFor, connection, liveSession?.workspaceId, patchConnection, role, state.demoAllAccess, state.storageMode, state.workspaceData.workspaceName],
  )

  const updateDisplayName = useCallback(
    async (displayName: string) => {
      const nextName = displayName.trim()
      if (!nextName) throw new Error('Enter a display name.')
      setState((current) =>
        current.session
          ? {
              ...current,
              session: { ...current.session, displayName: nextName, firstName: firstNameFrom(nextName) },
            }
          : current,
      )
      if (isLiveSyncMode(state.storageMode) && liveSession?.workspaceId && tokenRef.current) {
        const adapter = adapterFor(state.storageMode, connection)
        if (adapter?.updateDisplayName) {
          await adapter.updateDisplayName(tokenRef.current, liveSession.workspaceId, nextName)
          await refreshMembers()
        }
      }
      setToast({ message: 'Display name saved.', undo: false })
    },
    [adapterFor, connection, liveSession?.workspaceId, refreshMembers, state.storageMode],
  )

  useEffect(() => {
    saveConnection(connection)
  }, [connection])

  useEffect(() => {
    if (!isLiveSyncMode(state.storageMode) || !liveSession?.workspaceId || !tokenRef.current) return
    let cancelled = false
    void (async () => {
      try {
        await pullRemoteState()
        if (!cancelled) await refreshMembers()
      } catch (error) {
        if (!cancelled) {
          patchConnection({ status: 'error', error: error instanceof Error ? error.message : 'Sync failed.' })
        }
      }
    })()
    const adapter = adapterFor(state.storageMode, connection)
    const stop = adapter?.subscribe?.(tokenRef.current, liveSession.workspaceId, () => {
      if (!tokenRef.current) return
      void pullRemoteState()
      void refreshMembers()
    })
    stopSyncRef.current = stop ?? null
    return () => {
      cancelled = true
      stop?.()
      if (stopSyncRef.current === stop) stopSyncRef.current = null
    }
  }, [adapterFor, connection.workspaceId, liveSession?.workspaceId, patchConnection, pullRemoteState, refreshMembers, state.storageMode])

  useEffect(() => {
    if (!isLiveSyncMode(state.storageMode) || !liveSession?.workspaceId || applyingRemote.current) return
    const adapter = adapterFor(state.storageMode, connection)
    const token = tokenRef.current
    if (!adapter?.saveState || !token) return
    const serialized = JSON.stringify(state.workspaceData)
    if (serialized === lastSavedJson.current) return
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => {
      if (applyingRemote.current) return
      patchConnection({ status: 'saving' })
      void adapter
        .saveState!(token, liveSession.workspaceId!, connection.lastRevision, state.workspaceData)
        .then((saved) => {
          lastSavedJson.current = serialized
          lastAppliedRevision.current = saved.revision
          patchConnection({ lastRevision: saved.revision, lastSyncedAt: Date.now(), status: 'live', error: '' })
        })
        .catch((error: unknown) => {
          patchConnection({ status: 'error', error: error instanceof Error ? error.message : 'Could not save.' })
        })
    }, 400)
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current)
    }
  }, [adapterFor, connection.lastRevision, connection.serverUrl, connection.supabaseAnonKey, connection.supabaseUrl, connection.workspaceId, liveSession?.workspaceId, patchConnection, state.storageMode, state.workspaceData])

  const value = useMemo<AppContextValue>(() => {
    const viewState: PersistedState = {
      ...state,
      session: liveSession,
      mode: liveSlice.mode,
      checklistDone: liveSlice.checklistDone,
      customChecklists: liveSlice.customChecklists,
      extraItems: liveSlice.extraItems,
      ptoDecisions: liveSlice.ptoDecisions,
      mainTab: liveSlice.mainTab,
      subTabs: liveSlice.subTabs,
      checklistDrafts: liveSlice.checklistDrafts ?? {},
    }
    return {
      ready: true,
      state: viewState,
      persona,
      role,
      now,
      signedIn: Boolean(liveSession && persona),
      can: allowed,
      setTheme: (theme) => setState((current) => ({ ...current, theme })),
      toggleTheme: () =>
        setState((current) => ({ ...current, theme: current.theme === 'light' ? 'dark' : 'light' })),
      setAccent: (accent) => setState((current) => ({ ...current, accent })),
      setDesign: (design) => setState((current) => ({ ...current, design })),
      setStartupTab: (startupTab) => {
        markStartupTabChanged()
        setState((current) => ({ ...current, startupTab }))
      },
      setMode: (mode) => updateSlice((slice) => ({ ...slice, mode })),
      setStorageMode: (storageMode) => {
        if (!isLiveSyncMode(state.storageMode) && isLiveSyncMode(storageMode)) {
          snapshotDemoWorkspace(state)
        }
        setState((current) => {
          const returningLocal = isLiveSyncMode(current.storageMode) && !isLiveSyncMode(storageMode)
          if (returningLocal) {
            const snapshot = restoreDemoWorkspace()
            lastAppliedRevision.current = 0
            lastSavedJson.current = ''
            return {
              ...current,
              storageMode,
              demoAllAccess: snapshot?.demoAllAccess !== false,
              workspaceData: snapshot?.workspaceData ?? emptyWorkspace(),
              accounts: snapshot?.accounts ?? current.accounts,
            }
          }
          return {
            ...current,
            storageMode,
            demoAllAccess: isLiveSyncMode(storageMode) ? false : current.demoAllAccess,
          }
        })
        patchConnection({
          mode: storageMode,
          status: isLiveSyncMode(storageMode) ? 'idle' : 'local',
          error: '',
        })
      },
      setSessionTimeout: (sessionTimeout) => {
        if (!allowed('canEditSessionPolicy')) return
        setState((current) => ({
          ...current,
          sessionTimeout,
          session: current.session
            ? { ...current.session, timeoutId: sessionTimeout, lastActiveAt: Date.now() }
            : current.session,
        }))
      },
      setDemoAllAccess: (demoAllAccess) =>
        setState((current) => ({
          ...current,
          demoAllAccess: isLiveSyncMode(current.storageMode) ? false : demoAllAccess,
        })),
      connection,
      members,
      setConnectionField: (key, value) => patchConnection({ [key]: value }),
      testConnection,
      liveSignUp,
      liveSignIn,
      inviteWelcome,
      prefillInviteCode: inviteLaunch?.inviteCode ?? '',
      workspaceLabel: resolvedWorkspaceName({
        storageMode: state.storageMode,
        persona,
        connection,
        workspaceData: state.workspaceData,
      }),
      canClearWorkspace,
      clearWorkspaceData,
      renameWorkspace,
      updateDisplayName,
      createLiveWorkspace,
      joinLiveWorkspace,
      refreshMembers,
      changeMemberRole,
      removeMember,
      setTeamLabel: (teamId, label) =>
        setState((current) => ({ ...current, teamLabels: { ...current.teamLabels, [teamId]: label } })),
      exportWorkspace: () =>
        downloadBackup(
          buildBackup(
            resolvedWorkspaceName({
              storageMode: state.storageMode,
              persona,
              connection,
              workspaceData: state.workspaceData,
            }),
            state.workspaceData,
          ),
        ),
      importWorkspace: (workspaceData) => setState((current) => ({ ...current, workspaceData })),
      setMainTab: (mainTab: MainTabId) => {
        const dirty = Object.values(liveSlice.checklistDrafts ?? {}).some((draft) => draftIsDirty(draft))
        if (dirty && liveSlice.mainTab === 'checklists' && mainTab !== 'checklists') {
          setPendingNav({ mainTab })
          return
        }
        if (knowledgeSession) {
          setKnowledgeSession(null)
          setKnowledgePrefill(null)
          if (window.location.hash.startsWith('#knowledge/')) {
            history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
          }
        }
        updateSlice((slice) => ({ ...slice, mainTab }))
      },
      setSubTab: (tab, sub) => {
        const dirty = Object.values(liveSlice.checklistDrafts ?? {}).some((draft) => draftIsDirty(draft))
        if (dirty && tab === 'checklists' && liveSlice.mainTab === 'checklists' && (liveSlice.subTabs.checklists ?? 'today') !== sub) {
          setPendingNav({ subTab: sub })
          return
        }
        updateSlice((slice) => ({ ...slice, subTabs: { ...slice.subTabs, [tab]: sub } }))
      },
      pendingNav,
      stayOnChecklist: () => setPendingNav(null),
      discardChecklistAndLeave: () => {
        updateSlice((slice) => ({ ...slice, checklistDrafts: {} }))
        if (pendingNav?.mainTab) updateSlice((slice) => ({ ...slice, mainTab: pendingNav.mainTab as MainTabId }))
        if (pendingNav?.subTab) {
          updateSlice((slice) => ({ ...slice, subTabs: { ...slice.subTabs, checklists: pendingNav.subTab as string } }))
        }
        setPendingNav(null)
      },
      finishChecklistLeave: () => {
        if (pendingNav?.mainTab) updateSlice((slice) => ({ ...slice, mainTab: pendingNav.mainTab as MainTabId }))
        if (pendingNav?.subTab) {
          updateSlice((slice) => ({ ...slice, subTabs: { ...slice.subTabs, checklists: pendingNav.subTab as string } }))
        }
        setPendingNav(null)
      },
      signInPersona,
      signInCustom,
      signOut: () => {
        stopSyncRef.current?.()
        stopSyncRef.current = null
        const adapter = adapterFor(state.storageMode, connection)
        const token = tokenRef.current
        tokenRef.current = ''
        saveToken('')
        if (adapter?.signOut && token) void adapter.signOut(token)
        setMembers([])
        setState((current) => ({ ...current, session: null }))
      },
      toggleChecklistItem: (itemId) =>
        updateSlice((slice) => ({
          ...slice,
          checklistDone: { ...slice.checklistDone, [itemId]: !slice.checklistDone[itemId] },
        })),
      addCustomChecklist: (draft) => {
        const id = newId('custom')
        const details = asChecklistDraft(draft)
        updateWorkspace((workspace, session) => {
          const checklist: LiveChecklist = {
            id,
            name: details.name,
            owner: session.displayName,
            workspace: session.workspace,
            visibility: details.visibility,
            windowStart: details.windowStart,
            windowEnd: details.windowEnd,
            items: [],
          }
          return { ...workspace, checklists: [...workspace.checklists, checklist] }
        })
        updateSlice((slice) => ({
          ...slice,
          subTabs: { ...slice.subTabs, checklists: id },
        }))
        return id
      },
      updateChecklist: (checklistId, draft) => {
        if (!allowed('canManageChecklists')) return
        updateWorkspace((workspace, session) => ({
          ...workspace,
          checklists: workspace.checklists.map((entry) =>
            entry.id === checklistId && entry.workspace === session.workspace
              ? {
                  ...entry,
                  name: draft.name,
                  visibility: draft.visibility,
                  windowStart: draft.windowStart,
                  windowEnd: draft.windowEnd,
                }
              : entry,
          ),
        }))
      },
      addChecklistItem: (checklistId, draft) => {
        updateWorkspace((workspace, session) => {
          const details = asItemDraft(draft, session)
          const item: ChecklistItem = {
            id: newId('item'),
            title: details.title,
            priority: details.priority,
            category: details.category,
            visibility: 'Shared',
            dueLabel: 'Today',
            assignee: session.displayName,
            source: 'Manual',
            origin: 'personal',
            dueDate: isoDate(new Date()),
          }
          return {
            ...workspace,
            checklists: workspace.checklists.map((entry) =>
              entry.id === checklistId && entry.workspace === session.workspace ? { ...entry, items: [...entry.items, item] } : entry,
            ),
          }
        })
      },
      updateChecklistItem: (checklistId, itemId, draft) => {
        updateWorkspace((workspace, session) => ({
          ...workspace,
          checklists: workspace.checklists.map((entry) =>
            entry.id === checklistId && entry.workspace === session.workspace
              ? {
                  ...entry,
                  items: entry.items.map((item) =>
                    item.id === itemId ? { ...item, title: draft.title, priority: draft.priority, category: draft.category } : item,
                  ),
                }
              : entry,
          ),
        }))
      },
      removeChecklistItem: (checklistId, itemId) => {
        updateWorkspace((workspace, session) => ({
          ...workspace,
          checklists: workspace.checklists.map((entry) =>
            entry.id === checklistId && entry.workspace === session.workspace
              ? { ...entry, items: entry.items.filter((item) => item.id !== itemId) }
              : entry,
          ),
        }))
      },
      moveChecklistItem: (checklistId, itemId, direction) => {
        updateWorkspace((workspace, session) => ({
          ...workspace,
          checklists: workspace.checklists.map((entry) => {
            if (entry.id !== checklistId || entry.workspace !== session.workspace) return entry
            const index = entry.items.findIndex((item) => item.id === itemId)
            const nextIndex = index + direction
            if (index < 0 || nextIndex < 0 || nextIndex >= entry.items.length) return entry
            const items = [...entry.items]
            const [moved] = items.splice(index, 1)
            if (!moved) return entry
            items.splice(nextIndex, 0, moved)
            return { ...entry, items }
          }),
        }))
      },
      archiveChecklist: (checklistId, reason) => {
        if (reason === 'deleted' && !allowed('canDeleteChecklist')) return
        updateWorkspace((workspace, session) => {
          const current = workspace.checklists.find((entry) => entry.id === checklistId && entry.workspace === session.workspace)
          if (!current) return workspace
          return {
            ...workspace,
            checklists: workspace.checklists.filter((entry) => !(entry.id === checklistId && entry.workspace === session.workspace)),
            archivedChecklists: [
              {
                ...current,
                archivedAt: Date.now(),
                archivedBy: session.displayName,
                archiveReason: reason,
              },
              ...workspace.archivedChecklists,
            ],
          }
        })
        updateSlice((slice) => ({
          ...slice,
          subTabs: { ...slice.subTabs, checklists: 'today' },
        }))
      },
      restoreChecklist: (checklistId) => {
        if (!allowed('canRestoreArchive')) return
        updateWorkspace((workspace, session) => {
          const current = workspace.archivedChecklists.find((entry) => entry.id === checklistId && entry.workspace === session.workspace)
          if (!current) return workspace
          const { archivedAt: _archivedAt, archivedBy: _archivedBy, archiveReason: _archiveReason, ...live } = current
          return {
            ...workspace,
            archivedChecklists: workspace.archivedChecklists.filter(
              (entry) => !(entry.id === checklistId && entry.workspace === session.workspace),
            ),
            checklists: [...workspace.checklists, live],
          }
        })
      },
      addEvent: (draft) => {
        const id = newId('evt')
        if (!allowed('canCreateEvent')) return id
        if (
          (draft.scope === 'company' || draft.scope === 'operations' || draft.scope === 'payroll' || draft.scope === 'customer-care') &&
          !allowed('canCreateCompanyEvent')
        ) {
          return id
        }
        updateWorkspace((workspace, session) => {
          const event: SisEvent = {
            id,
            ...draft,
            owner: session.displayName,
            workspace: session.workspace,
            scope: draft.visibility === 'Private (Only Me)' ? 'private' : draft.scope,
            entryType: draft.entryType ?? 'Event',
          }
          return { ...workspace, events: [event, ...workspace.events] }
        })
        return id
      },
      updateEvent: (eventId, draft: EventDraft) => {
        updateWorkspace((workspace) => ({
          ...workspace,
          events: workspace.events.map((entry) =>
            entry.id === eventId
              ? {
                  ...entry,
                  ...draft,
                  scope: draft.visibility === 'Private (Only Me)' ? 'private' : draft.scope,
                  entryType: draft.entryType ?? entry.entryType,
                }
              : entry,
          ),
        }))
      },
      archiveEvent: (eventId) => {
        updateWorkspace((workspace, session) => {
          const current = workspace.events.find((entry) => entry.id === eventId)
          if (!current) return workspace
          return {
            ...workspace,
            events: workspace.events.filter((entry) => entry.id !== eventId),
            archivedEvents: [
              { ...current, archivedAt: Date.now(), archivedBy: session.displayName },
              ...workspace.archivedEvents,
            ],
          }
        })
        setLastArchive({ kind: 'event', id: eventId })
        const archived = state.workspaceData.events.find((entry) => entry.id === eventId)
        if (archived) setToast({ message: `Archived '${archived.title}' · Undo`, undo: true })
      },
      restoreEvent: (eventId) => {
        if (!allowed('canRestoreArchive')) return
        updateWorkspace((workspace) => {
          const current = workspace.archivedEvents.find((entry) => entry.id === eventId)
          if (!current) return workspace
          const { archivedAt: _archivedAt, archivedBy: _archivedBy, ...live } = current
          return {
            ...workspace,
            archivedEvents: workspace.archivedEvents.filter((entry) => entry.id !== eventId),
            events: [...workspace.events, live],
          }
        })
      },
      requestPto: (draft) => {
        const id = newId('pto')
        updateWorkspace((workspace, session) => {
          const leave = {
            id,
            person: draft.person,
            team: draft.team,
            start: draft.start,
            end: draft.end,
            status: 'pending' as const,
            note: draft.note,
            leaveType: draft.leaveType,
            requestedAt: Date.now(),
            workspace: session.workspace,
          }
          const event: SisEvent = {
            id: `leave-${id}`,
            title: `${draft.person} · ${draft.leaveType}`,
            date: draft.start,
            startTime: '09:00',
            endTime: '17:00',
            priority: 'P2',
            category: 'PTO / Leave',
            entryType: 'PTO / Leave',
            scope: session.workspace === 'family' ? 'household' : draft.team,
            visibility: 'Shared Now',
            owner: session.displayName,
            workspace: session.workspace,
            leaveId: id,
          }
          return {
            ...workspace,
            leaveRequests: [...workspace.leaveRequests, leave],
            events: [...workspace.events, event],
          }
        })
        return id
      },
      decidePto: (id, decision: LeaveStatus, note) => {
        if (!allowed('canApprovePTO')) return
        const currentLeave = state.workspaceData.leaveRequests.find((entry) => entry.id === id)
        const demoOverride = isDemoOverride(
          role,
          'canApprovePTO',
          demoOpen,
          liveSession?.displayName,
          currentLeave?.person,
        )
        updateWorkspace((workspace, session) => {
          const current = workspace.leaveRequests.find((entry) => entry.id === id)
          const leaveRequests = workspace.leaveRequests.map((entry) =>
            entry.id === id
              ? {
                  ...entry,
                  status: decision,
                  decidedAt: Date.now(),
                  decidedBy: session.displayName,
                  decisionNote: note,
                  demoOverride,
                }
              : entry,
          )
          if (decision !== 'needs-coverage' || !current) {
            return { ...workspace, leaveRequests }
          }
          const existing = workspace.shiftSwaps.find((swap) => swap.leaveId === id && swap.status !== 'denied')
          if (existing) return { ...workspace, leaveRequests }
          const swap: ShiftSwap = {
            id: newId('swap'),
            leaveId: id,
            person: current.person,
            team: current.team,
            start: current.start,
            end: current.end,
            startTime: '09:00',
            endTime: '17:00',
            note: current.note,
            requestType: 'cover',
            status: 'open',
            offers: [],
            createdAt: Date.now(),
            workspace: current.workspace ?? session.workspace,
          }
          return { ...workspace, leaveRequests, shiftSwaps: [swap, ...workspace.shiftSwaps] }
        })
        updateSlice((slice) => ({
          ...slice,
          ptoDecisions: { ...slice.ptoDecisions, [id]: decision },
        }))
      },
      archiveLeave: (leaveId) => {
        updateWorkspace((workspace, session) => {
          const current = workspace.leaveRequests.find((entry) => entry.id === leaveId)
          if (!current) return workspace
          const linked = workspace.events.filter((entry) => entry.leaveId === leaveId)
          return {
            ...workspace,
            leaveRequests: workspace.leaveRequests.filter((entry) => entry.id !== leaveId),
            events: workspace.events.filter((entry) => entry.leaveId !== leaveId),
            archivedLeave: [
              { ...current, archivedAt: Date.now(), archivedBy: session.displayName },
              ...workspace.archivedLeave,
            ],
            archivedEvents: [
              ...linked.map((entry) => ({ ...entry, archivedAt: Date.now(), archivedBy: session.displayName })),
              ...workspace.archivedEvents,
            ],
          }
        })
        setLastArchive({ kind: 'leave', id: leaveId })
        const archived = state.workspaceData.leaveRequests.find((entry) => entry.id === leaveId)
        if (archived) setToast({ message: `Archived '${archived.person} leave' · Undo`, undo: true })
      },
      restoreLeave: (leaveId) => {
        if (!allowed('canRestoreArchive')) return
        updateWorkspace((workspace) => {
          const current = workspace.archivedLeave.find((entry) => entry.id === leaveId)
          if (!current) return workspace
          const { archivedAt: _archivedAt, archivedBy: _archivedBy, ...live } = current
          const linked = workspace.archivedEvents.filter((entry) => entry.leaveId === leaveId)
          return {
            ...workspace,
            archivedLeave: workspace.archivedLeave.filter((entry) => entry.id !== leaveId),
            leaveRequests: [...workspace.leaveRequests, live],
            archivedEvents: workspace.archivedEvents.filter((entry) => entry.leaveId !== leaveId),
            events: [
              ...workspace.events,
              ...linked.map(({ archivedAt: _a, archivedBy: _b, ...event }) => event),
            ],
          }
        })
      },
      setCalendarDefaultPreset: (preset: CalendarPreset) => {
        if (!allowed('canCustomizeCalendar')) return
        updateWorkspace((workspace) => ({ ...workspace, calendarDefaultPreset: preset }))
      },
      postShift: (draft: ShiftPostDraft) => {
        const id = newId('swap')
        if (!liveSession) return id
        updateWorkspace((workspace, session) => {
          const swap: ShiftSwap = {
            id,
            person: draft.person.trim() || session.displayName,
            team: draft.team,
            start: draft.date,
            end: draft.date,
            startTime: draft.startTime,
            endTime: draft.endTime,
            note: draft.note.trim(),
            requestType: draft.requestType,
            status: 'open',
            offers: [],
            createdAt: Date.now(),
            workspace: session.workspace,
          }
          return { ...workspace, shiftSwaps: [swap, ...workspace.shiftSwaps] }
        })
        return id
      },
      offerToCover: (swapId) => {
        if (!liveSession) return
        const name = liveSession.displayName
        updateWorkspace((workspace) => {
          const swap = workspace.shiftSwaps.find((entry) => entry.id === swapId)
          if (!swap || swap.status === 'approved' || swap.status === 'denied') return workspace
          if (swap.requestType === 'swap') return workspace
          if (swap.person === name) return workspace
          if (swap.offers.some((offer) => offer.name === name && offer.status !== 'denied')) return workspace
          const shiftHours = hoursBetween(swap.startTime, swap.endTime)
          const projection = coverageProjection(name, shiftHours)
          return {
            ...workspace,
            shiftSwaps: workspace.shiftSwaps.map((entry) =>
              entry.id === swapId
                ? {
                    ...entry,
                    status: 'offered',
                    offers: [
                      ...entry.offers,
                      {
                        id: newId('offer'),
                        name,
                        kind: 'cover',
                        weeklyHours: projection.weeklyHours,
                        capHours: projection.capHours,
                        shiftHours: projection.shiftHours,
                        projectedHours: projection.projectedHours,
                        exceedsCap: projection.exceedsCap,
                        offeredAt: Date.now(),
                        status: 'pending',
                      },
                    ],
                  }
                : entry,
            ),
          }
        })
      },
      offerSwap: (swapId, draft: SwapOfferDraft) => {
        if (!liveSession) return
        const name = liveSession.displayName
        updateWorkspace((workspace) => {
          const swap = workspace.shiftSwaps.find((entry) => entry.id === swapId)
          if (!swap || swap.status === 'approved' || swap.status === 'denied') return workspace
          if (swap.requestType === 'cover') return workspace
          if (swap.person === name) return workspace
          if (swap.offers.some((offer) => offer.name === name && offer.status !== 'denied')) return workspace
          const postedHours = hoursBetween(swap.startTime, swap.endTime)
          const returnHours = hoursBetween(draft.returnStartTime, draft.returnEndTime)
          const projection = swapProjection(name, swap.person, postedHours, returnHours)
          return {
            ...workspace,
            shiftSwaps: workspace.shiftSwaps.map((entry) =>
              entry.id === swapId
                ? {
                    ...entry,
                    status: 'pending-poster',
                    offers: [
                      ...entry.offers,
                      {
                        id: newId('offer'),
                        name,
                        kind: 'swap',
                        weeklyHours: projection.weeklyHours,
                        capHours: projection.capHours,
                        shiftHours: projection.shiftHours,
                        projectedHours: projection.projectedHours,
                        exceedsCap: projection.exceedsCap,
                        returnDate: draft.returnDate,
                        returnStartTime: draft.returnStartTime,
                        returnEndTime: draft.returnEndTime,
                        returnNote: draft.returnNote.trim(),
                        posterWeeklyHours: projection.posterWeeklyHours,
                        posterCapHours: projection.posterCapHours,
                        posterProjectedHours: projection.posterProjectedHours,
                        posterExceedsCap: projection.posterExceedsCap,
                        offeredAt: Date.now(),
                        status: 'pending-poster',
                      },
                    ],
                  }
                : entry,
            ),
          }
        })
      },
      respondToSwapOffer: (swapId, offerId, decision) => {
        if (!liveSession) return
        updateWorkspace((workspace, session) => {
          const swap = workspace.shiftSwaps.find((entry) => entry.id === swapId)
          const offer = swap?.offers.find((entry) => entry.id === offerId)
          if (!swap || !offer || offer.status !== 'pending-poster') return workspace
          if (swap.person !== session.displayName) return workspace
          const offers = swap.offers.map((entry) =>
            entry.id === offerId
              ? { ...entry, status: decision === 'accepted' ? ('pending' as const) : ('denied' as const) }
              : entry,
          )
          const stillPoster = offers.some((entry) => entry.status === 'pending-poster')
          const stillPending = offers.some((entry) => entry.status === 'pending')
          return {
            ...workspace,
            shiftSwaps: workspace.shiftSwaps.map((entry) =>
              entry.id === swapId
                ? {
                    ...entry,
                    offers,
                    status: stillPoster ? 'pending-poster' : stillPending ? 'offered' : 'open',
                  }
                : entry,
            ),
          }
        })
      },
      decideSwap: (swapId, offerId, decision, note) => {
        if (!allowed('canApproveSwap')) return
        const swap = state.workspaceData.shiftSwaps.find((entry) => entry.id === swapId)
        const offer = swap?.offers.find((entry) => entry.id === offerId)
        if (!swap || !offer || offer.status !== 'pending') return
        const overtime = offer.exceedsCap || Boolean(offer.kind === 'swap' && offer.posterExceedsCap)
        if (decision === 'approved' && overtime && !note.trim()) return
        const demoOverride =
          isDemoOverride(role, 'canApproveSwap', demoOpen, liveSession?.displayName, offer.name) ||
          isDemoOverride(role, 'canApproveSwap', demoOpen, liveSession?.displayName, swap.person)
        updateWorkspace((workspace, session) => {
          const current = workspace.shiftSwaps.find((entry) => entry.id === swapId)
          if (!current) return workspace
          if (decision === 'denied') {
            const offers = current.offers.map((entry) =>
              entry.id === offerId ? { ...entry, status: 'denied' as const } : entry,
            )
            const stillPending = offers.some((entry) => entry.status === 'pending')
            const stillPoster = offers.some((entry) => entry.status === 'pending-poster')
            return {
              ...workspace,
              shiftSwaps: workspace.shiftSwaps.map((entry) =>
                entry.id === swapId
                  ? {
                      ...entry,
                      offers,
                      status: stillPoster ? 'pending-poster' : stillPending ? 'offered' : 'open',
                      decidedAt: Date.now(),
                      decidedBy: session.displayName,
                      decisionNote: note,
                      demoOverride,
                    }
                  : entry,
              ),
            }
          }
          const coverEvent: SisEvent = {
            id: newId('evt'),
            title:
              offer.kind === 'swap'
                ? `Swap · ${offer.name} covering ${current.person}`
                : `Cover · ${offer.name} for ${current.person}`,
            date: current.start,
            startTime: current.startTime,
            endTime: current.endTime,
            priority: 'P2',
            category: 'Meeting',
            entryType: 'Event',
            scope: current.team,
            visibility: 'Shared Now',
            owner: offer.name,
            workspace: current.workspace,
            swapId: current.id,
          }
          const returnEvent: SisEvent | null =
            offer.kind === 'swap' && offer.returnDate
              ? {
                  id: newId('evt'),
                  title: `Swap · ${current.person} covering ${offer.name}`,
                  date: offer.returnDate,
                  startTime: offer.returnStartTime ?? '09:00',
                  endTime: offer.returnEndTime ?? '17:00',
                  priority: 'P2',
                  category: 'Meeting',
                  entryType: 'Event',
                  scope: current.team,
                  visibility: 'Shared Now',
                  owner: current.person,
                  workspace: current.workspace,
                  swapId: current.id,
                }
              : null
          return {
            ...workspace,
            events: returnEvent ? [coverEvent, returnEvent, ...workspace.events] : [coverEvent, ...workspace.events],
            shiftSwaps: workspace.shiftSwaps.map((entry) =>
              entry.id === swapId
                ? {
                    ...entry,
                    status: 'approved',
                    offers: entry.offers.map((item) =>
                      item.id === offerId ? { ...item, status: 'approved' as const } : { ...item, status: 'denied' as const },
                    ),
                    decidedAt: Date.now(),
                    decidedBy: session.displayName,
                    decisionNote: note,
                    demoOverride,
                  }
                : entry,
            ),
            leaveRequests: workspace.leaveRequests.map((entry) =>
              current.leaveId && entry.id === current.leaveId
                ? {
                    ...entry,
                    status: 'approved',
                    decidedAt: Date.now(),
                    decidedBy: session.displayName,
                    decisionNote: note || entry.decisionNote,
                    demoOverride,
                  }
                : entry,
            ),
          }
        })
        if (decision === 'approved' && swap.leaveId) {
          updateSlice((slice) => ({
            ...slice,
            ptoDecisions: { ...slice.ptoDecisions, [swap.leaveId as string]: 'approved' },
          }))
        }
      },
      addTask: (draft: TaskDraft) => {
        const id = newId('task')
        if (!liveSession) return id
        updateWorkspace((workspace, session) => {
          const nowStamp = Date.now()
          const task: LiveTask = {
            id,
            title: draft.title.trim(),
            description: draft.description.trim(),
            priority: draft.priority,
            category: draft.category,
            status: draft.status,
            blockedReason: draft.status === 'blocked' ? draft.blockedReason?.trim() : undefined,
            assignees: draft.assignees.length ? draft.assignees : [session.displayName],
            reportingManager: draft.reportingManager,
            team: draft.team,
            dueDate: draft.ongoing ? '' : draft.dueDate,
            startDate: draft.startDate || undefined,
            ongoing: draft.ongoing,
            updateDueDate: draft.updateDueDate || undefined,
            updateDueTime: draft.updateDueDate ? draft.updateDueTime || '16:00' : undefined,
            notes: [],
            knowledgeIds: draft.knowledgeIds ?? [],
            history: [
              {
                version: 1,
                author: session.displayName,
                at: nowStamp,
                summary: 'Created task',
                changes: [{ field: 'title', from: '—', to: draft.title.trim() }],
              },
            ],
            createdAt: nowStamp,
            updatedAt: nowStamp,
            createdBy: session.displayName,
            workspace: session.workspace,
          }
          return { ...workspace, tasks: [task, ...workspace.tasks] }
        })
        return id
      },
      updateTask: (taskId, draft: TaskDraft) => {
        if (!liveSession) return
        updateWorkspace((workspace, session) => ({
          ...workspace,
          tasks: workspace.tasks.map((task) => {
            if (task.id !== taskId) return task
            const changes = [
              task.title !== draft.title.trim() ? { field: 'title', from: task.title, to: draft.title.trim() } : null,
              task.description !== draft.description.trim()
                ? { field: 'description', from: task.description || '—', to: draft.description.trim() || '—' }
                : null,
              task.priority !== draft.priority ? { field: 'priority', from: task.priority, to: draft.priority } : null,
              task.assignees.join(', ') !== draft.assignees.join(', ')
                ? { field: 'assignees', from: task.assignees.join(', '), to: draft.assignees.join(', ') }
                : null,
              task.status !== draft.status ? { field: 'status', from: task.status, to: draft.status } : null,
              (task.blockedReason ?? '') !== (draft.blockedReason ?? '')
                ? { field: 'blocked reason', from: task.blockedReason || '—', to: draft.blockedReason || '—' }
                : null,
              task.reportingManager !== draft.reportingManager
                ? { field: 'reporting manager', from: task.reportingManager, to: draft.reportingManager }
                : null,
              task.team !== draft.team ? { field: 'team', from: task.team, to: draft.team } : null,
              task.dueDate !== draft.dueDate ? { field: 'deadline', from: task.dueDate || '—', to: draft.dueDate || '—' } : null,
              (task.startDate ?? '') !== draft.startDate
                ? { field: 'start date', from: task.startDate || '—', to: draft.startDate || '—' }
                : null,
              Boolean(task.ongoing) !== draft.ongoing
                ? { field: 'ongoing', from: task.ongoing ? 'Ongoing' : 'Deadline', to: draft.ongoing ? 'Ongoing' : 'Deadline' }
                : null,
              (task.updateDueDate ?? '') !== draft.updateDueDate || (task.updateDueTime ?? '') !== draft.updateDueTime
                ? {
                    field: 'update due',
                    from: `${task.updateDueDate || '—'} ${task.updateDueTime || ''}`.trim(),
                    to: `${draft.updateDueDate || '—'} ${draft.updateDueTime || ''}`.trim(),
                  }
                : null,
              task.category !== draft.category ? { field: 'category', from: task.category, to: draft.category } : null,
              (task.knowledgeIds ?? []).join(', ') !== (draft.knowledgeIds ?? []).join(', ')
                ? {
                    field: 'knowledge pages',
                    from: (task.knowledgeIds ?? []).join(', ') || '—',
                    to: (draft.knowledgeIds ?? []).join(', ') || '—',
                  }
                : null,
            ].filter((entry): entry is TaskRevision['changes'][number] => Boolean(entry))
            if (!changes.length) return task
            const version = (task.history.at(-1)?.version ?? 0) + 1
            return {
              ...task,
              ...draft,
              title: draft.title.trim(),
              description: draft.description.trim(),
              blockedReason: draft.status === 'blocked' ? draft.blockedReason?.trim() : undefined,
              assignees: draft.assignees.length ? draft.assignees : task.assignees,
              dueDate: draft.ongoing ? '' : draft.dueDate,
              startDate: draft.startDate || undefined,
              ongoing: draft.ongoing,
              updateDueDate: draft.updateDueDate || undefined,
              updateDueTime: draft.updateDueDate ? draft.updateDueTime || '16:00' : undefined,
              knowledgeIds: draft.knowledgeIds ?? [],
              updatedAt: Date.now(),
              history: [
                ...task.history,
                {
                  version,
                  author: session.displayName,
                  at: Date.now(),
                  summary: changes.map((entry) => `${entry.field}: ${entry.from} → ${entry.to}`).join('; '),
                  changes,
                },
              ],
            }
          }),
        }))
      },
      moveTask: (taskId, status: TaskStatus, blockedReason) => {
        if (!liveSession) return
        updateWorkspace((workspace, session) => ({
          ...workspace,
          tasks: workspace.tasks.map((task) => {
            if (task.id !== taskId) return task
            const nextReason = status === 'blocked' ? blockedReason?.trim() || task.blockedReason : undefined
            if (task.status === status && (task.blockedReason ?? '') === (nextReason ?? '')) return task
            const changes = [
              task.status !== status ? { field: 'status', from: task.status, to: status } : null,
              (task.blockedReason ?? '') !== (nextReason ?? '')
                ? { field: 'blocked reason', from: task.blockedReason || '—', to: nextReason || '—' }
                : null,
            ].filter((entry): entry is TaskRevision['changes'][number] => Boolean(entry))
            const version = (task.history.at(-1)?.version ?? 0) + 1
            return {
              ...task,
              status,
              blockedReason: nextReason,
              updatedAt: Date.now(),
              history: [
                ...task.history,
                {
                  version,
                  author: session.displayName,
                  at: Date.now(),
                  summary: changes.map((entry) => `${entry.field}: ${entry.from} → ${entry.to}`).join('; '),
                  changes,
                },
              ],
            }
          }),
        }))
      },
      addTaskNote: (taskId, body) => {
        if (!liveSession || !body.trim()) return
        setState((current) => {
          if (!current.session) return current
          const family = current.session.workspace === 'family'
          const roster = rosterNames({
            storageMode: current.storageMode,
            clearedAt: current.workspaceData.clearedAt,
            family,
            members,
            session: current.session,
            persona: personaFromSession(current.session),
            peopleProfiles: current.workspaceData.peopleProfiles ?? [],
          })
          const note = makeNote(body, current.session.displayName, family, roster)
          const task = current.workspaceData.tasks.find((entry) => entry.id === taskId)
          if (!task) return current
          return {
            ...current,
            workspaceData: {
              ...current.workspaceData,
              tasks: current.workspaceData.tasks.map((entry) =>
                entry.id === taskId ? { ...entry, updatedAt: Date.now(), notes: [...entry.notes, note] } : entry,
              ),
              notifications: [
                ...activityAlerts(task.assignees, note.author, `${note.author} added a note on '${task.title}'`, note.body, 'task', taskId),
                ...mentionAlerts(note, 'task', taskId, task.title),
                ...(current.workspaceData.notifications ?? []),
              ],
            },
          }
        })
      },
      addWorkNote: (kind, id, body) => {
        if (!liveSession || !body.trim()) return
        setState((current) => {
          if (!current.session) return current
          const family = current.session.workspace === 'family'
          const roster = rosterNames({
            storageMode: current.storageMode,
            clearedAt: current.workspaceData.clearedAt,
            family,
            members,
            session: current.session,
            persona: personaFromSession(current.session),
            peopleProfiles: current.workspaceData.peopleProfiles ?? [],
          })
          const note = makeNote(body, current.session.displayName, family, roster)
          if (kind === 'task') {
            const task = current.workspaceData.tasks.find((entry) => entry.id === id)
            if (!task) return current
            return {
              ...current,
              workspaceData: {
                ...current.workspaceData,
                tasks: current.workspaceData.tasks.map((entry) =>
                  entry.id === id ? { ...entry, updatedAt: Date.now(), notes: [...entry.notes, note] } : entry,
                ),
                notifications: [
                  ...activityAlerts(task.assignees, note.author, `${note.author} added a note on '${task.title}'`, note.body, 'task', id),
                  ...mentionAlerts(note, 'task', id, task.title),
                  ...(current.workspaceData.notifications ?? []),
                ],
              },
            }
          }
          if (kind === 'overflow') {
            const task = current.workspaceData.overflowTasks.find((entry) => entry.id === id)
            if (!task) return current
            return {
              ...current,
              workspaceData: {
                ...current.workspaceData,
                overflowTasks: current.workspaceData.overflowTasks.map((entry) =>
                  entry.id === id ? { ...entry, notes: [...(entry.notes ?? []), note] } : entry,
                ),
                notifications: [
                  ...activityAlerts(
                    overflowRecipients(task),
                    note.author,
                    `${note.author} added a note on '${task.title}'`,
                    note.body,
                    'overflow',
                    id,
                  ),
                  ...mentionAlerts(note, 'overflow', id, task.title),
                  ...(current.workspaceData.notifications ?? []),
                ],
              },
            }
          }
          const ticket = current.workspaceData.helpTickets.find((entry) => entry.id === id)
          if (!ticket) return current
          return {
            ...current,
            workspaceData: {
              ...current.workspaceData,
              helpTickets: current.workspaceData.helpTickets.map((entry) =>
                entry.id === id
                  ? {
                      ...entry,
                      notes: [...(entry.notes ?? []), note],
                      helpUpdatedAt: note.author === entry.from ? entry.helpUpdatedAt : Date.now(),
                    }
                  : entry,
              ),
              notifications: [
                ...activityAlerts(
                  helpRecipients(ticket),
                  note.author,
                  `${note.author} added a note to help on '${ticket.title}'`,
                  note.body,
                  'help',
                  id,
                ),
                ...mentionAlerts(note, 'help', id, ticket.title),
                ...(current.workspaceData.notifications ?? []),
              ],
            },
          }
        })
      },
      archiveTask: (taskId) => {
        updateWorkspace((workspace, session) => {
          const current = workspace.tasks.find((entry) => entry.id === taskId)
          if (!current) return workspace
          return {
            ...workspace,
            tasks: workspace.tasks.filter((entry) => entry.id !== taskId),
            archivedTasks: [
              { ...current, archivedAt: Date.now(), archivedBy: session.displayName, owner: current.assignees[0], note: current.description },
              ...workspace.archivedTasks,
            ],
          }
        })
        setLastArchive({ kind: 'task', id: taskId })
        const archived = state.workspaceData.tasks.find((entry) => entry.id === taskId)
        if (archived) setToast({ message: `Archived '${archived.title}' · Undo`, undo: true })
      },
      restoreTask: (taskId) => {
        if (!allowed('canRestoreArchive')) return
        updateWorkspace((workspace) => {
          const current = workspace.archivedTasks.find((entry) => entry.id === taskId)
          if (!current) return workspace
          const { archivedAt: _archivedAt, archivedBy: _archivedBy, note: _note, owner: _owner, ...live } = current
          return {
            ...workspace,
            archivedTasks: workspace.archivedTasks.filter((entry) => entry.id !== taskId),
            tasks: [live, ...workspace.tasks],
          }
        })
      },
      stageChecklistEdit: (checklistId, itemId, draft) => {
        updateSlice((slice) => {
          const current = slice.checklistDrafts[checklistId] ?? emptyDraft()
          return {
            ...slice,
            checklistDrafts: {
              ...slice.checklistDrafts,
              [checklistId]: { ...current, edits: { ...current.edits, [itemId]: draft } },
            },
          }
        })
      },
      stageChecklistMove: (checklistId, itemId, direction) => {
        const list = state.workspaceData.checklists.find(
          (entry) => entry.id === checklistId && entry.workspace === (liveSession?.workspace ?? 'team'),
        )
        if (!list) return
        updateSlice((slice) => {
          const current = slice.checklistDrafts[checklistId] ?? emptyDraft()
          const order = current.order?.length ? [...current.order] : list.items.map((item) => item.id)
          const index = order.indexOf(itemId)
          const nextIndex = index + direction
          if (index < 0 || nextIndex < 0 || nextIndex >= order.length) return slice
          const [moved] = order.splice(index, 1)
          if (!moved) return slice
          order.splice(nextIndex, 0, moved)
          return {
            ...slice,
            checklistDrafts: { ...slice.checklistDrafts, [checklistId]: { ...current, order } },
          }
        })
      },
      stageChecklistRemove: (checklistId, itemId) => {
        updateSlice((slice) => {
          const current = slice.checklistDrafts[checklistId] ?? emptyDraft()
          if (current.pendingRemoval.includes(itemId)) return slice
          return {
            ...slice,
            checklistDrafts: {
              ...slice.checklistDrafts,
              [checklistId]: { ...current, pendingRemoval: [...current.pendingRemoval, itemId] },
            },
          }
        })
      },
      restoreStagedChecklistItem: (checklistId, itemId) => {
        updateSlice((slice) => {
          const current = slice.checklistDrafts[checklistId] ?? emptyDraft()
          return {
            ...slice,
            checklistDrafts: {
              ...slice.checklistDrafts,
              [checklistId]: { ...current, pendingRemoval: current.pendingRemoval.filter((id) => id !== itemId) },
            },
          }
        })
      },
      discardChecklistDraft: (checklistId) => {
        updateSlice((slice) => {
          const next = { ...slice.checklistDrafts }
          delete next[checklistId]
          return { ...slice, checklistDrafts: next }
        })
      },
      saveChecklistDraft: (checklistId) => {
        const draft = liveSlice.checklistDrafts[checklistId]
        if (!draftIsDirty(draft)) return
        updateWorkspace((workspace, session) => {
          const list = workspace.checklists.find((entry) => entry.id === checklistId && entry.workspace === session.workspace)
          if (!list || !draft) return workspace
          let items = list.items.map((item) => {
            const edit = draft.edits[item.id]
            return edit ? { ...item, title: edit.title, priority: edit.priority, category: edit.category } : item
          })
          if (draft.order?.length) {
            const byId = new Map(items.map((item) => [item.id, item]))
            items = [
              ...draft.order.map((id) => byId.get(id)).filter((item): item is NonNullable<typeof item> => Boolean(item)),
              ...items.filter((item) => !draft.order?.includes(item.id)),
            ]
          }
          const removed = items.filter((item) => draft.pendingRemoval.includes(item.id))
          items = items.filter((item) => !draft.pendingRemoval.includes(item.id))
          return {
            ...workspace,
            checklists: workspace.checklists.map((entry) =>
              entry.id === checklistId && entry.workspace === session.workspace ? { ...entry, items } : entry,
            ),
            archivedChecklistItems: [
              ...removed.map((item) => ({
                id: newId('aci'),
                checklistId,
                checklistName: list.name,
                item,
                archivedAt: Date.now(),
                archivedBy: session.displayName,
                reason: 'removed' as const,
                workspace: list.workspace,
              })),
              ...workspace.archivedChecklistItems,
            ],
          }
        })
        updateSlice((slice) => {
          const next = { ...slice.checklistDrafts }
          delete next[checklistId]
          return { ...slice, checklistDrafts: next }
        })
      },
      restoreChecklistItem: (archiveId) => {
        updateWorkspace((workspace, session) => {
          const current = workspace.archivedChecklistItems.find((entry) => entry.id === archiveId)
          if (!current) return workspace
          if (!allowed('canRestoreArchive') && current.archivedBy !== session.displayName) return workspace
          const list = workspace.checklists.find(
            (entry) => entry.id === current.checklistId && entry.workspace === current.workspace,
          )
          if (!list) return workspace
          return {
            ...workspace,
            archivedChecklistItems: workspace.archivedChecklistItems.filter((entry) => entry.id !== archiveId),
            checklists: workspace.checklists.map((entry) =>
              entry.id === current.checklistId && entry.workspace === current.workspace
                ? { ...entry, items: [...entry.items, current.item] }
                : entry,
            ),
          }
        })
      },
      rolloverChecklistItem: (item, date, reason) => {
        if (!liveSession) return
        const author = liveSession.displayName
        if (!item.origin || item.origin === 'personal') {
          updateWorkspace((workspace) => ({
            ...workspace,
            checklists: workspace.checklists.map((list) => ({
              ...list,
              items: list.items.map((entry) =>
                entry.id === item.id
                  ? {
                      ...entry,
                      dueDate: date,
                      dueLabel: date,
                      rolledDays: (entry.rolledDays ?? 0) + 1,
                      rolloverReason: reason || entry.rolloverReason,
                    }
                  : entry,
              ),
            })),
          }))
          return
        }
        if (item.origin === 'active-work' && item.sourceId) {
          updateWorkspace((workspace) => ({
            ...workspace,
            tasks: workspace.tasks.map((task) =>
              task.id === item.sourceId
                ? appendTaskHistory(
                    { ...task, dueDate: date },
                    author,
                    `Rolled over to ${date}${reason ? ` · ${reason}` : ''}`,
                    [
                      { field: 'due date', from: task.dueDate, to: date },
                      ...(reason ? [{ field: 'rollover reason', from: '—', to: reason }] : []),
                    ],
                  )
                : task,
            ),
          }))
          return
        }
        if (item.origin === 'overflow' && item.sourceId) {
          updateWorkspace((workspace) => ({
            ...workspace,
            overflowTasks: workspace.overflowTasks.map((task) =>
              task.id === item.sourceId
                ? {
                    ...task,
                    dueDate: date,
                    rolledDays: (task.rolledDays ?? 0) + 1,
                    history: [
                      ...(task.history ?? []),
                      {
                        at: Date.now(),
                        author,
                        summary: `Rolled over to ${date}${reason ? ` · ${reason}` : ''}`,
                      },
                    ],
                  }
                : task,
            ),
          }))
          return
        }
        if (item.origin === 'help' && item.sourceId) {
          updateWorkspace((workspace) => ({
            ...workspace,
            helpTickets: workspace.helpTickets.map((ticket) =>
              ticket.id === item.sourceId
                ? {
                    ...ticket,
                    dueDate: date,
                    rolledDays: (ticket.rolledDays ?? 0) + 1,
                    history: [
                      ...(ticket.history ?? []),
                      {
                        at: Date.now(),
                        author,
                        summary: `Rolled over to ${date}${reason ? ` · ${reason}` : ''}`,
                      },
                    ],
                  }
                : ticket,
            ),
          }))
        }
      },
      wrapUpDay: () => {
        if (!liveSession) return
        const today = isoDate(new Date(now))
        const tomorrow = isoDate(addDays(new Date(now), 1))
        const viewer = liveSession.displayName
        updateWorkspace((workspace, session) => {
          const todayList = workspace.checklists.find((entry) => entry.id === 'today' && entry.workspace === session.workspace)
          if (!todayList) return workspace
          const doneIds = new Set(
            todayList.items.filter((item) => liveSlice.checklistDone[item.id]).map((item) => item.id),
          )
          const dueToday = (item: ChecklistItem) => !item.dueDate || item.dueDate <= today
          const completed = todayList.items.filter(
            (item) => doneIds.has(item.id) && (!item.origin || item.origin === 'personal') && dueToday(item),
          )
          const remaining = todayList.items
            .filter((item) => !(doneIds.has(item.id) && (!item.origin || item.origin === 'personal') && dueToday(item)))
            .map((item) =>
              !doneIds.has(item.id) && dueToday(item)
                ? {
                    ...item,
                    dueDate: tomorrow,
                    dueLabel: tomorrow,
                    rolledDays: (item.rolledDays ?? 0) + 1,
                  }
                : item,
            )
          const tasks = workspace.tasks.map((task) => {
            if (task.workspace !== session.workspace || !task.assignees.includes(viewer) || task.status === 'done') return task
            if (task.dueDate > today) return task
            return appendTaskHistory(
              { ...task, dueDate: tomorrow },
              viewer,
              `Rolled over to ${tomorrow} during Wrap Up Day`,
              [{ field: 'due date', from: task.dueDate, to: tomorrow }],
            )
          })
          return {
            ...workspace,
            tasks,
            overflowTasks: workspace.overflowTasks.map((task) =>
              task.claimedBy === viewer && task.status === 'claimed' && (!task.dueDate || task.dueDate <= today)
                ? {
                    ...task,
                    dueDate: tomorrow,
                    rolledDays: (task.rolledDays ?? 0) + 1,
                    history: [
                      ...(task.history ?? []),
                      { at: Date.now(), author: viewer, summary: `Rolled over to ${tomorrow} during Wrap Up Day` },
                    ],
                  }
                : task,
            ),
            helpTickets: workspace.helpTickets.map((ticket) =>
              ticket.assignee === viewer && ticket.status === 'picked' && (!ticket.dueDate || ticket.dueDate <= today)
                ? {
                    ...ticket,
                    dueDate: tomorrow,
                    rolledDays: (ticket.rolledDays ?? 0) + 1,
                    history: [
                      ...(ticket.history ?? []),
                      { at: Date.now(), author: viewer, summary: `Rolled over to ${tomorrow} during Wrap Up Day` },
                    ],
                  }
                : ticket,
            ),
            checklists: workspace.checklists.map((entry) =>
              entry.id === todayList.id && entry.workspace === todayList.workspace ? { ...entry, items: remaining } : entry,
            ),
            archivedChecklistItems: [
              ...completed.map((item) => ({
                id: newId('aci'),
                checklistId: todayList.id,
                checklistName: todayList.name,
                item,
                archivedAt: Date.now(),
                archivedBy: viewer,
                reason: 'completed' as const,
                workspace: todayList.workspace,
              })),
              ...workspace.archivedChecklistItems,
            ],
          }
        })
        setToast({ message: 'Day wrapped up. Unfinished items rolled to tomorrow.', undo: false })
      },
      completeSyncedItem: (item) => {
        if (item.origin === 'reminder' && item.sourceId) {
          const date = item.dueDate ?? isoDate(new Date())
          updateWorkspace((workspace, session) => {
            const id = `${item.sourceId}:${date}:${session.displayName}`
            const existing = (workspace.reminderCheckoffs ?? []).some((entry) => entry.id === id)
            return {
              ...workspace,
              reminderCheckoffs: existing
                ? (workspace.reminderCheckoffs ?? []).filter((entry) => entry.id !== id)
                : [...(workspace.reminderCheckoffs ?? []), { id, patternId: item.sourceId!, date, owner: session.displayName, doneAt: Date.now() }],
            }
          })
          return
        }
        if (!item.sourceId) return
        if (item.origin === 'active-work') {
          updateWorkspace((workspace, session) => ({
            ...workspace,
            tasks: workspace.tasks.map((task) =>
              task.id === item.sourceId
                ? appendTaskHistory({ ...task, status: 'done', blockedReason: undefined }, session.displayName, 'Checked off from Today', [
                    { field: 'status', from: task.status, to: 'done' },
                  ])
                : task,
            ),
          }))
          return
        }
        if (item.origin === 'overflow') {
          updateWorkspace((workspace, session) => {
            const task = workspace.overflowTasks.find((entry) => entry.id === item.sourceId)
            if (!task || task.status === 'done') return workspace
            const award = OVERFLOW_BASE_POINTS + task.bounty
            const ledger = ledgerFor(workspace, session.displayName, Date.now())
            return {
              ...workspace,
              overflowTasks: workspace.overflowTasks.map((entry) =>
                entry.id === task.id ? { ...entry, status: 'done', completedAt: Date.now() } : entry,
              ),
              pointLedgers: writeLedger(workspace, { ...ledger, earned: ledger.earned + award }),
            }
          })
          const overflow = state.workspaceData.overflowTasks.find((entry) => entry.id === item.sourceId)
          const award = OVERFLOW_BASE_POINTS + (overflow?.bounty ?? 0)
          setToast({ message: `Overflow task completed. +${award} points.`, undo: false })
        }
      },
      createKnowledgePage: (draft) => {
        const id = newId('know')
        if (!liveSession) return id
        updateWorkspace((workspace, session) => {
          const stamp = Date.now()
          const blocks = normalizeBlocks({ title: draft.title, body: draft.body, blocks: draft.blocks })
          const body = blocksToBody(blocks) || draft.body.trim()
          const page = {
            id,
            title: draft.title.trim(),
            summary: draft.summary.trim(),
            body,
            category: draft.category,
            keywords: draft.keywords ?? [],
            blocks,
            author: session.displayName,
            createdAt: stamp,
            updatedAt: stamp,
            updatedBy: session.displayName,
            version: 1,
            versions: [
              {
                version: 1,
                title: draft.title.trim(),
                summary: draft.summary.trim(),
                body,
                category: draft.category,
                keywords: draft.keywords ?? [],
                blocks,
                author: session.displayName,
                at: stamp,
                note: draft.note.trim() || 'Created page',
              },
            ],
            reviewedVersion: 1,
            workspace: session.workspace,
          }
          const helpTicketId = knowledgeSession?.helpTicketId
          return {
            ...workspace,
            knowledgePages: [page, ...workspace.knowledgePages],
            helpTickets: helpTicketId
              ? workspace.helpTickets.map((ticket) =>
                  ticket.id === helpTicketId
                    ? { ...ticket, knowledgeIds: ticket.knowledgeIds.includes(id) ? ticket.knowledgeIds : [...ticket.knowledgeIds, id] }
                    : ticket,
                )
              : workspace.helpTickets,
          }
        })
        return id
      },
      updateKnowledgePage: (pageId, draft) => {
        if (!liveSession) return
        updateWorkspace((workspace, session) => ({
          ...workspace,
          knowledgePages: workspace.knowledgePages.map((page) => {
            if (page.id !== pageId) return page
            const version = page.version + 1
            const stamp = Date.now()
            const blocks = normalizeBlocks({ title: draft.title, body: draft.body, blocks: draft.blocks })
            const body = blocksToBody(blocks) || draft.body.trim()
            const next = {
              ...page,
              title: draft.title.trim() || page.title,
              summary: draft.summary.trim(),
              body,
              category: draft.category,
              keywords: draft.keywords ?? [],
              blocks,
              updatedAt: stamp,
              updatedBy: session.displayName,
              version,
              reviewedVersion: session.displayName === page.author ? version : page.reviewedVersion,
            }
            return {
              ...next,
              versions: [
                ...page.versions,
                {
                  version,
                  title: next.title,
                  summary: next.summary,
                  body: next.body,
                  category: next.category,
                  keywords: next.keywords,
                  blocks: next.blocks,
                  author: session.displayName,
                  at: stamp,
                  note: draft.note.trim() || 'Updated page',
                },
              ],
            }
          }),
        }))
      },
      rollbackKnowledgePage: (pageId, version) => {
        const page = state.workspaceData.knowledgePages.find((entry) => entry.id === pageId)
        const snapshot = page?.versions.find((entry) => entry.version === version)
        if (!page || !snapshot) return
        updateWorkspace((workspace, session) => ({
          ...workspace,
          knowledgePages: workspace.knowledgePages.map((entry) => {
            if (entry.id !== pageId) return entry
            const nextVersion = entry.version + 1
            const stamp = Date.now()
            return {
              ...entry,
              title: snapshot.title,
              summary: snapshot.summary,
              body: snapshot.body,
              category: snapshot.category,
              keywords: snapshot.keywords ?? entry.keywords,
              blocks: snapshot.blocks ?? entry.blocks,
              updatedAt: stamp,
              updatedBy: session.displayName,
              version: nextVersion,
              reviewedVersion: session.displayName === entry.author ? nextVersion : entry.reviewedVersion,
              versions: [
                ...entry.versions,
                {
                  version: nextVersion,
                  title: snapshot.title,
                  summary: snapshot.summary,
                  body: snapshot.body,
                  category: snapshot.category,
                  keywords: snapshot.keywords ?? entry.keywords,
                  blocks: snapshot.blocks ?? entry.blocks,
                  author: session.displayName,
                  at: stamp,
                  note: `Rolled back to v${version}`,
                },
              ],
            }
          }),
        }))
      },
      markKnowledgeReviewed: (pageId) => {
        updateWorkspace((workspace) => ({
          ...workspace,
          knowledgePages: workspace.knowledgePages.map((page) =>
            page.id === pageId ? { ...page, reviewedVersion: page.version } : page,
          ),
        }))
      },
      archiveKnowledgePage: (pageId) => {
        if (!liveSession || !allowed('canArchiveKnowledge')) return
        const page = state.workspaceData.knowledgePages.find((entry) => entry.id === pageId)
        if (!page) return
        updateWorkspace((workspace, session) => ({
          ...workspace,
          knowledgePages: workspace.knowledgePages.filter((entry) => entry.id !== pageId),
          archivedKnowledgePages: [
            { ...page, archivedAt: Date.now(), archivedBy: session.displayName },
            ...(workspace.archivedKnowledgePages ?? []).filter((entry) => entry.id !== pageId),
          ],
        }))
        setToast({ message: `Archived '${page.title}'. Find it in Archive → Knowledge.`, undo: false })
      },
      restoreKnowledgePage: (pageId) => {
        if (!allowed('canRestoreArchive')) return
        updateWorkspace((workspace) => {
          const archived = (workspace.archivedKnowledgePages ?? []).find((entry) => entry.id === pageId)
          if (!archived) return workspace
          const page = {
            id: archived.id,
            title: archived.title,
            summary: archived.summary,
            body: archived.body,
            category: archived.category,
            keywords: archived.keywords,
            blocks: archived.blocks,
            author: archived.author,
            createdAt: archived.createdAt,
            updatedAt: archived.updatedAt,
            updatedBy: archived.updatedBy,
            version: archived.version,
            versions: archived.versions,
            reviewedVersion: archived.reviewedVersion,
            workspace: archived.workspace,
          }
          return {
            ...workspace,
            archivedKnowledgePages: (workspace.archivedKnowledgePages ?? []).filter((entry) => entry.id !== pageId),
            knowledgePages: [page, ...workspace.knowledgePages.filter((entry) => entry.id !== pageId)],
          }
        })
      },
      postOverflowTask: (draft) => {
        const id = newId('ov')
        if (!liveSession) return id
        updateWorkspace((workspace, session) => {
          const ledger = ledgerFor(workspace, session.displayName, Date.now())
          const bounty = Math.max(0, Math.min(draft.bounty, giftRemaining(ledger, weekKey(Date.now()))))
          return {
            ...workspace,
            overflowTasks: [
              {
                id,
                title: draft.title.trim(),
                priority: draft.priority,
                category: draft.category,
                team: draft.team,
                knowledgeIds: draft.knowledgeIds,
                bounty,
                postedBy: session.displayName,
                status: 'open',
                createdAt: Date.now(),
                dueDate: draft.ongoing ? '' : draft.dueDate || isoDate(new Date()),
                startDate: draft.startDate || undefined,
                ongoing: draft.ongoing,
                updateDueDate: draft.updateDueDate || undefined,
                updateDueTime: draft.updateDueDate ? draft.updateDueTime || '16:00' : undefined,
                notes: [],
                workspace: session.workspace,
              },
              ...workspace.overflowTasks,
            ],
            pointLedgers: bounty
              ? writeLedger(workspace, { ...ledger, giftSpent: ledger.giftSpent + bounty })
              : workspace.pointLedgers,
          }
        })
        return id
      },
      claimOverflowTask: (taskId) => {
        if (!liveSession) return
        setState((current) => {
          if (!current.session) return current
          const task = current.workspaceData.overflowTasks.find((entry) => entry.id === taskId)
          if (!task || task.status !== 'open') return current
          const alert: AppNotification | null =
            task.postedBy !== current.session.displayName
              ? {
                  id: newId('ntf'),
                  recipient: task.postedBy,
                  category: 'overflow',
                  title: `Overflow claimed · ${task.title}`,
                  body: `${current.session.displayName} claimed this overflow task.`,
                  createdAt: Date.now(),
                  read: false,
                  tab: 'overflow',
                  workKind: 'overflow',
                  workId: task.id,
                }
              : null
          return {
            ...current,
            workspaceData: {
              ...current.workspaceData,
              overflowTasks: current.workspaceData.overflowTasks.map((entry) =>
                entry.id === taskId
                  ? {
                      ...entry,
                      status: 'claimed',
                      claimedBy: current.session?.displayName,
                      dueDate: entry.ongoing ? '' : (entry.dueDate ?? isoDate(new Date())),
                    }
                  : entry,
              ),
              notifications: alert
                ? [alert, ...(current.workspaceData.notifications ?? [])]
                : current.workspaceData.notifications,
            },
          }
        })
        setToast({ message: 'Claimed. Added to Today.', undo: false })
      },
      updateOverflowTask: (taskId, draft) => {
        if (!liveSession) return
        updateWorkspace((workspace) => ({
          ...workspace,
          overflowTasks: workspace.overflowTasks.map((task) =>
            task.id === taskId
              ? {
                  ...task,
                  title: draft.title?.trim() || task.title,
                  ...dateFields(draft),
                  dueDate: draft.ongoing ? '' : draft.dueDate,
                }
              : task,
          ),
        }))
      },
      postHelpTicket: (draft) => {
        const id = newId('help')
        if (!liveSession) return id
        updateWorkspace((workspace, session) => {
          const ledger = ledgerFor(workspace, session.displayName, Date.now())
          const bounty = Math.max(0, Math.min(draft.bounty, giftRemaining(ledger, weekKey(Date.now()))))
          return {
            ...workspace,
            helpTickets: [
              {
                id,
                title: draft.title.trim(),
                details: draft.details.trim(),
                priority: draft.priority,
                category: draft.category,
                from: session.displayName,
                status: 'open',
                replies: [],
                knowledgeIds: [],
                bounty,
                createdAt: Date.now(),
                dueDate: draft.ongoing ? '' : draft.dueDate || undefined,
                startDate: draft.startDate || undefined,
                ongoing: draft.ongoing,
                updateDueDate: draft.updateDueDate || undefined,
                updateDueTime: draft.updateDueDate ? draft.updateDueTime || '16:00' : undefined,
                notes: [],
                workspace: session.workspace,
              },
              ...workspace.helpTickets,
            ],
            pointLedgers: bounty
              ? writeLedger(workspace, { ...ledger, giftSpent: ledger.giftSpent + bounty })
              : workspace.pointLedgers,
          }
        })
        return id
      },
      replyHelpTicket: (ticketId, body, knowledgeId) => {
        if (!liveSession || (!body.trim() && !knowledgeId)) return
        updateWorkspace((workspace, session) => {
          const ticket = workspace.helpTickets.find((entry) => entry.id === ticketId)
          if (!ticket) return workspace
          const pageTitle = knowledgeId ? workspace.knowledgePages.find((page) => page.id === knowledgeId)?.title : undefined
          const actor = session.displayName
          const alerts = knowledgeId
            ? activityAlerts(
                helpRecipients(ticket),
                actor,
                `${actor} linked guide '${pageTitle ?? 'Knowledge page'}' on your Ask for Help ticket`,
                ticket.title,
                'help',
                ticketId,
              )
            : activityAlerts(
                helpRecipients(ticket),
                actor,
                `${actor} added a note to help on '${ticket.title}'`,
                body.trim(),
                'help',
                ticketId,
              )
          return {
            ...workspace,
            helpTickets: workspace.helpTickets.map((entry) =>
              entry.id === ticketId
                ? {
                    ...entry,
                    replies: [
                      ...entry.replies,
                      {
                        id: newId('reply'),
                        author: actor,
                        body: body.trim() || 'Suggested a Knowledge page.',
                        knowledgeId,
                        createdAt: Date.now(),
                      },
                    ],
                    knowledgeIds: knowledgeId && !entry.knowledgeIds.includes(knowledgeId) ? [...entry.knowledgeIds, knowledgeId] : entry.knowledgeIds,
                    helpUpdatedAt: actor === entry.from ? entry.helpUpdatedAt : Date.now(),
                  }
                : entry,
            ),
            notifications: [...alerts, ...(workspace.notifications ?? [])],
          }
        })
      },
      markHelpSeen: (ticketId) => {
        if (!liveSession) return
        updateWorkspace((workspace, session) => ({
          ...workspace,
          helpTickets: workspace.helpTickets.map((ticket) =>
            ticket.id === ticketId && ticket.from === session.displayName ? { ...ticket, helpSeenAt: Date.now() } : ticket,
          ),
        }))
      },
      delegateWork: (kind, id, names, note) => {
        if (!liveSession || !allowed('canDelegateWork')) return
        const teammates = [...new Set(names.map((name) => name.trim()).filter(Boolean))]
        if (!teammates.length) return
        updateWorkspace((workspace, session) => {
          const actor = session.displayName
          const stamp = Date.now()
          const noteBody = note.trim() || `Delegated to ${teammates.join(', ')}.`
          const delegationNote = {
            id: newId('note'),
            body: noteBody,
            author: actor,
            createdAt: stamp,
            mentions: [],
          }
          if (kind === 'task') {
            const task = workspace.tasks.find((entry) => entry.id === id)
            if (!task) return workspace
            const added = teammates.filter((name) => !task.assignees.includes(name))
            return {
              ...workspace,
              tasks: workspace.tasks.map((entry) =>
                entry.id === id
                  ? {
                      ...entry,
                      assignees: [...new Set([...entry.assignees, ...teammates])],
                      delegatedBy: actor,
                      delegatedNames: [...new Set([...(entry.delegatedNames ?? []), ...teammates])],
                      notes: [...entry.notes, delegationNote],
                      updatedAt: stamp,
                    }
                  : entry,
              ),
              notifications: [
                ...activityAlerts(
                  added.length ? added : teammates,
                  actor,
                  `${actor} delegated '${task.title}' to you`,
                  note.trim() || `${actor} added you to help on this task.`,
                  'task',
                  id,
                ),
                ...(workspace.notifications ?? []),
              ],
            }
          }
          if (kind === 'overflow') {
            const task = workspace.overflowTasks.find((entry) => entry.id === id)
            if (!task) return workspace
            return {
              ...workspace,
              overflowTasks: workspace.overflowTasks.map((entry) =>
                entry.id === id
                  ? {
                      ...entry,
                      helpers: [...new Set([...(entry.helpers ?? []), ...teammates])],
                      delegatedBy: actor,
                      delegatedNames: [...new Set([...(entry.delegatedNames ?? []), ...teammates])],
                      notes: [...(entry.notes ?? []), delegationNote],
                    }
                  : entry,
              ),
              notifications: [
                ...activityAlerts(
                  teammates,
                  actor,
                  `${actor} delegated '${task.title}' to you`,
                  note.trim() || `${actor} added you to help on this Overflow task.`,
                  'overflow',
                  id,
                ),
                ...(workspace.notifications ?? []),
              ],
            }
          }
          const ticket = workspace.helpTickets.find((entry) => entry.id === id)
          if (!ticket) return workspace
          return {
            ...workspace,
            helpTickets: workspace.helpTickets.map((entry) =>
              entry.id === id
                ? {
                    ...entry,
                    status: entry.status === 'open' ? 'picked' : entry.status,
                    assignee: entry.assignee ?? teammates[0],
                    helpers: [...new Set([...(entry.helpers ?? []), ...teammates])],
                    delegatedBy: actor,
                    delegatedNames: [...new Set([...(entry.delegatedNames ?? []), ...teammates])],
                    notes: [...(entry.notes ?? []), delegationNote],
                    helpUpdatedAt: actor === entry.from ? entry.helpUpdatedAt : stamp,
                  }
                : entry,
            ),
            notifications: [
              ...activityAlerts(
                teammates,
                actor,
                `${actor} delegated '${ticket.title}' to you`,
                note.trim() || `${actor} added you to help on this Ask for Help ticket.`,
                'help',
                id,
              ),
              ...(workspace.notifications ?? []),
            ],
          }
        })
      },
      updateHelpTicket: (ticketId, draft) => {
        if (!liveSession) return
        updateWorkspace((workspace) => ({
          ...workspace,
          helpTickets: workspace.helpTickets.map((ticket) =>
            ticket.id === ticketId
              ? {
                  ...ticket,
                  title: draft.title?.trim() || ticket.title,
                  details: draft.details?.trim() || ticket.details,
                  ...dateFields(draft),
                  dueDate: draft.ongoing ? '' : draft.dueDate,
                }
              : ticket,
          ),
        }))
      },
      pickupHelpTicket: (ticketId) => {
        if (!liveSession) return
        updateWorkspace((workspace, session) => ({
          ...workspace,
          helpTickets: workspace.helpTickets.map((ticket) =>
            ticket.id === ticketId && (ticket.status === 'open' || ticket.status === 'picked')
              ? { ...ticket, status: 'picked', assignee: session.displayName, dueDate: ticket.dueDate ?? isoDate(new Date()) }
              : ticket,
          ),
        }))
      },
      markHelpSolved: (ticketId) => {
        if (!liveSession) return
        updateWorkspace((workspace, session) => ({
          ...workspace,
          helpTickets: workspace.helpTickets.map((ticket) =>
            ticket.id === ticketId && ticket.status !== 'resolved' && ticket.status !== 'needs-docs'
              ? {
                  ...ticket,
                  status: 'needs-docs',
                  assignee: ticket.assignee ?? session.displayName,
                  solvedBy: session.displayName,
                  solvedAt: Date.now(),
                }
              : ticket,
          ),
        }))
        setToast({ message: 'Ticket moved to Needs Documentation.', undo: false })
      },
      resolveHelpTicket: (ticketId, knowledgeId, resolution) => {
        if (!liveSession || !knowledgeId) return
        const ticket = state.workspaceData.helpTickets.find((entry) => entry.id === ticketId)
        const award = HELP_BASE_POINTS + (ticket?.bounty ?? 0)
        updateWorkspace((workspace, session) => {
          const current = workspace.helpTickets.find((entry) => entry.id === ticketId)
          if (!current || current.status === 'resolved') return workspace
          const points = HELP_BASE_POINTS + (current.bounty ?? 0)
          const ledger = ledgerFor(workspace, current.solvedBy ?? session.displayName, Date.now())
          return {
            ...workspace,
            helpTickets: workspace.helpTickets.map((entry) =>
              entry.id === ticketId
                ? {
                    ...entry,
                    status: 'resolved',
                    knowledgeIds: entry.knowledgeIds.includes(knowledgeId) ? entry.knowledgeIds : [...entry.knowledgeIds, knowledgeId],
                  }
                : entry,
            ),
            resolvedHelp: [
              {
                id: current.id,
                title: current.title,
                from: current.from,
                resolvedBy: current.solvedBy ?? session.displayName,
                resolution: resolution.trim() || 'Linked a Knowledge page.',
                resolvedAt: Date.now(),
                workspace: current.workspace,
                knowledgeId,
                details: current.details,
              },
              ...workspace.resolvedHelp.filter((entry) => entry.id !== current.id),
            ],
            pointLedgers: writeLedger(workspace, { ...ledger, earned: ledger.earned + points }),
          }
        })
        setToast({ message: `Help ticket documented. +${award} points.`, undo: false })
      },
      addKnowledgeCategory: (name) => {
        if (!liveSession || !name.trim()) return
        updateWorkspace((workspace, session) => {
          const exists = workspace.knowledgeCategories.some(
            (entry) => entry.workspace === session.workspace && entry.name.toLowerCase() === name.trim().toLowerCase(),
          )
          if (exists) return workspace
          return {
            ...workspace,
            knowledgeCategories: [...workspace.knowledgeCategories, { name: name.trim(), workspace: session.workspace }],
          }
        })
      },
      attachKnowledgeToTask: (taskId, knowledgeId) => {
        if (!liveSession || !knowledgeId) return
        updateWorkspace((workspace, session) => {
          const task = workspace.tasks.find((entry) => entry.id === taskId)
          if (!task) return workspace
          const already = (task.knowledgeIds ?? []).includes(knowledgeId)
          const pageTitle = workspace.knowledgePages.find((page) => page.id === knowledgeId)?.title ?? 'Knowledge page'
          return {
            ...workspace,
            tasks: workspace.tasks.map((entry) =>
              entry.id === taskId
                ? { ...entry, knowledgeIds: already ? entry.knowledgeIds : [...(entry.knowledgeIds ?? []), knowledgeId] }
                : entry,
            ),
            notifications: already
              ? workspace.notifications
              : [
                  ...activityAlerts(
                    task.assignees,
                    session.displayName,
                    `${session.displayName} linked guide '${pageTitle}' on '${task.title}'`,
                    task.title,
                    'task',
                    taskId,
                  ),
                  ...(workspace.notifications ?? []),
                ],
          }
        })
        setToast({ message: 'Knowledge page attached to the task.', undo: false })
      },
      setKnowledgeLinks: (kind, id, knowledgeIds) => {
        if (!liveSession) return
        const next = [...new Set(knowledgeIds)]
        updateWorkspace((workspace, session) => {
          const actor = session.displayName
          const addedTitle = (previous: string[] | undefined) => {
            const added = next.find((pageId) => !(previous ?? []).includes(pageId))
            return added ? workspace.knowledgePages.find((page) => page.id === added)?.title ?? 'Knowledge page' : ''
          }
          if (kind === 'task') {
            const task = workspace.tasks.find((entry) => entry.id === id)
            const title = task ? addedTitle(task.knowledgeIds) : ''
            return {
              ...workspace,
              tasks: workspace.tasks.map((entry) => (entry.id === id ? { ...entry, knowledgeIds: next } : entry)),
              notifications:
                task && title
                  ? [
                      ...activityAlerts(
                        task.assignees,
                        actor,
                        `${actor} linked guide '${title}' on '${task.title}'`,
                        task.title,
                        'task',
                        id,
                      ),
                      ...(workspace.notifications ?? []),
                    ]
                  : workspace.notifications,
            }
          }
          if (kind === 'overflow') {
            const task = workspace.overflowTasks.find((entry) => entry.id === id)
            const title = task ? addedTitle(task.knowledgeIds) : ''
            return {
              ...workspace,
              overflowTasks: workspace.overflowTasks.map((entry) => (entry.id === id ? { ...entry, knowledgeIds: next } : entry)),
              notifications:
                task && title
                  ? [
                      ...activityAlerts(
                        overflowRecipients(task),
                        actor,
                        `${actor} linked guide '${title}' on '${task.title}'`,
                        task.title,
                        'overflow',
                        id,
                      ),
                      ...(workspace.notifications ?? []),
                    ]
                  : workspace.notifications,
            }
          }
          const ticket = workspace.helpTickets.find((entry) => entry.id === id)
          const title = ticket ? addedTitle(ticket.knowledgeIds) : ''
          return {
            ...workspace,
            helpTickets: workspace.helpTickets.map((entry) =>
              entry.id === id
                ? {
                    ...entry,
                    knowledgeIds: next,
                    helpUpdatedAt: title && actor !== entry.from ? Date.now() : entry.helpUpdatedAt,
                  }
                : entry,
            ),
            notifications:
              ticket && title
                ? [
                    ...activityAlerts(
                      helpRecipients(ticket),
                      actor,
                      `${actor} linked guide '${title}' on your Ask for Help ticket`,
                      ticket.title,
                      'help',
                      id,
                    ),
                    ...(workspace.notifications ?? []),
                  ]
                : workspace.notifications,
          }
        })
      },
      copyKnowledgeLink: (pageId) => {
        const url = `${window.location.origin}${window.location.pathname}#knowledge/${pageId}`
        void navigator.clipboard?.writeText(url)
        window.location.hash = `knowledge/${pageId}`
        setToast({ message: 'Knowledge link copied.', undo: false })
      },
      giftPoints: (to, amount, note) => {
        if (!liveSession || amount <= 0 || to === liveSession.displayName) return
        updateWorkspace((workspace, session) => {
          const fromLedger = ledgerFor(workspace, session.displayName, Date.now())
          const remaining = giftRemaining(fromLedger, weekKey(Date.now()))
          const gift = Math.min(amount, remaining)
          if (!gift) return workspace
          const toLedger = ledgerFor(workspace, to, Date.now())
          const afterGift = writeLedger(workspace, { ...fromLedger, giftSpent: fromLedger.giftSpent + gift })
          return {
            ...workspace,
            pointLedgers: writeLedger({ ...workspace, pointLedgers: afterGift }, { ...toLedger, earned: toLedger.earned + gift }),
            pointGifts: [
              {
                id: newId('gift'),
                from: session.displayName,
                to,
                amount: gift,
                note: note.trim(),
                at: Date.now(),
                workspace: session.workspace,
              },
              ...workspace.pointGifts,
            ],
          }
        })
      },
      createHobbyGroup: (name) => {
        const id = newId('hg')
        if (!liveSession || !name.trim()) return id
        updateWorkspace((workspace, session) => ({
          ...workspace,
          hobbyGroups: [...workspace.hobbyGroups, { id, name: name.trim(), workspace: session.workspace }],
        }))
        return id
      },
      postSocialUpdate: (draft: SocialPostDraft) => {
        const id = newId('sp')
        if (!liveSession || !draft.groupId || !draft.title.trim() || !draft.body.trim()) return id
        if (draft.attachEvent && (!draft.eventTitle.trim() || !draft.eventDate)) return id
        updateWorkspace((workspace, session) => ({
          ...workspace,
          socialPosts: [
            {
              id,
              groupId: draft.groupId,
              title: draft.title.trim(),
              body: draft.body.trim(),
              author: session.displayName,
              createdAt: Date.now(),
              photoUrl: draft.photoUrl.trim() || undefined,
              eventTitle: draft.attachEvent ? draft.eventTitle.trim() : undefined,
              eventDate: draft.attachEvent ? draft.eventDate : undefined,
              eventStart: draft.attachEvent ? draft.eventStart || undefined : undefined,
              eventEnd: draft.attachEvent ? draft.eventEnd || undefined : undefined,
              location: draft.attachEvent ? draft.location.trim() || undefined : undefined,
              going: [],
              interested: [],
              likes: [],
              comments: [],
              workspace: session.workspace,
            },
            ...workspace.socialPosts,
          ],
        }))
        return id
      },
      toggleSocialLike: (postId) => {
        if (!liveSession) return
        updateWorkspace((workspace, session) => ({
          ...workspace,
          socialPosts: workspace.socialPosts.map((post) => {
            if (post.id !== postId) return post
            const liked = post.likes.includes(session.displayName)
            return {
              ...post,
              likes: liked ? post.likes.filter((name) => name !== session.displayName) : [...post.likes, session.displayName],
            }
          }),
        }))
      },
      toggleSocialRsvp: (postId, rsvp) => {
        if (!liveSession) return
        updateWorkspace((workspace, session) => ({
          ...workspace,
          socialPosts: workspace.socialPosts.map((post) => {
            if (post.id !== postId) return post
            const going = post.going ?? []
            const interested = post.interested ?? []
            const already = rsvp === 'going' ? going.includes(session.displayName) : interested.includes(session.displayName)
            const withoutViewer = {
              going: going.filter((name) => name !== session.displayName),
              interested: interested.filter((name) => name !== session.displayName),
            }
            if (already) return { ...post, ...withoutViewer }
            return {
              ...post,
              going: rsvp === 'going' ? [...withoutViewer.going, session.displayName] : withoutViewer.going,
              interested: rsvp === 'interested' ? [...withoutViewer.interested, session.displayName] : withoutViewer.interested,
            }
          }),
        }))
      },
      socialFocus,
      openSocialEvent: (postId) => {
        setSocialFocus(postId)
        updateSlice((slice) => ({ ...slice, mainTab: 'social', subTabs: { ...slice.subTabs, social: 'happening' } }))
      },
      clearSocialFocus: () => setSocialFocus(null),
      commentSocialPost: (postId, body) => {
        if (!liveSession || !body.trim()) return
        updateWorkspace((workspace, session) => ({
          ...workspace,
          socialPosts: workspace.socialPosts.map((post) =>
            post.id === postId
              ? {
                  ...post,
                  comments: [
                    ...post.comments,
                    { id: newId('sc'), author: session.displayName, body: body.trim(), createdAt: Date.now() },
                  ],
                }
              : post,
          ),
        }))
      },
      postShoutOut: (draft: ShoutOutDraft) => {
        const id = newId('so')
        if (!liveSession || !draft.to || !draft.body.trim() || draft.to === liveSession.displayName) return id
        updateWorkspace((workspace, session) => ({
          ...workspace,
          shoutOuts: [
            {
              id,
              from: session.displayName,
              to: draft.to,
              category: draft.category || undefined,
              body: draft.body.trim(),
              createdAt: Date.now(),
              workspace: session.workspace,
            },
            ...workspace.shoutOuts,
          ],
        }))
        return id
      },
      castEomVote: (nominee, reason) => {
        if (!liveSession || !nominee || nominee === liveSession.displayName) return
        updateWorkspace((workspace, session) => {
          const period = workspace.eomPeriods.find((entry) => entry.workspace === session.workspace && entry.status === 'open')
          if (!period) return workspace
          const existing = workspace.eomVotes.find((vote) => vote.periodId === period.id && vote.voter === session.displayName)
          const nextVote = {
            id: existing?.id ?? newId('eomv'),
            periodId: period.id,
            voter: session.displayName,
            nominee,
            reason: reason.trim() || undefined,
            workspace: session.workspace,
          }
          return {
            ...workspace,
            eomVotes: existing
              ? workspace.eomVotes.map((vote) => (vote.id === existing.id ? nextVote : vote))
              : [nextVote, ...workspace.eomVotes],
          }
        })
        setToast({ message: 'Your vote is recorded privately.', undo: false })
      },
      closeEomVoting: () => {
        if (!liveSession || !allowed('canCloseEomVoting')) return
        updateWorkspace((workspace, session) => {
          const period = workspace.eomPeriods.find((entry) => entry.workspace === session.workspace && entry.status === 'open')
          if (!period) return workspace
          const votes = workspace.eomVotes.filter((vote) => vote.periodId === period.id && vote.workspace === session.workspace)
          const tally = new Map<string, number>()
          for (const vote of votes) tally.set(vote.nominee, (tally.get(vote.nominee) ?? 0) + 1)
          let winner = ''
          let best = 0
          for (const [name, count] of [...tally.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
            if (count > best) {
              best = count
              winner = name
            }
          }
          if (!winner) {
            const shoutTally = new Map<string, number>()
            for (const shout of workspace.shoutOuts.filter((entry) => entry.workspace === session.workspace)) {
              shoutTally.set(shout.to, (shoutTally.get(shout.to) ?? 0) + 1)
            }
            for (const [name, count] of [...shoutTally.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
              if (count > best) {
                best = count
                winner = name
              }
            }
          }
          const highlights = winner
            ? workspace.shoutOuts
                .filter((entry) => entry.workspace === session.workspace && entry.to === winner)
                .slice(0, 3)
                .map((entry) => entry.body)
            : []
          return {
            ...workspace,
            eomPeriods: workspace.eomPeriods.map((entry) =>
              entry.id === period.id
                ? {
                    ...entry,
                    status: 'closed',
                    label: entry.label.replace('Voting Open', 'Winner Announced'),
                    winner: winner || undefined,
                    highlights: highlights.length ? highlights : winner ? ['Recognized by the team this period.'] : [],
                  }
                : entry,
            ),
          }
        })
        setToast({ message: 'Voting closed. The winner is announced.', undo: false })
      },
      startNextEomPeriod: () => {
        if (!liveSession || !allowed('canCloseEomVoting')) return
        updateWorkspace((workspace, session) => {
          const open = workspace.eomPeriods.find((entry) => entry.workspace === session.workspace && entry.status === 'open')
          if (open) return workspace
          const latest = [...workspace.eomPeriods]
            .filter((entry) => entry.workspace === session.workspace)
            .sort((a, b) => b.id.localeCompare(a.id))[0]
          const next = nextEomPeriod(latest?.label, Date.now(), session.workspace)
          return {
            ...workspace,
            eomPeriods: [next, ...workspace.eomPeriods],
          }
        })
        setToast({ message: 'Next voting period is open.', undo: false })
      },
      undoLastArchive: () => {
        if (!lastArchive) return
        if (lastArchive.kind === 'task') {
          updateWorkspace((workspace) => {
            const current = workspace.archivedTasks.find((entry) => entry.id === lastArchive.id)
            if (!current) return workspace
            const { archivedAt: _archivedAt, archivedBy: _archivedBy, note: _note, owner: _owner, ...live } = current
            return {
              ...workspace,
              archivedTasks: workspace.archivedTasks.filter((entry) => entry.id !== lastArchive.id),
              tasks: [live, ...workspace.tasks],
            }
          })
        } else if (lastArchive.kind === 'event') {
          updateWorkspace((workspace) => {
            const current = workspace.archivedEvents.find((entry) => entry.id === lastArchive.id)
            if (!current) return workspace
            const { archivedAt: _archivedAt, archivedBy: _archivedBy, ...live } = current
            return {
              ...workspace,
              archivedEvents: workspace.archivedEvents.filter((entry) => entry.id !== lastArchive.id),
              events: [live, ...workspace.events],
            }
          })
        } else {
          updateWorkspace((workspace) => {
            const current = workspace.archivedLeave.find((entry) => entry.id === lastArchive.id)
            if (!current) return workspace
            const { archivedAt: _archivedAt, archivedBy: _archivedBy, ...live } = current
            const linked = workspace.archivedEvents.filter((entry) => entry.leaveId === lastArchive.id)
            return {
              ...workspace,
              archivedLeave: workspace.archivedLeave.filter((entry) => entry.id !== lastArchive.id),
              leaveRequests: [...workspace.leaveRequests, live],
              archivedEvents: workspace.archivedEvents.filter((entry) => entry.leaveId !== lastArchive.id),
              events: [...workspace.events, ...linked.map(({ archivedAt: _a, archivedBy: _b, ...event }) => event)],
            }
          })
        }
        setLastArchive(null)
        setToast(null)
      },
      workFocus,
      openWorkItem: (kind, id, note) => {
        setWorkFocus({ kind, id, note })
        updateSlice((slice) => ({ ...slice, mainTab: tabForWork(kind) }))
      },
      clearWorkFocus: () => setWorkFocus(null),
      knowledgeSession,
      knowledgePrefill,
      openKnowledgePage: (pageId, options) => {
        setKnowledgeSession({
          pageId,
          mode: options?.mode ?? 'read',
          helpTicketId: options?.helpTicketId,
          returnTab: options?.returnTab ?? state.mainTab,
          returnSubTab: options?.returnSubTab ?? state.subTabs[state.mainTab],
        })
        setKnowledgePrefill(options?.prefill ?? null)
        updateSlice((slice) => ({ ...slice, mainTab: 'knowledge', subTabs: { ...slice.subTabs, knowledge: 'library' } }))
        if (pageId) window.location.hash = `knowledge/${pageId}`
      },
      startKnowledgeFromHelp: (ticketId) => {
        const ticket = state.workspaceData.helpTickets.find((entry) => entry.id === ticketId)
        if (!ticket) return
        const family = ticket.workspace === 'family'
        const draft = emptyKnowledgeDraft(knowledgeCategoryForHelp(ticket.category, family), ticket.title, ticket.details)
        setKnowledgePrefill({
          ...draft,
          keywords: ticket.title
            .toLowerCase()
            .split(/[^a-z0-9]+/)
            .filter((part) => part.length > 3)
            .slice(0, 4),
        })
        setKnowledgeSession({
          mode: 'create',
          helpTicketId: ticketId,
          returnTab: 'help',
          returnSubTab: 'docs',
        })
        updateSlice((slice) => ({ ...slice, mainTab: 'knowledge' }))
      },
      closeKnowledgePage: () => {
        const returnTab = knowledgeSession?.returnTab
        const returnSubTab = knowledgeSession?.returnSubTab
        setKnowledgeSession(null)
        setKnowledgePrefill(null)
        if (window.location.hash.startsWith('#knowledge/')) {
          history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
        }
        if (returnTab && returnTab !== 'knowledge') {
          updateSlice((slice) => ({
            ...slice,
            mainTab: returnTab,
            subTabs: returnSubTab ? { ...slice.subTabs, [returnTab]: returnSubTab } : slice.subTabs,
          }))
        }
      },
      notificationPrefs: normalizeNotificationPrefs(liveSlice.notificationPrefs),
      setNotificationPref: (category: NotificationCategory, key, value) => {
        updateSlice((slice) => ({
          ...slice,
          notificationPrefs: {
            ...normalizeNotificationPrefs(slice.notificationPrefs),
            [category]: {
              ...normalizeNotificationPrefs(slice.notificationPrefs)[category],
              [key]: value,
            },
          },
        }))
      },
      markNotificationRead: (id) => {
        updateWorkspace((workspace) => ({
          ...workspace,
          notifications: (workspace.notifications ?? []).map((entry) => (entry.id === id ? { ...entry, read: true } : entry)),
        }))
      },
      markAllNotificationsRead: () => {
        if (!liveSession) return
        updateWorkspace((workspace, session) => ({
          ...workspace,
          notifications: (workspace.notifications ?? []).map((entry) =>
            entry.recipient === session.displayName ? { ...entry, read: true } : entry,
          ),
        }))
      },
      openNotification: (notification) => {
        updateWorkspace((workspace) => ({
          ...workspace,
          notifications: (workspace.notifications ?? []).map((entry) =>
            entry.id === notification.id ? { ...entry, read: true } : entry,
          ),
        }))
        if (notification.workKind && notification.workId) {
          setWorkFocus({ kind: notification.workKind, id: notification.workId, note: true })
          updateSlice((slice) => ({ ...slice, mainTab: tabForWork(notification.workKind as WorkKind) }))
          return
        }
        if (notification.channelId) setMessageFocus(notification.channelId)
        updateSlice((slice) => ({
          ...slice,
          mainTab: notification.tab,
          subTabs: notification.subTab ? { ...slice.subTabs, [notification.tab]: notification.subTab } : slice.subTabs,
        }))
      },
      toast,
      showToast: (message) => setToast({ message, undo: false }),
      dismissToast: () => setToast(null),
      profileName,
      openProfile: (name) => setProfileName(name),
      closeProfile: () => setProfileName(null),
      messageFocus,
      clearMessageFocus: () => setMessageFocus(null),
      openDirectMessage: (name) => {
        if (!liveSession || !name.trim() || name === liveSession.displayName) return
        const id = dmChannelId(liveSession.displayName, name)
        updateWorkspace((workspace, session) => {
          const channels = workspace.chatChannels?.length ? workspace.chatChannels : seedChatChannels()
          if (channels.some((channel) => channel.id === id)) return { ...workspace, chatChannels: channels }
          const stamp = Date.now()
          return {
            ...workspace,
            chatChannels: [
              ...channels,
              {
                id,
                name,
                kind: 'dm',
                memberNames: [session.displayName, name],
                workspace: session.workspace,
                createdAt: stamp,
                createdBy: session.displayName,
                updatedAt: stamp,
              },
            ],
          }
        })
        setProfileName(null)
        setMessageFocus(id)
        updateSlice((slice) => ({ ...slice, mainTab: 'social', subTabs: { ...slice.subTabs, social: 'messages' } }))
      },
      sendChatMessage: (channelId, body, photoUrl) => {
        if (!liveSession) return
        const text = body.trim()
        if (!text && !photoUrl) return
        updateWorkspace((workspace, session) => {
          const family = session.workspace === 'family'
          const roster = rosterNames({
            storageMode: state.storageMode,
            clearedAt: workspace.clearedAt,
            family,
            members,
            session,
            persona: personaFromSession(session),
            peopleProfiles: workspace.peopleProfiles ?? [],
          })
          const channels = workspace.chatChannels?.length ? workspace.chatChannels : seedChatChannels()
          const channel = channels.find((entry) => entry.id === channelId)
          if (!channel) return workspace
          const stamp = Date.now()
          const mentions = parseMentions(text, roster)
          const message = {
            id: newId('msg'),
            channelId,
            author: session.displayName,
            body: text,
            photoUrl,
            mentions,
            createdAt: stamp,
            updatedAt: stamp,
            workspace: session.workspace,
          }
          const recipients =
            channel.kind === 'dm'
              ? channel.memberNames.filter((entry) => entry !== session.displayName)
              : mentions.filter((entry) => entry !== session.displayName)
          const alerts: AppNotification[] = recipients.map((recipient) => ({
            id: newId('ntf'),
            recipient,
            category: channel.kind === 'dm' ? 'activity' : 'mentions',
            title: channel.kind === 'dm' ? `${session.displayName} sent you a message` : `${session.displayName} mentioned you in ${channel.name}`,
            body: text || 'Photo',
            createdAt: stamp,
            read: false,
            tab: 'social',
            subTab: 'messages',
            channelId,
          }))
          return {
            ...workspace,
            chatChannels: channels.map((entry) => (entry.id === channelId ? { ...entry, updatedAt: stamp } : entry)),
            chatMessages: [...(workspace.chatMessages ?? []), message],
            notifications: [...alerts, ...(workspace.notifications ?? [])],
          }
        })
      },
      createGroupChannel: (name, memberNames) => {
        const trimmed = name.trim()
        const label = trimmed.startsWith('#') ? trimmed : `#${trimmed.replace(/^#+/, '')}`
        const id = newId('channel')
        if (!liveSession || !trimmed) return id
        updateWorkspace((workspace, session) => {
          const stamp = Date.now()
          const membersForChannel = [...new Set([session.displayName, ...memberNames.filter(Boolean)])]
          return {
            ...workspace,
            chatChannels: [
              ...(workspace.chatChannels?.length ? workspace.chatChannels : seedChatChannels()),
              {
                id,
                name: label,
                kind: 'group',
                memberNames: membersForChannel,
                workspace: session.workspace,
                createdAt: stamp,
                createdBy: session.displayName,
                updatedAt: stamp,
                open: memberNames.length === 0,
              },
            ],
          }
        })
        setMessageFocus(id)
        return id
      },
      editChatMessage: (messageId, body, photoUrl) => {
        if (!liveSession) return
        const text = body.trim()
        updateWorkspace((workspace, session) => {
          const messages = workspace.chatMessages ?? []
          const current = messages.find((entry) => entry.id === messageId)
          if (!current || current.author !== session.displayName || current.deletedAt) return workspace
          const nextPhoto = photoUrl === undefined ? current.photoUrl : photoUrl.trim() || undefined
          if (!text && !nextPhoto) return workspace
          if (text === current.body && nextPhoto === current.photoUrl) return workspace
          const stamp = Date.now()
          return {
            ...workspace,
            chatMessages: messages.map((entry) =>
              entry.id === messageId ? { ...entry, body: text, photoUrl: nextPhoto, editedAt: stamp, updatedAt: stamp } : entry,
            ),
            chatChannels: (workspace.chatChannels ?? []).map((channel) =>
              channel.id === current.channelId ? { ...channel, updatedAt: stamp } : channel,
            ),
          }
        })
      },
      deleteChatMessage: (messageId) => {
        if (!liveSession) return
        updateWorkspace((workspace, session) => {
          const messages = workspace.chatMessages ?? []
          const current = messages.find((entry) => entry.id === messageId)
          if (!current || current.author !== session.displayName || current.deletedAt) return workspace
          const stamp = Date.now()
          return {
            ...workspace,
            chatMessages: messages.map((entry) =>
              entry.id === messageId
                ? {
                    ...entry,
                    body: '',
                    photoUrl: undefined,
                    mentions: [],
                    deletedAt: stamp,
                    deletedBy: session.displayName,
                    updatedAt: stamp,
                  }
                : entry,
            ),
            chatChannels: (workspace.chatChannels ?? []).map((channel) =>
              channel.id === current.channelId ? { ...channel, updatedAt: stamp } : channel,
            ),
          }
        })
      },
      markChannelRead: (channelId) => {
        if (!liveSession) return
        updateWorkspace((workspace, session) => {
          const reads = workspace.chatReads ?? []
          const id = `${session.displayName}:${channelId}`
          const latest = Math.max(
            0,
            ...(workspace.chatMessages ?? [])
              .filter((message) => message.channelId === channelId)
              .map((message) => Math.max(message.createdAt, message.updatedAt ?? 0, message.deletedAt ?? 0, message.editedAt ?? 0)),
          )
          const stamp = Math.max(Date.now(), latest)
          const existing = reads.find((entry) => entry.id === id)
          const previousLastRead = existing?.lastReadAt ?? 0
          const seenAt = existing?.deletionNoticeSeenAt ?? 0
          const unseenDeletion = (workspace.chatMessages ?? []).some(
            (message) =>
              message.channelId === channelId &&
              Boolean(message.deletedAt) &&
              (message.deletedAt ?? 0) > previousLastRead &&
              (message.deletedAt ?? 0) > seenAt &&
              (message.deletedBy || message.author) !== session.displayName,
          )
          const deletionNoticeAnchorAt = existing?.deletionNoticeAnchorAt ?? (unseenDeletion ? previousLastRead : undefined)
          const needsAnchor = unseenDeletion && existing?.deletionNoticeAnchorAt === undefined
          const readStamp = Date.now()
          let messagesChanged = false
          const chatMessages = (workspace.chatMessages ?? []).map((message) => {
            if (message.channelId !== channelId || message.author === session.displayName || message.deletedAt) return message
            if (message.readBy?.[session.displayName]) return message
            messagesChanged = true
            return {
              ...message,
              readBy: { ...(message.readBy ?? {}), [session.displayName]: readStamp },
              updatedAt: readStamp,
            }
          })
          const readsUnchanged = Boolean(existing && existing.lastReadAt >= latest && !needsAnchor)
          if (readsUnchanged && !messagesChanged) return workspace
          return {
            ...workspace,
            chatMessages: messagesChanged ? chatMessages : workspace.chatMessages,
            chatReads: readsUnchanged
              ? reads
              : [
              ...reads.filter((entry) => entry.id !== id),
              {
                id,
                viewer: session.displayName,
                channelId,
                lastReadAt: stamp,
                updatedAt: stamp,
                deletionNoticeSeenAt: existing?.deletionNoticeSeenAt,
                deletionNoticeAnchorAt,
              },
            ],
          }
        })
      },
      toggleSaveChatMessage: (messageId) => {
        if (!liveSession) return
        updateWorkspace((workspace, session) => {
          const messages = workspace.chatMessages ?? []
          const current = messages.find((entry) => entry.id === messageId)
          if (!current || current.deletedAt) return workspace
          const savedBy = current.savedBy ?? []
          const nextSaved = savedBy.includes(session.displayName)
            ? savedBy.filter((name) => name !== session.displayName)
            : [...savedBy, session.displayName]
          const stamp = Date.now()
          return {
            ...workspace,
            chatMessages: messages.map((entry) =>
              entry.id === messageId ? { ...entry, savedBy: nextSaved, updatedAt: stamp } : entry,
            ),
          }
        })
      },
      setChannelAutoDelete: (channelId, autoDelete) => {
        if (!liveSession) return
        const next = normalizeMessageAutoDelete(autoDelete)
        updateWorkspace((workspace) => ({
          ...workspace,
          chatChannels: (workspace.chatChannels ?? seedChatChannels()).map((channel) =>
            channel.id === channelId ? { ...channel, autoDelete: next, updatedAt: Date.now() } : channel,
          ),
        }))
      },
      setImageSizePreset: (preset) => {
        if (!liveSession || !canEditStorageLimits) return
        const next = normalizeImageSizePreset(preset)
        setActiveImageSizePreset(next)
        updateWorkspace((workspace) => ({ ...workspace, imageSizePreset: next }))
      },
      setDefaultMessageAutoDelete: (autoDelete) => {
        if (!liveSession || !canEditStorageLimits) return
        updateWorkspace((workspace) => ({ ...workspace, defaultMessageAutoDelete: normalizeMessageAutoDelete(autoDelete) }))
      },
      pruneExpiredChatMessages: () => {
        setState((current) => {
          const next = pruneExpiredChatMessages(current.workspaceData)
          return next === current.workspaceData ? current : { ...current, workspaceData: next }
        })
      },
      dismissDeletionNotice: (channelId) => {
        if (!liveSession) return
        updateWorkspace((workspace, session) => {
          const reads = workspace.chatReads ?? []
          const id = `${session.displayName}:${channelId}`
          const existing = reads.find((entry) => entry.id === id)
          const stamp = Date.now()
          return {
            ...workspace,
            chatReads: [
              ...reads.filter((entry) => entry.id !== id),
              {
                id,
                viewer: session.displayName,
                channelId,
                lastReadAt: existing?.lastReadAt ?? stamp,
                updatedAt: stamp,
                deletionNoticeSeenAt: stamp,
              },
            ],
          }
        })
      },
      savePeopleProfile: (profile) => {
        updateWorkspace((workspace) => {
          const others = (workspace.peopleProfiles ?? []).filter((entry) => entry.name !== profile.name)
          return { ...workspace, peopleProfiles: [...others, { ...profile, id: profile.name, updatedAt: Date.now() }] }
        })
      },
      saveRecurringPattern: (draft, id) => {
        const patternId = id ?? newId('pat')
        updateWorkspace((workspace, session) => {
          if (!canEditPattern(role, session.displayName, draft.owner, demoOpen)) return workspace
          const stamp = Date.now()
          const next = {
            id: patternId,
            title: draft.title.trim(),
            kind: draft.kind,
            repeat: draft.repeat,
            weekdays: draft.weekdays,
            startDate: draft.startDate,
            startTime: draft.startTime,
            endTime: draft.kind === 'reminder' ? draft.startTime : draft.endTime,
            untilCancelled: draft.untilCancelled,
            endDate: draft.untilCancelled ? undefined : draft.endDate || undefined,
            visibility: draft.visibility,
            owner: draft.owner || session.displayName,
            workspace: session.workspace,
            createdAt: workspace.recurringPatterns?.find((entry) => entry.id === patternId)?.createdAt ?? stamp,
            updatedAt: stamp,
            createdBy: workspace.recurringPatterns?.find((entry) => entry.id === patternId)?.createdBy ?? session.displayName,
          }
          const others = (workspace.recurringPatterns ?? []).filter((entry) => entry.id !== patternId)
          return { ...workspace, recurringPatterns: [...others, next] }
        })
        return patternId
      },
      archiveRecurringPattern: (id) => {
        updateWorkspace((workspace, session) => {
          const pattern = (workspace.recurringPatterns ?? []).find((entry) => entry.id === id)
          if (!pattern || !canEditPattern(role, session.displayName, pattern.owner, demoOpen)) return workspace
          return {
            ...workspace,
            recurringPatterns: (workspace.recurringPatterns ?? []).map((entry) =>
              entry.id === id ? { ...entry, archived: true, updatedAt: Date.now() } : entry,
            ),
          }
        })
      },
      savePatternException: (input) => {
        updateWorkspace((workspace, session) => {
          const pattern = (workspace.recurringPatterns ?? []).find((entry) => entry.id === input.patternId)
          if (!pattern || !canEditPattern(role, session.displayName, pattern.owner, demoOpen)) return workspace
          const id = `${input.patternId}:${input.date}`
          const others = (workspace.patternExceptions ?? []).filter((entry) => entry.id !== id)
          return {
            ...workspace,
            patternExceptions: [
              ...others,
              {
                id,
                patternId: input.patternId,
                date: input.date,
                skip: input.skip,
                startTime: input.startTime,
                endTime: input.endTime,
                title: input.title,
                updatedAt: Date.now(),
                updatedBy: session.displayName,
              },
            ],
          }
        })
      },
      toggleReminderCheckoff: (patternId, date) => {
        updateWorkspace((workspace, session) => {
          const id = `${patternId}:${date}:${session.displayName}`
          const existing = (workspace.reminderCheckoffs ?? []).some((entry) => entry.id === id)
          return {
            ...workspace,
            reminderCheckoffs: existing
              ? (workspace.reminderCheckoffs ?? []).filter((entry) => entry.id !== id)
              : [...(workspace.reminderCheckoffs ?? []), { id, patternId, date, owner: session.displayName, doneAt: Date.now() }],
          }
        })
      },
      fireReminderAlert: (title, body) => {
        updateWorkspace((workspace, session) => ({
          ...workspace,
          notifications: [
            {
              id: newId('ntf'),
              recipient: session.displayName,
              category: 'reminders',
              title,
              body,
              createdAt: Date.now(),
              read: false,
              tab: 'checklists',
              subTab: 'today',
            },
            ...(workspace.notifications ?? []),
          ],
        }))
      },
      purgeArchived: (kind, id) => {
        if (!allowed('canPurgeArchive')) return
        updateWorkspace((workspace) => {
          if (kind === 'checklist') {
            return { ...workspace, archivedChecklists: workspace.archivedChecklists.filter((entry) => entry.id !== id) }
          }
          if (kind === 'event') {
            return { ...workspace, archivedEvents: workspace.archivedEvents.filter((entry) => entry.id !== id) }
          }
          if (kind === 'leave') {
            return {
              ...workspace,
              archivedLeave: workspace.archivedLeave.filter((entry) => entry.id !== id),
              archivedEvents: workspace.archivedEvents.filter((entry) => entry.leaveId !== id),
            }
          }
          if (kind === 'task') {
            return { ...workspace, archivedTasks: workspace.archivedTasks.filter((entry) => entry.id !== id) }
          }
          if (kind === 'knowledge') {
            return {
              ...workspace,
              archivedKnowledgePages: (workspace.archivedKnowledgePages ?? []).filter((entry) => entry.id !== id),
              purgedKnowledgeIds: [...new Set([...(workspace.purgedKnowledgeIds ?? []), id])],
            }
          }
          return { ...workspace, resolvedHelp: workspace.resolvedHelp.filter((entry) => entry.id !== id) }
        })
      },
    }
  }, [adapterFor, allowed, canClearWorkspace, canEditStorageLimits, changeMemberRole, clearWorkspaceData, connection, createLiveWorkspace, demoOpen, inviteLaunch, inviteWelcome, joinLiveWorkspace, knowledgePrefill, knowledgeSession, lastArchive, liveSignIn, liveSignUp, liveSession, liveSlice, members, messageFocus, now, patchConnection, pendingNav, persona, profileName, refreshMembers, removeMember, renameWorkspace, role, signInCustom, signInPersona, socialFocus, state, testConnection, toast, updateDisplayName, updateSlice, updateWorkspace, workFocus])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
