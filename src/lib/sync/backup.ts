import type { WorkspaceData } from '../../types'
import type { BackupFile, BackupSummary } from './types'

const REQUIRED_ARRAYS: (keyof WorkspaceData)[] = [
  'events',
  'leaveRequests',
  'checklists',
  'tasks',
  'knowledgePages',
  'helpTickets',
  'overflowTasks',
]

export function summarizeBackup(file: BackupFile): BackupSummary {
  const data = file.workspaceData
  return {
    exportedAt: file.exportedAt,
    workspaceName: file.workspaceName,
    events: data.events?.length ?? 0,
    tasks: data.tasks?.length ?? 0,
    checklists: data.checklists?.length ?? 0,
    knowledgePages: data.knowledgePages?.length ?? 0,
    helpTickets: data.helpTickets?.length ?? 0,
    overflowTasks: data.overflowTasks?.length ?? 0,
    socialPosts: data.socialPosts?.length ?? 0,
  }
}

export function buildBackup(workspaceName: string, workspaceData: WorkspaceData): BackupFile {
  return {
    kind: 'sis-workspace-backup',
    version: 1,
    exportedAt: Date.now(),
    workspaceName,
    workspaceData,
  }
}

export function parseBackup(raw: unknown): BackupFile {
  if (!raw || typeof raw !== 'object') throw new Error('That file is not a Strategy in Sync backup.')
  const value = raw as Partial<BackupFile> & { workspaceData?: WorkspaceData }
  const data = value.workspaceData ?? (raw as WorkspaceData)
  if (!data || typeof data !== 'object') throw new Error('The backup is missing workspace data.')
  for (const key of REQUIRED_ARRAYS) {
    if (!Array.isArray(data[key])) {
      throw new Error(`The backup is missing a valid ${String(key)} list.`)
    }
  }
  return {
    kind: 'sis-workspace-backup',
    version: 1,
    exportedAt: typeof value.exportedAt === 'number' ? value.exportedAt : Date.now(),
    workspaceName: value.workspaceName || 'Imported workspace',
    workspaceData: data,
  }
}

export function downloadBackup(file: BackupFile): void {
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const stamp = new Date(file.exportedAt).toISOString().slice(0, 10)
  link.href = url
  link.download = `sis-workspace-${stamp}.json`
  link.click()
  URL.revokeObjectURL(url)
}
