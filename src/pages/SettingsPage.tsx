import { ACCENT_PRESETS, SESSION_TIMEOUTS, STORAGE_MODES } from '../data'
import { PERMISSIONS, ROLE_PERMISSIONS } from '../lib/permissions'
import { useApp } from '../state/context'
import type { Permission } from '../types'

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
  canEditSessionPolicy: 'Edit session policy',
}

export function SettingsPage() {
  const { state, persona, role, can, setStorageMode, setSessionTimeout, setTheme, setAccent, setMode, setDemoAllAccess } =
    useApp()
  const sub = state.subTabs.settings ?? 'storage'
  const sessionLocked = !can('canEditSessionPolicy')

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Settings</h2>
          <p>
            Signed in as {persona?.name ?? state.session?.displayName}. Changes save on this device.
          </p>
        </div>
      </div>

      {sub === 'storage' ? (
        <div className="settings-grid">
          <p className="muted">Choose where this workspace keeps its working copy.</p>
          <div className="pill-row">
            {STORAGE_MODES.map((mode) => (
              <button
                key={mode.id}
                className="storage-pill"
                type="button"
                aria-pressed={state.storageMode === mode.id}
                onClick={() => setStorageMode(mode.id)}
              >
                {mode.label}
              </button>
            ))}
          </div>
          <div className="item-card">
            <h3>{STORAGE_MODES.find((mode) => mode.id === state.storageMode)?.label}</h3>
            <p className="muted">
              {state.storageMode === 'device'
                ? 'Session, theme, mode, checklists, events, leave, and archive stay in this browser.'
                : state.storageMode === 'cloud'
                  ? 'Cloud Sync is selected. The working copy still stays on this device until sync is connected.'
                  : 'Local Network is selected for a shared office copy. This preview still keeps the working copy on this device.'}
            </p>
          </div>
        </div>
      ) : null}

      {sub === 'session' ? (
        <div className="settings-grid">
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
            <p className="muted" style={{ marginBottom: 8 }}>
              Theme
            </p>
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
                onClick={() => setDemoAllAccess(!state.demoAllAccess)}
              >
                {state.demoAllAccess ? 'On' : 'Off'}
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
    </section>
  )
}
