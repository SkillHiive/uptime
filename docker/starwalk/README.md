# Running status.starwalk.tech

A second instance next to status.skillhiive.com, on the same server. It has its own container, data and admin login. Set up the server first with [docker/skillhiive/README.md](../skillhiive/README.md).

The `starwalk` branch builds the image `ghcr.io/skillhiive/uptime:starwalk`. StarWalk's look applies to the whole app, so the two pages cannot share one instance.

## 1. DNS

An `A` record for `status.starwalk.tech` pointing at the server. Behind the Cloudflare proxy, use the same settings as section 3 of the SkillHiive steps, for this zone.

## 2. Add the files

```bash
cd ~/status
curl -fsSLO https://raw.githubusercontent.com/SkillHiive/uptime/starwalk/docker/starwalk/compose.override.yaml
curl -fsSLO https://raw.githubusercontent.com/SkillHiive/uptime/starwalk/docker/starwalk/starwalk.Caddyfile
mkdir -p starwalk-data && sudo chown 1000:1000 starwalk-data
```

## 3. Check, then start

The first command only checks the Caddy setup. Go on when it says the configuration is valid. The second restarts Caddy, so status.skillhiive.com is away for a few seconds.

```bash
docker compose run --rm --no-deps caddy caddy validate --config /etc/caddy/starwalk/Caddyfile --adapter caddyfile
ADMIN_BIND=$(tailscale ip -4) docker compose up -d
```

## 4. First run

Open `http://<tailscale ip>:3002` from a device on your Tailscale network.

1. Create the admin account. Use a password from your password manager.
2. Settings, General: Primary Base URL `https://status.starwalk.tech`.
3. Add the services and the `starwalk` status page:

   ```bash
   docker compose exec -it starwalk node extra/skillhiive/add-services.mjs --file extra/starwalk/services.json --dry-run
   docker compose exec -it starwalk node extra/skillhiive/add-services.mjs --file extra/starwalk/services.json
   ```

4. Add the owner's notifications.

## Undo

```bash
docker compose rm -sf starwalk
mv compose.override.yaml compose.override.yaml.off
ADMIN_BIND=$(tailscale ip -4) docker compose up -d
```

The data stays in `starwalk-data/`. Back it up the same way as `data/`.
