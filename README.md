# SiS — Strategy in Sync

**Strategy in Sync (SiS)** is a calm, simple-first workspace for teams, families, and individuals. Everyday office workers open the app and immediately see what matters, without drowning in clutter. The same product stays free and readable for individuals, couples, and families.

**Live demo:** [https://strategy-in-sync.apps.grok.bot](https://strategy-in-sync.apps.grok.bot)

> **Active Work in Progress.** Strategy in Sync is actively evolving. The public preview stores demo data in your browser via `localStorage`. **Demo All-Access Mode** is on by default in Settings so visitors can try every persona and workflow.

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

**Today** mixes personal checklist items with live synced work from **Active Work**, **Overflow**, **Ask for Help**, and **Social RSVPs**. Synced items stay tied to their source tab.

- `Update Needed` badges appear when a Start Date / Deadline / Update Due check-in is waiting on a dated note
- Manager **Delegate** adds `Delegated by [Manager]` on the teammate’s Today list
- Unfinished items can **Push to Tomorrow**, and **Wrap Up Day (Rollover)** moves the rest forward
- Personal edits, reorders, and removals stage first. **Save Changes** and **Undo All** both ask for confirmation, and leaving a dirty checklist hits an unsaved-tab guard

![Safe staged checklist Save Changes confirmation dialog](docs/screenshots/checklist-safe-save.png)

*Staged Save: the unsaved-changes bar stays visible, and Confirm Save explains that the removed item will move to Archive → Checklists.*

### Unified Calendar + Schedule hub

**Calendar** is the scan view. Month, Week, and Day share one Calendar. Click the date heading to jump by Month, Year, or Date.

One-click preset filters sit above sub-team toggles: `All`, `Big Events Only`, `PTO & Coverage`, `Holidays`, `Deadlines & Updates`, opt-in `Social Events`, and `Private Only`. Events keep `P1`–`P4` priority colors. Leave shows Approved vs. Pending badges. Deadline and update check-in marks open the related task.

On a phone, Month view uses a compact day grid with color dots and a selected-day agenda under the calendar.

![Desktop Calendar in dark mode with Month view, preset filters, and sub-team toggles](docs/screenshots/calendar-dark.png)

*Desktop Calendar, dark mode: Month view for December 2026, preset filters including Deadlines & Updates, and Northstar Ops sub-team toggles.*

![Compact mobile Month calendar with color dots and selected-day agenda](docs/screenshots/mobile-month-calendar.png)

*Mobile Month: compact day squares with color dots, Thursday December 24 selected, and the day’s agenda starting underneath.*

**Schedule** is the input hub. Sub-tabs cover `Schedule Sheet`, `PTO & Leave`, `Shift Swaps`, and `Approvals`.

- **Schedule Sheet** is the spreadsheet-style list of events, holidays, leave, and tasks, with `+ Add row` and `More ▾` menus
- **PTO & Leave** handles requests and coverage notes
- **+ Post Shift** posts a shift as **Cover**, **Swap**, or **Cover or Swap**
- **Approvals** is the manager queue for pending leave and shift offers, with dual-employee overtime / pay-policy guardrails before a swap or cover is finalized

![Schedule Sheet in dark mode with More menus on each row](docs/screenshots/schedule-sheet-dark.png)

*Schedule Sheet, dark mode: leave and events in a spreadsheet-style grid, with labeled `More ▾` actions on every row.*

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

The dedicated **Social** tab keeps helper points and coworker life in one place.

- **Leaderboard** and **Gift Points** (weekly allowance plus a thank-you note)
- **What's Happening** opens on `General`, then hobby clubs such as Gaming, Cooking, Anime, Movies & Shows, K-Dramas, and Sports, plus `All` and `+ New Club`
- **+ Share Update** accepts photo uploads, drag-and-drop, and **`Ctrl + V` paste**
- Opt-in Social Events use `Going` / `Interested` RSVPs; those reminders sync onto Today until you un-RSVP, and stay hidden on Calendar until the **Social Events** pill is turned on
- **Recognition** supports coworker shout-outs plus confidential Employee of the Month voting that hides vote tallies and celebrates only the winner

![Social What's Happening clubs, events, and RSVPs](docs/screenshots/social-clubs-and-events.png)

*Social → What's Happening: Anime club tab, Friday Anime Night event, and Going / Interested RSVPs with attendee names.*

### Notification Center & Archive

The header **Bell** opens a Notification Center drawer with `@Mentions`, `Update Needed`, `Deadlines`, `Task & Help Activity`, `PTO & Swaps`, and `Knowledge`. Settings → Notifications stores per-category preferences for In-App Bell, Auto-Add to Today, Push (plus a test), and Sound.

![Notification Center Bell drawer with mention alerts](docs/screenshots/notifications-and-mentions.png)

*Notification Center: Elena’s Bell drawer showing an `@Mentions` review note, with the matching Today checklist reminder underneath.*

**Archive** is its own tab: `Checklists`, `Events`, `Tasks`, `Resolved Help`, and `Knowledge`. Each list supports Restore, CSV/JSON export, and dual-manager confirmation (plus typing `PURGE`) for permanent delete.

On a phone, the main tabs collapse to a thumb-friendly bottom bar, with Ask for Help, Overflow, Knowledge, Social, Archive, and Settings under **More**.

---

## What’s in the app today

| Area | What you can try |
| --- | --- |
| Sign-in | 1-click personas, session timeout, and storage-mode choices on the login screen |
| Design styles | Classic Clean, Compact Pro, Soft Studio, and Bunny Cafe, each in Light and Dark |
| Modes | Simple Mode by default; Power-User / Manager Mode for extra fields |
| Checklists | Live sync from Active Work, Overflow, Ask for Help, mentions, Social RSVPs, and timed reminders; staged Save / Undo; rollover |
| Calendar | Month / Week / Day, jump picker, presets, recurring schedules and reminders, Social Events opt-in, compact mobile Month + agenda |
| Schedule | Sheet, Team Availability, PTO & Leave, Cover / Swap posting, Approvals with overtime checks, people profiles |
| Active Work | Priority board, dates, Update Needed, Knowledge Guides, notes, `@mentions`, Delegate |
| Overflow & Help | Bounties, attached guides, Needs Documentation close-out, points |
| Knowledge | Full-page reader and block editor, Ctrl+V screenshots, TOC, version diffs, rollback, archive |
| Social | Leaderboard, Gift Points, hobby clubs, events and RSVPs, shout-outs, confidential EOM voting |
| Notifications | Header Bell drawer and per-category Settings preferences |
| Archive | Restore, export, dual-manager permanent delete, including Knowledge pages |
| Settings | Design style, theme, accent, storage, session, workspace mode, notifications, Demo All-Access |

In **Local / Demo Mode**, session, theme, design style, events, leave, swaps, tasks, checklists, knowledge, social posts, points, notifications, and archive persist in this browser’s `localStorage`. **Cloud Sync**, **Self-Hosted / LAN**, and **Shared Folder / Backup** are real connection modes on this live-sync branch.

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

## Running Live Multi-User Sync

This branch adds four connection modes on the sign-in screen and in **Settings → Storage & Sync**:

1. **Local / Demo Mode** — instant offline use and 1-click personas
2. **Cloud Sync** — free hosted backend with email sign-in, invite codes, and live workspace sync
3. **Self-Hosted / LAN** — `npm run server` on port `4789`, reachable on home Wi-Fi or Tailscale
4. **Shared Folder / Backup** — export and import a validated JSON workspace copy

Plain-English steps for every option live in [`docs/SETUP-GUIDES.md`](docs/SETUP-GUIDES.md). The same guide opens in the app from **Setup Guide**.

Copy `.env.example` to `.env` only if you want default Cloud Sync URL and key values. You can also paste those values in the UI.

```bash
npm install
npm run dev
```

In a second terminal, start the private server when you want Self-Hosted mode:

```bash
npm run server
```

Then open `http://127.0.0.1:5173`, choose **Self-Hosted / LAN**, and use Server URL `http://127.0.0.1:4789`.

## What’s planned next

Upcoming polish after live sync:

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

Preview a production build with `npm run preview`. See **Running Live Multi-User Sync** above and [`docs/SETUP-GUIDES.md`](docs/SETUP-GUIDES.md) for Cloud Sync and self-hosted steps.

### Tech stack

- React 19 + TypeScript
- Vite
- oxlint
- Browser `localStorage` for Local / Demo Mode
- Optional Cloud Sync client and a lightweight Node self-hosted server

---

## License

MIT © 2026 Salik Ali. See [LICENSE](LICENSE).
