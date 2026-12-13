# The Central — Phase 1

Personal command center / life OS. React + Vite + Tailwind + Framer Motion + lucide-react. Installable PWA.

## Run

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
