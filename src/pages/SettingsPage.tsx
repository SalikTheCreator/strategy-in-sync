import { useEffect, useState } from 'react'
import { BunnyCharmRow } from '../components/BunnyMarks'
import { ClearWorkspaceModal } from '../components/ClearWorkspaceModal'
import { ConnectPanel } from '../components/ConnectPanel'
import { InstallAppControl } from '../components/InstallAppControl'
import { TeamRolesPanel } from '../components/TeamRolesPanel'
import { ACCENT_PRESETS, SESSION_TIMEOUTS } from '../data'
import { STARTUP_TAB_OPTIONS } from '../lib/startupTab'
import { isLiveSyncMode } from '../lib/permissions'
import {
  IMAGE_SIZE_PRESETS,
  MESSAGE_AUTO_DELETE_OPTIONS,
  normalizeImageSizePreset,
  normalizeMessageAutoDelete,
  workspaceStorageSummary,
} from '../lib/storageGuard'
import {
  NOTIFICATION_CATEGORIES,
  playNotificationChime,
  requestPushPermission,
  showBrowserNotification,
} from '../lib/notifications'
import { PERMISSIONS, ROLE_PERMISSIONS } from '../lib/permissions'
import { useApp } from '../state/context'
import type { ImageSizePreset, MessageAutoDelete, Permission } from '../types'

const PERMISSION_LABELS: Record<Permission, string> = {
  canCreateEvent: 'Create events',
  canCreateCompanyEvent: 'Create company-wide events',
  canApprovePTO: 'Approve PTO',
  canApproveSwap: 'Approve shift swaps',
  canCustomizeCalendar: 'Customize default calendar view',
  canManageChecklists: 'Manage checklists',
  canDeleteChecklist: 'Delete checklists',
  canRestoreArchive: 'Restore from Archive',
  canExportArchive: 'Export Archive',
  canPurgeArchive: 'Permanently delete from Archive',
  canArchiveKnowledge: 'Archive Knowledge pages',
  canDelegateWork: 'Delegate work to teammates',
  canEditSessionPolicy: 'Edit session policy',
  canCloseEomVoting: 'Close Employee of the Month voting',
  canInviteMembers: 'Invite workspace members',
  canRemoveMembers: 'Remove workspace members',
  canAssignRoles: 'Assign roles up to Manager',
  canPromoteAdmins: 'Promote or demote Admins',
  canConfigureTeams: 'Configure team names',
  canManageSync: 'Manage workspace sync settings',
  canExportBackup: 'Export full backups',
  canOverridePolicies: 'Override workspace policies',
}

