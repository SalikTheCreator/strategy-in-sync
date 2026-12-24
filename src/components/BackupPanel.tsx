import { useRef, useState } from 'react'
import { parseBackup, summarizeBackup, type BackupFile, type BackupSummary } from '../lib/sync'
import { useApp } from '../state/context'
import { Modal } from './Modal'

export function BackupPanel({ compact }: { compact?: boolean }) {
  const { exportWorkspace, importWorkspace } = useApp()
  const inputRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<BackupFile | null>(null)
  const [summary, setSummary] = useState<BackupSummary | null>(null)
  const [error, setError] = useState('')

  async function onFile(file: File | undefined) {
    if (!file) return
    setError('')
    try {
      const parsed = parseBackup(JSON.parse(await file.text()) as unknown)
      setPending(parsed)
      setSummary(summarizeBackup(parsed))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that backup.')
    }
  }

  return (
    <div className={compact ? 'stack' : 'item-card'}>
      {compact ? null : <h3>Shared Folder / Manual Backup</h3>}
      <p className="muted">
        Export a JSON copy for Google Drive, MEGA, Dropbox, or Syncthing. Import asks for confirmation before replacing
        this device’s working copy.
      </p>
      <div className="pill-row" style={{ marginTop: 10 }}>
        <button className="btn" type="button" onClick={() => exportWorkspace()}>
          Export Workspace (.json)
        </button>
        <button className="btn secondary" type="button" onClick={() => inputRef.current?.click()}>
          Import Workspace (.json)
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => {
            void onFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />
      </div>
      {error ? <p className="form-error" style={{ marginTop: 8 }}>{error}</p> : null}

      {pending && summary ? (
        <Modal
          title="Import workspace backup?"
          onClose={() => {
            setPending(null)
            setSummary(null)
          }}
        >
          <p>
            This will replace the working copy on this device with <strong>{summary.workspaceName}</strong>.
          </p>
          <ul className="guide-copy">
            <li>Exported: {new Date(summary.exportedAt).toLocaleString()}</li>
            <li>Events: {summary.events}</li>
            <li>Tasks: {summary.tasks}</li>
            <li>Checklists: {summary.checklists}</li>
            <li>Knowledge pages: {summary.knowledgePages}</li>
            <li>Help tickets: {summary.helpTickets}</li>
            <li>Overflow tasks: {summary.overflowTasks}</li>
            <li>Social posts: {summary.socialPosts}</li>
          </ul>
          <div className="pill-row" style={{ marginTop: 12 }}>
            <button
              className="btn"
              type="button"
              onClick={() => {
                importWorkspace(pending.workspaceData)
                setPending(null)
                setSummary(null)
              }}
            >
              Replace local workspace
            </button>
            <button
              className="btn secondary"
              type="button"
              onClick={() => {
                setPending(null)
                setSummary(null)
              }}
            >
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  )
}
