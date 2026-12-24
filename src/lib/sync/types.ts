import type { RoleId, StorageMode, WorkspaceData, WorkspaceMember } from '../../types'

export type AuthUser = {
  id: string
  email: string
  displayName: string
}

export type WorkspaceInfo = {
  id: string
  name: string
  inviteCode?: string
  role?: RoleId
}

export type AuthResult = {
  token: string
  user: AuthUser
  workspace?: WorkspaceInfo
  workspaces?: WorkspaceInfo[]
  role?: RoleId
}

export type RemoteState = {
  revision: number
  updatedAt: number
  updatedBy?: string
  payload: Partial<WorkspaceData> | WorkspaceData | Record<string, unknown>
}

export type BackupFile = {
  kind: 'sis-workspace-backup'
  version: 1
  exportedAt: number
  workspaceName: string
  workspaceData: WorkspaceData
}

export type BackupSummary = {
  exportedAt: number
  workspaceName: string
  events: number
  tasks: number
  checklists: number
  knowledgePages: number
  helpTickets: number
  overflowTasks: number
  socialPosts: number
}

export type SyncAdapter = {
  mode: StorageMode
  health?: () => Promise<boolean>
  signUp?: (input: {
    email: string
    password: string
    displayName: string
    workspaceName?: string
    inviteCode?: string
  }) => Promise<AuthResult>
  signIn?: (
    email: string,
    password: string,
    displayName?: string,
    extras?: { workspaceName?: string; inviteCode?: string },
  ) => Promise<AuthResult>
  signOut?: (token: string) => Promise<void>
  me?: (token: string) => Promise<{ user: AuthUser; workspaces: WorkspaceInfo[] }>
  createWorkspace?: (token: string, name: string, displayName: string, email: string) => Promise<WorkspaceInfo>
  joinWorkspace?: (token: string, inviteCode: string, displayName: string, email: string) => Promise<WorkspaceInfo>
  listMembers?: (
    token: string,
    workspaceId: string,
  ) => Promise<{ members: WorkspaceMember[]; inviteCode?: string; workspaceName?: string }>
  renameWorkspace?: (token: string, workspaceId: string, name: string) => Promise<WorkspaceInfo>
  updateDisplayName?: (token: string, workspaceId: string, displayName: string) => Promise<void>
  setMemberRole?: (token: string, workspaceId: string, userId: string, role: RoleId) => Promise<void>
  removeMember?: (token: string, workspaceId: string, userId: string) => Promise<void>
  loadState?: (token: string, workspaceId: string) => Promise<RemoteState>
  saveState?: (token: string, workspaceId: string, revision: number, payload: WorkspaceData) => Promise<RemoteState>
  subscribe?: (
    token: string,
    workspaceId: string,
    onEvent: (event: { type: string; revision?: number }) => void,
  ) => () => void
}
