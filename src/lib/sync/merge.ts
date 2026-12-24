import type { WorkspaceData } from '../../types'

function stamp(item: Record<string, unknown>): number {
  const value = item.updatedAt ?? item.archivedAt ?? item.createdAt ?? item.resolvedAt ?? 0
  return typeof value === 'number' ? value : 0
}

function mergeById<T extends { id: string }>(localList: T[] | undefined, remoteList: T[] | undefined): T[] {
  const map = new Map<string, T>()
  for (const item of localList ?? []) {
    if (item?.id) map.set(item.id, item)
  }
  for (const item of remoteList ?? []) {
    if (!item?.id) continue
    const existing = map.get(item.id)
    if (!existing) {
      map.set(item.id, item)
      continue
    }
    const localStamp = stamp(existing as unknown as Record<string, unknown>)
    const remoteStamp = stamp(item as unknown as Record<string, unknown>)
    const winner = remoteStamp >= localStamp ? item : existing
    const localItems = (existing as { items?: { id: string }[] }).items
    const remoteItems = (item as { items?: { id: string }[] }).items
    if (Array.isArray(localItems) || Array.isArray(remoteItems)) {
      map.set(item.id, { ...winner, items: mergeById(localItems, remoteItems) } as T)
    } else {
      map.set(item.id, winner)
    }
  }
  return [...map.values()]
}

export function isEmptyRemotePayload(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return true
  const value = payload as Partial<WorkspaceData>
  return !Array.isArray(value.events) && !Array.isArray(value.checklists) && !Array.isArray(value.tasks)
}

export function mergeWorkspaceData(local: WorkspaceData, remote: Partial<WorkspaceData> | WorkspaceData): WorkspaceData {
  const localCleared = local.clearedAt ?? 0
  const remoteCleared = remote.clearedAt ?? 0
  if (remoteCleared > localCleared) {
    return { ...local, ...remote, clearedAt: remoteCleared } as WorkspaceData
  }
  if (localCleared > remoteCleared) {
    return local
  }
  const next: WorkspaceData = { ...local, ...remote }
  const arrayKeys: (keyof WorkspaceData)[] = [
    'events',
    'leaveRequests',
    'checklists',
    'archivedChecklists',
    'archivedEvents',
    'archivedLeave',
    'archivedTasks',
    'resolvedHelp',
    'shiftSwaps',
    'tasks',
    'archivedChecklistItems',
    'knowledgePages',
    'archivedKnowledgePages',
    'overflowTasks',
    'helpTickets',
    'pointGifts',
    'notifications',
    'hobbyGroups',
    'socialPosts',
    'shoutOuts',
    'eomPeriods',
    'eomVotes',
    'recurringPatterns',
    'patternExceptions',
    'reminderCheckoffs',
    'peopleProfiles',
  ]
  for (const key of arrayKeys) {
    const localValue = local[key]
    const remoteValue = remote[key]
    if (Array.isArray(localValue) || Array.isArray(remoteValue)) {
      next[key] = mergeById(
        (localValue as { id: string }[] | undefined) ?? [],
        (remoteValue as { id: string }[] | undefined) ?? [],
      ) as never
    }
  }
  if (remote.purgedKnowledgeIds || local.purgedKnowledgeIds) {
    next.purgedKnowledgeIds = [...new Set([...(local.purgedKnowledgeIds ?? []), ...(remote.purgedKnowledgeIds ?? [])])]
  }
  return next
}
