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
  const firstName = state.session?.firstName ?? persona?.firstName ?? 'there'
  const displayName = state.session?.displayName ?? persona?.name ?? 'Account'
  const workspace = workspaceLabel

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
          <h1>{greetingFor(new Date(now), firstName)}</h1>
          <p>
            {formatDayLabel(new Date(now))}
            {persona ? ` · ${persona.roleLabel}` : ''}
          </p>
        </div>
      </div>

      <div className="header-actions">
        <span className={`sync-status ${connection.status === 'live' ? 'live' : ''}`}>
          {state.storageMode === 'cloud' || state.storageMode === 'local-network'
            ? connection.status === 'live'
              ? 'Live sync'
              : connection.status === 'saving'
                ? 'Saving…'
                : connection.status === 'error'
                  ? 'Sync error'
                  : 'Connecting…'
            : syncedLabel(signedInAt, now)}
        </span>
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
            {displayName}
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
