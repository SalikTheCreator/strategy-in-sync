import { useState } from 'react'
import { STORAGE_MODES } from '../data'
import { useApp } from '../state/context'
import type { StorageMode } from '../types'
import { BackupPanel } from './BackupPanel'
import { SetupGuideModal } from './SetupGuideModal'

export function ConnectPanel({ variant }: { variant: 'login' | 'settings' }) {
  const {
    state,
    signedIn,
    connection,
    setStorageMode,
    setConnectionField,
    testConnection,
    liveSignUp,
    liveSignIn,
    createLiveWorkspace,
    joinLiveWorkspace,
  } = useApp()
  const [guideOpen, setGuideOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [workspaceName, setWorkspaceName] = useState('Northstar Ops')
  const [inviteCode, setInviteCode] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const mode = state.storageMode
  const live = mode === 'cloud' || mode === 'local-network'

  async function run(label: string, work: () => Promise<void>) {
    setBusy(label)
    setError('')
    setNotice('')
    try {
      await work()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="connect-panel">
      <div className="row-between" style={{ alignItems: 'flex-start', gap: 12 }}>
        <div>
          <label className="connect-label">Choose How You Connect</label>
          <p className="muted">Local demo, free cloud sync, a private home server, or a shared backup folder.</p>
        </div>
        <button className="btn secondary compact setup-guide-btn" type="button" onClick={() => setGuideOpen(true)}>
          Setup Guide
        </button>
      </div>

      <div className="mode-grid">
        {STORAGE_MODES.map((entry) => (
          <button
            key={entry.id}
            className="choice"
            type="button"
            aria-pressed={mode === entry.id}
            onClick={() => setStorageMode(entry.id as StorageMode)}
          >
            <strong>{entry.label}</strong>
            <span>{entry.hint}</span>
          </button>
        ))}
      </div>

      {mode === 'device' ? (
        <p className="muted">
          Local / Demo Mode keeps the working copy in this browser. Use the demo personas or any password after you pick
          this mode.
        </p>
      ) : null}

      {mode === 'cloud' ? (
        <div className="stack">
          <div className="field">
            <label htmlFor={`${variant}-sb-url`}>Supabase Project URL</label>
            <input
              id={`${variant}-sb-url`}
              value={connection.supabaseUrl}
              onChange={(event) => setConnectionField('supabaseUrl', event.target.value)}
              placeholder="https://YOUR-PROJECT.supabase.co"
            />
          </div>
          <div className="field">
            <label htmlFor={`${variant}-sb-key`}>Supabase Anon Key</label>
            <input
              id={`${variant}-sb-key`}
              value={connection.supabaseAnonKey}
              onChange={(event) => setConnectionField('supabaseAnonKey', event.target.value)}
              placeholder="Paste the anon public key"
            />
          </div>
        </div>
      ) : null}

      {mode === 'local-network' ? (
        <div className="field">
          <label htmlFor={`${variant}-server`}>Server URL</label>
          <input
            id={`${variant}-server`}
            value={connection.serverUrl}
            onChange={(event) => setConnectionField('serverUrl', event.target.value)}
            placeholder="http://192.168.1.50:4789"
          />
        </div>
      ) : null}

      {live && signedIn && variant === 'settings' ? (
        <div className="item-card">
          <h3>Connected workspace</h3>
          <p className="muted">
            Signed in as {state.session?.displayName} · {connection.workspaceName || 'Workspace'}
            {connection.status === 'live' ? ' · Live sync' : ''}
          </p>
          <p className="muted">Invite teammates from Settings → Team & Roles. Use Export below if you also want a JSON backup.</p>
        </div>
      ) : null}

      {live && !(signedIn && variant === 'settings') ? (
        <div className="stack">
          <div className="pill-row">
            <button
              className="btn secondary"
              type="button"
              disabled={Boolean(busy)}
              onClick={() =>
                void run('Testing…', async () => {
                  const ok = await testConnection()
                  setNotice(ok ? 'Connection looks good.' : 'Could not reach that backend yet.')
                })
              }
            >
              {busy === 'Testing…' ? 'Testing…' : 'Test Connection'}
            </button>
          </div>
          <div className="form-split">
            <div className="field">
              <label htmlFor={`${variant}-name`}>Display name</label>
              <input id={`${variant}-name`} value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
            </div>
            <div className="field">
              <label htmlFor={`${variant}-email`}>Email</label>
              <input
                id={`${variant}-email`}
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor={`${variant}-password`}>Password</label>
            <input
              id={`${variant}-password`}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
            />
          </div>
          <div className="form-split">
            <div className="field">
              <label htmlFor={`${variant}-ws`}>Workspace name</label>
              <input
                id={`${variant}-ws`}
                value={workspaceName}
                onChange={(event) => setWorkspaceName(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor={`${variant}-invite`}>Invite Code</label>
              <input
                id={`${variant}-invite`}
                value={inviteCode}
                onChange={(event) => setInviteCode(event.target.value.toUpperCase())}
                placeholder="Join an existing workspace"
              />
            </div>
          </div>
          <div className="pill-row">
            <button
              className="btn"
              type="button"
              disabled={Boolean(busy)}
              onClick={() =>
                void run('Signing up…', async () => {
                  await liveSignUp({ email, password, displayName, workspaceName, inviteCode })
                })
              }
            >
              Sign Up
            </button>
            <button
              className="btn secondary"
              type="button"
              disabled={Boolean(busy)}
              onClick={() =>
                void run('Signing in…', async () => {
                  await liveSignIn(email, password)
                })
              }
            >
              Sign In
            </button>
            {variant === 'settings' ? (
              <>
                <button
                  className="btn secondary"
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() =>
                    void run('Creating…', async () => {
                      await createLiveWorkspace(workspaceName)
                    })
                  }
                >
                  Create Workspace
                </button>
                <button
                  className="btn secondary"
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() =>
                    void run('Joining…', async () => {
                      await joinLiveWorkspace(inviteCode)
                    })
                  }
                >
                  Join Workspace
                </button>
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      {mode === 'shared-folder' || variant === 'settings' ? <BackupPanel compact={variant === 'login'} /> : null}

      {error ? <p className="form-error">{error}</p> : null}
      {notice ? <p className="muted">{notice}</p> : null}
      {connection.error ? <p className="form-error">{connection.error}</p> : null}

      {guideOpen ? <SetupGuideModal onClose={() => setGuideOpen(false)} /> : null}
    </div>
  )
}
