import { useState } from 'react'
import { useApp } from '../state/context'
import { Modal } from './Modal'

const CONFIRM_PHRASE = 'CLEAR WORKSPACE'

export function ClearWorkspaceModal({ onClose }: { onClose: () => void }) {
  const { state, clearWorkspaceData, workspaceLabel } = useApp()
  const [understood, setUnderstood] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const workspaceName = workspaceLabel
  const backendLabel =
    state.storageMode === 'cloud'
      ? 'Cloud Sync (Supabase)'
      : state.storageMode === 'local-network'
        ? 'Self-Hosted / LAN'
        : state.storageMode === 'shared-folder'
          ? 'Shared Folder / Backup'
          : 'Local / Demo'
  const ready = understood && typed.trim() === CONFIRM_PHRASE && !busy

  return (
    <Modal title="Start Fresh (Clear Workspace Data)" onClose={onClose} wide>
      <div className="stack">
        <div className="item-card">
          <h3>You are about to clear this workspace</h3>
          <p>
            Workspace: <strong>{workspaceName}</strong>
          </p>
          <p>
            Connected backend: <strong>{backendLabel}</strong>
          </p>
        </div>
        <p>
          This permanently clears sample and test items from this workspace: tasks, events, checklists, knowledge pages,
          social posts, messages, points, people profiles, notifications, and archive items.
        </p>
        <p>
          These stay intact: your user account, login credentials, team members, roles, and the workspace Invite Code.
        </p>
        <label className="choice-row">
          <input
            type="checkbox"
            checked={understood}
            onChange={(event) => setUnderstood(event.target.checked)}
          />
          I understand this will permanently clear all sample/test items from this workspace
        </label>
        <div className="field">
          <label htmlFor="clear-workspace-phrase">Type CLEAR WORKSPACE to confirm</label>
          <input
            id="clear-workspace-phrase"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        {error ? <p className="form-error">{error}</p> : null}
        <div className="pill-row">
          <button className="btn secondary" type="button" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            className="btn danger"
            type="button"
            disabled={!ready}
            onClick={() => {
              setBusy(true)
              setError('')
              void clearWorkspaceData()
                .then(() => onClose())
                .catch((err: unknown) => {
                  setError(err instanceof Error ? err.message : 'Could not clear workspace data.')
                  setBusy(false)
                })
            }}
          >
            {busy ? 'Clearing…' : 'Clear All Workspace Data'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
