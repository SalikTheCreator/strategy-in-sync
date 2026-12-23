import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { coverageProjection, findPersona, hoursBetween, PERSONAS, swapProjection, timeoutById } from '../data'
import {
  draftIsDirty,
  emptyDraft,
  giftRemaining,
  OVERFLOW_BASE_POINTS,
  weekKey,
} from '../lib/checklistSync'
import { can as canDo, isDemoOverride, roleFor } from '../lib/permissions'
import { accountKey, emptyAccount, loadState, newId, saveState } from '../lib/storage'
import { addDays, isoDate } from '../lib/time'
import type {
  AccountSlice,
  ChecklistDraft,
  ChecklistItem,
  ChecklistItemDraft,
  CalendarPreset,
  EventDraft,
  LeaveStatus,
  LiveChecklist,
  MainTabId,
  Permission,
  PersistedState,
  Persona,
  PersonaId,
  Session,
  SessionTimeoutId,
  LiveTask,
  PointLedger,
  ShiftPostDraft,
  ShiftSwap,
  SisEvent,
  SwapOfferDraft,
  TaskDraft,
  TaskRevision,
  TaskStatus,
  WorkspaceData,
} from '../types'
import { AppContext, type AppContextValue } from './context'

function sessionExpired(session: Session, now: number): boolean {
  const timeout = timeoutById(session.timeoutId)
  return now - session.lastActiveAt > timeout.ms
}

function hydrateState(): PersistedState {
  const loaded = loadState()
  if (loaded.session && sessionExpired(loaded.session, Date.now())) {
    return { ...loaded, session: null, mainTab: 'checklists' }
  }
  return loaded
}

