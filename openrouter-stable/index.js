/**
 * OpenRouter stable — loopback proxy plugin for DeepSeek Harness.
 *
 * Why this exists: the free Muse Ember 1.1 route on OpenRouter is served by
 * two upstream providers (Meta and Google Vertex) out of a shared free pool.
 * Google frequently answers 429 ("temporarily rate-limited upstream"), which
 * fails the whole DSH turn. OpenRouter accepts an explicit `provider`
 * routing object in the request body, but the pi-ai adapter cannot configure
 * it for hand-declared models (the compat field is withheld from profiles).
 *
 * This plugin starts a tiny loopback-only OpenAI-compatible forwarder. DSH
 * points its `openrouter` route at it; the proxy injects provider routing
 * (Meta first, Google as fallback, then OpenRouter defaults) and retries
 * 429/5xx responses with exponential backoff before any response byte is
 * streamed downstream, so a transient rate limit never reaches the picker
 * turn as a failure. Auth is resolved per request: the DSH credential store
 * (`OPENROUTER_API_KEY`) first, then the caller's Authorization header, then
 * the process environment. Bodies and keys are never logged.
 *
 * @module @local/openrouter-stable
 */
import { createServer } from 'node:http'
import { Readable } from 'node:stream'

export const name = 'openrouter-stable'

const DEFAULT_UPSTREAM = 'https://openrouter.ai/api/v1'
const DEFAULT_PORT = 8791
const DEFAULT_HOST = '127.0.0.1'
const DEFAULT_MAX_RETRY_MS = 180_000
const MAX_BODY_BYTES = 128 * 1024 * 1024
const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504])

/** Provider-routing preferences cycled across attempts, best first. */
const PROVIDER_PREFERENCES = [
  { order: ['Meta', 'Google'], allow_fallbacks: true },
  { only: ['Meta'] },
  { order: ['Google', 'Meta'], allow_fallbacks: true },
  {},
]

const DEFAULT_MODELS = ['meta/muse-ember-1.1:free']

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason ?? new Error('aborted'))
    const timer = setTimeout(() => { cleanup(); resolve() }, ms)
    const onAbort = () => { cleanup(); reject(signal.reason ?? new Error('aborted')) }
    const cleanup = () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function retryAfterMs(headers) {
  const raw = headers.get('retry-after')
  if (!raw) return undefined
  const seconds = Number(raw)
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000
  const date = Date.parse(raw)
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : undefined
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', chunk => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error('request body too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function sendJson(reply, status, value) {
  const body = JSON.stringify(value)
  reply.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
  })
  reply.end(body)
}

