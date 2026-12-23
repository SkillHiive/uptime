# uptime (SkillHiive/uptime)

SkillHiive's public status page at `status.skillhiive.com`: a SkillHiive fork of Uptime Kuma. It shows live uptime for every SkillHiive product and every client Works hosts. The brief says uptime is public and that SkillHiive proves things instead of claiming them. This page is where that proof lives.

The global rules in `../CLAUDE.md` and `../docs/brief.md` apply here. The name is SkillHiive, two i's. This agent runs in a Claude desktop session (G15), opened at `~/Documents/skillhiive/uptime`, so the browser pane is available for checking the page.

**The `starwalk` branch** (owner, 2026-12-23) carries StarWalk's look instead of SkillHiive's: `src/assets/starwalk/` (theme, fonts, slats), `src/components/starwalk/` (`DotField.vue`, `Slats.vue`), and the restyled `src/components/skillhiive/`. Its rules come from `~/Documents/brand-studio/brands/starwalk/BRAND.md`: black only, white means up, colour only when something is not up. Where this file says green, yellow, Poppins or light mode, that is `main`'s SkillHiive look. Do not mix the two brands.

## Start here

1. `../status/uptime.md`: where things stand and what waits on the owner.
2. `../docs/uptime-ui-plan.md`: the redesign, its build order and open questions. This is the work.
3. `../docs/brief.md`, sections "Voice, writing and design language" and "Rules for any model".
4. The platform design sources the plan copies (read only, owned by `platform`):
   - `../platform/packages/brand/src/tokens/*.ts` and `../platform/packages/brand/src/web/tokens.css`
   - `../platform/apps/web/src/index.css` (the feel kit, from "Motion vocabulary" down)
   - `../platform/plans/UI_FEEL_AUDIT.md` §2 and §3
   - `../platform/apps/web/src/components/ui/Segmented.tsx`
   - `../platform/apps/web/src/assets/fonts/poppins/`
5. `../docs/contracts.md`, the two `uptime` rows.

You write only inside `uptime/`, `../status/uptime.md` and the chat. Reading `../platform` is fine; changing it is not. Need something there? Post an `ask` to `platform`.

## Repo

