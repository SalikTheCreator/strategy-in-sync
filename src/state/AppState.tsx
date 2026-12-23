import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { findPersona, PERSONAS, timeoutById } from '../data'
import { accountKey, emptyAccount, loadState, saveState } from '../lib/storage'
import type {
  AccountSlice,
  ChecklistItem,
  CustomChecklist,
  MainTabId,
  PersistedState,
  Persona,
  PersonaId,
  Session,
  SessionTimeoutId,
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
    accounts: { ...state.accounts, [key]: slice },
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(hydrateState)
  const [now, setNow] = useState(() => Date.now())

  const expired = Boolean(state.session && sessionExpired(state.session, now))
  const liveSession = expired ? null : state.session
  const persona = personaFromSession(liveSession)
  const liveSlice = sliceFor(state, liveSession, persona?.defaultMode ?? 'simple')

  useEffect(() => {
    saveState(expired ? { ...state, session: null } : state)
  }, [expired, state])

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
    }
    return {
      ready: true,
      state: viewState,
      persona,
      now,
      signedIn: Boolean(liveSession && persona),
      setTheme: (theme) => setState((current) => ({ ...current, theme })),
      toggleTheme: () =>
        setState((current) => ({ ...current, theme: current.theme === 'light' ? 'dark' : 'light' })),
      setAccent: (accent) => setState((current) => ({ ...current, accent })),
      setMode: (mode) => updateSlice((slice) => ({ ...slice, mode })),
      setStorageMode: (storageMode) => setState((current) => ({ ...current, storageMode })),
      setSessionTimeout: (sessionTimeout) =>
        setState((current) => ({
          ...current,
          sessionTimeout,
          session: current.session
            ? { ...current.session, timeoutId: sessionTimeout, lastActiveAt: Date.now() }
            : current.session,
        })),
      setMainTab: (mainTab: MainTabId) => updateSlice((slice) => ({ ...slice, mainTab })),
      setSubTab: (tab, sub) =>
        updateSlice((slice) => ({ ...slice, subTabs: { ...slice.subTabs, [tab]: sub } })),
      signInPersona,
      signInCustom,
      signOut: () => setState((current) => ({ ...current, session: null })),
      toggleChecklistItem: (itemId) =>
        updateSlice((slice) => ({
          ...slice,
          checklistDone: { ...slice.checklistDone, [itemId]: !slice.checklistDone[itemId] },
        })),
      addCustomChecklist: (name) => {
        const id = `custom-${Date.now()}`
        updateSlice((slice, session) => {
          const checklist: CustomChecklist = {
            id,
            name,
            owner: session.displayName,
            items: [],
          }
          return {
            ...slice,
            customChecklists: [...slice.customChecklists, checklist],
            subTabs: { ...slice.subTabs, checklists: id },
          }
        })
        return id
      },
      addChecklistItem: (checklistId, title) => {
        updateSlice((slice, session) => {
          const item: ChecklistItem = {
            id: `item-${Date.now()}`,
            title,
            priority: 'P3',
            category: session.workspace === 'family' ? 'Home' : 'Admin',
            visibility: 'Private',
            dueLabel: 'Today',
            assignee: session.displayName,
            source: 'Manual',
          }
          const custom = slice.customChecklists.find((entry) => entry.id === checklistId)
          if (custom) {
            return {
              ...slice,
              customChecklists: slice.customChecklists.map((entry) =>
                entry.id === checklistId ? { ...entry, items: [...entry.items, item] } : entry,
              ),
            }
          }
          return {
            ...slice,
            extraItems: {
              ...slice.extraItems,
              [checklistId]: [...(slice.extraItems[checklistId] ?? []), item],
            },
          }
        })
      },
      decidePto: (id, decision) =>
        updateSlice((slice) => ({
          ...slice,
          ptoDecisions: { ...slice.ptoDecisions, [id]: decision },
        })),
    }
  }, [liveSession, liveSlice, now, persona, signInCustom, signInPersona, state, updateSlice])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
