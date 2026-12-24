import { useMemo, useState } from 'react'
import { BunnyCharm, BunnyCharmRow } from '../components/BunnyMarks'
import { PurgeModal } from '../components/PurgeModal'
import { scopeLabel, teamLabel } from '../data'
import { downloadFile, stamp, toCsv } from '../lib/export'
import { formatClock, formatStamp } from '../lib/time'
import { useApp } from '../state/context'

type PurgeTarget = { kind: 'checklist' | 'event' | 'leave' | 'task' | 'help' | 'knowledge'; id: string; title: string }

export function ArchivePage() {
  const { state, persona, can, restoreChecklist, restoreChecklistItem, restoreEvent, restoreLeave, restoreTask, restoreKnowledgePage, purgeArchived, openKnowledgePage } = useApp()
  const family = persona?.workspace === 'family'
  const workspace = persona?.workspace ?? 'team'
  const sub = state.subTabs.archive ?? 'checklists'
  const [query, setQuery] = useState('')
  const [purge, setPurge] = useState<PurgeTarget | null>(null)

  const checklists = state.workspaceData.archivedChecklists.filter((entry) => entry.workspace === workspace)
  const events = state.workspaceData.archivedEvents.filter((entry) => entry.workspace === workspace)
  const leave = state.workspaceData.archivedLeave.filter((entry) => (entry.workspace ?? 'team') === workspace)
  const tasks = state.workspaceData.archivedTasks.filter((entry) => entry.workspace === workspace)
  const help = state.workspaceData.resolvedHelp.filter((entry) => entry.workspace === workspace)
  const knowledge = (state.workspaceData.archivedKnowledgePages ?? []).filter((entry) => entry.workspace === workspace)
  const checklistItems = state.workspaceData.archivedChecklistItems.filter((entry) => entry.workspace === workspace)

  const needle = query.trim().toLowerCase()
  const match = (value: string) => !needle || value.toLowerCase().includes(needle)

  const visibleChecklists = checklists.filter((entry) => match(`${entry.name} ${entry.archivedBy} ${entry.archiveReason}`))
  const visibleChecklistItems = checklistItems.filter((entry) =>
    match(`${entry.item.title} ${entry.checklistName} ${entry.archivedBy} ${entry.reason}`),
  )
  const visibleEvents = events.filter((entry) => match(`${entry.title} ${entry.category} ${entry.archivedBy}`))
  const visibleLeave = leave.filter((entry) => match(`${entry.person} ${entry.note} ${entry.status}`))
  const visibleTasks = tasks.filter((entry) =>
    match(`${entry.title} ${entry.assignees?.join(' ') ?? entry.owner ?? ''} ${entry.description ?? entry.note ?? ''}`),
  )
  const visibleHelp = help.filter((entry) => match(`${entry.title} ${entry.from} ${entry.resolution}`))
  const visibleKnowledge = knowledge.filter((entry) => match(`${entry.title} ${entry.summary} ${entry.category} ${entry.archivedBy}`))

  const exportRows = useMemo(() => {
    if (sub === 'events') {
      return [
        ...visibleEvents.map((entry) => ({
          type: 'event',
          title: entry.title,
          date: entry.date,
          detail: `${formatClock(entry.startTime)}-${formatClock(entry.endTime)}`,
          owner: entry.owner,
          archivedBy: entry.archivedBy,
          archivedAt: formatStamp(entry.archivedAt),
        })),
        ...visibleLeave.map((entry) => ({
          type: 'leave',
          title: `${entry.person} leave`,
          date: `${entry.start} to ${entry.end}`,
          detail: entry.status,
          owner: entry.person,
          archivedBy: entry.archivedBy,
          archivedAt: formatStamp(entry.archivedAt),
        })),
      ]
    }
    if (sub === 'tasks') {
      return visibleTasks.map((entry) => ({
        title: entry.title,
        owner: entry.assignees?.join(', ') ?? entry.owner ?? '',
        team: teamLabel(entry.team, state.teamLabels),
        priority: entry.priority,
        note: entry.description ?? entry.note ?? '',
        archivedBy: entry.archivedBy,
        archivedAt: formatStamp(entry.archivedAt),
      }))
    }
    if (sub === 'help') {
      return visibleHelp.map((entry) => ({
        title: entry.title,
        from: entry.from,
        resolvedBy: entry.resolvedBy,
        resolution: entry.resolution,
        resolvedAt: formatStamp(entry.resolvedAt),
        knowledgeId: entry.knowledgeId ?? '',
        details: entry.details ?? '',
      }))
    }
    if (sub === 'knowledge') {
      return visibleKnowledge.map((entry) => ({
        title: entry.title,
        category: entry.category,
        summary: entry.summary,
        version: entry.version,
        archivedBy: entry.archivedBy,
        archivedAt: formatStamp(entry.archivedAt),
      }))
    }
    return [
      ...visibleChecklists.map((entry) => ({
        type: 'checklist',
        name: entry.name,
        reason: entry.archiveReason,
        owner: entry.owner,
        items: entry.items.length,
        archivedBy: entry.archivedBy,
        archivedAt: formatStamp(entry.archivedAt),
      })),
      ...visibleChecklistItems.map((entry) => ({
        type: 'checklist-item',
        name: entry.item.title,
        reason: entry.reason,
        owner: entry.checklistName,
        items: 1,
        archivedBy: entry.archivedBy,
        archivedAt: formatStamp(entry.archivedAt),
      })),
    ]
  }, [sub, state.teamLabels, visibleChecklistItems, visibleChecklists, visibleEvents, visibleHelp, visibleKnowledge, visibleLeave, visibleTasks])

  function exportAs(format: 'csv' | 'json') {
    if (!can('canExportArchive')) return
    const filename = `sis-archive-${sub}-${stamp()}.${format}`
    if (format === 'json') downloadFile(filename, JSON.stringify(exportRows, null, 2), 'application/json')
    else downloadFile(filename, toCsv(exportRows), 'text/csv')
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>
            Archive <BunnyCharmRow kinds={['kitty', 'star']} />
          </h2>
          <p>
            {family
              ? 'Completed household lists, past plans, finished tasks, and resolved notes.'
              : 'Completed or deleted checklists, archived events, finished tasks, resolved help, and archived Knowledge pages.'}
          </p>
        </div>
        <div className="pill-row">
          {can('canExportArchive') ? (
            <>
              <button className="btn secondary" type="button" onClick={() => exportAs('csv')}>
                Export CSV
              </button>
              <button className="btn secondary" type="button" onClick={() => exportAs('json')}>
                Export JSON
              </button>
            </>
          ) : null}
        </div>
      </div>

      <div className="filter-bar">
        <input
          className="search-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search archive"
          aria-label="Search archive"
        />
      </div>

      {sub === 'checklists' ? (
        <div className="stack">
          {visibleChecklists.map((entry) => (
            <div key={entry.id} className="item-card">
              <div className="row-between">
                <div>
                  <h3>{entry.name}</h3>
                  <p className="muted">
                    {entry.archiveReason === 'completed' ? 'Completed' : 'Deleted'} by {entry.archivedBy} ·{' '}
                    {formatStamp(entry.archivedAt)} · {entry.items.length} items
                  </p>
                </div>
              </div>
              <ul className="archive-items">
                {entry.items.map((item) => (
                  <li key={item.id}>
                    <span className={`badge ${item.priority.toLowerCase()}`}>{item.priority}</span> {item.title}
                  </li>
                ))}
              </ul>
              <div className="pill-row" style={{ marginTop: 10 }}>
                {can('canRestoreArchive') ? (
                  <button className="btn" type="button" onClick={() => restoreChecklist(entry.id)}>
                    Restore
                  </button>
                ) : null}
                {can('canPurgeArchive') ? (
                  <button
                    className="btn secondary"
                    type="button"
                    onClick={() => setPurge({ kind: 'checklist', id: entry.id, title: entry.name })}
                  >
                    Permanent Delete
                  </button>
                ) : null}
              </div>
            </div>
          ))}
          {visibleChecklistItems.map((entry) => (
            <div key={entry.id} className="item-card">
              <h3>{entry.item.title}</h3>
              <p className="muted">
                Personal Archive · {entry.checklistName} · {entry.reason === 'completed' ? 'Completed' : 'Removed'} by {entry.archivedBy} ·{' '}
                {formatStamp(entry.archivedAt)}
              </p>
              <div className="pill-row" style={{ marginTop: 10 }}>
                {can('canRestoreArchive') || entry.archivedBy === (persona?.name ?? state.session?.displayName) ? (
                  <button className="btn" type="button" onClick={() => restoreChecklistItem(entry.id)}>
                    Restore
                  </button>
                ) : null}
              </div>
            </div>
          ))}
          {!visibleChecklists.length && !visibleChecklistItems.length ? (
            <p className="empty">
              <BunnyCharm kind="bunny" />
              No archived checklists yet.
            </p>
          ) : null}
        </div>
      ) : null}

      {sub === 'events' ? (
        <div className="stack">
          {visibleLeave.map((entry) => (
            <div key={entry.id} className="item-card">
              <h3>
                {entry.person} · {entry.leaveType ?? 'PTO'}
              </h3>
              <p className="muted">
                {entry.start} → {entry.end} · {entry.status} · archived by {entry.archivedBy} · {formatStamp(entry.archivedAt)}
              </p>
              <div className="pill-row" style={{ marginTop: 10 }}>
                {can('canRestoreArchive') ? (
                  <button className="btn" type="button" onClick={() => restoreLeave(entry.id)}>
                    Restore
                  </button>
                ) : null}
                {can('canPurgeArchive') ? (
                  <button
                    className="btn secondary"
                    type="button"
                    onClick={() => setPurge({ kind: 'leave', id: entry.id, title: `${entry.person} leave` })}
                  >
                    Permanent Delete
                  </button>
                ) : null}
              </div>
            </div>
          ))}
          {visibleEvents.map((entry) => (
            <div key={entry.id} className="item-card">
              <h3>{entry.title}</h3>
              <p className="muted">
                {entry.date} · {formatClock(entry.startTime)} · {scopeLabel(entry.scope, state.teamLabels)} · archived by {entry.archivedBy} ·{' '}
                {formatStamp(entry.archivedAt)}
              </p>
              <div className="pill-row" style={{ marginTop: 10 }}>
                {can('canRestoreArchive') && !entry.leaveId ? (
                  <button className="btn" type="button" onClick={() => restoreEvent(entry.id)}>
                    Restore
                  </button>
                ) : null}
                {can('canPurgeArchive') ? (
                  <button
                    className="btn secondary"
                    type="button"
                    onClick={() => setPurge({ kind: 'event', id: entry.id, title: entry.title })}
                  >
                    Permanent Delete
                  </button>
                ) : null}
              </div>
            </div>
          ))}
          {!visibleEvents.length && !visibleLeave.length ? (
            <p className="empty">
              <BunnyCharm kind="star" />
              No archived events yet.
            </p>
          ) : null}
        </div>
      ) : null}

      {sub === 'tasks' ? (
        <div className="stack">
          {visibleTasks.map((entry) => (
            <div key={entry.id} className="item-card">
              <div className="row-between">
                <div className="task-title-row">
                  <span className={`badge ${entry.priority.toLowerCase()}`}>{entry.priority}</span>
                  <h3>{entry.title}</h3>
                </div>
              </div>
              <p className="muted">
                {(entry.assignees ?? [entry.owner]).filter(Boolean).join(', ')} · {family ? 'Household' : teamLabel(entry.team, state.teamLabels)} ·{' '}
                {entry.description || entry.note} · {formatStamp(entry.archivedAt)}
              </p>
              <div className="pill-row" style={{ marginTop: 10 }}>
                {can('canRestoreArchive') ? (
                  <button className="btn" type="button" onClick={() => restoreTask(entry.id)}>
                    Restore
                  </button>
                ) : null}
                {can('canPurgeArchive') ? (
                  <button
                    className="btn secondary"
                    type="button"
                    onClick={() => setPurge({ kind: 'task', id: entry.id, title: entry.title })}
                  >
                    Permanent Delete
                  </button>
                ) : null}
              </div>
            </div>
          ))}
          {!visibleTasks.length ? (
            <p className="empty">
              <BunnyCharm kind="boba" />
              No archived tasks match this search.
            </p>
          ) : null}
        </div>
      ) : null}

      {sub === 'help' ? (
        <div className="stack">
          {visibleHelp.map((entry) => (
            <div key={entry.id} className="item-card">
              <h3>{entry.title}</h3>
              <p className="muted">
                {entry.from} · resolved by {entry.resolvedBy} · {formatStamp(entry.resolvedAt)}
              </p>
              <p style={{ marginTop: 8 }}>{entry.resolution}</p>
              {entry.details ? <p className="muted">{entry.details}</p> : null}
              {entry.knowledgeId ? (
                <button
                  className="knowledge-chip"
                  type="button"
                  onClick={() => openKnowledgePage(entry.knowledgeId!, { returnTab: 'archive', returnSubTab: 'help' })}
                >
                  {state.workspaceData.knowledgePages.find((page) => page.id === entry.knowledgeId)?.title ??
                    state.workspaceData.archivedKnowledgePages?.find((page) => page.id === entry.knowledgeId)?.title ??
                    entry.knowledgeId}
                </button>
              ) : null}
              {can('canPurgeArchive') ? (
                <div className="pill-row" style={{ marginTop: 10 }}>
                  <button
                    className="btn secondary"
                    type="button"
                    onClick={() => setPurge({ kind: 'help', id: entry.id, title: entry.title })}
                  >
                    Permanent Delete
                  </button>
                </div>
              ) : null}
            </div>
          ))}
          {!visibleHelp.length ? (
            <p className="empty">
              <BunnyCharm kind="kitty" />
              No resolved help matches this search.
            </p>
          ) : null}
        </div>
      ) : null}

      {sub === 'knowledge' ? (
        <div className="stack">
          {visibleKnowledge.map((entry) => (
            <div key={entry.id} className="item-card">
              <h3>{entry.title}</h3>
              <p className="muted">
                {entry.category} · v{entry.version} · archived by {entry.archivedBy} · {formatStamp(entry.archivedAt)}
              </p>
              <p style={{ marginTop: 8 }}>{entry.summary}</p>
              <div className="pill-row" style={{ marginTop: 10 }}>
                {can('canRestoreArchive') ? (
                  <button className="btn" type="button" onClick={() => restoreKnowledgePage(entry.id)}>
                    Restore
                  </button>
                ) : null}
                {can('canPurgeArchive') ? (
                  <button
                    className="btn secondary"
                    type="button"
                    onClick={() => setPurge({ kind: 'knowledge', id: entry.id, title: entry.title })}
                  >
                    Permanent Delete
                  </button>
                ) : null}
              </div>
            </div>
          ))}
          {!visibleKnowledge.length ? (
            <p className="empty">
              <BunnyCharm kind="heart" />
              No archived Knowledge pages yet.
            </p>
          ) : null}
        </div>
      ) : null}

      {purge ? (
        <PurgeModal
          title={purge.title}
          demoAllAccess={state.demoAllAccess}
          onClose={() => setPurge(null)}
          onConfirm={() => {
            purgeArchived(purge.kind, purge.id)
            setPurge(null)
          }}
        />
      ) : null}
    </section>
  )
}
