# Strategy in Sync — Setup Guides

These steps are written for everyday users. You do not need to be a developer. Sample workspace data uses the fictional **Northstar Ops** team.

You can also open the same guide inside the app: on the sign-in screen, or in **Settings → Storage & Sync**, click **Setup Guide**.

---

## Option 1: Local / Demo Mode (zero setup)

Use this when you want to try Strategy in Sync immediately, or keep a private copy on one browser.

1. Open Strategy in Sync.
2. Under **Choose How You Connect**, pick **Local / Demo Mode**.
3. Click a 1-click persona, or type a demo email and any password.
4. Your checklists, calendar, and settings stay in this browser.

Nothing else is required. Demo All-Access Mode stays available in **Settings → Permissions** so you can try every role.

---

## Option 2: Free Cloud Sync

Use this when two or more people need the same workspace and you are happy to use a free hosted backend.

1. Create a free account at [https://supabase.com](https://supabase.com) and start a new project. The free tier is enough for a small team.
2. Wait until the project finishes starting.
3. Open the **SQL Editor**, paste the entire contents of `supabase/schema.sql` from this project, and run it. You can run the same file again later if you need to refresh the Cloud Sync setup.
4. Open **Project Settings → API**. Copy the **Project URL** and the **anon public** key.
5. In Strategy in Sync, choose **Cloud Sync**.
6. Paste the Project URL and Anon Key into the **Connect Cloud Sync** form. Non-developers can do this in the app; you do not have to edit code. Optional: put the same values in `.env` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
7. Click **Test Connection**.
8. Enter your name, email, and a password with at least 8 characters, then click **Sign Up**.
9. The first person who creates a workspace becomes **Super User**.
10. Open **Settings → Team & Roles**, click **Copy Invite Code** or **Copy Invite Link**, and send that to your partner or team.
11. The other person chooses Cloud Sync, signs up or signs in, enters the Invite Code, and joins as a **Standard Employee**. If Cloud Sync asks them to confirm their email first, they sign in afterward with the same Invite Code and land in that workspace. An invite link fills in the connection details and Invite Code automatically when the Project URL is a Cloud Sync address.
12. Super Users and Admins can rename the workspace in **Settings → Team & Roles**. Anyone can update their Display Name there or in their People Profile.
13. If this Cloud Sync project was created earlier, paste `supabase/schema.sql` into the SQL editor again so workspace rename, display-name updates, invite-code protection, and safer workspace saves are added. Running the file again is safe.

Live updates appear for everyone in the workspace without refreshing the page.

---

## Option 3: Private Self-Hosted Server on Your PC + Tailscale

Use this when you want the workspace to stay on a computer you control. No cloud database is required.

### Start the server

1. On the computer that will hold the workspace, install Node.js if needed.
2. In the Strategy in Sync folder, run:

```bash
npm install
npm run server
```

3. Leave that window open. The server listens on port **4789**. You can change the port with `PORT` and bind address with `HOST` (default `0.0.0.0` so other devices can connect).

### Connect on the same Wi-Fi

1. On that computer, find the local IP address. On Windows, run `ipconfig` and look for IPv4. On a Mac, open System Settings → Network. A typical address looks like `192.168.1.50`.
2. On any phone or laptop on the same Wi-Fi, open Strategy in Sync and choose **Self-Hosted / LAN**.
3. Enter the Server URL, for example `http://192.168.1.50:4789`.
4. Click **Test Connection**, then **Sign Up**. The first account creates the workspace and becomes Super User.
5. Share the Invite Code from **Settings → Team & Roles**.

### Connect across states with Tailscale

Tailscale is a free private network. It lets two devices sync without opening router ports.

1. Install Tailscale on both devices from [https://tailscale.com](https://tailscale.com) and sign in to the same Tailscale account (or share the device).
2. Keep `npm run server` running on the host computer.
3. In Tailscale, copy the host computer’s Tailscale IP. It usually looks like `100.x.y.z`.
4. On the other device, choose Self-Hosted / LAN and enter `http://100.x.y.z:4789`.
5. Test the connection, then sign in. Updates should appear within about a second.

---

## Option 4: Shared Folder / Manual Backup

Use this when you want a simple copy in Google Drive, MEGA, Dropbox, or Syncthing.

1. Choose **Shared Folder / Backup**, or open **Settings → Storage & Sync**.
2. Click **Export Workspace (.json)** and save the file into your shared folder.
3. On the other device, click **Import Workspace (.json)**.
4. Review the backup summary: export time and item counts.
5. Confirm only if you want to replace the working copy on that device.

Export a fresh backup before importing if you still need the current copy.

---

## Roles after you connect

Live Cloud Sync and Self-Hosted modes enforce four roles:

| Role | What they can do |
| --- | --- |
| Standard Employee | Own checklists, notes, and events; view team calendar and Knowledge; request PTO and shift swaps; claim Overflow; ask for help; post in Social; edit Knowledge pages |
| Manager | Everything above, plus approve PTO and swaps, set Update Due and Deadline dates, delegate work, archive items, customize calendar defaults, and close Employee of the Month voting |
| Admin | Everything above, plus invite or remove members, assign roles up to Manager, rename teams, set session timeout, and take part in dual-manager permanent Purge |
| Super User | Full ownership: promote or demote Admins, manage sync settings, export full backups, and override workspace policies |

Local / Demo Mode can still turn on **Demo All-Access Mode** so trying the product stays effortless.