function personaFromSession(session: Session | null): Persona | null {
  if (!session) return null
  if (session.personaId === 'custom') {
    return {
      id: 'maya',
      name: session.displayName,
      firstName: session.firstName,
      email: session.email,
      username: session.email,
      roleLabel: session.roleLabel,
      role: session.workspace === 'family' ? 'personal' : 'employee',
      title: 'Workspace member',
      defaultMode: 'simple',
      workspace: session.workspace,
      teams: ['timeclock', 'servicenow'],
    }
  }
  return PERSONAS.find((persona) => persona.id === session.personaId) ?? null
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

function ledgerFor(workspace: WorkspaceData, name: string, now: number): PointLedger {
  const currentWeek = weekKey(now)
  const existing = workspace.pointLedgers.find((entry) => entry.name === name)
  if (!existing) return { name, earned: 0, giftSpent: 0, weekKey: currentWeek }
  if (existing.weekKey !== currentWeek) return { ...existing, giftSpent: 0, weekKey: currentWeek }
  return existing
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

  const expired = Boolean(state.session && sessionExpired(state.session, now))
  const liveSession = expired ? null : state.session
  const persona = personaFromSession(liveSession)
  const liveSlice = sliceFor(state, liveSession, persona?.defaultMode ?? 'simple')
  const role = roleFor(persona, liveSession)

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
    document.documentElement.style.colorScheme = state.theme
  }, [state.accent, state.theme])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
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
      return { ...current, workspaceData: updater(current.workspaceData, current.session) }
    })
  }, [])

  const allowed = useCallback(
    (permission: Permission) => canDo(role, permission, state.demoAllAccess),
    [role, state.demoAllAccess],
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
        { ...slice, mainTab: 'checklists', subTabs: { ...slice.subTabs, checklists: 'today' } },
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
          { ...slice, mainTab: 'checklists' },
        )
      })
      return true
    },
    [signInPersona],
  )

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
      setMode: (mode) => updateSlice((slice) => ({ ...slice, mode })),
      setStorageMode: (storageMode) => setState((current) => ({ ...current, storageMode })),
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
      setDemoAllAccess: (demoAllAccess) => setState((current) => ({ ...current, demoAllAccess })),
      setMainTab: (mainTab: MainTabId) => {
        const dirty = Object.values(liveSlice.checklistDrafts ?? {}).some((draft) => draftIsDirty(draft))
        if (dirty && liveSlice.mainTab === 'checklists' && mainTab !== 'checklists') {
          setPendingNav({ mainTab })
          return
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
      signOut: () => setState((current) => ({ ...current, session: null })),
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
          state.demoAllAccess,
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
          isDemoOverride(role, 'canApproveSwap', state.demoAllAccess, liveSession?.displayName, offer.name) ||
          isDemoOverride(role, 'canApproveSwap', state.demoAllAccess, liveSession?.displayName, swap.person)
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
            dueDate: draft.dueDate,
            notes: [],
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
              task.dueDate !== draft.dueDate ? { field: 'due date', from: task.dueDate, to: draft.dueDate } : null,
              task.category !== draft.category ? { field: 'category', from: task.category, to: draft.category } : null,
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
        updateWorkspace((workspace, session) => ({
          ...workspace,
          tasks: workspace.tasks.map((task) =>
            task.id === taskId
              ? {
                  ...task,
                  updatedAt: Date.now(),
                  notes: [
                    ...task.notes,
                    { id: newId('note'), body: body.trim(), author: session.displayName, createdAt: Date.now() },
                  ],
                }
              : task,
          ),
        }))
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
          const page = {
            id,
            title: draft.title.trim(),
            summary: draft.summary.trim(),
            body: draft.body.trim(),
            category: draft.category,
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
                body: draft.body.trim(),
                category: draft.category,
                author: session.displayName,
                at: stamp,
                note: draft.note.trim() || 'Created page',
              },
            ],
            reviewedVersion: 1,
            workspace: session.workspace,
          }
          return { ...workspace, knowledgePages: [page, ...workspace.knowledgePages] }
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
            const next = {
              ...page,
              title: draft.title.trim() || page.title,
              summary: draft.summary.trim(),
              body: draft.body.trim(),
              category: draft.category,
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
                dueDate: isoDate(new Date()),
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
        updateWorkspace((workspace, session) => ({
          ...workspace,
          overflowTasks: workspace.overflowTasks.map((task) =>
            task.id === taskId && task.status === 'open'
              ? { ...task, status: 'claimed', claimedBy: session.displayName, dueDate: task.dueDate ?? isoDate(new Date()) }
              : task,
          ),
        }))
        setToast({ message: 'Claimed. Added to Today.', undo: false })
      },
      postHelpTicket: (draft) => {
        const id = newId('help')
        if (!liveSession) return id
        updateWorkspace((workspace, session) => ({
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
              createdAt: Date.now(),
              workspace: session.workspace,
            },
            ...workspace.helpTickets,
          ],
        }))
        return id
      },
      replyHelpTicket: (ticketId, body, knowledgeId) => {
        if (!liveSession || (!body.trim() && !knowledgeId)) return
        updateWorkspace((workspace, session) => ({
          ...workspace,
          helpTickets: workspace.helpTickets.map((ticket) =>
            ticket.id === ticketId
              ? {
                  ...ticket,
                  replies: [
                    ...ticket.replies,
                    {
                      id: newId('reply'),
                      author: session.displayName,
                      body: body.trim() || 'Suggested a Knowledge page.',
                      knowledgeId,
                      createdAt: Date.now(),
                    },
                  ],
                  knowledgeIds: knowledgeId && !ticket.knowledgeIds.includes(knowledgeId) ? [...ticket.knowledgeIds, knowledgeId] : ticket.knowledgeIds,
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
            ticket.id === ticketId && ticket.status !== 'resolved'
              ? { ...ticket, status: 'picked', assignee: session.displayName, dueDate: ticket.dueDate ?? isoDate(new Date()) }
              : ticket,
          ),
        }))
      },
      resolveHelpTicket: (ticketId, knowledgeId, resolution) => {
        if (!liveSession || !knowledgeId) return
        updateWorkspace((workspace, session) => {
          const ticket = workspace.helpTickets.find((entry) => entry.id === ticketId)
          if (!ticket) return workspace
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
                id: ticket.id,
                title: ticket.title,
                from: ticket.from,
                resolvedBy: session.displayName,
                resolution: resolution.trim() || 'Linked a Knowledge page.',
                resolvedAt: Date.now(),
                workspace: ticket.workspace,
                knowledgeId,
                details: ticket.details,
              },
              ...workspace.resolvedHelp.filter((entry) => entry.id !== ticket.id),
            ],
          }
        })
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
      toast,
      dismissToast: () => setToast(null),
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
          return { ...workspace, resolvedHelp: workspace.resolvedHelp.filter((entry) => entry.id !== id) }
        })
      },
    }
  }, [allowed, lastArchive, liveSession, liveSlice, now, pendingNav, persona, role, signInCustom, signInPersona, state, toast, updateSlice, updateWorkspace])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
