import { useState } from 'react'
import { Modal } from './Modal'

const TABS = [
  { id: 'local', label: 'Local / Demo' },
  { id: 'cloud', label: 'Cloud Sync' },
  { id: 'self', label: 'Self-Hosted' },
  { id: 'backup', label: 'Shared Folder' },
] as const

export function SetupGuideModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('local')

  return (
    <Modal title="Setup Guide" onClose={onClose} wide>
      <p className="muted">
        Pick the way you want to connect. You can change this later in Settings → Storage & Sync.
      </p>
      <div className="pill-row" style={{ margin: '12px 0' }}>
        {TABS.map((entry) => (
          <button
            key={entry.id}
            className="storage-pill"
            type="button"
            aria-pressed={tab === entry.id}
            onClick={() => setTab(entry.id)}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {tab === 'local' ? (
        <div className="guide-copy">
          <h4>Option 1 — Local / Demo Mode</h4>
          <ol>
            <li>Choose Local / Demo Mode on the sign-in screen.</li>
            <li>Use a 1-click persona, or type any demo email and any password.</li>
            <li>Everything stays in this browser. No account, server, or internet setup is required.</li>
          </ol>
          <p>This is the fastest way to try Strategy in Sync, including all four App Design Styles.</p>
        </div>
      ) : null}

      {tab === 'cloud' ? (
        <div className="guide-copy">
          <h4>Option 2 — Free Cloud Sync</h4>
          <ol>
            <li>Create a free account at supabase.com and make a new project. The free tier is enough.</li>
            <li>Open the SQL editor, paste the contents of `supabase/schema.sql` from this project, and run it.</li>
            <li>In Project Settings → API, copy the Project URL and the anon public key.</li>
            <li>Back in Strategy in Sync, choose Cloud Sync and paste those two values. You can also put them in `.env` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.</li>
            <li>Sign up with email and password. The first person who creates a workspace becomes Super User.</li>
            <li>Open Settings → Team & Roles, copy the Invite Code or Invite Link, and send it to your partner or team. They join as Standard Employee.</li>
            <li>Super Users and Admins can rename the workspace in Team & Roles. Each person can update their Display Name there or in their profile.</li>
          </ol>
        </div>
      ) : null}

      {tab === 'self' ? (
        <div className="guide-copy">
          <h4>Option 3 — Private Self-Hosted Server</h4>
          <ol>
            <li>On the computer that will hold the workspace, run `npm install` and then `npm run server`.</li>
            <li>The server listens on port 4789. Leave that terminal window open.</li>
            <li>On the same Wi-Fi, find the computer’s local IP (for example `192.168.1.50`) and enter `http://192.168.1.50:4789` as the Server URL.</li>
            <li>To sync across states with no router setup, install free Tailscale on both devices, then use the Tailscale IP such as `http://100.x.y.z:4789`.</li>
            <li>Click Test Connection, then Sign Up. The first account creates the workspace and becomes Super User.</li>
            <li>Share the Invite Code from Settings → Team & Roles. Other people Sign Up or Sign In, then Join Workspace.</li>
          </ol>
        </div>
      ) : null}

      {tab === 'backup' ? (
        <div className="guide-copy">
          <h4>Option 4 — Shared Folder / Manual Backup</h4>
          <ol>
            <li>Choose Shared Folder / Backup, or open Settings → Storage & Sync.</li>
            <li>Click Export Workspace (.json) and save the file into Google Drive, MEGA, Dropbox, or a Syncthing folder.</li>
            <li>On the other device, click Import Workspace (.json), review the item counts and export time, then confirm.</li>
            <li>Import replaces the working copy on that device, so export a fresh backup first if you still need the old copy.</li>
          </ol>
        </div>
      ) : null}
    </Modal>
  )
}
