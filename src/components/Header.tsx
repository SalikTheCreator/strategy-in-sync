import { useState } from 'react'
import { PERSONAS } from '../data'
import { formatDayLabel, greetingFor, syncedLabel } from '../lib/time'
import { useApp } from '../state/context'
import { BunnyCharm } from './BunnyMarks'
import { InstallAppControl } from './InstallAppControl'
import { NotificationCenter } from './NotificationCenter'

export function Header() {
  const { state, persona, now, setMode, setMainTab, signOut, signInPersona, connection, workspaceLabel } = useApp()
  const [menuOpen, setMenuOpen] = useState(false)
  const signedInAt = state.session?.signedInAt ?? now
  const displayName = state.session?.displayName ?? persona?.name ?? 'Account'
  const greetingName = displayName.trim() || persona?.firstName || 'there'
  const accountShort = persona?.firstName || displayName.trim().split(/\s+/)[0] || 'Account'
  const greeting = greetingFor(new Date(now), greetingName)
  const workspace = workspaceLabel
  const syncText =
    state.storageMode === 'cloud' || state.storageMode === 'local-network'
      ? connection.status === 'live'
        ? 'Live sync'
        : connection.status === 'saving'
          ? 'Saving…'
          : connection.status === 'error'
            ? 'Sync error'
            : 'Connecting…'
      : syncedLabel(signedInAt, now)
  const syncOk = state.storageMode !== 'cloud' && state.storageMode !== 'local-network' ? true : connection.status === 'live'

  return (
    <header className="header">
      <div className="header-lead">
        <div className="brand">
          <div className="brand-mark">SiS</div>
          <BunnyCharm kind="unicorn" />
          <div className="brand-copy">
            <strong>Strategy in Sync</strong>
            <span>{workspace}</span>
          </div>
        </div>
        <div className="welcome">
          <h1>
            {greeting.slice(0, greeting.length - greetingName.length)}
            <span className="greeting-name">{greetingName}</span>
          </h1>
          <p>
            {formatDayLabel(new Date(now))}
            {persona ? ` · ${persona.roleLabel}` : ''}
          </p>
        </div>
      </div>

      <div className="header-mode">
        <span className={`sync-status ${syncOk ? 'live' : ''}`}>{syncText}</span>
        <span className={`sync-dot ${syncOk ? 'live' : ''}`} title={syncText} aria-hidden="true" />
        <div className="mode-toggle" role="group" aria-label="Workspace mode">
          <button type="button" aria-pressed={state.mode === 'simple'} onClick={() => setMode('simple')}>
            <span className="mode-full">Simple Mode</span>
            <span className="mode-short">Simple</span>
          </button>
          <button type="button" aria-pressed={state.mode === 'power'} onClick={() => setMode('power')}>
            <span className="mode-full">Power-User Mode</span>
            <span className="mode-short">Power</span>
          </button>
        </div>
      </div>

      <div className="header-actions">
        <InstallAppControl variant="header" />
        <NotificationCenter />
        <button
          className="icon-btn header-settings"
          type="button"
          aria-label="Settings"
          onClick={() => setMainTab('settings')}
        >
          ⚙
        </button>
        <div className="account-menu">
          <button className="btn secondary" type="button" onClick={() => setMenuOpen((open) => !open)}>
            <span className="account-full">{displayName}</span>
            <span className="account-short">{accountShort}</span>
          </button>
          {menuOpen ? (
            <div className="account-pop">
              {state.storageMode === 'device'
                ? PERSONAS.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        signInPersona(entry.id)
                        setMenuOpen(false)
                      }}
                    >
                      Switch to {entry.name}
                    </button>
                  ))
                : null}
              <button
                type="button"
                onClick={() => {
                  signOut()
                  setMenuOpen(false)
                }}
              >
                Sign Out / Switch Account
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  )
}
