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
  const dataName = input.workspaceData?.workspaceName?.trim() || ''
  const connectionName = input.connection?.workspaceName?.trim() || ''
  if (isDemoStorage(input.storageMode)) return dataName || connectionName || COMPANY
  if (dataName) return dataName
  if (connectionName && connectionName !== COMPANY) return connectionName
  return 'Workspace'
}

export function firstNameFrom(displayName: string): string {
  return displayName.trim().split(/\s+/)[0] || 'Member'
}
