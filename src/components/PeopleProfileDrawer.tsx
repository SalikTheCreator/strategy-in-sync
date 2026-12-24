import { useState } from 'react'
import { TEAMS, teamLabel } from '../data'
import { ROLE_LABELS } from '../lib/permissions'
import {
  approvedPtoOn,
  localTimeLabel,
  occurrenceFor,
  patternSummary,
  profileFor,
  TIME_ZONES,
  timeZoneLabel,
  weekDates,
  workOccurrencesFor,
} from '../lib/recurrence'
import { useWorkspaceRoster } from '../lib/roster'
import { formatClock, isoDate } from '../lib/time'
import { useApp } from '../state/context'
import type { PeopleProfile, TeamId } from '../types'
import { PresenceDot } from './PresenceDot'

export function PeopleProfileDrawer() {
  const { state, persona, now, profileName, closeProfile, savePeopleProfile, openDirectMessage } = useApp()
  const roster = useWorkspaceRoster()
  const viewer = persona?.name ?? state.session?.displayName ?? ''
  const [editing, setEditing] = useState(false)
  if (!profileName) return null

  const rosterPerson = roster.find((entry) => entry.name === profileName)
  const stored = profileFor(state.workspaceData.peopleProfiles ?? [], profileName)
  const profile =
    stored ??
    ({
      id: profileName,
      name: profileName,
      role: rosterPerson?.role ?? 'employee',
      team: rosterPerson?.team ?? 'company',
      timeZone: rosterPerson?.timeZone ?? 'America/Indiana/Indianapolis',
      bio: '',
      updatedAt: 0,
    } satisfies PeopleProfile)
  const mine = viewer === profile.name
  const today = new Date(now)
  const todayKey = isoDate(today)
  const week = weekDates(todayKey)
  const patterns = (state.workspaceData.recurringPatterns ?? []).filter(
    (pattern) => pattern.owner === profile.name && pattern.kind === 'work' && !pattern.archived,
  )
  const upcomingPto = (state.workspaceData.leaveRequests ?? []).filter(
    (entry) => entry.person === profile.name && entry.status === 'approved' && entry.end >= week[0],
  )
  const points = state.workspaceData.pointLedgers.find((entry) => entry.name === profile.name)?.earned ?? 0
  const clubs = (state.workspaceData.hobbyGroups ?? []).filter((group) => group.workspace === (persona?.workspace ?? 'team'))
  const socialClubs = (state.workspaceData.socialPosts ?? [])
    .filter((post) => post.author === profile.name)
    .map((post) => clubs.find((group) => group.id === post.groupId)?.name)
    .filter((name): name is string => Boolean(name))

  return (
    <div className="profile-layer">
      <button className="modal-backdrop" type="button" aria-label="Close profile" onClick={closeProfile} />
      <aside className="profile-drawer" role="dialog" aria-label={`${profile.name} profile`}>
        <div className="row-between">
          <div>
            <h3 className="people-name">
              <PresenceDot name={profile.name} showLabel />
              {profile.name}
            </h3>
            <p className="muted">
              <span className="pill">{ROLE_LABELS[profile.role]}</span> · {teamLabel(profile.team, state.teamLabels)}
            </p>
          </div>
          <button className="icon-btn" type="button" aria-label="Close" onClick={closeProfile}>
            ×
          </button>
        </div>
        <p style={{ marginTop: 10 }}>
          Local time: <strong>{localTimeLabel(profile.timeZone, now)}</strong>
        </p>
        <p className="muted">{timeZoneLabel(profile.timeZone)}</p>
        {profile.bio ? <p style={{ marginTop: 8 }}>{profile.bio}</p> : null}

        <div className="pill-row" style={{ marginTop: 10 }}>
          {mine ? (
            <button className="btn secondary compact" type="button" onClick={() => setEditing((value) => !value)}>
              {editing ? 'Close editor' : 'Edit my profile'}
            </button>
          ) : (
            <button className="btn compact" type="button" onClick={() => openDirectMessage(profile.name)}>
              Message
            </button>
          )}
        </div>

        {editing && mine ? (
          <ProfileEditor
            profile={profile}
            onSave={(next) => {
              savePeopleProfile(next)
              setEditing(false)
            }}
          />
        ) : null}

        <h4 style={{ marginTop: 16 }}>Weekly Availability</h4>
        {patterns.length ? patterns.map((pattern) => <p key={pattern.id} className="muted">{pattern.title}: {patternSummary(pattern)}</p>) : <p className="muted">No work pattern yet.</p>}
        <div className="stack" style={{ marginTop: 8 }}>
          {week.map((date) => {
            const pto = approvedPtoOn(state.workspaceData.leaveRequests ?? [], profile.name, date)
            const shifts = workOccurrencesFor(state.workspaceData, profile.name, date)
            const skipped = (state.workspaceData.recurringPatterns ?? [])
              .filter((pattern) => pattern.owner === profile.name && pattern.kind === 'work')
              .map((pattern) => occurrenceFor(pattern, date, state.workspaceData.patternExceptions ?? []))
              .filter((entry) => entry?.skip)
            return (
              <div key={date} className={`item-card ${date === todayKey ? 'today-card' : ''}`}>
                <strong>{date}</strong>
                {pto ? <p className="muted">Approved PTO · {pto.note || 'Leave'}</p> : null}
                {skipped.length ? <p className="muted">Single-day exception · Off / Skip this day</p> : null}
                {shifts.filter((entry) => !entry.skip).map((shift) => (
                  <p key={shift.id} className="muted">
                    {shift.exception ? 'Exception · ' : ''}
                    {formatClock(shift.startTime)}–{formatClock(shift.endTime)} · {shift.title}
                  </p>
                ))}
                {!pto && !shifts.filter((entry) => !entry.skip).length && !skipped.length ? <p className="muted">Off</p> : null}
              </div>
            )
          })}
        </div>

        <h4 style={{ marginTop: 16 }}>Upcoming Approved PTO</h4>
        {upcomingPto.length ? (
          upcomingPto.map((entry) => (
            <p key={entry.id} className="muted">
              {entry.start} – {entry.end} · {entry.note || 'Approved leave'}
            </p>
          ))
        ) : (
          <p className="muted">No upcoming approved PTO.</p>
        )}

        <h4 style={{ marginTop: 16 }}>Points & Clubs</h4>
        <p className="muted">{points} earned points</p>
        <p className="muted">{socialClubs.length ? [...new Set(socialClubs)].join(', ') : 'No hobby clubs posted yet.'}</p>
      </aside>
    </div>
  )
}

