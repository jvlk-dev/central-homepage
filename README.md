# The Central — Phase 2

Personal command center / life OS. React + Vite + Tailwind + Framer Motion + lucide-react, installable as a PWA, with a small
Express + SQLite backend (one self-hosted container, port 8095).

## Run

```bash
npm install
npm run dev:server # API + SQLite on http://localhost:8095 (data in ./data)
npm run dev        # UI on http://localhost:5173, proxies /api and /uploads to :8095
npm run build && npm start   # production: Express serves dist/ and /api on :8095
```

The UI works without the backend too (localStorage only); everything below is the Phase 1 workflow.

```bash
npm install
npm run dev        # http://localhost:5173 (also exposed on your LAN for phone testing)
npm run build      # production bundle in dist/
npm run preview    # serve dist/ — service worker + install prompt only work here (or over HTTPS)
npm run icons      # regenerate PWA icons in public/icons
```

## Installing on Android (Moto G54)

Chrome only offers "Install app" from a secure context: serve `dist/` over HTTPS (reverse proxy such as
Traefik/Nginx Proxy Manager on your server) or use `chrome://flags` → *Insecure origins treated as secure*
for a LAN test. The build uses a relative base, so it works from any sub-path.

## Structure

```
src/
  App.jsx                 state owner: settings, schedule, journal, toasts, layout
  components/             Hero, Schedule, BlockEditor, CalendarCard, NewsCard, ServerPulse,
                          Dock, SettingsSheet, JournalSheet, Sheet (drawer), Background, ...
  data/mock.js            all mock data + default settings (swap for real APIs later)
  hooks/                  useLocalStorage, useNow, useMediaQuery, useImageStatus
  lib/time.js             time helpers
public/                   manifest.json, sw.js, icons
```

## Notes

- localStorage keys: `central.settings`, `central.blocks`, `central.journal`.
- Settings → *Preview time of day* forces morning / afternoon / evening to test the hero states.
- Settings → *Quick launch links*: leave empty to simulate; fill in to open real services. "Ask AI" opens
  `<Open WebUI URL>/?q=<prompt>`.
- "Listen to Briefing" uses the browser's built-in speech synthesis.

## Backend (Phase 2)

- `server/` — Express app. `./data/central.db` (SQLite, override the folder with `DATA_DIR`) and `./data/uploads/` (wallpapers, served at `/uploads`).
- Tables: `settings` (JSON per key: `settings`, `apps`, `calendars`, `events`), `schedule_blocks`, `countdowns`, `briefing_items` (no endpoints yet).
- API: `GET|POST /api/settings`, `GET /api/schedule?date=`, `POST /api/schedule`, `DELETE /api/schedule/:id`,
  `GET|POST /api/countdowns`, `DELETE /api/countdowns/:id`, `POST /api/upload/wallpaper` (multipart field `file`), `GET /api/health`.
- There is no authentication: run it on your LAN or behind a reverse proxy that handles auth.
- The frontend keeps localStorage as a working copy and syncs to the API (`src/hooks/useServerSync.js`): edits made while the server is
  unreachable are pushed when it is back, and changes from other devices show up within a minute.
- Journal, to-dos and news picks are still device-local.

## Docker

```bash
docker compose up -d --build   # http://<server>:8095
```

`docker-compose.yml` mounts `/DATA/AppData/homepage/data` (CasaOS) to `/app/data`. Back that folder up to keep your data.
