import {
  FAMILY_EVENTS,
  FAMILY_KNOWLEDGE,
  FAMILY_WORK,
  HELP_THREADS,
  KNOWLEDGE,
  TEAM_EVENTS,
  TEAMMATES,
  WORK_ITEMS,
  teamLabel,
} from '../data'
import { useApp } from '../state/context'

export function EventsPage() {
  const { state, persona } = useApp()
  const family = persona?.workspace === 'family'
  const sub = state.subTabs.events ?? 'upcoming'
  const events = family ? FAMILY_EVENTS : TEAM_EVENTS
  const title =
    sub === 'team'
      ? family
        ? 'Household'
        : 'Team Events'
      : sub === 'milestones'
        ? 'Milestones'
        : sub === 'new'
          ? 'New Event'
          : 'Upcoming'

  const list =
    sub === 'team'
      ? events.filter((event) => (family ? event.kind !== 'family' : event.team !== 'company'))
      : sub === 'milestones'
        ? events.filter((event) => event.kind === 'deadline' || event.title.toLowerCase().includes('holiday'))
        : events

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          <p>
            {family
              ? 'School runs, household plans, and dates the family should see coming.'
              : 'Shift meetings, coverage dates, and publish windows for Northstar Ops.'}
          </p>
        </div>
      </div>
      {sub === 'new' ? (
        <div className="item-card">
          <h3>Draft a new event</h3>
          <p className="muted">
            {family
              ? 'Add a pickup, appointment, or family reminder. Saving lands in a later step.'
              : 'Add a standup, coverage huddle, or publish window. Saving lands in a later step.'}
          </p>
        </div>
      ) : (
        <div className="stack">
          {list.map((event) => (
            <div key={event.id} className="item-card">
              <h3>{event.title}</h3>
              <p className="muted">
                {event.date} · {event.time} · {family ? 'Household' : teamLabel(event.team)}
              </p>
            </div>
          ))}
          {sub === 'milestones' ? (
            <div className="item-card">
              <h3>{family ? 'New Year’s Eve plan' : 'Thursday 9 AM publish window'}</h3>
              <p className="muted">
                {family
                  ? 'Household milestones stay visible to everyone in the family workspace.'
                  : 'Private drafts stay hidden until the scheduled publish.'}
              </p>
            </div>
          ) : null}
          {!list.length && sub !== 'milestones' ? <p className="empty">Nothing in this view yet.</p> : null}
        </div>
      )}
    </section>
  )
}

export function ActiveWorkPage() {
  const { state, persona } = useApp()
  const family = persona?.workspace === 'family'
  const sub = state.subTabs['active-work'] ?? 'mine'
  const items = family ? FAMILY_WORK : WORK_ITEMS
  const filtered =
    sub === 'blocked'
      ? items.filter((item) => item.status === 'blocked')
      : sub === 'done'
        ? items.filter((item) => item.status === 'done')
        : sub === 'mine'
          ? items.filter((item) => item.owner === persona?.name)
          : items

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>
            {sub === 'board'
              ? family
                ? 'Household Board'
                : 'Team Board'
              : sub === 'blocked'
                ? family
                  ? 'Waiting'
                  : 'Blocked'
                : sub === 'done'
                  ? 'Done Today'
                  : family
                    ? 'My List'
                    : 'My Queue'}
          </h2>
          <p>
            {family
              ? 'What the household is doing now, waiting on, or already finished.'
              : 'A live picture of what is moving, waiting, or already closed.'}
          </p>
        </div>
      </div>
      <div className="stack">
        {filtered.map((item) => (
          <div key={item.id} className="item-card">
            <div className="row-between">
              <h3>{item.title}</h3>
              <span className={`badge ${item.priority.toLowerCase()}`}>{item.priority}</span>
            </div>
            <p className="muted">
              {item.owner} · {family ? 'Household' : teamLabel(item.team)} · {item.status}
            </p>
          </div>
        ))}
        {!filtered.length ? <p className="empty">Nothing in this view right now.</p> : null}
      </div>
    </section>
  )
}