export function apply(ctx, config) {
  const logger = ctx.logger ?? console
  const host = typeof config?.host === 'string' && config.host ? config.host : DEFAULT_HOST
  const port = Number.isInteger(config?.port) && config.port > 0 ? config.port : DEFAULT_PORT
  const upstreamBase = (typeof config?.upstream === 'string' && config.upstream
    ? config.upstream
    : DEFAULT_UPSTREAM).replace(/\/+$/, '')
  const maxRetryMs = Number.isFinite(config?.maxRetryMs) && config.maxRetryMs > 0
    ? config.maxRetryMs
    : DEFAULT_MAX_RETRY_MS
  const models = Array.isArray(config?.models) && config.models.length > 0
    ? config.models.filter(m => typeof m === 'string' && m)
    : DEFAULT_MODELS

  async function resolveAuthorization(req) {
    try {
      const credentials = typeof ctx.get === 'function' ? ctx.get('credentials') : undefined
      const hit = credentials?.resolve ? await credentials.resolve('OPENROUTER_API_KEY') : undefined
      const value = hit?.value
      if (typeof value === 'string' && value.length > 0) return `Bearer ${value}`
    } catch { /* fall through to header/environment */ }
    const incoming = req.headers.authorization
    if (typeof incoming === 'string' && incoming.startsWith('Bearer ') && incoming.length > 30) return incoming
    const env = process.env.OPENROUTER_API_KEY
    if (typeof env === 'string' && env.length > 0) return `Bearer ${env}`
    return undefined
  }

  async function handleChat(req, reply) {
    const raw = await readBody(req).catch(() => undefined)
    if (raw === undefined) return sendJson(reply, 413, { error: { message: 'request body too large or unreadable', type: 'invalid_request_error' } })
    let payload
    try { payload = JSON.parse(raw.toString('utf8')) } catch {
      return sendJson(reply, 400, { error: { message: 'request body is not valid JSON', type: 'invalid_request_error' } })
    }

    const authorization = await resolveAuthorization(req)
    if (authorization === undefined) {
      return sendJson(reply, 401, { error: { message: 'openrouter-stable: no OPENROUTER_API_KEY credential configured', type: 'authentication_error' } })
    }

    const controller = new AbortController()
    const onClose = () => { if (!reply.writableEnded) controller.abort() }
    req.on('close', onClose)

    const started = Date.now()
    let delay = 1000
    let attempt = 0
    try {
      for (;;) {
        const pref = PROVIDER_PREFERENCES[attempt % PROVIDER_PREFERENCES.length]
        const body = { ...payload }
        if (Object.keys(pref).length > 0) body.provider = pref
        else delete body.provider

        let upstream
        try {
          upstream = await fetch(`${upstreamBase}/chat/completions`, {
            method: 'POST',
            headers: {
              authorization,
              'content-type': 'application/json',
              accept: req.headers.accept ?? 'application/json',
            },
            body: JSON.stringify(body),
            signal: controller.signal,
          })
        } catch (error) {
          if (controller.signal.aborted) return
          const elapsed = Date.now() - started
          if (elapsed + delay > maxRetryMs) {
            return sendJson(reply, 502, { error: { message: `openrouter-stable: upstream unreachable (${String(error?.message ?? error)})`, type: 'upstream_error' } })
          }
          logger.warn?.(`openrouter-stable: fetch failed for ${String(payload.model ?? 'model')}, retrying after ${delay}ms`)
          await sleep(delay, controller.signal).catch(() => {})
          delay = Math.min(delay * 2, 30_000)
          attempt += 1
          continue
        }

        const retryable = RETRYABLE_STATUS.has(upstream.status)
        const elapsed = Date.now() - started
        const waitMs = retryAfterMs(upstream.headers) ?? delay
        const boundedWait = Math.min(Math.max(waitMs, 0), 60_000)
        if (retryable && elapsed + boundedWait < maxRetryMs && !controller.signal.aborted) {
          const text = await upstream.text().catch(() => '')
          logger.warn?.(
            `openrouter-stable: upstream ${upstream.status} for ${String(payload.model ?? 'model')} `
            + `with provider=${JSON.stringify(pref)}, retrying after ${Math.round(boundedWait)}ms: ${text.slice(0, 160)}`,
          )
          await sleep(boundedWait, controller.signal).catch(() => {})
          if (controller.signal.aborted) return
          delay = Math.min(delay * 2, 30_000)
          attempt += 1
          continue
        }

        const headers = {}
        const contentType = upstream.headers.get('content-type')
        if (contentType) headers['content-type'] = contentType
        headers['cache-control'] = 'no-cache'
        reply.writeHead(upstream.status, headers)
        if (upstream.body) {
          const stream = Readable.fromWeb(upstream.body)
          stream.on('error', () => reply.destroy())
          stream.pipe(reply)
        } else {
          reply.end()
        }
        return
      }
    } finally {
      req.removeListener('close', onClose)
    }
  }

  const server = createServer((req, reply) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const route = url.pathname.replace(/^\/v1/, '') || '/'
    if (req.method === 'GET' && route === '/healthz') {
      return sendJson(reply, 200, { ok: true, plugin: 'openrouter-stable', upstream: upstreamBase })
    }
    if (req.method === 'GET' && route === '/models') {
      const now = Math.floor(Date.now() / 1000)
      return sendJson(reply, 200, {
        object: 'list',
        data: models.map(id => ({ id, object: 'model', created: now, owned_by: 'openrouter-stable' })),
      })
    }
    if (req.method === 'POST' && route === '/chat/completions') {
      handleChat(req, reply).catch(error => {
        logger.error?.(`openrouter-stable: handler failed: ${String(error?.message ?? error)}`)
        if (!reply.headersSent) sendJson(reply, 500, { error: { message: 'openrouter-stable: internal proxy error', type: 'upstream_error' } })
        else reply.destroy()
      })
      return
    }
    sendJson(reply, 404, { error: { message: `openrouter-stable: no route for ${req.method} ${route}`, type: 'invalid_request_error' } })
  })

  ctx.effect(() => {
    server.once('error', error => {
      logger.error?.(`openrouter-stable: failed to listen on ${host}:${port}: ${String(error?.message ?? error)}`)
    })
    server.listen(port, host, () => {
      logger.info?.(`openrouter-stable: proxy listening on http://${host}:${port}/v1 -> ${upstreamBase}`)
    })
    return () => {
      server.close()
      server.closeAllConnections?.()
    }
  })
}
