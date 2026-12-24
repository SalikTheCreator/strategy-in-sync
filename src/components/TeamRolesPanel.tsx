import { useState } from 'react'
import { TEAMS } from '../data'
import { assignableRoles, ROLE_LABELS } from '../lib/permissions'
import { useApp } from '../state/context'
import type { RoleId } from '../types'

const DEMO_MEMBERS = [
  { userId: 'maya', email: 'maya.chen@northstarops.example', displayName: 'Maya Chen', role: 'employee' as RoleId, joinedAt: 0 },
  { userId: 'elena', email: 'elena.torres@northstarops.example', displayName: 'Elena Torres', role: 'manager' as RoleId, joinedAt: 0 },
  { userId: 'jordan', email: 'jordan.lee@northstarops.example', displayName: 'Jordan Lee', role: 'admin' as RoleId, joinedAt: 0 },
]

export function TeamRolesPanel() {
  const {
    state,
    role,
    can,
    members,
    connection,
    refreshMembers,
    changeMemberRole,
    removeMember,
    setTeamLabel,
  } = useApp()
  const [copied, setCopied] = useState(false)
  const preview = state.storageMode === 'device' || state.storageMode === 'shared-folder'
  const visible = preview || can('canInviteMembers') || can('canAssignRoles')
  const rows = preview ? DEMO_MEMBERS : members
  const invite = preview ? 'DEMO-NORTHSTAR' : connection.inviteCode
  const roles = assignableRoles(role)

  if (!visible) {
    return (
      <div className="item-card">
        <h3>Team & Roles</h3>
        <p className="muted">Admins and Super Users manage members, invite codes, and roles here.</p>
      </div>
    )
  }

  return (
    <div className="settings-grid">
      <div className="item-card">
        <div className="row-between">
          <div>
            <h3>Workspace Invite Code</h3>
            <p className="muted">
              {preview
                ? 'Demo preview. In Cloud Sync or Self-Hosted mode this is the real code teammates use to join.'
                : 'Share this code so a teammate can join as a Standard Employee.'}
            </p>
          </div>
          <button
            className="btn secondary compact"
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(invite || '')
              setCopied(true)
              window.setTimeout(() => setCopied(false), 1500)
            }}
          >
            {copied ? 'Copied' : 'Copy Invite Code'}
          </button>
        </div>
        <p className="invite-code">{invite || 'Sign in to a live workspace to see the invite code.'}</p>
        {preview ? null : (
          <button className="btn secondary compact" type="button" onClick={() => void refreshMembers()}>
            Refresh members
          </button>
        )}
      </div>

      <div className="item-card">
        <h3>Members</h3>
        <div className="stack">
          {rows.map((member) => (
            <div key={member.userId} className="member-row">
              <div>
                <strong>{member.displayName}</strong>
                <p className="muted">{member.email}</p>
              </div>
              <div className="pill-row">
                {preview || !roles.length ? (
                  <span className="pill">{ROLE_LABELS[member.role]}</span>
                ) : (
                  <select
                    value={member.role}
                    onChange={(event) => void changeMemberRole(member.userId, event.target.value as RoleId)}
                  >
                    {[member.role, ...roles.filter((entry) => entry !== member.role)].map((entry) => (
                      <option key={entry} value={entry}>
                        {ROLE_LABELS[entry]}
                      </option>
                    ))}
                  </select>
                )}
                {preview || !can('canRemoveMembers') || member.role === 'super_user' ? null : (
                  <button className="btn secondary compact" type="button" onClick={() => void removeMember(member.userId)}>
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {can('canConfigureTeams') || preview ? (
        <div className="item-card">
          <h3>Team names</h3>
          <p className="muted">Admins can rename the workspace teams shown on Calendar and Schedule.</p>
          <div className="stack">
            {TEAMS.map((team) => (
              <div key={team.id} className="field">
                <label htmlFor={`team-${team.id}`}>{team.label}</label>
                <input
                  id={`team-${team.id}`}
                  value={state.teamLabels[team.id] ?? team.label}
                  onChange={(event) => setTeamLabel(team.id, event.target.value)}
                />
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
