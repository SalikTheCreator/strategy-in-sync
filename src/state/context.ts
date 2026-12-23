import { createContext, useContext } from 'react'
import type {
  LeaveStatus,
  MainTabId,
  PersistedState,
  Persona,
  PersonaId,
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
  now: number
  signedIn: boolean
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
  setAccent: (accent: AccentId) => void
  setMode: (mode: WorkspaceMode) => void
  setStorageMode: (mode: StorageMode) => void
  setSessionTimeout: (timeout: SessionTimeoutId) => void
  setMainTab: (tab: MainTabId) => void
  setSubTab: (tab: MainTabId, sub: string) => void
  signInPersona: (id: PersonaId, timeoutId?: SessionTimeoutId) => void
  signInCustom: (username: string, timeoutId?: SessionTimeoutId) => boolean
  signOut: () => void
  toggleChecklistItem: (itemId: string) => void
  addCustomChecklist: (name: string) => string
  addChecklistItem: (checklistId: string, title: string) => void
  decidePto: (id: string, decision: LeaveStatus | 'denied') => void
}

export const AppContext = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const value = useContext(AppContext)
  if (!value) throw new Error('useApp must be used within AppProvider')
  return value
}
