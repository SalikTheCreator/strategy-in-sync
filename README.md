# SiS — Strategy in Sync

**Strategy in Sync (SiS)** is a calm, simple-first workspace for teams, families, and individuals. Everyday office workers open the app and immediately see what matters, without drowning in clutter. The same product stays free and readable for individuals, couples, and families.

**Live demo:** [https://strategy-in-sync.apps.grok.bot](https://strategy-in-sync.apps.grok.bot)

> **Active Work in Progress.** Strategy in Sync is actively evolving. **Local / Demo Mode** stores sample data in your browser via `localStorage`. **Demo All-Access Mode** is on by default in Settings so visitors can try every persona and workflow. Live multi-user sync is available when you connect Cloud Sync or a self-hosted server.

All people, teams, and company details in this repository are fictional. Sample data uses the **Northstar Ops** workspace.

---

## Design philosophy

SiS is built for the **lowest common denominator** first:

- **Everything feeds calmly into Checklists and Calendar**, so the day starts with a short list and a clear picture of time
- Excel-style main tabs, labeled menus (`More ▾`, `Manage ▾`), and confirmation dialogs keep shared PCs and phones readable
- Zero silent deletes — archive, restore, and confirm before anything leaves the live view
- **Simple Mode** by default, with optional **Power-User / Manager** depth layered underneath

Family Mode keeps household language (`Request Time Off`, Home / Family categories). The team workspace keeps PTO, coverage, and reporting-manager fields.

---

## Install as an App (Windows, Android & iPhone)

Strategy in Sync is a Progressive Web App. You can install it as a standalone app on your computer or phone, with **no App Store** and **no extra download**. After install, it opens in its own window, sits on the taskbar or home screen, and **updates automatically** the next time you open it.

### Windows (Chrome or Edge)

1. Open Strategy in Sync in Chrome or Microsoft Edge.
2. Click the **Install** icon in the address bar, or use the in-app **Install App** button in the header, on the sign-in screen, or in **Settings → Appearance**.
3. Confirm **Install**. SiS then launches from the Start menu or taskbar like any other desktop app.

### Android (Chrome)

1. Open Strategy in Sync in Chrome.
2. Tap **Install App** when it appears in the app, or open the browser menu and choose **Install app** / **Add to Home screen**.
3. Confirm. SiS appears on your home screen and opens full-screen.

### iPhone (Safari)

1. Open Strategy in Sync in Safari.
2. Tap **Share**.
3. Tap **Add to Home Screen**, then **Add**.
4. Open SiS from the new home-screen icon. It runs as a standalone app.

You can also tap **Install on Windows / Phone** in **Settings → Appearance** for the same steps inside the app.

---

## Live Multi-User Sync & Setup

The sign-in screen and **Settings → Storage & Sync** offer four connection modes. Pick the one that matches how your household or team wants to share a workspace. Connection URL and key fields stay **masked**, with **Show / Hide** toggles, so you can paste credentials during a screen share without exposing them.

Plain-English steps for every option live in [`docs/SETUP-GUIDES.md`](docs/SETUP-GUIDES.md). The same guide opens in the app from **Setup Guide**.

### 1. Local / Demo Mode

Zero setup. Use this to try Strategy in Sync immediately, or keep a private copy on one browser.

1. Open the app and choose **Local / Demo Mode**.
2. Click a 1-click persona, or type a demo email and any password.
3. Checklists, calendar, and settings stay in this browser.

Demo All-Access Mode stays available in **Settings → Permissions** so you can try every role.

### 2. Cloud Sync via Supabase Free Tier

Use this when two or more people need the same live workspace.

1. Create a free account at [https://supabase.com](https://supabase.com) and start a new project. The free tier is enough for a small team.
2. Open the **SQL Editor**, paste the entire contents of [`supabase/schema.sql`](supabase/schema.sql), and run it. You can run the same file again later if you need to refresh the Cloud Sync setup.
3. Open **Project Settings → API**. Copy the **Project URL** and the **anon public** key.
4. In Strategy in Sync, choose **Cloud Sync**, paste those values (Show / Hide keeps them masked), and click **Test Connection**.
5. Sign up with a display name, email, and a password of at least 8 characters. The first person who creates a workspace becomes **Super User**.
6. Open **Settings → Team & Roles** and click **Copy Invite Link**. Send that 1-click link to your partner or team. Teammates who open it get the connection details and Invite Code filled in, then join as a **Standard Employee**. You can also copy the Invite Code alone.
7. If this Cloud Sync project was created earlier, paste `supabase/schema.sql` into the SQL editor again so workspace rename, display-name updates, invite-code protection, and safer workspace saves are added. Running the file again is safe.

Optional: copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` if you want those values prefilled. You can also paste them in the UI.

Live updates appear for everyone in the workspace without refreshing the page.

### 3. Self-Hosted / LAN + Tailscale

Use this when you want the workspace to stay on a computer you control.

```bash
npm install
npm run server
```

The server listens on port **4789**. Leave that window open.

- **Same Wi-Fi:** find the host computer’s local IP (for example `192.168.1.50`). On another device, choose **Self-Hosted / LAN** and enter `http://192.168.1.50:4789`.
- **Across locations with Tailscale:** install Tailscale on both devices, keep `npm run server` running, and enter the host’s Tailscale IP, such as `http://100.x.y.z:4789`.

Then **Test Connection**, **Sign Up**, and share the Invite Link from **Settings → Team & Roles**.

### 4. Shared Folder JSON Backup

Use this when you want a simple copy in a shared folder such as Google Drive, Dropbox, MEGA, or Syncthing.

1. Choose **Shared Folder / Backup**, or open **Settings → Storage & Sync**.
2. Click **Export Workspace (.json)** and save the file into the shared folder.
3. On the other device, click **Import Workspace (.json)**, review the backup summary, and confirm only if you want to replace the working copy on that device.

Export a fresh backup before importing if you still need the current copy.

---

## Newest features

These capabilities landed after the earlier demo syncs. Sample names stay fictional **Northstar Ops**.

### 4-tier real access control

Live Cloud Sync and Self-Hosted modes enforce four roles:

| Role | What they can do |
| --- | --- |
| **Standard Employee** | Own checklists, notes, and events; view team calendar and Knowledge; request PTO and shift swaps; claim Overflow; ask for help; post in Social; edit Knowledge pages |
| **Manager** | Everything above, plus approve PTO and swaps, set Update Due and Deadline dates, delegate work, archive items, customize calendar defaults, and close Employee of the Month voting |
| **Admin** | Everything above, plus invite or remove members, assign roles up to Manager, rename Calendar & Work Groups, set session timeout, and take part in dual-manager permanent Purge |
| **Super User** | Full ownership: promote or demote Admins, manage sync settings, export full backups, rename the workspace, and override workspace policies |

**Settings → Team & Roles** is the control room for live workspaces:

- Edit the **Workspace Name** (Admins and Super Users). The name appears under Strategy in Sync in the header.
- Edit your **Display Name**. Anyone can update theirs here or in a People Profile.
- Copy the Invite Code or the 1-click **Copy Invite Link**.
- Review members and assign roles you are allowed to grant.
- Rename **Calendar & Work Groups**. Those names become the filter pills on Calendar, Schedule, and Active Work.

**Super User `Start Fresh (Clear Workspace Data)`** lives in **Settings → Storage & Sync**. It uses a multi-step confirmation: review the workspace and backend, check the understanding box, type `CLEAR WORKSPACE`, then confirm. Sample and test items are cleared completely. On live workspaces, only real workspace members remain, along with the account, roles, and Invite Code.

Local / Demo Mode can still turn on **Demo All-Access Mode**. Live modes keep that override off and enforce the role map in `src/lib/permissions.ts`.

### Masked connection URL & key inputs

Cloud Sync Project URL, Anon Key, and Self-Hosted Server URL fields are masked by default. Use the **Show / Hide** eye toggle when you need to check a value, then hide it again before sharing your screen.

### Recurring Schedule Patterns & Single-Day Exceptions

From **Calendar** or **Schedule → Team Availability**, add a work pattern or a timed reminder:

- Repeat **Daily**, **Weekly**, **Bi-weekly**, or **Monthly**
- Keep the series going with **repeat until cancelled**, or give it an end date
- Open one occurrence and **edit or skip a single day** without breaking the rest of the series
- Edit or delete the entire pattern when the regular hours themselves change

### Private / Shared Timed Reminders

Reminders can stay **Private (Only Me)** or be **Shared** with the workspace. Due reminders appear on Today, and live browser alerts fire when you allow notifications. **Settings → Notifications** includes **Test Reminder Alert**.

### People Profiles & Schedule → Team Availability

Click a teammate’s name to open a **People Profile** with role, team, time zone, local time, weekly hours, upcoming PTO, and a short bio. **Schedule → Team Availability** shows who is working, off shift, or on approved PTO for the week, so coverage stays readable at a glance.

### Default Startup Page

**Settings → Appearance → Default Startup Page** chooses which tab opens when you launch Strategy in Sync. **Checklists** is the default. Choose **Last open page** (Remember Last Page) to reopen on the tab you last used, or pick Calendar, Schedule, Active Work, and the other main tabs.

### Calendar & Work Groups

**Settings → Team & Roles → Calendar & Work Groups** lets Admins rename the groups that appear as filter pills on Calendar, Schedule, and Active Work. Labels can match a team, a family, or a personal setup. The last group stays **Everyone / All**.

### Social → Messages (Real-Time 1:1 DMs & Group Channels)

**Social** opens on **Messages**. Start a 1:1 DM or a group channel such as `#general`. Unread threads sort to the top with count badges. Sent messages show **`Delivered`** until the other person opens the thread, then **`Seen by`** with the reader name and time. Live green presence dots mark who is online now.

- **Edit** keeps the original bubble and adds `Edited [date, time]`
- **Delete** asks for confirmation, then leaves a grouped notice with counts and timestamps, plus a deletion banner for the other participant(s)
- Per-thread **Auto-Delete** timers: `24 Hours`, `7 Days`, `30 Days`, or `Never`
- Snapchat-style **`Save`** keeps a message past the timer and shows **`Saved by [Name]`**
- **`Ctrl + V`** pastes a screenshot; the preview includes **`✕ Remove image`** before send

### Social → People Directory

**Social → People** is a searchable member directory. Each card shows role, group, time zone, availability, and a live online dot. **View Profile** opens the People Profile. **Message** starts a 1:1 DM.

### Free-Tier Storage Guardrails (`Settings → Storage & Sync`)

**Settings → Storage & Sync** shows a live **Workspace Size** meter with the current workspace size and image count. Admins and Super Users can set **Max Image Size** to **`Compact`**, **`Standard`**, or **`High`**, and can choose the default Message Auto-Delete timer for new conversations. **Start Fresh** clears sample and test items completely and, on live workspaces, leaves only real workspace members.

---

## App Design Styles

**Settings → Appearance** offers four full App Design Styles. Each one rebuilds layout density, typography, card geometry, and navigation chrome. Light and Dark modes are available for every style.

| Style | What it feels like |
| --- | --- |
| **Classic Clean** (default) | Warm Excel-tab workspace with calm cards and familiar spacing |
| **Compact Pro** | High-density operations console with sharp corners, hairline rows, and tighter type |
| **Soft Studio** | Airy rounded modern workspace with floating pills, soft shadows, and open spacing |
| **Bunny Cafe** | Pastel strawberry-milk Light surfaces and a cozy midnight-berry Dark canvas, with custom inline SVG unicorn-bunny, bunny, boba tea, and kitty charms |

![Settings Appearance showing the four App Design Style preview cards](docs/screenshots/design-styles-settings.png)

*Settings → Appearance: Classic Clean, Compact Pro, Soft Studio, and Bunny Cafe preview cards, plus Light / Dark and accent color.*

![Bunny Cafe design on the Today checklist](docs/screenshots/bunny-cafe-theme.png)

*Bunny Cafe on Today: pastel cafe surfaces, rounded tabs, and tiny bunny charms beside the SiS mark and page title.*

---

## Visual walkthrough

### Personal Checklists + live cross-tab sync

**Today** mixes personal checklist items with live synced work from **Active Work**, **Overflow**, **Ask for Help**, **Social RSVPs**, and timed reminders. Synced items stay tied to their source tab.

- `Update Needed` badges appear when a Start Date / Deadline / Update Due check-in is waiting on a dated note
- Manager **Delegate** adds `Delegated by [Manager]` on the teammate’s Today list
- Unfinished items can **Push to Tomorrow**, and **Wrap Up Day (Rollover)** moves the rest forward
- Personal edits, reorders, and removals stage first. **Save Changes** and **Undo All** both ask for confirmation, and leaving a dirty checklist hits an unsaved-tab guard

![Safe staged checklist Save Changes confirmation dialog](docs/screenshots/checklist-safe-save.png)

*Staged Save: the unsaved-changes bar stays visible, and Confirm Save explains that the removed item will move to Archive → Checklists.*

### Unified Calendar + Schedule hub

**Calendar** is the scan view. Month, Week, and Day share one Calendar. Click the date heading to jump by Month, Year, or Date.

One-click preset filters sit above sub-team toggles: `All`, `Big Events Only`, `PTO & Coverage`, `Holidays`, `Deadlines & Updates`, opt-in `Social Events`, and `Private Only`. Events keep `P1`–`P4` priority colors. Leave shows Approved vs. Pending badges. Deadline and update check-in marks open the related task. Recurring work hours and reminders appear on the same calendar.

On a phone, Month view uses a compact day grid with color dots and a selected-day agenda under the calendar.

![Desktop Calendar in dark mode with Month view, preset filters, and sub-team toggles](docs/screenshots/calendar-dark.png)

*Desktop Calendar, dark mode: Month view for December 2026, preset filters including Deadlines & Updates, and Northstar Ops sub-team toggles.*

![Compact mobile Month calendar with color dots and selected-day agenda](docs/screenshots/mobile-month-calendar.png)

*Mobile Month: compact day squares with color dots, Thursday December 24 selected, and the day’s agenda starting underneath.*

**Schedule** is the input hub. Sub-tabs cover `Events & Tasks`, `Team Availability`, `PTO & Leave`, `Shift Swaps`, and `Approvals`.

- **Events & Tasks** is the spreadsheet-style list of events, holidays, leave, and tasks, with `+ Add Event / Task` and `More ▾` menus
- **Team Availability** shows weekly hours, time zones, and PTO, and is where you add or edit schedule patterns
- **PTO & Leave** handles requests and coverage notes
- **+ Post Shift** posts a shift as **Cover**, **Swap**, or **Cover or Swap**
- **Approvals** is the manager queue for pending leave and shift offers, with dual-employee overtime / pay-policy guardrails before a swap or cover is finalized

![Events & Tasks in dark mode with More menus on each row](docs/screenshots/schedule-sheet-dark.png)

*Events & Tasks, dark mode: leave and events in a spreadsheet-style grid, with labeled `More ▾` actions on every row.*

![Approvals queue showing Cover and Swap overtime guardrails](docs/screenshots/shift-swap-overtime-approvals.png)

*Approvals after Cover and Swap offers are posted: pending PTO stays in the queue, the overtime alert flags a 48-hour projection against the 40-hour policy, and the swap row shows both employees staying within policy. On a fresh demo, Shift Swaps starts empty until someone uses `+ Post Shift`.*

### Active Work, Overflow & Ask for Help

**Active Work** is the team task board. Each card has a left-edge `P1`–`P4` priority stripe, Start Date / Deadline / `Indefinite (Ongoing)` / `Update Due` pills, and a visible **Blocked** reason when work is waiting.

- 1-click **Edit dates** updates the schedule without opening a full editor
- Managers can **Delegate** with a manager note; teammates get a notification and a Today checklist item
- Labeled **Knowledge Guides:** strips plus inline **+ Link Guide** auto-suggestions keep the matching playbook one click away
- Compact latest-note previews open a full date-grouped, collapsible Notes drawer with `@mentions`

**Overflow** posts known extra work with optional custom point bounties. Claiming a task adds it to Today.

**Ask for Help** tickets move to **Needs Documentation** after they are solved. The helper links or creates a Knowledge page and adds resolution notes before the ticket lands in Archive → Resolved Help. A requester’s own open tickets also appear on Today as **Waiting on Help** or **New Help Added**.

![Active Work board in dark mode with priority stripes, date pills, Knowledge Guides, and Delegate](docs/screenshots/active-work-dark.png)

*Active Work, dark mode: left-edge `P1`–`P4` stripes, Update Needed pills, Knowledge Guides, Edit dates, and manager Delegate.*

### Full-page Knowledge Library

**Knowledge** is a full-width document library.

- The reader keeps a clickable `H1 → H2 → H3` Table of Contents on the left; phones and tablets collapse that outline
- **+ New Knowledge Page** asks for title, short description, category, and keywords, then opens a document-style block editor (`H1` / `H2` / `H3`, lists, numbered steps, callouts, Quick Templates)
- **`Ctrl + V` clipboard screenshot pasting** and drag-and-drop add images; the browser compresses them to WebP before they are stored
- Category and keyword drill-down, full-text search, and live anti-duplicate suggestions while creating a page
- **History (vN)** shows highlighted green / red Version History diffs, with 1-click rollback
- **Manage ▾ → Archive Page** moves a guide to **Archive → Knowledge**, where it can be restored, exported, or permanently deleted after two manager sign-offs

![Full-width Knowledge reader with sticky Table of Contents](docs/screenshots/knowledge-full-reader.png)

*Knowledge reader: full-width Missed punch correction guide, sticky Table of Contents, keywords, History, and Attach to Active Task.*

![Highlighted green and red Version History diff](docs/screenshots/knowledge-version-diff.png)

*Version History: v3 compared with v2, with added blocks highlighted in green and a 1-click rollback path.*

### Social, points & recognition

The dedicated **Social** tab keeps messages, people, helper points, and coworker life in one place.

- **Messages** opens first: 1:1 DMs and group channels, unread auto-sorting with count badges, **`Delivered` / `Seen by`** receipts, live green online dots, Edit / Delete notices, Auto-Delete timers, **`Save`**, and **`Ctrl + V`** screenshot paste
- **People** is the searchable directory with **View Profile** and **Message**
- **Leaderboard** and **Gift Points** (weekly allowance plus a thank-you note)
- **What's Happening** opens on `General`, then hobby clubs such as Gaming, Cooking, Anime, Movies & Shows, K-Dramas, and Sports, plus `All` and `+ New Club`
- **+ Share Update** accepts photo uploads, drag-and-drop, and **`Ctrl + V` paste**
- Opt-in Social Events use `Going` / `Interested` RSVPs; those reminders sync onto Today until you un-RSVP, and stay hidden on Calendar until the **Social Events** pill is turned on
- **Recognition** supports coworker shout-outs plus confidential Employee of the Month voting that hides vote tallies and celebrates only the winner

![Social What's Happening clubs, events, and RSVPs](docs/screenshots/social-clubs-and-events.png)

*Social → What's Happening: Anime club tab, Friday Anime Night event, and Going / Interested RSVPs with attendee names.*

### Notification Center & Archive

The header **Bell** opens a Notification Center drawer with `@Mentions`, `Update Needed`, `Deadlines`, `Task & Help Activity`, `PTO & Swaps`, `Knowledge`, and `Reminders`. Settings → Notifications stores per-category preferences for In-App Bell, Auto-Add to Today, Push (plus a test), and Sound.

![Notification Center Bell drawer with mention alerts](docs/screenshots/notifications-and-mentions.png)

*Notification Center: Elena’s Bell drawer showing an `@Mentions` review note, with the matching Today checklist reminder underneath.*

**Archive** is its own tab: `Checklists`, `Events`, `Tasks`, `Resolved Help`, and `Knowledge`. Each list supports Restore, CSV/JSON export, and dual-manager confirmation (plus typing `PURGE`) for permanent delete.

On a phone, the main tabs collapse to a thumb-friendly bottom bar, with Ask for Help, Overflow, Knowledge, Social, Archive, and Settings under **More**.

---

## What’s in the app today

| Area | What you can try |
| --- | --- |
| Install | Standalone PWA on Windows, Android, and iPhone, with automatic updates |
| Sign-in | 1-click personas, session timeout, and four connection modes on the login screen |
| Live sync | Cloud Sync, Self-Hosted / LAN + Tailscale, Shared Folder JSON backup, and 1-click Invite Links |
| Access control | Standard Employee, Manager, Admin, and Super User, with Settings → Team & Roles |
| Design styles | Classic Clean, Compact Pro, Soft Studio, and Bunny Cafe, each in Light and Dark |
| Modes | Simple Mode by default; Power-User / Manager Mode for extra fields |
| Checklists | Live sync from Active Work, Overflow, Ask for Help, mentions, Social RSVPs, and timed reminders; staged Save / Undo; rollover |
| Calendar | Month / Week / Day, jump picker, presets, recurring schedules and reminders, Social Events opt-in, compact mobile Month + agenda |
| Schedule | Events & Tasks, Team Availability, PTO & Leave, Cover / Swap posting, Approvals with overtime checks, people profiles |
| Active Work | Priority board, dates, Update Needed, Knowledge Guides, notes, `@mentions`, Delegate |
| Overflow & Help | Bounties, attached guides, Needs Documentation close-out, points |
| Knowledge | Full-page reader and block editor, Ctrl+V screenshots, TOC, version diffs, rollback, archive |
| Social | Messages with DMs and group channels, People directory, Leaderboard, Gift Points, hobby clubs, events and RSVPs, shout-outs, confidential EOM voting |
| Notifications | Header Bell drawer, reminder alerts, and per-category Settings preferences |
| Archive | Restore, export, dual-manager permanent delete, including Knowledge pages |
| Settings | Design style, Default Startup Page, theme, accent, Install App, Storage & Sync with Workspace Size and image caps, Team & Roles, Calendar & Work Groups, session, workspace mode, notifications, Demo All-Access |

In **Local / Demo Mode**, session, theme, design style, events, leave, swaps, tasks, checklists, knowledge, social posts, messages, points, notifications, reminders, and archive persist in this browser’s `localStorage`. **Cloud Sync** and **Self-Hosted / LAN** keep a live shared copy. **Shared Folder / Backup** moves a validated JSON workspace copy between devices.

### Demo personas

| Persona | Role | Lands in |
| --- | --- | --- |
| Maya Chen | Everyday employee | Simple Mode |
| Elena Torres | Team manager | Power-User / Manager Mode |
| Alex Rivera | Personal / family | Family workspace |

Demo emails:

- `maya.chen@northstarops.example`
- `elena.torres@northstarops.example`
- `alex.rivera@northstarops.example`

Any password works in this demo. Turn **Demo All-Access Mode** off in Settings → Permissions to enforce the role map in `src/lib/permissions.ts`.

---

## What’s planned next

Upcoming polish after live sync and installable app support:

1. **Excel/CSV import** for teams migrating off spreadsheets
2. **Deeper reporting and analytics**, plus ongoing UX polish from real-world testing

---

## Local setup

```bash
npm install
npm run dev
```

Then open `http://127.0.0.1:5173`.

```bash
npm run lint
npm run build
npm run server
```

Preview a production build with `npm run preview`. The production build is the installable PWA. See **Install as an App**, **Live Multi-User Sync & Setup**, and [`docs/SETUP-GUIDES.md`](docs/SETUP-GUIDES.md) for the full visitor steps.

### Tech stack

- React 19 + TypeScript
- Vite
- oxlint
- Progressive Web App manifest and service worker
- Browser `localStorage` for Local / Demo Mode
- Optional Cloud Sync client and a lightweight Node self-hosted server

---

## License

MIT © 2026 Salik Ali. See [LICENSE](LICENSE).