export function HelpPage() {
  const { state, persona } = useApp()
  const family = persona?.workspace === 'family'
  const sub = state.subTabs.help ?? 'new'

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>
            {sub === 'open' ? 'Open Threads' : sub === 'mentors' ? (family ? 'Household' : 'Mentors') : sub === 'faq' ? 'FAQ' : 'New Request'}
          </h2>
          <p>
            {family
              ? 'Ask the household, pick up an open note, or start from a short answer.'
              : 'Ask a teammate, pick up an open thread, or start from a short answer.'}
          </p>
        </div>
      </div>
      {sub === 'new' ? (
        <div className="stack">
          <div className="field">
            <label htmlFor="help-title">What do you need?</label>
            <input
              id="help-title"
              placeholder={family ? 'Example: Can someone cover pickup on Thursday?' : 'Example: How do I correct a missed punch?'}
            />
          </div>
          <div className="field">
            <label htmlFor="help-body">Details</label>
            <textarea
              id="help-body"
              rows={4}
              placeholder={family ? 'Add the day, place, or person if you have it.' : 'Add the store, time, or ticket if you have it.'}
            />
          </div>
          <button className="btn" type="button">
            Save draft request
          </button>
        </div>
      ) : null}
      {sub === 'open' ? (
        <div className="stack">
          {(family
            ? [
                { id: 'fh1', title: 'Who is covering Thursday pickup?', from: 'Alex Rivera', status: 'open', updated: '20 min ago' },
                { id: 'fh2', title: 'Community center invoice question', from: 'Household', status: 'waiting', updated: 'Yesterday' },
              ]
            : HELP_THREADS
          ).map((thread) => (
            <div key={thread.id} className="item-card">
              <h3>{thread.title}</h3>
              <p className="muted">
                {thread.from} · {thread.status} · {thread.updated}
              </p>
            </div>
          ))}
        </div>
      ) : null}
      {sub === 'mentors' ? (
        <div className="stack">
          {(family ? ['Alex Rivera', 'Household'] : TEAMMATES.filter((name) => name !== 'Alex Rivera')).map((name) => (
            <div key={name} className="item-card">
              <h3>{name}</h3>
              <p className="muted">
                {family ? 'Available for a pickup swap or a second look at the plan.' : 'Available for a quick handoff or a second look.'}
              </p>
            </div>
          ))}
        </div>
      ) : null}
      {sub === 'faq' ? (
        <div className="stack">
          <div className="item-card">
            <h3>{family ? 'Where do private notes stay?' : 'When does a private item publish?'}</h3>
            <p className="muted">
              {family
                ? 'Private household notes stay with the person who wrote them.'
                : 'Items marked Publishes Thu 9 AM stay hidden until that window.'}
            </p>
          </div>
          <div className="item-card">
            <h3>What is Simple Mode?</h3>
            <p className="muted">Simple Mode keeps the day short: title, priority, category, and due time.</p>
          </div>
        </div>
      ) : null}
    </section>
  )
}

