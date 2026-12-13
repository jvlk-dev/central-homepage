import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import { api } from './api.js'
import { DATA_DIR, DIST_DIR, UPLOADS_DIR, db } from './db.js'

const PORT = Number(process.env.PORT) || 8095

const app = express()
app.disable('x-powered-by')

app.use('/api', api)

// Wallpapers get a fresh file name per upload, so they can be cached hard.
app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    maxAge: '30d',
    immutable: true,
    setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
  }),
)

// Production: serve the Vite build. (In development Vite serves the UI and proxies /api + /uploads here.)
if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  const mustRevalidate = new Set(['index.html', 'sw.js', 'manifest.json'])
  app.use(
    express.static(DIST_DIR, {
      setHeaders: (res, file) => {
        if (mustRevalidate.has(path.basename(file))) res.setHeader('Cache-Control', 'no-cache')
        else if (file.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable') // hashed file names
      },
    }),
  )
} else {
  console.warn(`No build found in ${DIST_DIR}. Run "npm run build" to serve the UI from this server.`)
}

const server = app.listen(PORT, () => console.log(`The Central listening on :${PORT} (data: ${DATA_DIR})`))

function shutdown() {
  server.close(() => {
    db.close()
    process.exit(0)
  })
  setTimeout(() => process.exit(1), 5000).unref()
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
