# SiS — Strategy in Sync

**Strategy in Sync (SiS)** is a simple-first, Excel-tab-style team and personal workspace. It is built for everyday office workers first, with optional Power-User / Manager depth when someone needs more detail.

The live Step 1 preview is at [strategy-in-sync.apps.grok.bot](https://strategy-in-sync.apps.grok.bot).

All people, teams, and company details in this repository are fictional. Sample data uses the **Northstar Ops** workspace.

## What’s live in Step 1

Step 1 covers app startup, sign-in, and the working shell:

- **Modern login screen** with 1-click demo personas:
  - Everyday Employee / Simple Mode (Maya Chen)
  - Team Manager / Power-User Mode (Elena Torres)
  - Personal / Family Mode (Alex Rivera)
- **Configurable role/device session timeout rules**: 15 min Shared PC, 8 hours Full Shift, 7 days Trusted Device, 30 days Personal/Home
- **Selectable storage/sync architecture**: `This Device Only`, `Cloud Sync`, and `Local Network` for a self-hosted office copy (Step 1 keeps the working copy on this device)
- **Compact desktop and thumb-friendly mobile two-level tab shell** with main tabs plus Excel-style sub-tabs
- **Urgent-first Checklists** with tight color-coded `P1`–`P4` badges and `Category` tags
- **Calendar** with sub-team filtering and Approved vs. Pending leave badges
- **Settings** for Light/Dark theme and accent colors, plus storage, session timeout, and workspace mode

Session, theme, accent, mode, and checklist state persist in `localStorage`.

## Demo personas

| Persona | Role | Lands in |
| --- | --- | --- |
| Maya Chen | Everyday employee | Simple Mode |
| Elena Torres | Team manager | Power-User / Manager Mode |
| Alex Rivera | Personal / family | Family workspace |

Demo emails:

- `maya.chen@northstarops.example`
- `elena.torres@northstarops.example`
- `alex.rivera@northstarops.example`

Any password works in this Step 1 demo.

## Quick local setup

```bash
npm install && npm run dev
```

Then open `http://127.0.0.1:5173`.

```bash
npm run build
```

Lint with `npm run lint`. Preview a production build with `npm run preview`.

## Roadmap

| Step | Focus |
| --- | --- |
| **Step 1 (this release)** | Login, session/storage choices, two-level tab shell, Checklists, Calendar preview, Settings |
| Next | Full Calendar / Events row input |
| Then | Work Board with audit history |
| Then | PTO Approvals |
| Later | Ask for Help, Overflow, and Knowledge Library |

## License

MIT © 2026 Salik Ali. See [LICENSE](LICENSE).
