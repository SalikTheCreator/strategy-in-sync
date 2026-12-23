import type { LiveChecklist, SisEvent } from '../types'

export function eventVisibleTo(event: SisEvent, viewerName: string | undefined): boolean {
  if (event.visibility === 'Private (Only Me)' || event.scope === 'private') {
    return event.owner === viewerName
  }
  return true
}

export function checklistVisibleTo(list: LiveChecklist, viewerName: string | undefined): boolean {
  if (list.visibility === 'Private') return list.owner === viewerName
  return true
}

export function windowLabel(start?: string, end?: string): string | null {
  if (!start && !end) return null
  if (start && end) return `${start}–${end}`
  return start ?? end ?? null
}