export function OverflowPage() {
  const { state, persona } = useApp()
  const family = persona?.workspace === 'family'
  const sub = state.subTabs.overflow ?? 'inbox'
  const copy: Record<string, { title: string; body: string }> = family
    ? {
        inbox: { title: 'Inbox', body: 'Loose household notes wait here until they have a home.' },
        later: { title: 'Later', body: 'Parked chores that should not compete with today’s pickup.' },
        delegated: { title: 'Shared Out', body: 'Tasks handed to someone else in the household.' },
        archive: { title: 'Archive', body: 'Finished notes kept for the next similar week.' },
      }
    : {
        inbox: { title: 'Inbox', body: 'Unsorted notes and handoffs land here until you place them.' },
        later: { title: 'Later', body: 'Parked items that should not compete with today’s P1 work.' },
        delegated: { title: 'Delegated', body: 'Work you handed to Devon, Priya, Jordan, or Samira.' },
        archive: { title: 'Archive', body: 'Closed notes kept for the next similar shift.' },
      }
  const view = copy[sub] ?? copy.inbox
  const cards = family
    ? sub === 'later'
      ? [{ title: 'Look up weekend museum hours', meta: 'Parked until Friday evening' }]
      : sub === 'delegated'
        ? [{ title: 'Return the library books', meta: 'Shared with the household' }]
        : sub === 'archive'
          ? [{ title: 'Last week’s grocery run', meta: 'Closed Sunday evening' }]
          : [{ title: 'Ask about Thursday pickup', meta: 'Captured after school · not placed yet' }]
    : sub === 'later'
      ? [{ title: 'Rewrite the punch-rounding note', meta: 'Parked until Thursday publish' }]
      : sub === 'delegated'
        ? [{ title: 'Ask Samira about the aging ticket export', meta: 'Handed to ServiceNow' }]
        : sub === 'archive'
          ? [{ title: 'Monday opening sweep', meta: 'Closed after standup' }]
          : [
              { title: 'Store 14 radio check', meta: 'Captured during standup · waiting for a home on Active Work' },
              { title: 'Confirm late-shift radio batteries', meta: 'Inbox note from Devon Brooks' },
            ]

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>{view.title}</h2>
          <p>{view.body}</p>
        </div>
      </div>
      <div className="stack">
        {cards.map((card) => (
          <div key={card.title} className="item-card">
            <h3>{card.title}</h3>
            <p className="muted">{card.meta}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

export function KnowledgePage() {
  const { state, persona } = useApp()
  const family = persona?.workspace === 'family'
  const sub = state.subTabs.knowledge ?? 'playbooks'
  const catalog = family ? FAMILY_KNOWLEDGE : KNOWLEDGE
  const section =
    sub === 'howtos' ? 'How-Tos' : sub === 'contacts' ? 'Contacts' : sub === 'search' ? 'Search' : 'Playbooks'
  const articles = catalog.filter((article) => (sub === 'search' ? true : article.section === section))

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>{sub === 'playbooks' && family ? 'Home Playbooks' : section}</h2>
          <p>
            {family
              ? 'Short household playbooks and contacts for the next easy step.'
              : 'Short playbooks and contacts for the lowest-friction next step.'}
          </p>
        </div>
      </div>
      {sub === 'search' ? (
        <div className="field">
          <label htmlFor="knowledge-search">Search knowledge</label>
          <input id="knowledge-search" placeholder={family ? 'Try pickup, groceries, or weekend' : 'Try punch, geofence, or publish'} />
        </div>
      ) : null}
      {sub === 'contacts' ? (
        <div className="stack">
          {family ? (
            <>
              <div className="item-card">
                <h3>School office</h3>
                <p className="muted">Pickup changes and early dismissal</p>
              </div>
              <div className="item-card">
                <h3>Community center</h3>
                <p className="muted">Classes, invoices, and room booking</p>
              </div>
            </>
          ) : (
            <>
              <div className="item-card">
                <h3>Timeclock · Maya Chen</h3>
                <p className="muted">Punch exceptions and daily totals</p>
              </div>
              <div className="item-card">
                <h3>ServiceNow · Priya Patel</h3>
                <p className="muted">Incident notes and aging tickets</p>
              </div>
              <div className="item-card">
                <h3>Jira · Jordan Lee</h3>
                <p className="muted">Board hygiene and enhancement tracking</p>
              </div>
              <div className="item-card">
                <h3>Management · Elena Torres</h3>
                <p className="muted">Coverage, PTO, and Thursday publish</p>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="stack">
          {articles.map((article) => (
            <div key={article.id} className="item-card">
              <h3>{article.title}</h3>
              <p className="muted">{article.summary}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
