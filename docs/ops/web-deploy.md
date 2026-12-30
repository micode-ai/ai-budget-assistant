# Web deploy — mobile app hosted as a static site at ai-budget.pl

**Status: LIVE at https://ai-budget.pl** (ABA-213).

The Expo mobile app is exported to a static SPA and served on the prod VPS with a
tiny dedicated nginx container, fronted by the shared reverse proxy. All app logic
runs in the visitor's browser; data comes from the live `api.ai-budget.pl`.

## Live setup (what's actually deployed)

- **Build**: `scripts/build-web.sh` → `npx expo export --platform web` → `apps/mobile/dist/`
  (SPA, `web.output: "single"`). `EXPO_PUBLIC_API_URL` is baked in at build time
  (defaults to `https://api.ai-budget.pl/api/v1`). Bundle ~24 MB (incl. bundled
  help images).
- **Static container** `ai-budget-web-prod` — `nginx:alpine`, 32 MB limit, on the
  `ai-budget_budget-network`. Compose + SPA config live on the VPS at
  `/opt/ai-budget-web/` (`docker-compose.yml`, `default.conf`, `html/` = the dist).
  Serves the files with SPA `try_files … /index.html` + asset caching.
- **Shared proxy** `shared-nginx` (container; configs at `/opt/shared-nginx/conf.d/`)
  has an apex `server { listen 443 ssl; server_name ai-budget.pl; … proxy_pass
  http://ai-budget-web-prod:80; }` block appended to `ai-budget.conf`. TLS uses the
  existing `/etc/letsencrypt/live/ai-budget.pl/` cert — its SANs already cover the
  apex (`ai-budget.pl`, `admin.`, `api.`), so **no new cert** was needed.
- **CORS**: prod `CORS_ORIGIN` already contains `https://ai-budget.pl`, so the
  browser's calls to `api.ai-budget.pl` are allowed — **no CORS / api change**.

> Before this, the apex had no 443 block and fell through to the first 443 server
> (`www.eksiegowyai.pl`), which 301-redirected to `eksiegowyai.pl`. The new exact
> `server_name ai-budget.pl` block intercepts the apex ahead of that fallback.

> VPS access + specs: see the `prod-vps-ssh-access` memory. The box also hosts the
> live `eksiegowyai.pl` and `marketing-ai` — changes here use graceful `nginx -s
> reload` (never recreate `shared-nginx`).

## Web caveats (CLAUDE.md → Mobile → Platforms)

SQLite/offline-first is disabled on web (in-memory mock); receipts/voice/biometric
degraded. API-backed screens (auth, subscriptions, lists…) work normally.

---

## Deploy an update

**Automatic (CI):** `.github/workflows/web-deploy.yml` runs on every push to
`development` and via `workflow_dispatch`. It builds the bundle **on the GitHub
runner** (not the VPS — no prod load), guards that `dist/index.html` + a JS bundle
exist, then rsyncs `apps/mobile/dist/` to `/opt/ai-budget-app/html/` (hashed files of
earlier builds stay for 14 days) and the apex tree to `/opt/ai-budget-web/html/`
over SSH (same `SSH_HOST`/`SSH_USER`/`SSH_PRIVATE_KEY` secrets as `deploy.yml`),
and verifies `https://ai-budget.pl` returns 200. No container restart / nginx
reload (the `html/` dir is bind-mounted; nginx serves new files immediately;
`index.html` is `no-cache`, hashed assets immutable). Concurrency-guarded so two
web deploys can't race.

**Static SEO blog (ABA-267):** after building `dist/`, the workflow copies the
pre-generated `docs/marketing/seo/site/.` (crawlable HTML `/blog/`, `sitemap.xml`,
`robots.txt`, OG image) into `dist/` so it ships in the same rsync. These are real
files served by the inner nginx's `try_files $uri $uri/ /index.html` before the SPA
fallback — no nginx change. Regenerate after editing any article:
`python docs/marketing/seo/build_blog.py` (needs `markdown` + `Pillow`), then commit
`docs/marketing/seo/site/`.

