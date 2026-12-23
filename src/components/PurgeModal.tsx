import { useState } from 'react'
import { MANAGER_SIGNERS } from '../lib/permissions'
import { Modal } from './Modal'

export function PurgeModal({
  title,
  demoAllAccess,
  onConfirm,
  onClose,
}: {
  title: string
  demoAllAccess: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  const [first, setFirst] = useState('')
  const [second, setSecond] = useState('')
  const [typed, setTyped] = useState('')
  const ready = Boolean(first && second && first !== second && typed.trim().toUpperCase() === 'PURGE')

  return (
    <Modal title="Permanent delete" onClose={onClose}>
      <p className="muted">
        Permanent delete lives only in Archive. Two managers must sign off, then type PURGE. This cannot be undone.
      </p>
      <p style={{ marginTop: 10 }}>
        <strong>{title}</strong>
      </p>
      {demoAllAccess ? (
        <p className="muted" style={{ marginTop: 8 }}>
          Demo All-Access Mode is on, so you can complete both manager sign-offs to test the dual-approval path.
        </p>
      ) : null}
      <div className="field" style={{ marginTop: 12 }}>
        <label htmlFor="purge-first">First manager sign-off</label>
        <select id="purge-first" value={first} onChange={(event) => setFirst(event.target.value)}>
          <option value="">Choose a manager</option>
          {MANAGER_SIGNERS.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="purge-second">Second manager sign-off</label>
        <select id="purge-second" value={second} onChange={(event) => setSecond(event.target.value)}>
          <option value="">Choose a different manager</option>
          {MANAGER_SIGNERS.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="purge-typed">Type PURGE to confirm</label>
        <input id="purge-typed" value={typed} onChange={(event) => setTyped(event.target.value)} />
      </div>
      <div className="pill-row">
        <button className="btn" type="button" disabled={!ready} onClick={onConfirm}>
          Permanently delete
        </button>
        <button className="btn secondary" type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Modal>
  )
}
