import type { MainTabId, StartupTab } from '../types'

export type { StartupTab }

export const DEFAULT_STARTUP_TAB: StartupTab = 'checklists'

export const STARTUP_TAB_OPTIONS: { id: StartupTab; label: string }[] = [
  { id: 'checklists', label: 'Checklists' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'work', label: 'Active Work' },
  { id: 'help', label: 'Ask for Help' },
  { id: 'overflow', label: 'Overflow' },
  { id: 'knowledge', label: 'Knowledge' },
  { id: 'social', label: 'Social' },
  { id: 'last', label: 'Last open page' },
]

const SESSION_FLAG = 'sis_session_started'
const APPLY_ON_RELOAD = 'sis_startup_apply'

export function normalizeStartupTab(value: unknown): StartupTab {
  if (
    value === 'checklists' ||
    value === 'calendar' ||
    value === 'schedule' ||
    value === 'work' ||
    value === 'help' ||
    value === 'overflow' ||
    value === 'knowledge' ||
    value === 'social' ||
    value === 'last'
  ) {
    return value
  }
  if (value === 'active-work') return 'work'
  return DEFAULT_STARTUP_TAB
}

export function startupTabToMainTab(tab: StartupTab): MainTabId | null {
  if (tab === 'last') return null
  if (tab === 'work') return 'active-work'
  return tab
}

export function shouldApplyStartupTab(): boolean {
  if (typeof sessionStorage === 'undefined') return true
  try {
    if (sessionStorage.getItem(APPLY_ON_RELOAD) === '1') return true
    return !sessionStorage.getItem(SESSION_FLAG)
  } catch {
    return true
  }
}

export function markSessionStarted(): void {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.setItem(SESSION_FLAG, '1')
    sessionStorage.removeItem(APPLY_ON_RELOAD)
  } catch {
    /* ignore private-mode storage failures */
  }
}

export function markStartupTabChanged(): void {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.setItem(APPLY_ON_RELOAD, '1')
  } catch {
    /* ignore private-mode storage failures */
  }
}