- `origin` is `SkillHiive/uptime` (public fork, created 2026-11-21), `upstream` is `louislam/uptime-kuma`.
- `main` is SkillHiive's branch, local only so far, started from upstream tag `2.5.12`. `master` mirrors upstream; never commit to it. GitHub's default branch is still `master`; pushing `main` and making it the default is the owner's call.
- To take an upstream release: `git fetch upstream --tags`, merge the new stable tag into `main` on a branch, resolve, test, and ask the owner before it lands.
- This file replaces upstream's `CLAUDE.md`. Upstream's `AGENTS.md` is about contributing to upstream and does not apply to work on this fork. Leave the file in place so merges stay clean.
- GitHub Actions are enabled on the fork and the upstream workflows are still in `.github/workflows/` (some push Docker images to upstream's registry). Nothing has run, because nothing is pushed. Before the first push, list the workflows for the owner and ask which to keep, disable or delete.
- `.claude/` is kept out of git through `.git/info/exclude`. Do not commit it.

## Stack

Upstream Uptime Kuma 2.5.12.

- Server: Node.js (`engines` says 20.4 or later), Express and Socket.IO, in `server/`.
- Frontend: Vue 3, vue-router, vue-i18n, Bootstrap 5.1.3 with SCSS, Font Awesome icons, Chart.js, built with Vite (`config/vite.config.js`).
- Database: SQLite through `@louislam/sqlite3` by default, MariaDB optional. Data lives in `DATA_DIR`, `./data` by default (gitignored).
- Tests: `test/backend-test` (node:test), `test/e2e` (Playwright, `config/playwright.config.js`).
- Docker: `docker/`, `compose.yaml`.

## Environment

- This Mac has Node 26 only. `@louislam/sqlite3` may have no prebuilt binary for it and fall back to a native build. If `npm ci` fails there, tell the owner and suggest Node 22 LTS (`brew install node@22`, then put `/opt/homebrew/opt/node@22/bin` first on `PATH` for this project). Do not install anything system wide without the owner's yes.
- Not yet checked: `npm ci`, the dev server and the tests on this machine.

## Commands

- `npm ci`
- `npm run dev`: Vite on port 3000 and the server on 3001, started together
- `npm run build`
- `npm run lint` (ESLint and Stylelint), `npm run fmt` (Prettier)
- `npm run test-backend`, `npm run test-e2e`
- Always use a scratch data directory: `DATA_DIR=$(mktemp -d) npm run dev`. Never point a dev run at a production database or a copy with real notification credentials.

**In the desktop app:** `preview_start` with the name `uptime-dev` (in `.claude/launch.json`) runs the dev server on port 3000 with a scratch data directory under `$TMPDIR/skillhiive-uptime-dev`. The first visit shows Kuma's setup screen: create a throwaway local admin and note its credentials in `../status/uptime.md`, never a real password. Add a few monitors against public URLs and one status page with the slug `skillhiive` to have something to look at.

## Code map

What the UI plan touches, and where it is.

| Area | Files |
| --- | --- |
| Public status page | `src/pages/StatusPage.vue` (view and edit mode in one file, about 1,770 lines), route `/status/:slug` in `src/router.js` |
| Groups and rows | `src/components/PublicGroupList.vue`, `HeartbeatBar.vue`, `Uptime.vue`, `Status.vue`, `Tooltip.vue` |
| Incidents and maintenance | `src/components/IncidentHistory.vue`, `IncidentEditForm.vue`, `MaintenanceTime.vue` |
| Styles | `src/assets/vars.scss` (Kuma's colours and curves), `src/assets/app.scss` |
| Copy | `src/lang/en.json` |
| Status page API | `server/routers/status-page-router.js`: `/api/status-page/:slug`, `/heartbeat/:slug`, `/:slug/incident-history`, `/:slug/badge`, `/:slug/manifest.json` |
| Analytics (to remove) | `server/analytics/*.js`, the analytics fields in `StatusPage.vue` (edit sidebar) and `server/model/status_page.js` |
| Update check (to remove) | `server/check-version.js`, started from `server/server.js` (`checkVersion.startInterval()`) |
| Count up (admin only) | `src/components/CountUp.vue`, used in `src/pages/Details.vue`. Owner only, so it can stay; never use it on the public page |

New SkillHiive files go in their own places, so merges stay clean: `src/assets/skillhiive/` (tokens, overrides, feel kit, fonts), `src/components/skillhiive/` (`StatusView.vue`, `BeatBar.vue`, `Segmented.vue`), `src/skillhiive/` (frontend helpers and the English copy in `lang/en.json`), `server/skillhiive/` (public page headers, the range route), `extra/skillhiive/` (the brand sync script), `test/backend-test/test-skillhiive.js`.

## What the fork changes

Keep the diff small, so upstream releases merge cleanly. Change look, copy and the things the brief forbids. Do not restructure upstream code. The UI plan has the detail; this is the summary.

**Remove (hard rules from the brief):**

- Status page analytics: Google, Plausible, Umami, Matomo and Rybbit, and anything that loads their scripts. Keep the database columns so upstream migrations still apply; ignore their values.
- The update check. The server makes no outbound request except the monitors themselves and the owner's notifications.
- Any request to another host from the public page: web fonts, avatars, CDNs. Check the browser pane's network log on a fresh build.

**Restyle:**

- Dark by default, light when the system asks. Monochrome chrome, one accent green `#22c55e` for up. Down uses the brand danger red, degraded and pending the brand warning amber, maintenance and no data a neutral tint. State colours appear only on state marks.
- Poppins for names and headings; monospace for labels, numbers and times.
- Tokens come from `platform/packages/brand`, copied in by the sync script. If a token is missing, post an `ask` to `platform`; do not invent one.
- Motion is the platform feel kit, same classes and values. No new curves or durations.

**Rename:**

- The UI says SkillHiive status, never Uptime Kuma. Uptime Kuma's name and logo belong to its project. Credit it plainly in the README and the page footer ("Built on Uptime Kuma") with a link.

**Copy:**

- Every SkillHiive string (status page text, incidents, maintenance notes, the README) follows the voice: plain, specific, calm, no dashes as punctuation, no hype.
- Show state, do not explain it. A row is a dot, a name, a bar and a figure.

## What the page shows

- `status.skillhiive.com` is the main page: one group per product.
  - Site: `skillhiive.com`
  - App: `app.skillhiive.com`, including the Cue sync API (`/api/cue`)
  - Rooms: `rooms.skillhiive.com` (LiveKit, from `livekitSDK`) and the room token service (from `backend`)
  - SkillHiive ID, docs and hosted Backstage, once each one exists
- One status page per hosted Works client, by slug. A client page goes public only after the client agrees.
- Uptime percentages and response times are proof, not gamification. Do not add streaks, records, rankings or counters meant to pull attention.
- Never put an internal hostname, private IP, port or StarWalk detail in a public monitor name, URL or description (G11). Internal checks stay in hidden monitors.

## Contracts

See `../docs/contracts.md`.

- **Uptime data for the proof strip** (owner: uptime, used by platform). The site's proof strip reads uptime from this page. The candidates are the routes in the code map above. Agree the exact route and shape with `platform` before either side builds on it, then keep it stable.
- **Monitored endpoints** (owner: uptime, used by platform, backend, livekitSDK, backstage). Those projects post an `info` to `uptime` when a public endpoint or health route changes, and this agent updates the monitor.

## Done means

- `npm run lint` clean, `npm run test-backend` and `npm run test-e2e` passing, `npm run build` working.
- The public page checked in the browser pane next to the platform app: desktop and phone widths, dark and light, reduced motion on and off, and a network log with no other host.
- `../status/uptime.md` updated.

## Never

- Never deploy, restart or change the live status instance, its monitors or its notifications without the owner saying so in that session.
- Never commit, push, change GitHub settings or Actions, or make `main` the default branch without the owner's yes. Sign off approved commits with `git commit -s` (G13).
- Never read or commit secrets: notification tokens, SMTP or webhook credentials, the production data directory, `.env*` files. Deployment configs with secrets and StarWalk internals stay out of this repo (G11).
- Never push, open PRs or file issues upstream. The fork's licence differs from upstream's, so any upstream patch needs a separate, owner approved choice.
- Never copy `../docs/` files, including the UI plan, into this repo.

## Licence

Upstream Uptime Kuma is MIT. The fork is distributed as `AGPL-3.0-only` like everything else users run (G10, G16). Keep upstream's MIT copyright notice in the repo, set the `license` field in `package.json`, and add the SkillHiive `LICENSE` file. Waiting on the owner's confirmation; do not change the licence files until then.
