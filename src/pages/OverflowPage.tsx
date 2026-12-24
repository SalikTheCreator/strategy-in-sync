import { useEffect, useMemo, useState } from 'react'
import { BunnyCharm, BunnyCharmRow } from '../components/BunnyMarks'
import { BountyField } from '../components/BountyField'
import { DateFields } from '../components/DateFields'
import { DelegateModal } from '../components/DelegateModal'
import { KnowledgeChips } from '../components/KnowledgeChips'
import { Modal } from '../components/Modal'
import { NotePreview, NotesPanel } from '../components/NotesPanel'
import { WorkDatePills } from '../components/WorkDates'
import { CHECKLIST_CATEGORIES, FAMILY_CHECKLIST_CATEGORIES, PRIORITIES, TEAMS, TEAMMATES, teamLabel } from '../data'
import { giftRemaining, weekKey } from '../lib/checklistSync'
import { isDemoOverride } from '../lib/permissions'
import { isoDate } from '../lib/time'
import { dateDraftFrom, emptyDateDraft, notesOf } from '../lib/workDates'
import { useApp } from '../state/context'
import type { Category, OverflowDraft, OverflowTask, Priority, TeamId, WorkDateDraft } from '../types'

function emptyOverflowDraft(family: boolean, team: TeamId, today: string): OverflowDraft {
  return {
    title: '',
    priority: 'P3',
    category: family ? 'Home' : 'Admin',
    team,
    knowledgeIds: [],
    bounty: 0,
    ...emptyDateDraft(today),
  }
}

