# OpenRouter stable proxy

A loopback-only OpenAI-compatible forwarder between DSH and OpenRouter.

## Why

The free `meta/muse-ember-1.1:free` route is served by Meta and Google Vertex
from a shared free pool. Google frequently returns `429` ("temporarily
rate-limited upstream"), which otherwise fails the whole turn. OpenRouter
accepts an explicit `provider` routing object in the request body, but the
DSH pi-ai adapter cannot configure it for hand-declared models, so this
proxy injects it instead.

## Behavior

- Listens on `127.0.0.1:8791` (configurable) and forwards
  `POST /v1/chat/completions` to `https://openrouter.ai/api/v1`.
- Attempt order cycles provider preferences: Meta first with fallbacks,
  Meta only, Google first with fallbacks, then OpenRouter defaults.
- On upstream 408/429/5xx it retries with exponential backoff (1s doubling,
  capped, honoring `Retry-After`) up to `maxRetryMs` (default 180s) —
  before any response byte is streamed downstream, so retries are invisible
  to the caller. Non-retryable statuses pass through untouched.
- Auth resolves per request: DSH credential store `OPENROUTER_API_KEY`,
  then the caller's Authorization header, then the environment. Keys and
  request bodies are never logged; warning logs carry only status, model
  id, provider preference, and a short upstream error excerpt.
- `GET /v1/models` lists the configured model ids; `GET /healthz` reports
  status.

## Configuration

```yaml
config:
  port: 8791
  maxRetryMs: 180000
```

Point the DSH `openrouter` route at `http://127.0.0.1:8791/v1`:

```yaml
providers:
  openrouter:
    baseURL: http://127.0.0.1:8791/v1
    apiKeyEnv: OPENROUTER_API_KEY
```

## Limitations

- Loopback only; it does not authenticate local callers beyond forwarding
  the resolved key.
- Retries happen only before the first streamed byte. A failure mid-stream
  cannot be replayed.
- The free-tier quota itself is unchanged (shared pool); the proxy rides
  out transient limits and prefers the less saturated Meta provider, but
  it cannot create quota that does not exist.
