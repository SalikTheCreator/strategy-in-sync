# SiS — Strategy in Sync

**Strategy in Sync (SiS)** is a simple-first workspace for teams, families, and individuals. It uses Excel-style tabs, labeled menus, and confirmation dialogs so everyday office work stays readable on a shared PC, a phone, or a manager’s laptop.

**Live demo:** [https://strategy-in-sync.apps.grok.bot](https://strategy-in-sync.apps.grok.bot)

> **Active Work in Progress.** Strategy in Sync is actively being built and refined. The current public preview is through **Step 4** of the roadmap. Demo data is stored locally in your browser via `localStorage`. **Demo All-Access Mode** is enabled by default in Settings so visitors can test every persona and workflow.

All people, teams, and company details in this repository are fictional. Sample data uses the **Northstar Ops** workspace.

---

## Design philosophy

SiS is built for the **lowest common denominator** on an office team first:

- Clear Excel-style main tabs and sub-tabs
- Labeled menus (`More ▾`, `Manage ▾`) instead of hidden icon-only actions
- Zero silent deletes — archive, restore, and confirm before anything leaves the live view
- **Simple Mode** by default, with optional **Power-User / Manager** depth layered underneath

The same product is **free for individuals, couples, and families**, and designed to scale for teams and businesses. Family Mode keeps household language (`Request Time Off`, Home / Family categories) while the team workspace keeps PTO, coverage, and reporting-manager fields.

---

## Visual walkthrough

### Unified Calendar

Month, Week, and Day views share one Calendar. Click the date heading to jump by Month, Year, or Date. One-click preset filters (`All`, `Big Events Only`, `PTO & Coverage`, `Holidays`, `Private Only`) sit above sub-team toggles. Events keep `P1`–`P4` priority colors, and leave shows Approved vs. Pending badges. Adding or editing entries happens on **Schedule**; Calendar stays the place to scan the day.

![Desktop Calendar in dark mode with Month view, preset filters, and sub-team toggles](docs/screenshots/calendar-dark.png)

*Desktop Calendar, dark mode: Month view for December 2026, preset filters, sub-team toggles, and priority-colored events.*

### Unified Schedule hub

**Schedule** is the input hub. Sub-tabs cover `Schedule Sheet`, `PTO & Leave`, `Shift Swaps`, and `Approvals`.

- **Schedule Sheet** is the spreadsheet-style list of events, holidays, leave, and tasks, with `+ Add row` and `More ▾` menus
- **PTO & Leave** handles requests and coverage notes
- **+ Post Shift** posts a shift as **Cover**, **Swap**, or **Cover or Swap** without going through PTO first
- **Approvals** is the manager queue for pending leave and shift offers, with dual-employee overtime / pay-policy guardrails before a swap or cover is finalized. A fresh demo starts with pending PTO; Cover and Swap rows appear after someone posts a shift and a teammate offers

![Schedule Sheet in dark mode with More menus on each row](docs/screenshots/schedule-sheet-dark.png)

*Schedule Sheet, dark mode: leave and events in a spreadsheet-style grid, with labeled `More ▾` actions on every row.*

![Approvals queue showing Cover and Swap overtime guardrails](docs/screenshots/shift-swap-overtime-approvals.png)

*Approvals after Cover and Swap offers are posted: pending PTO stays in the queue, the overtime alert flags a 48-hour projection against the 40-hour policy, and the swap row also shows the other employee staying within policy. On a fresh demo, Shift Swaps starts empty until someone uses `+ Post Shift`.*

### Active Work board

**Active Work** is the team task board. Each card has a left-edge `P1`–`P4` priority stripe, multi-assignee chips, and a visible **Blocked** reason when work is waiting. Filters include `Assigned to Me`, search, status, priority, assignee, manager, category, and team, plus sort by priority, due date, manager, or recently updated. Opening a task shows the detail drawer with progress notes and a locked revision history.

![Active Work board in dark mode with P1–P4 left-edge priority stripes](docs/screenshots/active-work-dark.png)

*Active Work, dark mode: left-edge `P1`–`P4` stripes, assignee chips, a Blocked reason callout, and the Assigned to Me / filter / sort bar.*

### Personal Checklists + live cross-tab sync

**Today** mixes personal checklist items with live synced items from **Active Work**, **Overflow**, and **Ask for Help**. Synced work stays tied to its source tab. Unfinished items can **Push to Tomorrow**, and **Wrap Up Day (Rollover)** moves the rest forward.

Personal edits, reorders, and removals stage first. **Save Changes** and **Undo All** both ask for confirmation, and leaving a dirty checklist hits an unsaved-tab guard so a misclick does not wipe the list. Removed personal items move to **Archive → Checklists** and can be restored.

![Safe staged checklist Save Changes confirmation dialog](docs/screenshots/checklist-safe-save.png)

*Staged Save: the unsaved-changes bar stays visible, and Confirm Save explains that the removed item will move to Personal Archive.*

### Knowledge Library, Overflow, Ask for Help & Team Points

**Knowledge** is the collaborative guide library: search, similar-title warnings before a duplicate is created, version history, 1-click rollback, and a quiet “Updated since you wrote it” notice for the original author.

**Overflow** posts known extra work with attached Knowledge pages and an optional point bounty. Claiming a task adds it to Today.

**Ask for Help** tickets close only after the helper completes the mandatory **Make or Link a Knowledge Page** step, so the solution stays in the library.

**Team Points** sit on Ask for Help and Overflow: a Helper Leaderboard, earned points, and a weekly gift allowance with a thank-you note.

![Ask for Help close-out requiring a linked or new Knowledge page](docs/screenshots/ask-for-help-knowledge-closeout.png)

*Ask for Help close-out: Mark Solved stays blocked until a Knowledge page is linked or created from the solution.*

### Archive & mobile layout

**Archive** sits next to Knowledge as its own tab, with `Checklists`, `Events`, `Tasks`, and `Resolved Help`. Each list supports one-click Restore, CSV/JSON export, and dual-manager confirmation (plus typing `PURGE`) for permanent delete.

On a phone, the main tabs collapse to a thumb-friendly bottom bar. Checklists keep `Manage ▾`, Wrap Up Day, and the same staged-save rules as desktop.

![Mobile Today checklist with Manage menu](docs/screenshots/mobile-today-checklist.png)

*Mobile Today checklist: stacked cards, `Manage ▾`, and the bottom tab bar.*

---

## What’s in Step 4 today

| Area | What you can try |
| --- | --- |
| Sign-in | 1-click personas, session timeout, and storage-mode choices on the login screen |
| Modes | Simple Mode by default; Power-User / Manager Mode for extra fields |
| Calendar | Month / Week / Day, jump picker, presets, sub-team filters |
| Schedule | Sheet, PTO & Leave, Cover / Swap posting, Approvals with overtime checks |
| Active Work | Priority board, Blocked reasons, filters, notes, revision history |
| Checklists | Live sync from other tabs, staged Save / Undo, rollover |
| Knowledge | Search, duplicate-title warning, versions, rollback |
| Overflow & Help | Bounties, attached guides, mandatory Knowledge close-out, points |
| Archive | Restore, export, dual-manager permanent delete |
| Settings | Theme, accent, storage, session, workspace mode, Demo All-Access |

Session, theme, events, leave, swaps, tasks, checklists, knowledge, points, and archive persist in this browser’s `localStorage`. Choosing **Cloud Sync** or **Local Network** records the preference; the working copy still stays on this device until those backends are connected.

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

The current preview is a local, demo-ready Step 4. Upcoming milestones:

1. **Real Excel/CSV import** for teams migrating off spreadsheets, plus full JSON backup/restore
2. **Pluggable storage/sync backends:** `This Device Only`, `Cloud Sync`, and `Local Network / Self-Hosted`
3. **Production authentication** and strict per-role / per-device access control, built on top of the existing `src/lib/permissions.ts` layer
4. **Configurable notifications / digests**, deeper reporting and analytics, and ongoing UX polish from real-world testing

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
```

Preview a production build with `npm run preview`.

### Tech stack

- React 19 + TypeScript
- Vite
- oxlint
- Browser `localStorage` for the Step 4 working copy

---

## License

MIT © 2026 Salik Ali. See [LICENSE](LICENSE).
