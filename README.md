# SkillHiive status

The public status page for SkillHiive, at [status.skillhiive.com](https://status.skillhiive.com). It shows live uptime for every SkillHiive service and for the client sites SkillHiive Works hosts.

[![Built on Uptime Kuma](https://img.shields.io/badge/built%20on-Uptime%20Kuma-22c55e)](https://github.com/louislam/uptime-kuma)

This is a fork of [Uptime Kuma](https://github.com/louislam/uptime-kuma) 2.5.12 by Louis Lam and its contributors. The monitoring, the database and the admin dashboard are theirs. This fork changes how the public page looks and removes what SkillHiive does not allow: trackers, outside requests and anything that stores data in a visitor's browser.

## What this fork changes

Every change against upstream `2.5.12`, one line each. Each edit to an upstream file carries a `SkillHiive:` comment.

**Privacy**

- Status page analytics removed: Google, Plausible, Umami, Matomo and Rybbit, their settings and their script. The database columns stay so upstream migrations still apply; their values are ignored.
- Update check removed. The server makes no outbound request except the monitors and the owner's notifications.
- The public page writes nothing to the visitor's browser: no local storage, no session storage, no cookies, no service worker.
- Public pages send a strict content security policy: scripts, styles, fonts, images and requests from this host only. `Referrer-Policy: no-referrer`.
- The preloaded page data is a JSON block, not an inline script, so the policy needs no exception.
- A public row never links out, so no hostname can be shown by mistake.

**Look**

- The SkillHiive brand tokens, Poppins and the platform's motion kit, vendored in `src/assets/skillhiive/` by `extra/skillhiive/sync-brand.mjs`.
- Dark by default, light when the system asks. One green accent for up. Down, slow and maintenance use the brand's red, amber and a neutral grey.
- A new public view (`src/components/skillhiive/StatusView.vue`): overall state, active incidents and maintenance, groups of rows (a dot, a name, a bar and a figure), history and a one line footer. Edit mode is upstream's.
- A range switch for 24h, 7d, 30d and 90d. A range is offered only when every monitor on the page has that much history.
- The favicon shows a red dot when something is down, instead of a count.
- The SkillHiive mark replaces the Uptime Kuma logo. The UI says SkillHiive status.

**Server additions** (`server/skillhiive/`)

- `GET /api/status-page/:slug/range/:range` for `7d`, `30d` and `90d`: uptime and heartbeat buckets from the stats upstream already keeps.

## Run it

Node 20.4 or later.

```bash
npm ci
DATA_DIR=$(mktemp -d) npm run dev
```

Vite serves the frontend on port 3000 and the server runs on 3001. Use a scratch data directory: never point a dev run at a real database.

```bash
npm run lint
npm run test-backend
npm run build
```

## Run it with Docker

Every push to `main` publishes `ghcr.io/skillhiive/uptime:main` for `linux/amd64` and `linux/arm64`. Tags `v*` publish a version and `latest`. The image is built from `docker/skillhiive.dockerfile`, frontend included, and runs as an unprivileged user.

```bash
docker run -d --name status -p 3001:3001 -e UPTIME_KUMA_DB_TYPE=sqlite \
  -v status-data:/app/data ghcr.io/skillhiive/uptime:main
```

`docker/skillhiive/` has the setup for status.skillhiive.com: a compose file and a Caddyfile that serves only the public paths and keeps no access log. The dashboard stays on port 3001, bound to a private address.

To refresh the brand tokens and fonts from a checkout of [SkillHiive/skillhiive](https://github.com/SkillHiive/skillhiive):

```bash
node extra/skillhiive/sync-brand.mjs ../platform
```

## Credit

Uptime Kuma is made by [Louis Lam](https://github.com/louislam) and [its contributors](https://github.com/louislam/uptime-kuma/graphs/contributors). Its name and logo belong to that project. If you want a status page for yourself, use [Uptime Kuma](https://github.com/louislam/uptime-kuma) directly.

Poppins is by the Indian Type Foundry, under the SIL Open Font License (`src/assets/skillhiive/fonts/OFL.txt`).

## Licence

Upstream's MIT licence and copyright notice are in [LICENSE](LICENSE).
