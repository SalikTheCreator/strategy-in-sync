import { COMPANY } from '../data'
import type { Persona, StorageMode, SyncConnection, WorkspaceData } from '../types'

export function isDemoStorage(mode: StorageMode): boolean {
  return mode === 'device' || mode === 'shared-folder'
}

export function resolvedWorkspaceName(input: {
  storageMode: StorageMode
  persona?: Persona | null
  connection?: Pick<SyncConnection, 'workspaceName'> | null
  workspaceData?: Pick<WorkspaceData, 'workspaceName'> | null
}): string {
  if (input.persona?.workspace === 'family') return 'Rivera Household'
  const stored = input.workspaceData?.workspaceName?.trim() || input.connection?.workspaceName?.trim() || ''
  if (isDemoStorage(input.storageMode)) return stored || COMPANY
  return stored || 'Workspace'
}

export function firstNameFrom(displayName: string): string {
  return displayName.trim().split(/\s+/)[0] || 'Member'
}
