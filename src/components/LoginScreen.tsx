import { useState, type FormEvent } from 'react'
import { BunnyCharm } from './BunnyMarks'
import { ConnectPanel } from './ConnectPanel'
import { InstallAppControl } from './InstallAppControl'
import { PERSONAS, SESSION_TIMEOUTS } from '../data'
import { useApp } from '../state/context'
import type { SessionTimeoutId } from '../types'

export function LoginScreen() {
  const { state, toggleTheme, setSessionTimeout, signInPersona, signInCustom, inviteWelcome, workspaceLabel } = useApp()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [passkey, setPasskey] = useState(false)
  const [error, setError] = useState('')
  const localish = state.storageMode === 'device' || state.storageMode === 'shared-folder'

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!username.trim() || !password.trim()) {
      setError('Enter a username or email and a password.')
      return
    }
    const ok = signInCustom(username, state.sessionTimeout)
    if (!ok) setError('Could not start that session.')
  }

  return (
    <div className="login-page">
      <div className="login-top">
        <div className="brand">
          <div className="brand-mark">SiS</div>
          <BunnyCharm kind="unicorn" />
          <div className="brand-copy">
            <strong>Strategy in Sync</strong>
            <span>{localish ? 'Northstar Ops workspace' : `${workspaceLabel} workspace`}</span>
          </div>
        </div>
        <button className="icon-btn" type="button" onClick={toggleTheme} aria-label="Toggle theme">
          {state.theme === 'light' ? '☾' : '☀'}
        </button>
      </div>

      <div className="login-layout">
        <section className="login-hero">
          <h1>A quieter way to run the day.</h1>
          <p>
            Checklists, calendars, and shift handoffs for teams, families, and individuals.
            Start simple. Open Power-User Mode when you need the extra depth.
          </p>
          <div className="hero-pills">
            <span className="pill">Simple by default</span>
            <span className="pill">Trusted device sessions</span>
            <span className="pill">Works on phone and desktop</span>
          </div>
        </section>

        <section className="card login-card">
          <InstallAppControl variant="banner" />
          {inviteWelcome ? (
            <p className="invite-banner" role="status">
              You've been invited to join a workspace! Enter your Display Name, Email, and Password below to join as a
              Standard Employee.
            </p>
          ) : null}
          <h2>
            Sign in <BunnyCharm kind="boba" />
          </h2>
          <p className="lede">
            {localish
              ? 'Use a Northstar Ops demo account, or jump in with one click.'
              : 'Connect a live workspace, then sign up or sign in with email and password.'}
          </p>

          <ConnectPanel variant="login" />

          {localish ? (
            <form onSubmit={onSubmit}>
              <div className="field">
                <label htmlFor="username">Username / Email</label>
                <input
                  id="username"
                  autoComplete="username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="maya.chen@northstarops.example"
                />
              </div>
              <div className="field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Any password for this demo"
                />
              </div>

              <div className="row-between" style={{ marginBottom: 14 }}>
                <button
                  className="toggle"
                  type="button"
                  aria-pressed={passkey}
                  onClick={() => setPasskey((value) => !value)}
                >
                  {passkey ? 'Passkey / 2FA preview on' : 'Passkey / 2FA preview'}
                </button>
                <span className="muted" style={{ fontSize: 12 }}>
                  {passkey ? 'Ready on this device' : 'Optional'}
                </span>
              </div>

              <div className="field">
                <label>Trusted Device Session Timeout</label>
                <div className="timeout-grid">
                  {SESSION_TIMEOUTS.map((option) => (
                    <button
                      key={option.id}
                      className="choice"
                      type="button"
                      aria-pressed={state.sessionTimeout === option.id}
                      onClick={() => setSessionTimeout(option.id as SessionTimeoutId)}
                    >
                      <strong>{option.label}</strong>
                      <span>{option.hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              {error ? <p className="form-error">{error}</p> : null}

              <button className="btn full" type="submit">
                Sign in
              </button>
            </form>
          ) : null}

          {localish ? (
            <div className="demo-block">
              <h3>1-Click Demo Sign-In</h3>
              <div className="demo-list">
                {PERSONAS.map((persona) => (
                  <button
                    key={persona.id}
                    className="demo-btn"
                    type="button"
                    onClick={() => signInPersona(persona.id, state.sessionTimeout)}
                  >
                    <span>
                      <strong>
                        {persona.id === 'maya'
                          ? 'Everyday Employee (Maya Chen)'
                          : persona.id === 'elena'
                            ? 'Team Manager (Elena Torres)'
                            : 'Personal / Family Mode (Alex)'}
                      </strong>
                      <span>
                        {persona.id === 'maya'
                          ? 'Lands in Simple Mode'
                          : persona.id === 'elena'
                            ? 'Lands in Power-User / Manager Mode'
                            : 'Personal and family workspace'}
                      </span>
                    </span>
                    <span>Enter</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      </div>
      <div className="login-install">
        <InstallAppControl variant="compact" />
      </div>
    </div>
  )
}
