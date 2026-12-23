import type { AccountSlice, PersistedState } from '../types'

const KEY = 'sis.v1'

export const DEFAULT_SUB_TABS: Record<string, string> = {
  checklists: 'today',
  calendar: 'view',
  events: 'upcoming',
  'active-work': 'mine',
  help: 'new',
  overflow: 'inbox',
  knowledge: 'playbooks',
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
  }
}

export const DEFAULT_STATE: PersistedState = {
  theme: 'light',
  accent: 'forest',
  storageMode: 'device',
  sessionTimeout: '7d',
  mode: 'simple',
  session: null,
  checklistDone: {},
  customChecklists: [],
  extraItems: {},
  ptoDecisions: {},
  mainTab: 'checklists',
  subTabs: { ...DEFAULT_SUB_TABS },
  accounts: {},
}

function normalizeAccount(slice: Partial<AccountSlice> | undefined, mode: AccountSlice['mode']): AccountSlice {
  const base = emptyAccount(mode)
  if (!slice) return base
  return {
    ...base,
    ...slice,
    subTabs: { ...DEFAULT_SUB_TABS, ...slice.subTabs },
    checklistDone: slice.checklistDone ?? {},
    customChecklists: (slice.customChecklists ?? []).map((entry) => ({
      ...entry,
      owner: entry.owner ?? 'maya',
    })),
    extraItems: slice.extraItems ?? {},
    ptoDecisions: slice.ptoDecisions ?? {},
  }
}

export function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...DEFAULT_STATE, subTabs: { ...DEFAULT_SUB_TABS }, accounts: {} }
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
    const accent =
      parsed.accent === 'slate' || parsed.accent === 'charcoal' || parsed.accent === 'forest'
        ? parsed.accent
        : 'forest'
    return {
      ...DEFAULT_STATE,
      ...parsed,
      accent,
      accounts,
      subTabs: { ...DEFAULT_SUB_TABS, ...parsed.subTabs },
      checklistDone: parsed.checklistDone ?? {},
      customChecklists: parsed.customChecklists ?? [],
      extraItems: parsed.extraItems ?? {},
      ptoDecisions: parsed.ptoDecisions ?? {},
    }
  } catch {
    return { ...DEFAULT_STATE, subTabs: { ...DEFAULT_SUB_TABS }, accounts: {} }
  }
}

export function saveState(state: PersistedState): void {
  localStorage.setItem(KEY, JSON.stringify(state))
}

export function accountKey(personaId: string | undefined, email: string | undefined): string {
  if (!personaId) return 'anon'
  return personaId === 'custom' ? `custom:${email ?? 'guest'}` : personaId
}
