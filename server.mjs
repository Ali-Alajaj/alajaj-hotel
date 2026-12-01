/*
 * Production server: serves the built site from dist/ and the chat assistant at /api/chat.
 *   npm run build
 *   npm start
 * Reads NVIDIA_API_KEY (and optional NVIDIA_MODELS) from the environment, or from .env if present.
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handleChat } from './server/chat.mjs'

try {
  process.loadEnvFile?.('.env')
} catch {
  /* no .env on the host: the environment variables are used */
}

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist')
const port = Number(process.env.PORT) || 10000

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
}

function sendFile(res, file, status = 200) {
  const ext = path.extname(file).toLowerCase()
  res.statusCode = status
  res.setHeader('Content-Type', TYPES[ext] || 'application/octet-stream')
  // hashed build files never change; the page itself is always re-checked
  res.setHeader('Cache-Control', file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  fs.createReadStream(file).pipe(res)
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://localhost')
  if (url.pathname === '/api/chat') {
    handleChat(req, res).catch((err) => {
      console.error('[chat]', err)
      if (!res.headersSent) res.writeHead(500).end()
      else res.end()
    })
    return
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end()
    return
  }
  let rel
  try {
    rel = decodeURIComponent(url.pathname)
  } catch {
    res.writeHead(400).end()
    return
  }
  const file = path.join(root, path.normalize(rel))
  if (!file.startsWith(root)) {
    res.writeHead(403).end()
    return
  }
  fs.stat(file, (err, st) => {
    if (!err && st.isFile()) return sendFile(res, file)
    // a missing file with an extension is a real 404; any other path is a page of the app (/book, /book/details…)
    if (path.extname(rel)) {
      res.writeHead(404).end()
      return
    }
    sendFile(res, path.join(root, 'index.html'))
  })
})

server.listen(port, () => console.log(`ALAJAJ site on http://localhost:${port}`))