function ProfileEditor({ profile, onSave }: { profile: PeopleProfile; onSave: (profile: PeopleProfile) => void }) {
  const { state, updateDisplayName } = useApp()
  const [draft, setDraft] = useState(profile)
  const [displayName, setDisplayName] = useState(profile.name)
  return (
    <div className="stack" style={{ marginTop: 10 }}>
      <div className="field">
        <label htmlFor="profile-display-name">Display Name</label>
        <input
          id="profile-display-name"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="profile-bio">Status / Bio</label>
        <input id="profile-bio" value={draft.bio} onChange={(event) => setDraft({ ...draft, bio: event.target.value })} />
      </div>
      <div className="field">
        <label htmlFor="profile-tz">Time Zone</label>
        <select id="profile-tz" value={draft.timeZone} onChange={(event) => setDraft({ ...draft, timeZone: event.target.value })}>
          {TIME_ZONES.map((zone) => (
            <option key={zone.id} value={zone.id}>
              {zone.label}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="profile-team">Team</label>
        <select id="profile-team" value={draft.team} onChange={(event) => setDraft({ ...draft, team: event.target.value as TeamId })}>
          {TEAMS.map((team) => (
            <option key={team.id} value={team.id}>
              {teamLabel(team.id, state.teamLabels)}
            </option>
          ))}
        </select>
      </div>
      <button
        className="btn"
        type="button"
        onClick={() => {
          void updateDisplayName(displayName).then(() => onSave({ ...draft, name: displayName.trim() || draft.name, updatedAt: Date.now() }))
        }}
      >
        Save profile
      </button>
    </div>
  )
}
