import { useMemo, useState } from 'react'
import { Modal } from '../components/Modal'
import { PointsCard } from '../components/PointsCard'
import { CHECKLIST_CATEGORIES, FAMILY_CHECKLIST_CATEGORIES, PRIORITIES, TEAMS, teamLabel } from '../data'
import { giftRemaining, weekKey } from '../lib/checklistSync'
import { useApp } from '../state/context'
import type { Category, OverflowDraft, Priority, TeamId } from '../types'

export function OverflowPage() {
  const { state, persona, now, postOverflowTask, claimOverflowTask, setMainTab } = useApp()
  const family = persona?.workspace === 'family'
  const workspace = persona?.workspace ?? 'team'
  const viewer = persona?.name ?? state.session?.displayName ?? ''
  const sub = state.subTabs.overflow ?? 'open'
  const categories = family ? FAMILY_CHECKLIST_CATEGORIES : CHECKLIST_CATEGORIES
  const pages = state.workspaceData.knowledgePages.filter((page) => page.workspace === workspace)
  const remaining = giftRemaining(
    state.workspaceData.pointLedgers.find((entry) => entry.name === viewer),
    weekKey(now),
  )
  const [open, setOpen] = useState(false)
  const [guideId, setGuideId] = useState<string | null>(null)
  const [draft, setDraft] = useState<OverflowDraft>({
    title: '',
    priority: 'P3',
    category: family ? 'Home' : 'Admin',
    team: persona?.teams[0] ?? 'company',
    knowledgeIds: [],
    bounty: 0,
  })

  const tasks = useMemo(() => {
    return state.workspaceData.overflowTasks
      .filter((task) => task.workspace === workspace)
      .filter((task) => {
        if (sub === 'mine') return task.claimedBy === viewer && task.status !== 'done'
        if (sub === 'done') return task.status === 'done'
        return task.status === 'open'
      })
  }, [state.workspaceData.overflowTasks, sub, viewer, workspace])

  const guide = pages.find((page) => page.id === guideId) ?? null

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Overflow</h2>
          <p>Known team tasks with attached guides. Claim one to add it to Today.</p>
        </div>
        <button className="btn" type="button" onClick={() => setOpen(true)}>
          + Post Overflow Task
        </button>
      </div>

      <PointsCard />

      <div className="stack" style={{ marginTop: 12 }}>
        {tasks.map((task) => (
          <div key={task.id} className={`item-card task-card accent-${task.priority.toLowerCase()}`}>
            <div className="task-title-row">
              <span className={`badge ${task.priority.toLowerCase()}`}>{task.priority}</span>
              <h3>{task.title}</h3>
            </div>
            <p className="muted">
              {task.category} · {family ? 'Household' : teamLabel(task.team)} · posted by {task.postedBy}
              {task.claimedBy ? ` · claimed by ${task.claimedBy}` : ''}
              {task.bounty ? ` · ${task.bounty} pt bounty` : ''}
            </p>
            <div className="pill-row" style={{ marginTop: 8 }}>
              {task.knowledgeIds.map((id) => {
                const page = pages.find((entry) => entry.id === id)
                if (!page) return null
                return (
                  <button key={id} className="knowledge-chip" type="button" onClick={() => setGuideId(id)}>
                    {page.title}
                  </button>
                )
              })}
            </div>
            {task.history?.length ? <p className="muted">{task.history.at(-1)?.summary}</p> : null}
            {task.status === 'open' ? (
              <button className="btn" type="button" style={{ marginTop: 10 }} onClick={() => claimOverflowTask(task.id)}>
                Claim Task
              </button>
            ) : null}
            {task.status === 'claimed' && task.claimedBy === viewer ? (
              <button className="btn secondary" type="button" style={{ marginTop: 10 }} onClick={() => setMainTab('checklists')}>
                Open on Today →
              </button>
            ) : null}
          </div>
        ))}
        {!tasks.length ? <p className="empty">No overflow tasks in this view.</p> : null}
      </div>

      {open ? (
        <Modal title="Post Overflow Task" onClose={() => setOpen(false)}>
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault()
              if (!draft.title.trim() || !draft.knowledgeIds.length) return
              postOverflowTask(draft)
              setOpen(false)
              setDraft({ ...draft, title: '', knowledgeIds: [], bounty: 0 })
            }}
          >
            <div className="field">
              <label htmlFor="ov-title">Title</label>
              <input id="ov-title" value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} />
            </div>
            <div className="form-split">
              <div className="field">
                <label htmlFor="ov-priority">Priority</label>
                <select id="ov-priority" value={draft.priority} onChange={(event) => setDraft((current) => ({ ...current, priority: event.target.value as Priority }))}>
                  {PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="ov-category">Category</label>
                <select id="ov-category" value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value as Category }))}>
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
              {!family ? (
                <div className="field">
                  <label htmlFor="ov-team">Team</label>
                  <select id="ov-team" value={draft.team} onChange={(event) => setDraft((current) => ({ ...current, team: event.target.value as TeamId }))}>
                    {TEAMS.map((team) => (
                      <option key={team.id} value={team.id}>
                        {team.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>
            <div className="field">
              <span className="field-label">Knowledge pages</span>
              <div className="assignee-picks">
                {pages.map((page) => (
                  <label key={page.id} className="choice-row">
                    <input
                      type="checkbox"
                      checked={draft.knowledgeIds.includes(page.id)}
                      onChange={() =>
                        setDraft((current) => ({
                          ...current,
                          knowledgeIds: current.knowledgeIds.includes(page.id)
                            ? current.knowledgeIds.filter((id) => id !== page.id)
                            : [...current.knowledgeIds, page.id],
                        }))
                      }
                    />
                    {page.title}
                  </label>
                ))}
              </div>
            </div>
            <div className="field">
              <label htmlFor="ov-bounty">Point Bounty ({remaining} left to gift this week)</label>
              <input
                id="ov-bounty"
                type="number"
                min={0}
                max={remaining}
                value={draft.bounty}
                onChange={(event) => setDraft((current) => ({ ...current, bounty: Number(event.target.value) }))}
              />
            </div>
            <div className="pill-row">
              <button className="btn" type="submit">
                Post task
              </button>
              <button className="btn secondary" type="button" onClick={() => setOpen(false)}>
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {guide ? (
        <Modal title={guide.title} onClose={() => setGuideId(null)}>
          <p className="muted">{guide.category}</p>
          <p style={{ marginTop: 8 }}>{guide.body}</p>
        </Modal>
      ) : null}
    </section>
  )
}
