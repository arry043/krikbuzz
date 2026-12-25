# DNS & TLS Configuration (`krikbuzz.arrry.in`)

## DNS Record

- Add **only** an `A` (or `AAAA` / `CNAME`) record for the subdomain `krikbuzz.arrry.in` pointing to the dedicated deployment host IP.
- **Constraint**: Do not modify apex `arrry.in` or any unrelated subdomain records.

## TLS Termination

- Terminate TLS 1.2/1.3 at the edge reverse proxy (Cloudflare Tunnel / Caddy / Nginx + Certbot) forwarding to `127.0.0.1:8080` (`infrastructure/production/nginx/prod.conf`).
- Ensure WebSocket upgrade headers (`Upgrade`, `Connection`) and long idle timeouts (`3600s`) are preserved end-to-end so `wss://krikbuzz.arrry.in/ws` upgrades with `101 Switching Protocols`.