export function SettingsPage() {
  const {
    state,
    persona,
    role,
    can,
    setSessionTimeout,
    setTheme,
    setAccent,
    setDesign,
    setStartupTab,
    setMode,
    setDemoAllAccess,
    notificationPrefs,
    setNotificationPref,
    workspaceLabel,
    canClearWorkspace,
    updateDisplayName,
    signOut,
    setImageSizePreset,
    setDefaultMessageAutoDelete,
  } = useApp()
  const sub = state.subTabs.settings ?? 'storage'
  const sessionLocked = !can('canEditSessionPolicy')
  const live = isLiveSyncMode(state.storageMode)
  const canEditStorageLimits = role === 'admin' || role === 'super_user' || role === 'personal' || (!live && state.demoAllAccess)
  const storageSummary = workspaceStorageSummary(state.workspaceData)
  const imagePreset = normalizeImageSizePreset(state.workspaceData.imageSizePreset)
  const defaultAutoDelete = normalizeMessageAutoDelete(state.workspaceData.defaultMessageAutoDelete)
  const [pushStatus, setPushStatus] = useState(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  )
  const [clearOpen, setClearOpen] = useState(false)
  const [displayNameDraft, setDisplayNameDraft] = useState(state.session?.displayName ?? persona?.name ?? '')
  const [displayBusy, setDisplayBusy] = useState(false)
  const [displayError, setDisplayError] = useState('')

  useEffect(() => {
    setDisplayNameDraft(state.session?.displayName ?? persona?.name ?? '')
  }, [persona?.name, state.session?.displayName])

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>
            Settings <BunnyCharmRow kinds={['kitty', 'heart', 'star']} />
          </h2>
          <p>
            Signed in as {state.session?.displayName ?? persona?.name} · {workspaceLabel}. Changes save on this device.
          </p>
        </div>
      </div>

      {sub === 'storage' ? (
        <div className="settings-grid">
          <ConnectPanel variant="settings" />
          <div className="item-card storage-limits-card">
            <h3>Storage & Image Limits</h3>
            <p className="storage-size-readout">{storageSummary.label}</p>
            <p className="muted">
              This readout uses the current workspace size so free-tier storage stays easy to watch.
            </p>
            <div className="field">
              <label htmlFor="max-image-size">Max Image Size</label>
              <select
                id="max-image-size"
                value={imagePreset}
                disabled={!canEditStorageLimits}
                onChange={(event) => setImageSizePreset(event.target.value as ImageSizePreset)}
              >
                {(Object.keys(IMAGE_SIZE_PRESETS) as ImageSizePreset[]).map((preset) => (
                  <option key={preset} value={preset}>
                    {IMAGE_SIZE_PRESETS[preset].label}
                    {preset === 'standard' ? ' (Default)' : ''}
                  </option>
                ))}
              </select>
              <p className="muted">{IMAGE_SIZE_PRESETS[imagePreset].hint}</p>
            </div>
            <div className="field">
              <label htmlFor="default-message-auto-delete">Default Message Auto-Delete</label>
              <select
                id="default-message-auto-delete"
                value={defaultAutoDelete}
                disabled={!canEditStorageLimits}
                onChange={(event) => setDefaultMessageAutoDelete(event.target.value as MessageAutoDelete)}
              >
                {MESSAGE_AUTO_DELETE_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="muted">New conversations use this timer unless the thread picks its own Auto-Delete setting.</p>
            </div>
            {!canEditStorageLimits ? <p className="muted">Only an Admin, Super User, or Demo All-Access can change these limits.</p> : null}
          </div>
          {canClearWorkspace ? (
            <div className="item-card danger-zone">
              <h3>Start Fresh (Clear Workspace Data)</h3>
              <p className="muted">
                Clear sample and test items from {workspaceLabel} while keeping your account, members, roles, and Invite
                Code.
              </p>
              <button className="btn danger" type="button" onClick={() => setClearOpen(true)}>
                Clear Workspace Data…
              </button>
            </div>
          ) : null}
          {clearOpen ? <ClearWorkspaceModal onClose={() => setClearOpen(false)} /> : null}
        </div>
      ) : null}

      {sub === 'session' ? (
        <div className="settings-grid">
          <div className="item-card">
            <h3>Display Name</h3>
            <p className="muted">This name appears in the greeting, account badge, and People Profile.</p>
            <div className="field">
              <label htmlFor="settings-display-name">Display Name</label>
              <input
                id="settings-display-name"
                value={displayNameDraft}
                onChange={(event) => setDisplayNameDraft(event.target.value)}
              />
            </div>
            {displayError ? <p className="form-error">{displayError}</p> : null}
            <button
              className="btn"
              type="button"
              disabled={displayBusy}
              onClick={() => {
                setDisplayBusy(true)
                setDisplayError('')
                void updateDisplayName(displayNameDraft)
                  .catch((err: unknown) => setDisplayError(err instanceof Error ? err.message : 'Could not save display name.'))
                  .finally(() => setDisplayBusy(false))
              }}
            >
              Save Display Name
            </button>
          </div>
          <p className="muted">
            Session timeout follows the device and role. Shared PCs expire quickly; a personal device can stay signed in.
          </p>
          {sessionLocked ? (
            <p className="muted">Your role cannot change session policy while Demo All-Access Mode is off.</p>
          ) : null}
          <div className="timeout-grid">
            {SESSION_TIMEOUTS.map((option) => (
              <button
                key={option.id}
                className="choice"
                type="button"
                aria-pressed={state.sessionTimeout === option.id}
                disabled={sessionLocked}
                onClick={() => setSessionTimeout(option.id)}
              >
                <strong>{option.label}</strong>
                <span>{option.hint}</span>
              </button>
            ))}
          </div>
          <div className="item-card">
            <h3>Role default</h3>
            <p className="muted">
              {persona?.id === 'elena'
                ? 'Managers often use Full Shift on a trusted office device, and Shared PC on the floor terminal.'
                : persona?.workspace === 'family'
                  ? 'Personal / Family Mode defaults well to Personal/Home on a phone or laptop.'
                  : 'Everyday employees on a shared PC should keep the 15 minute timeout.'}
            </p>
          </div>
        </div>
      ) : null}

      {sub === 'appearance' ? (
        <div className="settings-grid">
          <div>
            <h3 className="settings-heading">App Design Style</h3>
            <p className="muted" style={{ marginBottom: 8 }}>
              Switch the entire look, layout density, card shapes, and typography of Strategy in Sync—not just colors.
            </p>
            <div className="design-grid">
              {(
                [
                  ['classic', 'Classic Clean (Default)', 'Warm Excel-tab workspace with calm cards and familiar spacing.'],
                  ['compact', 'Compact Pro', 'Dense operations console with sharp corners, hairline rows, and tighter type.'],
                  ['studio', 'Soft Studio', 'Airy rounded workspace with floating pills, soft shadows, and open spacing.'],
                  ['bunny', 'Bunny Cafe', 'Cozy pastel cafe with fluffy cards, rosy buttons, and tiny bunny, boba, and kitty charms.'],
                ] as const
              ).map(([id, label, summary]) => (
                <button
                  key={id}
                  className="design-choice"
                  type="button"
                  aria-pressed={state.design === id}
                  onClick={() => setDesign(id)}
                >
                  <span className={`design-preview design-preview-${id}`} aria-hidden="true">
                    <span className="dp-bar">
                      <i />
                      <i className="on" />
                      <i />
                    </span>
                    <span className="dp-body">
                      <i />
                      <i />
                      <i />
                      <i />
                    </span>
                    {id === 'bunny' ? <BunnyCharmRow kinds={['unicorn', 'boba', 'kitty', 'heart']} /> : null}
                  </span>
                  <span className="design-copy">
                    <strong>{label}</strong>
                    <span>{summary}</span>
                  </span>
                  {state.design === id ? <span className="design-check">✓</span> : null}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h3 className="settings-heading">Default Startup Page</h3>
            <p className="muted" style={{ marginBottom: 8 }}>
              Choose which tab opens when you launch Strategy in Sync.
            </p>
            <div className="field">
              <label htmlFor="startup-tab">Default Startup Page</label>
              <select
                id="startup-tab"
                value={state.startupTab ?? 'checklists'}
                onChange={(event) => setStartupTab(event.target.value as typeof state.startupTab)}
              >
                {STARTUP_TAB_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <h3 className="settings-heading">Color Mode (Light / Dark)</h3>
            <div className="pill-row">
              <button className="storage-pill" type="button" aria-pressed={state.theme === 'light'} onClick={() => setTheme('light')}>
                Light
              </button>
              <button className="storage-pill" type="button" aria-pressed={state.theme === 'dark'} onClick={() => setTheme('dark')}>
                Dark
              </button>
            </div>
          </div>
          <div>
            <h3 className="settings-heading">Install App</h3>
            <p className="muted" style={{ marginBottom: 8 }}>
              Add Strategy in Sync to your taskbar or home screen and open it in its own app window.
            </p>
            <InstallAppControl variant="settings" />
          </div>
          <div>
            <p className="muted" style={{ marginBottom: 8 }}>
              Accent Color
            </p>
            <div className="accent-grid">
              {ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  className="accent-choice"
                  type="button"
                  aria-pressed={state.accent === preset.id}
                  onClick={() => setAccent(preset.id)}
                >
                  <span className="accent-swatch" style={{ background: preset.swatch }} aria-hidden="true" />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {sub === 'workspace' ? (
        <div className="settings-grid">
          <div className="mode-toggle">
            <button type="button" aria-pressed={state.mode === 'simple'} onClick={() => setMode('simple')}>
              Simple Mode
            </button>
            <button type="button" aria-pressed={state.mode === 'power'} onClick={() => setMode('power')}>
              Power-User Mode
            </button>
          </div>
          <div className="item-card">
            <h3>{state.mode === 'simple' ? 'Simple Mode' : 'Power-User Mode'}</h3>
            <p className="muted">
              {state.mode === 'simple'
                ? 'Everyday view: checklist title, priority, category, visibility, and due time.'
                : 'Manager depth: assignee, source system, and extra event details.'}
            </p>
          </div>
        </div>
      ) : null}

      {sub === 'notifications' ? (
        <div className="settings-grid">
          <p className="muted">
            These preferences stay on this device for {persona?.name ?? 'you'}. In-app alerts use the header bell.
          </p>
          <div className="pill-row">
            <button
              className="btn secondary"
              type="button"
              onClick={() => {
                void requestPushPermission().then((status) => setPushStatus(status))
              }}
            >
              Request browser notification permission
            </button>
            <button
              className="btn"
              type="button"
              onClick={() => {
                const soundOn = NOTIFICATION_CATEGORIES.some((category) => notificationPrefs[category.id].sound)
                if (soundOn) playNotificationChime()
                void requestPushPermission().then((status) => {
                  setPushStatus(status)
                  if (status === 'granted') {
                    showBrowserNotification('Strategy in Sync', 'Test notification from Northstar Ops.')
                  }
                })
              }}
            >
              Send Test Notification
            </button>
            <button
              className="btn secondary"
              type="button"
              onClick={() => {
                playNotificationChime()
                void requestPushPermission().then((status) => {
                  setPushStatus(status)
                  if (status === 'granted') {
                    showBrowserNotification('Strategy in Sync reminder', 'Test Reminder Alert from Northstar Ops.')
                  }
                })
              }}
            >
              Test Reminder Alert
            </button>
          </div>
          <p className="muted">
            Browser permission: {pushStatus === 'unsupported' ? 'not available in this browser' : pushStatus}
          </p>
          {NOTIFICATION_CATEGORIES.map((category) => {
            const prefs = notificationPrefs[category.id]
            return (
              <div key={category.id} className="item-card">
                <h3>{category.label}</h3>
                <div className="notify-pref-grid">
                  <label className="choice-row">
                    <input
                      type="checkbox"
                      checked={prefs.bell}
                      onChange={(event) => setNotificationPref(category.id, 'bell', event.target.checked)}
                    />
                    In-App Bell
                  </label>
                  {category.checklist ? (
                    <label className="choice-row">
                      <input
                        type="checkbox"
                        checked={prefs.checklist}
                        onChange={(event) => setNotificationPref(category.id, 'checklist', event.target.checked)}
                      />
                      Add to Today Checklist
                    </label>
                  ) : null}
                  <label className="choice-row">
                    <input
                      type="checkbox"
                      checked={prefs.push}
                      onChange={(event) => setNotificationPref(category.id, 'push', event.target.checked)}
                    />
                    Push Notification
                  </label>
                  <label className="choice-row">
                    <input
                      type="checkbox"
                      checked={prefs.sound}
                      onChange={(event) => setNotificationPref(category.id, 'sound', event.target.checked)}
                    />
                    Notification Sound
                  </label>
                </div>
              </div>
            )
          })}
        </div>
      ) : null}

      {sub === 'team' ? <TeamRolesPanel /> : null}

      {sub === 'permissions' ? (
        <div className="settings-grid">
          <div className="item-card">
            <div className="row-between">
              <div>
                <h3>Demo All-Access Mode</h3>
                <p className="muted">
                  Default is on so every persona can try every workflow. Turning it off enforces real role restrictions
                  immediately.
                </p>
              </div>
              <button
                className="toggle"
                type="button"
                aria-pressed={state.demoAllAccess}
                disabled={live}
                onClick={() => setDemoAllAccess(!state.demoAllAccess)}
              >
                {live ? 'Off in live sync' : state.demoAllAccess ? 'On' : 'Off'}
              </button>
            </div>
          </div>
          <div className="item-card">
            <h3>
              Signed in as {persona?.name ?? 'Guest'} · {role}
            </h3>
            <p className="muted">
              {state.demoAllAccess
                ? 'All gated actions are open while Demo All-Access Mode is on.'
                : 'These capabilities follow the role map in the permissions layer.'}
            </p>
            <div className="badge-row" style={{ marginTop: 10 }}>
              {PERMISSIONS.map((permission) => (
                <span key={permission} className={`vis ${can(permission) ? '' : 'private'}`}>
                  {can(permission) ? 'Allowed' : 'Locked'} · {PERMISSION_LABELS[permission]}
                </span>
              ))}
            </div>
            <p className="muted" style={{ marginTop: 10 }}>
              Role defaults: {ROLE_PERMISSIONS[role].map((permission) => PERMISSION_LABELS[permission]).join(', ')}
            </p>
          </div>
        </div>
      ) : null}

      <div className="item-card settings-signout">
        <h3>Account</h3>
        <p className="muted">Sign out or switch to another account on this device.</p>
        <button className="btn secondary" type="button" onClick={() => signOut()}>
          Sign Out / Switch Account
        </button>
      </div>
    </section>
  )
}
