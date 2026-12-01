/*
 * POST /api/chat — the hotel assistant.
 *
 * The browser sends the conversation here; this server adds the hotel knowledge and calls an
 * NVIDIA-hosted model (build.nvidia.com), so the API key never reaches the browser.
 * The answer streams back as plain text.
 *
 * Models are tried in order. If one fails before it starts answering (too many requests,
 * server error, timeout, model unavailable), the next one takes over.
 *
 * Settings (in .env locally, or as environment variables on the host):
 *   NVIDIA_API_KEY   required
 *   NVIDIA_MODELS    optional, comma-separated list that replaces DEFAULT_MODELS
 *   NVIDIA_BASE_URL  optional, defaults to https://integrate.api.nvidia.com/v1
 */
import { systemPrompt } from './knowledge.mjs'

/** First = default, then the two backups. Timed with the real hotel questions on 2026-12-01:
 *  bolt starts answering in under a second, super-vl in 3 to 6 seconds, minimax in 2 to 14 seconds. */
export const DEFAULT_MODELS = ['nvidia/nemotron-3.5-bolt-e4b', 'nvidia/nemotron-3.5-super-vl-120b-a12b', 'minimaxai/minimax-m3.1-flash']

const MAX_HISTORY = 12 // messages sent to the model (the newest ones)
const MAX_CHARS = 1000 // per message
const FIRST_TOKEN_TIMEOUT = 12000 // ms to wait for a model to start answering before trying the next
const TOTAL_TIMEOUT = 60000

/* a small per-visitor limit so the key can't be drained from the public site */
const hits = new Map()
function limited(ip) {
  const now = Date.now()
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000)
  list.push(now)
  hits.set(ip, list)
  if (hits.size > 5000) hits.clear()
  return list.length > 12
}

function readBody(req, limit = 32_000) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > limit) {
        reject(new Error('too large'))
        req.destroy()
      } else chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function sendJson(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

function cleanHistory(raw) {
  if (!Array.isArray(raw)) return null
  const msgs = raw
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, MAX_CHARS) }))
    .filter((m) => m.content)
    .slice(-MAX_HISTORY)
  while (msgs.length && msgs[0].role !== 'user') msgs.shift()
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return null
  return msgs
}

/**
 * Opens a streaming completion. Resolves with the stream reader once the model has produced its
 * first piece of text, so a failing model can still be swapped for the next one.
 */
async function openStream(model, messages, { key, baseUrl, signal }) {
  const ctrl = new AbortController()
  const abort = () => ctrl.abort()
  signal.addEventListener('abort', abort)
  const timer = setTimeout(abort, FIRST_TOKEN_TIMEOUT)
  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ model, messages, temperature: 0.4, top_p: 0.9, max_tokens: 1500, stream: true }),
      signal: ctrl.signal,
    })
    if (!res.ok || !res.body) {
      const detail = await res.text().catch(() => '')
      throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status, detail: detail.slice(0, 300) })
    }
    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buf = ''
    let done = false
    // pulls the next text pieces out of the server-sent events
    const next = async () => {
      const out = []
      while (!out.length && !done) {
        const r = await reader.read()
        if (r.done) {
          done = true
          break
        }
        buf += decoder.decode(r.value, { stream: true })
        let i
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim()
          buf = buf.slice(i + 1)
          if (!line.startsWith('data:')) continue
          const data = line.slice(5).trim()
          if (data === '[DONE]') {
            done = true
            break
          }
          try {
            // reasoning_content (a model "thinking out loud") is ignored on purpose
            const piece = JSON.parse(data).choices?.[0]?.delta?.content
            if (piece) out.push(piece)
          } catch {
            /* ignore keep-alive or partial lines */
          }
        }
      }
      return out.join('')
    }
    const first = await next()
    if (!first) throw new Error('empty answer')
    clearTimeout(timer)
    return { first, next, isDone: () => done, close: () => (ctrl.abort(), signal.removeEventListener('abort', abort)) }
  } catch (err) {
    clearTimeout(timer)
    signal.removeEventListener('abort', abort)
    ctrl.abort()
    throw err
  }
}

/** Node / Connect style handler: works inside the Vite dev server and in server.mjs. */
export async function handleChat(req, res, env = process.env) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'method' })
  const key = env.NVIDIA_API_KEY
  if (!key) {
    console.error('[chat] NVIDIA connection failed: NVIDIA_API_KEY is not configured')
    return sendJson(res, 503, { error: 'not_configured' })
  }

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim()
  if (limited(ip)) return sendJson(res, 429, { error: 'busy' })

  let history
  try {
    history = cleanHistory(JSON.parse(await readBody(req)).messages)
  } catch {
    history = null
  }
  if (!history) return sendJson(res, 400, { error: 'bad_request' })

  const models = (env.NVIDIA_MODELS || '').split(',').map((s) => s.trim()).filter(Boolean)
  const list = models.length ? models : DEFAULT_MODELS
  const baseUrl = (env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1').replace(/\/$/, '')
  const messages = [{ role: 'system', content: systemPrompt() }, ...history]

  const visitor = new AbortController()
  res.on('close', () => visitor.abort())
  const total = setTimeout(() => visitor.abort(), TOTAL_TIMEOUT)

  let stream = null
  let used = ''
  for (const model of list) {
    if (visitor.signal.aborted) break
    try {
      stream = await openStream(model, messages, { key, baseUrl, signal: visitor.signal })
      used = model
      console.info(`[chat] NVIDIA connection successful: ${model}`)
      break
    } catch (err) {
      console.warn(`[chat] ${model} failed: ${err.message}${err.detail ? ` ${err.detail}` : ''}`)
      // a wrong or missing key fails the same way on every model, so stop early
      if (err.status === 401 || err.status === 403) break
    }
  }
  if (!stream) {
    clearTimeout(total)
    console.error('[chat] NVIDIA connection failed: no configured model returned a response')
    if (!res.writableEnded) sendJson(res, 502, { error: 'unavailable' })
    return
  }

  res.statusCode = 200
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Accel-Buffering', 'no')
  res.setHeader('X-Chat-Model', used)
  try {
    res.write(stream.first)
    while (!stream.isDone() && !visitor.signal.aborted) {
      const piece = await stream.next()
      if (piece) res.write(piece)
    }
  } catch (err) {
    if (!visitor.signal.aborted) console.warn(`[chat] ${used} stopped: ${err.message}`)
  } finally {
    clearTimeout(total)
    stream.close()
    if (!res.writableEnded) res.end()
  }
}
