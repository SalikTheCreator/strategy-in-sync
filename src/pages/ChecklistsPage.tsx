import { useMemo, useState } from 'react'
import { checklistsFor } from '../data'
import { useApp } from '../state/context'
import type { Checklist, ChecklistItem, Priority } from '../types'

const PRIORITY_ORDER: Record<Priority, number> = { P1: 0, P2: 1, P3: 2, P4: 3 }

function sortItems(items: ChecklistItem[]) {
  return [...items].sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])
}

function visibleItems(items: ChecklistItem[], viewerName: string | undefined) {
  return items.filter((item) => item.visibility !== 'Private' || item.assignee === viewerName)
}

export function ChecklistsPage() {
  const { state, persona, toggleChecklistItem, addCustomChecklist, addChecklistItem, setSubTab } = useApp()
  const [newName, setNewName] = useState('')
  const [newItem, setNewItem] = useState('')
  const workspace = persona?.workspace ?? 'team'
  const builtIn = checklistsFor(workspace)
  const currentId = state.subTabs.checklists ?? 'today'

  const checklist: Checklist | undefined = useMemo(() => {
    const custom = state.customChecklists.find((entry) => entry.id === currentId)
    if (custom) {
      return { ...custom, items: visibleItems(custom.items, persona?.name) }
    }
    const base = builtIn.find((entry) => entry.id === currentId) ?? builtIn[0]
    if (!base) return undefined
    return {
      ...base,
      items: visibleItems([...base.items, ...(state.extraItems[base.id] ?? [])], persona?.name),
    }
  }, [builtIn, currentId, persona?.name, state.customChecklists, state.extraItems])

  if (currentId === 'new') {
    return (
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>New Checklist</h2>
            <p>Name a list for today, a shift window, or a household routine.</p>
          </div>
        </div>
        <form
          className="add-row"
          onSubmit={(event) => {
            event.preventDefault()
            const name = newName.trim()
            if (!name) return
            addCustomChecklist(name)
            setNewName('')
          }}
        >
          <input
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="Checklist name"
            aria-label="Checklist name"
          />
          <button className="btn" type="submit">
            Create
          </button>
        </form>
        {state.customChecklists.length ? (
          <div className="stack" style={{ marginTop: 16 }}>
            {state.customChecklists.map((tab) => (
              <button key={tab.id} className="demo-btn" type="button" onClick={() => setSubTab('checklists', tab.id)}>
                <strong>{tab.name}</strong>
                <span>Open</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="empty">No custom checklists yet.</p>
        )}
      </section>
    )
  }

  const items = sortItems(checklist?.items ?? [])
  const openCount = items.filter((item) => !state.checklistDone[item.id]).length

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>{checklist?.name ?? 'Today'}</h2>
          <p>
            Urgent items stay at the top. {openCount} open
            {state.mode === 'power' ? ' · Power-User details on' : ' · Simple Mode'}
          </p>
        </div>
      </div>
      <div className="checklist">
        {items.map((item) => {
          const done = Boolean(state.checklistDone[item.id])
          return (
            <label key={item.id} className={`check-row ${done ? 'done' : ''}`}>
              <input
                className="check-box"
                type="checkbox"
                checked={done}
                onChange={() => toggleChecklistItem(item.id)}
              />
              <span>
                <span className="check-title">{item.title}</span>
                <span className="badge-row">
                  <span className={`badge ${item.priority.toLowerCase()}`}>{item.priority}</span>
                  <span className="tag">{item.category}</span>
                  <span
                    className={`vis ${
                      item.visibility === 'Private' ? 'private' : item.visibility.startsWith('Publishes') ? 'publish' : ''
                    }`}
                  >
                    {item.visibility}
                  </span>
                </span>
                {state.mode === 'power' ? (
                  <span className="power-meta">
                    {item.dueLabel} · {item.assignee} · {item.source}
                  </span>
                ) : (
                  <span className="power-meta">{item.dueLabel}</span>
                )}
              </span>
            </label>
          )
        })}
        {!items.length ? <p className="empty">This checklist is empty. Add the first item below.</p> : null}
      </div>
      <form
        className="add-row"
        onSubmit={(event) => {
          event.preventDefault()
          const title = newItem.trim()
          if (!title || !checklist) return
          addChecklistItem(checklist.id, title)
          setNewItem('')
        }}
      >
        <input
          value={newItem}
          onChange={(event) => setNewItem(event.target.value)}
          placeholder="Add an item"
          aria-label="Add an item"
        />
        <button className="btn secondary" type="submit">
          Add
        </button>
      </form>
    </section>
  )
}