export function OverflowPage() {
  const {
    state,
    persona,
    now,
    postOverflowTask,
    claimOverflowTask,
    updateOverflowTask,
    addWorkNote,
    delegateWork,
    can,
    role,
    setMainTab,
    workFocus,
    clearWorkFocus,
  } = useApp()
  const family = persona?.workspace === 'family'
  const workspace = persona?.workspace ?? 'team'
  const viewer = persona?.name ?? state.session?.displayName ?? ''
  const people = (family ? ['Alex Rivera', 'Household'] : TEAMMATES.filter((name) => name !== 'Alex Rivera')).filter((name) => name !== viewer)
  const delegateOverride = isDemoOverride(role, 'canDelegateWork', state.demoAllAccess)
  const sub = state.subTabs.overflow ?? 'open'
  const today = isoDate(new Date(now))
  const categories = family ? FAMILY_CHECKLIST_CATEGORIES : CHECKLIST_CATEGORIES
  const pages = state.workspaceData.knowledgePages.filter((page) => page.workspace === workspace)
  const remaining = giftRemaining(
    state.workspaceData.pointLedgers.find((entry) => entry.name === viewer),
    weekKey(now),
  )
  const [open, setOpen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [focusNote, setFocusNote] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState<WorkDateDraft>(emptyDateDraft(today))
  const [draft, setDraft] = useState<OverflowDraft>(emptyOverflowDraft(family, persona?.teams[0] ?? 'company', today))
  const [delegateId, setDelegateId] = useState<string | null>(null)

  useEffect(() => {
    if (workFocus?.kind !== 'overflow') return
    setDetailId(workFocus.id)
    setFocusNote(Boolean(workFocus.note))
    clearWorkFocus()
  }, [clearWorkFocus, workFocus])

  const tasks = useMemo(() => {
    return state.workspaceData.overflowTasks
      .filter((task) => task.workspace === workspace)
      .filter((task) => {
        if (sub === 'mine') return task.claimedBy === viewer && task.status !== 'done'
        if (sub === 'done') return task.status === 'done'
        return task.status === 'open'
      })
  }, [state.workspaceData.overflowTasks, sub, viewer, workspace])

  const detail = state.workspaceData.overflowTasks.find((task) => task.id === detailId && task.workspace === workspace) ?? null
  const editing = state.workspaceData.overflowTasks.find((task) => task.id === editId) ?? null
  const delegating = state.workspaceData.overflowTasks.find((task) => task.id === delegateId) ?? null

  function openEdit(task: OverflowTask) {
    setEditDraft(dateDraftFrom(task, today))
    setEditId(task.id)
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>
            Overflow <BunnyCharmRow kinds={['boba', 'star']} />
          </h2>
          <p>Known team tasks with attached guides. Claim one to add it to Today.</p>
        </div>
        <button className="btn" type="button" onClick={() => setOpen(true)}>
          + Post Overflow Task
        </button>
      </div>

      <div className="stack" style={{ marginTop: 12 }}>
        {tasks.map((task) => (
          <div key={task.id} className={`item-card task-card accent-${task.priority.toLowerCase()}`}>
            <button className="task-open" type="button" onClick={() => setDetailId(task.id)}>
              <div className="task-title-row">
                <span className={`badge ${task.priority.toLowerCase()}`}>{task.priority}</span>
                <h3>{task.title}</h3>
              </div>
              <p className="muted">
                {task.category} · {family ? 'Household' : teamLabel(task.team, state.teamLabels)} · posted by {task.postedBy}
                {task.claimedBy ? ` · claimed by ${task.claimedBy}` : ''}
              </p>
              {task.bounty ? <span className="bounty-pill">{task.bounty} pt bounty</span> : null}
              <WorkDatePills item={task} today={today} />
              {task.helpers?.length ? <p className="muted">Helpers: {task.helpers.join(', ')}</p> : null}
              {task.delegatedBy ? <span className="delegated-pill">Delegated by {task.delegatedBy}</span> : null}
            </button>
            <NotePreview notes={notesOf(task)} onOpen={() => setDetailId(task.id)} />
            <KnowledgeChips
              ids={task.knowledgeIds}
              returnTab="overflow"
              link={{
                kind: 'overflow',
                id: task.id,
                title: task.title,
                description: task.history?.at(-1)?.summary ?? '',
                category: task.category,
              }}
            />
            {task.history?.length ? <p className="muted">{task.history.at(-1)?.summary}</p> : null}
            <div className="pill-row" style={{ marginTop: 10 }}>
              {task.status === 'open' ? (
                <button className="btn" type="button" onClick={() => claimOverflowTask(task.id)}>
                  Claim Task
                </button>
              ) : null}
              {task.status === 'claimed' && task.claimedBy === viewer ? (
                <button className="btn secondary" type="button" onClick={() => setMainTab('checklists')}>
                  Open on Today →
                </button>
              ) : null}
              <button className="btn secondary" type="button" onClick={() => openEdit(task)}>
                Edit dates
              </button>
              {can('canDelegateWork') ? (
                <button className="btn secondary" type="button" onClick={() => setDelegateId(task.id)}>
                  Delegate
                  {delegateOverride ? <span className="demo-override"> Demo Override</span> : null}
                </button>
              ) : null}
            </div>
          </div>
        ))}
        {!tasks.length ? (
          <p className="empty">
            <BunnyCharm kind="boba" />
            No overflow tasks in this view.
          </p>
        ) : null}
      </div>

      {open ? (
        <Modal title="Post Overflow Task" onClose={() => setOpen(false)} wide>
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault()
              if (!draft.title.trim() || !draft.knowledgeIds.length) return
              postOverflowTask(draft)
              setOpen(false)
              setDraft(emptyOverflowDraft(family, persona?.teams[0] ?? 'company', today))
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
                        {teamLabel(team.id, state.teamLabels)}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>
            <DateFields prefix="ov" draft={draft} onChange={(dates) => setDraft((current) => ({ ...current, ...dates }))} />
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
            <BountyField
              id="ov-bounty"
              value={draft.bounty}
              remaining={remaining}
              onChange={(bounty) => setDraft((current) => ({ ...current, bounty }))}
            />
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

      {delegating ? (
        <DelegateModal
          title={delegating.title}
          people={people}
          demoOverride={delegateOverride}
          onClose={() => setDelegateId(null)}
          onSubmit={(names, note) => {
            delegateWork('overflow', delegating.id, names, note)
            setDelegateId(null)
          }}
        />
      ) : null}

      {detail ? (
        <Modal
          title={detail.title}
          onClose={() => {
            setDetailId(null)
            setFocusNote(false)
          }}
          wide
        >
          <p className="muted">
            {detail.category} · posted by {detail.postedBy}
            {detail.claimedBy ? ` · claimed by ${detail.claimedBy}` : ''}
          </p>
          <WorkDatePills item={detail} today={today} />
          <KnowledgeChips
            ids={detail.knowledgeIds}
            returnTab="overflow"
            link={{
              kind: 'overflow',
              id: detail.id,
              title: detail.title,
              description: detail.history?.at(-1)?.summary ?? '',
              category: detail.category,
            }}
          />
          <div className="pill-row" style={{ marginTop: 10 }}>
            <button className="btn secondary" type="button" onClick={() => openEdit(detail)}>
              Edit dates
            </button>
            {can('canDelegateWork') ? (
              <button className="btn secondary" type="button" onClick={() => setDelegateId(detail.id)}>
                Delegate
                {delegateOverride ? <span className="demo-override"> Demo Override</span> : null}
              </button>
            ) : null}
            {detail.status === 'open' ? (
              <button className="btn" type="button" onClick={() => claimOverflowTask(detail.id)}>
                Claim Task
              </button>
            ) : null}
          </div>
          <div style={{ marginTop: 16 }}>
            <NotesPanel
              notes={notesOf(detail)}
              family={family}
              focusComposer={focusNote}
              onSubmit={(body) => addWorkNote('overflow', detail.id, body)}
            />
          </div>
        </Modal>
      ) : null}

      {editing ? (
        <Modal title="Edit overflow dates" onClose={() => setEditId(null)}>
          <DateFields prefix="ov-edit" draft={editDraft} onChange={setEditDraft} />
          <div className="pill-row" style={{ marginTop: 12 }}>
            <button
              className="btn"
              type="button"
              onClick={() => {
                updateOverflowTask(editing.id, editDraft)
                setEditId(null)
              }}
            >
              Save dates
            </button>
            <button className="btn secondary" type="button" onClick={() => setEditId(null)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}

    </section>
  )
}
