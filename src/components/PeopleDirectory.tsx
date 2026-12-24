import { useMemo, useState } from 'react'
import { TEAMS, teamLabel } from '../data'
import { ROLE_LABELS } from '../lib/permissions'
import { availabilityStatus, timeZoneLabel } from '../lib/recurrence'
import { useWorkspaceRoster } from '../lib/roster'
import { isoDate } from '../lib/time'
import { useApp } from '../state/context'
import { PresenceDot } from './PresenceDot'

export function PeopleDirectory() {
  const { state, persona, now, openProfile, openDirectMessage } = useApp()
  const roster = useWorkspaceRoster()
  const viewer = persona?.name ?? state.session?.displayName ?? ''
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('all')
  const today = isoDate(new Date(now))
  const family = persona?.workspace === 'family'

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return roster.filter((person) => {
      if (group !== 'all' && person.team !== group) return false
      if (!needle) return true
      const clubs = (state.workspaceData.socialPosts ?? [])
        .filter((post) => post.author === person.name)
        .map((post) => state.workspaceData.hobbyGroups.find((entry) => entry.id === post.groupId)?.name ?? '')
      const bio = state.workspaceData.peopleProfiles.find((entry) => entry.name === person.name)?.bio ?? ''
      const haystack = [
        person.name,
        ROLE_LABELS[person.role],
        teamLabel(person.team, state.teamLabels),
        person.email,
        bio,
        ...clubs,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(needle)
    })
  }, [group, query, roster, state.teamLabels, state.workspaceData.hobbyGroups, state.workspaceData.peopleProfiles, state.workspaceData.socialPosts])

  return (
    <>
      <div className="panel-head">
        <div>
          <h2>People</h2>
          <p>Search the workspace roster, open a profile, or start a direct message.</p>
        </div>
      </div>
      <div className="filter-bar people-filters">
        <input
          aria-label="Search people"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name, role, group, or hobby"
        />
        {!family ? (
          <select aria-label="Filter by group" value={group} onChange={(event) => setGroup(event.target.value)}>
            <option value="all">All groups</option>
            {TEAMS.map((team) => (
              <option key={team.id} value={team.id}>
                {teamLabel(team.id, state.teamLabels)}
              </option>
            ))}
          </select>
        ) : null}
      </div>
      <div className="people-grid">
        {visible.map((person) => {
          const status = availabilityStatus(state.workspaceData, person.name, today, new Date(now))
          return (
            <article key={person.name} className="item-card people-card">
              <div className="row-between">
                <div>
                  <h3 className="people-name">
                    <PresenceDot name={person.name} showLabel />
                    {person.name}
                  </h3>
                  <p className="muted">
                    <span className="pill">{ROLE_LABELS[person.role]}</span>
                    {!family ? ` · ${teamLabel(person.team, state.teamLabels)}` : ''}
                  </p>
                </div>
              </div>
              <p className="muted" style={{ marginTop: 8 }}>
                {timeZoneLabel(person.timeZone)}
              </p>
              <p className="muted">{status}</p>
              <div className="pill-row" style={{ marginTop: 10 }}>
                <button className="btn secondary compact" type="button" onClick={() => openProfile(person.name)}>
                  View Profile
                </button>
                {person.name !== viewer ? (
                  <button className="btn compact" type="button" onClick={() => openDirectMessage(person.name)}>
                    Message
                  </button>
                ) : null}
              </div>
            </article>
          )
        })}
      </div>
      {!visible.length ? <p className="empty">No matching people in this workspace.</p> : null}
    </>
  )
}
