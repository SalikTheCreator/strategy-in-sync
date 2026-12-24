import { useEffect, useState } from 'react'
import { TEAMS } from '../data'
import { buildInviteLink } from '../lib/inviteLink'
import { assignableRoles, ROLE_LABELS } from '../lib/permissions'
import { useWorkspaceRoster } from '../lib/roster'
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
    workspaceLabel,
    renameWorkspace,
    updateDisplayName,
    showToast,
  } = useApp()
  const [copied, setCopied] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [workspaceDraft, setWorkspaceDraft] = useState(workspaceLabel)
  const [displayDraft, setDisplayDraft] = useState(state.session?.displayName ?? '')
  const [renameError, setRenameError] = useState('')

  useEffect(() => {
    setWorkspaceDraft(workspaceLabel)
  }, [workspaceLabel])

  useEffect(() => {
    setDisplayDraft(state.session?.displayName ?? '')
  }, [state.session?.displayName])
  const roster = useWorkspaceRoster()
  const preview = state.storageMode === 'device' || state.storageMode === 'shared-folder'
  const visible = preview || can('canInviteMembers') || can('canAssignRoles')
  const rows = preview
    ? state.workspaceData.clearedAt
      ? roster.map((person) => ({
          userId: person.name,
          email: person.email,
          displayName: person.name,
          role: person.role,
          joinedAt: 0,
        }))
      : DEMO_MEMBERS
    : members
  const invite = preview ? 'DEMO-NORTHSTAR' : connection.inviteCode
  const roles = assignableRoles(role)
  const canRename = preview ? state.demoAllAccess || role === 'admin' || role === 'super_user' || role === 'personal' : role === 'admin' || role === 'super_user'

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
        <h3>Workspace Name</h3>
        <p className="muted">This name appears under Strategy in Sync in the header and across workspace screens.</p>
        {canRename ? (
          <>
            <div className="field">
              <label htmlFor="workspace-name-edit">Workspace Name</label>
              <input
                id="workspace-name-edit"
                value={workspaceDraft}
                onChange={(event) => setWorkspaceDraft(event.target.value)}
              />
            </div>
            {renameError ? <p className="form-error">{renameError}</p> : null}
            <button
              className="btn"
              type="button"
              onClick={() => {
                setRenameError('')
                void renameWorkspace(workspaceDraft).catch((err: unknown) =>
                  setRenameError(err instanceof Error ? err.message : 'Could not rename the workspace.'),
                )
              }}
            >
              Save Workspace Name
            </button>
          </>
        ) : (
          <p className="invite-code">{workspaceLabel}</p>
        )}
      </div>

      <div className="item-card">
        <h3>Display Name</h3>
        <p className="muted">Shown in the greeting, account badge, and People Profile.</p>
        <div className="field">
          <label htmlFor="team-display-name">Display Name</label>
          <input id="team-display-name" value={displayDraft} onChange={(event) => setDisplayDraft(event.target.value)} />
        </div>
        <button
          className="btn"
          type="button"
          onClick={() => {
            void updateDisplayName(displayDraft)
          }}
        >
          Save Display Name
        </button>
      </div>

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
          <div className="pill-row">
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
            <button
              className="btn compact"
              type="button"
              onClick={() => {
                const link = buildInviteLink({
                  storageMode: state.storageMode,
                  supabaseUrl: connection.supabaseUrl,
                  supabaseAnonKey: connection.supabaseAnonKey,
                  serverUrl: connection.serverUrl,
                  inviteCode: invite || '',
                })
                void navigator.clipboard.writeText(link)
                setCopiedLink(true)
                showToast('Invite link copied — invited teammates join as Standard Employee')
                window.setTimeout(() => setCopiedLink(false), 1500)
              }}
            >
              {copiedLink ? 'Copied' : 'Copy Invite Link'}
            </button>
          </div>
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
          <h3>Calendar & Work Groups</h3>
          <p className="muted">
            Rename these groups to fit your team, family, or life—they become the filter pills on Calendar, Schedule, and
            Active Work.
          </p>
          <div className="stack">
            {TEAMS.map((team, index) => (
              <div key={team.id} className="field">
                <label htmlFor={`team-${team.id}`}>{index === TEAMS.length - 1 ? 'Everyone / All' : `Group ${index + 1}`}</label>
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