**Public help center (ABA-284):** same mechanism for `/help` — the workflow copies
`docs/marketing/help/site/help` into the apex tree (`apex/help`). Generated from
`user_docs/<lang>/NN-slug.md` by `python docs/marketing/help/build_help.py` (reuses
`build_blog.py`'s chrome; needs `markdown` + `Pillow`). **Build order matters**: run
blog + help BEFORE landing, because `build_landing.py`'s apex `sitemap.xml` merges the
blog and help sitemaps. Regenerate all three and commit their `site/` trees after
editing any `user_docs` file: `python docs/marketing/seo/build_blog.py && python
docs/marketing/help/build_help.py && LANDING_BASE= ROBOTS="index,follow,max-image-preview:large"
python docs/marketing/landing/build_landing.py`.

**Manual fallback** (if CI is unavailable):

```bash
scripts/build-web.sh
rsync -avz --delete -e 'ssh -i ~/.ssh/id_ed25519' \
  apps/mobile/dist/ root@46.225.23.232:/opt/ai-budget-web/html/
```

## Rollback

- **Content**: re-deploy a previous `dist/` (rebuild on the prior git tag, push).
- **Take the app down / restore old behavior**: remove the apex `server` block from
  `/opt/shared-nginx/conf.d/ai-budget.conf` (a timestamped `*.bak.*` backup is kept
  next to it) and `docker exec shared-nginx nginx -t && docker exec shared-nginx
  nginx -s reload`. Stop the container with `docker compose -f
  /opt/ai-budget-web/docker-compose.yml down`.

## One-time setup (already done — recorded for rebuild/DR)

On the VPS:

1. `mkdir -p /opt/ai-budget-web/html` and place the dist (see deploy step).
2. `/opt/ai-budget-web/default.conf` — inner nginx SPA config:

   ```nginx
   server {
       listen 80;
       server_name _;
       root /usr/share/nginx/html;
       index index.html;
       location /_expo/ { expires 1y; add_header Cache-Control "public, immutable"; try_files $uri =404; }
       location ~* \.(?:js|css|png|jpg|jpeg|gif|svg|ico|woff2?)$ { expires 30d; add_header Cache-Control "public"; try_files $uri =404; }
       location = /index.html { add_header Cache-Control "no-cache, no-store, must-revalidate"; }
       location / { try_files $uri $uri/ /index.html; }
   }
   ```

   **The live file has moved past this sketch.** This container now serves the apex landing, blog
   and help, and the file has gained gzip, `error_page 404`, a 1-year asset rule (ABA-361), and
   since ABA-672 (2026-10-14) `Cache-Control "no-cache"` on `/index.html` — `no-store` kept the
   homepage out of the back/forward cache, `no-cache` still revalidates every load — plus
   `webp|avif` in the asset regex (the landing screenshots are WebP).

   **Editing it: back up, edit, then `docker restart ai-budget-web-prod` — a reload is not
   enough.** The file is a single-file bind mount, and at some earlier edit it was replaced rather
   than rewritten, so the container was still bound to the old inode: in ABA-672 the host file was
   correct, `nginx -t` and `nginx -s reload` succeeded, and the container kept serving the old
   header. Check what the container actually sees with
   `docker exec ai-budget-web-prod grep -n Cache-Control /etc/nginx/conf.d/default.conf`, and
   verify with `curl -sI https://ai-budget.pl/ | grep -i cache-control`. The restart is a ~1 s
   blip of the apex only.

   **The SPA container's own file, `/opt/ai-budget-app/default.conf`, as of 2026-12-03** (perf
   audit — gzip and immutable caching were missing; backup of the previous version at
   `/opt/ai-budget-app/default.conf.bak-20261203`):

   ```nginx
   server {
       listen 80;
       server_name _;
       root /usr/share/nginx/html;
       index index.html;

       gzip on;
       gzip_vary on;
       gzip_proxied any;
       gzip_comp_level 6;
       gzip_min_length 256;
       gzip_types text/plain text/css application/javascript application/json image/svg+xml application/manifest+json font/ttf;

       location ^~ /_expo/ {
           add_header Cache-Control "public, max-age=31536000, immutable";
           try_files $uri =404;
       }
       location ^~ /assets/ {
           add_header Cache-Control "public, max-age=31536000, immutable";
           location ~* \.ttf$ {
               types { font/ttf ttf; }   # mime.types has no ttf entry
               add_header Cache-Control "public, max-age=31536000, immutable";
               try_files $uri =404;
           }
           try_files $uri =404;
       }
       location ~* \.(?:js|css|png|jpg|jpeg|gif|svg|ico|woff2?)$ { expires 30d; add_header Cache-Control "public"; try_files $uri =404; }
       location = /index.html { add_header Cache-Control "no-cache, no-store, must-revalidate"; }
       location / { try_files $uri $uri/ /index.html; }
   }
   ```

   Written with `cat >` (keeps the inode) and applied with `docker exec ai-budget-app-prod nginx -s
   reload`, which did take effect here. Verify with
   `curl -s -D - -o /dev/null -H 'Accept-Encoding: gzip' https://app.ai-budget.pl/_expo/static/js/web/<bundle>.js`
   — expect `Content-Encoding: gzip` and the immutable header.

   The `api.ai-budget.pl` server block in `/opt/shared-nginx/conf.d/ai-budget.conf` has, right after
   `set $upstream_budget_api`, `gzip on; gzip_vary on; gzip_proxied any; gzip_comp_level 5;
   gzip_min_length 1024; gzip_types application/json;` (backup `/root/ai-budget.conf.bak-20261203`).
   `conf.d` is a directory mount, so an in-place edit plus `nginx -s reload` applied it with no
   restart of the shared container.

3. `/opt/ai-budget-web/docker-compose.yml`:

   ```yaml
   services:
     web:
       image: nginx:alpine
       container_name: ai-budget-web-prod
       volumes:
         - ./html:/usr/share/nginx/html:ro
         - ./default.conf:/etc/nginx/conf.d/default.conf:ro
       restart: unless-stopped
       deploy:
         resources:
           limits:
             memory: 32M
       networks:
         - budget-network
   networks:
     budget-network:
       external: true
       name: ai-budget_budget-network
   ```
   `cd /opt/ai-budget-web && docker compose up -d`

4. Append to `/opt/shared-nginx/conf.d/ai-budget.conf` (back it up first):

   ```nginx
   # Mobile web app (static SPA) — apex ai-budget.pl (ABA-213)
   server {
       listen 443 ssl;
       server_name ai-budget.pl;
       ssl_certificate     /etc/letsencrypt/live/ai-budget.pl/fullchain.pem;
       ssl_certificate_key /etc/letsencrypt/live/ai-budget.pl/privkey.pem;
       ssl_protocols       TLSv1.2 TLSv1.3;
       ssl_ciphers         HIGH:!aNULL:!MD5;
       ssl_session_cache   shared:SSL_BUDGET_WEB:10m;
       add_header X-Content-Type-Options nosniff always;
       add_header Strict-Transport-Security "max-age=31536000" always;
       resolver 127.0.0.11 valid=30s;
       set $upstream_budget_web http://ai-budget-web-prod:80;
       location / {
           proxy_pass $upstream_budget_web;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }
   }
   ```
   Then `docker exec shared-nginx nginx -t && docker exec shared-nginx nginx -s reload`.
   (Apex HTTP→HTTPS is already handled by the existing port-80 block in the same file.)
