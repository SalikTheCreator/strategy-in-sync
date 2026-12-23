import { ACCENT_PRESETS, SESSION_TIMEOUTS, STORAGE_MODES } from '../data'
import { useApp } from '../state/context'

export function SettingsPage() {
  const { state, persona, setStorageMode, setSessionTimeout, setTheme, setAccent, setMode } = useApp()
  const sub = state.subTabs.settings ?? 'storage'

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
                ? 'Session, theme, mode, and checklists stay in this browser.'
                : state.storageMode === 'cloud'
                  ? 'Cloud Sync is selected. Step 1 still stores the working copy on this device until sync is connected.'
                  : 'Local Network is selected for a shared office copy. Step 1 keeps the preview on this device.'}
            </p>
          </div>
        </div>
      ) : null}

      {sub === 'session' ? (
        <div className="settings-grid">
          <p className="muted">
            Session timeout follows the device and role. Shared PCs expire quickly; a personal device can stay signed in.
          </p>
          <div className="timeout-grid">
            {SESSION_TIMEOUTS.map((option) => (
              <button
                key={option.id}
                className="choice"
                type="button"
                aria-pressed={state.sessionTimeout === option.id}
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
                : 'Manager depth: assignee, source system, and PTO decisions when you are signed in as Elena.'}
            </p>
          </div>
        </div>
      ) : null}
    </section>
  )
}
