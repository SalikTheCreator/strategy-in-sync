import { useState } from 'react'
import { usePwaInstall } from '../lib/usePwaInstall'

const INSTALL_HELP = [
  'Windows Chrome or Edge: open the browser menu and choose Install Strategy in Sync, or use Install App when it appears.',
  'Android Chrome: open the browser menu and choose Install app or Add to Home screen.',
  'iPhone Safari: tap Share, then Add to Home Screen.',
]

export function InstallAppControl({
  compact = false,
  variant = compact ? 'compact' : 'settings',
}: {
  compact?: boolean
  variant?: 'compact' | 'header' | 'banner' | 'settings'
}) {
  const { canInstall, installed, install } = usePwaInstall()
  const [helpOpen, setHelpOpen] = useState(false)

  if (installed) {
    if (variant === 'header' || variant === 'compact' || variant === 'banner') return null
    return <span className="storage-pill install-badge">Installed as app</span>
  }

  if (variant === 'header') {
    if (!canInstall) return null
    return (
      <button className="btn compact header-install" type="button" onClick={() => void install()}>
        Install App
      </button>
    )
  }

  if (variant === 'banner') {
    return (
      <div className="install-banner">
        <div>
          <strong>Install Strategy in Sync</strong>
          <p>Add it to your taskbar or home screen and open it in its own app window.</p>
        </div>
        {canInstall ? (
          <button className="btn" type="button" onClick={() => void install()}>
            Install App
          </button>
        ) : (
          <button className="btn secondary" type="button" onClick={() => setHelpOpen((open) => !open)}>
            Install on Windows / Phone
          </button>
        )}
        {helpOpen ? (
          <ul className="install-help">
            {INSTALL_HELP.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}
      </div>
    )
  }

  if (variant === 'compact') {
    if (!canInstall) return null
    return (
      <button className="storage-pill install-pill" type="button" onClick={() => void install()}>
        Install App
      </button>
    )
  }

  return (
    <div className="stack">
      <div className="pill-row">
        {canInstall ? (
          <button className="btn" type="button" onClick={() => void install()}>
            Install App
          </button>
        ) : null}
        <button className="btn secondary" type="button" onClick={() => setHelpOpen((open) => !open)}>
          Install on Windows / Phone
        </button>
      </div>
      {helpOpen || !canInstall ? (
        <ul className="install-help">
          {INSTALL_HELP.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
