import { formatShortDate } from '../lib/time'
import { deadlineLabel, needsUpdate, updateDueLabel, updateNeededLabel } from '../lib/workDates'
import type { DatedWork } from '../lib/workDates'

export function WorkDatePills({ item, today }: { item: DatedWork; today: string }) {
  const update = updateDueLabel(item)
  return (
    <div className="badge-row date-pills">
      {item.startDate ? <span className="tag">Start {formatShortDate(item.startDate)}</span> : null}
      {item.ongoing ? <span className="ongoing-pill">Ongoing</span> : <span className="tag">{deadlineLabel(item)}</span>}
      {update ? <span className="tag">{update}</span> : null}
      {needsUpdate(item, today) ? <span className="update-needed-pill">{updateNeededLabel(item, today)}</span> : null}
    </div>
  )
}
