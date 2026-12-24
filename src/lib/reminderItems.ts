import { formatClock } from './time'
import { occurrenceFor, patternVisibleTo, reminderDone } from './recurrence'
import type { ChecklistItem, WorkspaceData } from '../types'

export function reminderChecklistItems(
  workspace: WorkspaceData,
  viewer: string,
  today: string,
  workspaceKind: 'team' | 'family',
): ChecklistItem[] {
  return (workspace.recurringPatterns ?? [])
    .filter((pattern) => pattern.kind === 'reminder' && pattern.workspace === workspaceKind && pattern.owner === viewer)
    .filter((pattern) => patternVisibleTo(pattern, viewer))
    .map((pattern) => occurrenceFor(pattern, today, workspace.patternExceptions ?? []))
    .filter((occurrence) => occurrence && !occurrence.skip)
    .map((occurrence) => {
      const done = reminderDone(workspace.reminderCheckoffs ?? [], occurrence!.patternId, today, viewer)
      return {
        id: `sync-reminder-${occurrence!.id}`,
        title: occurrence!.title,
        priority: 'P3' as const,
        category: 'Admin' as const,
        visibility: occurrence!.visibility === 'Private (Only Me)' ? ('Private' as const) : ('Shared' as const),
        dueLabel: formatClock(occurrence!.startTime),
        assignee: viewer,
        source: occurrence!.visibility === 'Private (Only Me)' ? 'Recurring · Private' : 'Recurring · Shared',
        origin: 'reminder' as const,
        sourceId: occurrence!.patternId,
        dueDate: today,
        helpReady: done,
      }
    })
}
