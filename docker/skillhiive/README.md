# Running status.skillhiive.com

One small server, away from everything it monitors. These steps use an Oracle Cloud Always Free ARM VM; any Linux server with Docker works the same way.

## 1. The server

- Shape `VM.Standard.A1.Flex`, 1 OCPU and 6 GB is plenty. Image: Ubuntu 24.04 (aarch64). Region: Mumbai or Hyderabad.
- Reserve the public IP, so it never changes.
- Upgrade the account to Pay As You Go and set a budget alert at $1. Usage inside the Always Free limits stays free, and Pay As You Go accounts are not subject to idle reclaiming.
- In the VCN security list, allow ingress TCP 80 and 443 and UDP 443 from `0.0.0.0/0`. Nothing else besides SSH.

Oracle's Ubuntu images also block ports in the server's own firewall. Open 80 and 443 there:

```bash
sudo iptables -I INPUT 6 -p tcp -m multiport --dports 80,443 -j ACCEPT
sudo iptables -I INPUT 6 -p udp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

## 2. Docker and Tailscale

```bash
sudo apt update && sudo apt install -y docker.io docker-compose-v2
sudo usermod -aG docker "$USER"   # log out and back in after this
```

Install Tailscale from [tailscale.com/download/linux](https://tailscale.com/download/linux), then `sudo tailscale up`. The dashboard is only reachable on the server's Tailscale address.

## 3. DNS

An `A` record for `status.skillhiive.com` pointing at the reserved public IP.

status.skillhiive.com runs behind the Cloudflare proxy (owner, 2026-11-22), which hides the server's address and absorbs attacks. Cloudflare then sees every request, so turn off everything that adds to the page or reports on visitors:

- SSL/TLS: **Full (strict)**. Caddy holds a real certificate, so Cloudflare can verify it. Flexible would loop with Caddy's HTTPS redirect.
- Speed: **Rocket Loader off**. It rewrites scripts, and the page's content security policy blocks the result.
- Scrape Shield: **Email Address Obfuscation off**. It injects a script.
- Analytics: **Web Analytics off** for this host, no automatic beacon. **Zaraz off**.
- Rules, Transform Rules, Modify Response Header, for `status.skillhiive.com`: **remove `NEL` and `Report-To`**. Cloudflare adds them by default, and they make visitors' browsers send error reports to Cloudflare.
- Caching: leave the defaults. No "Cache Everything" rule: the status API must stay live.

Optional, so the proxy really hides the server: in the VCN security list, allow 80 and 443 only from [Cloudflare's IP ranges](https://www.cloudflare.com/ips/) instead of `0.0.0.0/0`.

Without the proxy (DNS only), visitors reach the server directly and none of the above applies.

## 4. Start it

```bash
mkdir -p ~/status && cd ~/status
curl -fsSLO https://raw.githubusercontent.com/SkillHiive/uptime/main/docker/skillhiive/compose.yaml
curl -fsSLO https://raw.githubusercontent.com/SkillHiive/uptime/main/docker/skillhiive/Caddyfile
mkdir -p data && sudo chown 1000:1000 data
ADMIN_BIND=$(tailscale ip -4) docker compose up -d
```

Caddy gets the TLS certificate on first start, once DNS points at the server.

## 5. First run

Open `http://<tailscale ip>:3001` from a device on your Tailscale network.

1. Create the admin account. Use a password from your password manager.
2. Settings, General: Primary Base URL `https://status.skillhiive.com`.
3. Add the services and the `skillhiive` status page in one go. The script asks for the admin login, adds the monitors in `extra/skillhiive/services.json` that are not there yet, and puts them on the page. It is safe to run again after the list changes.

   ```bash
   docker compose exec -it uptime node extra/skillhiive/add-services.mjs --dry-run
   docker compose exec -it uptime node extra/skillhiive/add-services.mjs
   ```

4. Add the owner's notifications.

## Updates

Pin a version once releases are tagged: `UPTIME_TAG=1.0.0` in a `.env` file next to `compose.yaml`.

```bash
docker compose pull && ADMIN_BIND=$(tailscale ip -4) docker compose up -d
```

## Backups

All state is in `data/`. Copy it off the server on a schedule. SQLite's own backup is safe while the page runs:

```bash
sudo apt install -y sqlite3
sudo sqlite3 data/kuma.db ".backup backup.db" && scp backup.db somewhere-else:
```

## Watch the watcher

Monitor `https://status.skillhiive.com` from somewhere else too, so an outage of this server is noticed.
