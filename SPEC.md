# WebhookCatch — Technical Specification

## 1. Concept & Vision

**WebhookCatch** — self-hosted webhook debugging service. Developers and companies integrate dozens of external services (Stripe, GitHub, Slack, Telegram bots, payment gateways) via webhooks. When something breaks at 3 AM, they need to instantly see what the webhook sent, replay it, and debug without touching production code.

**Core value:** Fast, private, no-account-needed webhook inspection. Own your data. No vendor lock-in.

**Target users:**
- Freelance developers debugging their own integrations
- Small teams without enterprise DevOps budgets
- Security researchers testing payload integrity
- Companies needing private webhook staging environments

**Monetization vector:** SaaS version hosted at webhookcatch.io with multi-tenancy, team workspaces, Slack/Discord integrations, and payload transformation rules. Self-hosted is free; cloud is $9/mo per team.

---

## 2. Design Language

### Aesthetic
Clean developer-tool aesthetic. Think Linear meets Postman. Dark mode by default. Monospace fonts for payloads. Minimal chrome, maximum information density.

### Color Palette
- **Background:** `#0d1117` (GitHub dark)
- **Surface:** `#161b22`
- **Border:** `#30363d`
- **Text primary:** `#e6edf3`
- **Text muted:** `#8b949e`
- **Accent blue:** `#58a6ff`
- **Success green:** `#3fb950`
- **Warning yellow:** `#d29922`
- **Error red:** `#f85149`

### Typography
- **UI:** Inter (Google Fonts), 14px base, 16px headings
- **Code/Payloads:** JetBrains Mono, 13px
- **No emoji in UI** — use Lucide icons instead

### Motion
- Subtle fade-ins for new webhooks (150ms ease-out)
- Smooth slide transitions between tabs
- No gratuitous animations

---

## 3. Layout & Structure

### Single Page Application
```
┌─────────────────────────────────────────────────────────────┐
│  Logo  │  Endpoint URL (copy button)  │  Settings  │  Stats │
├────────┴──────────────────────────────┴───────────┴─────────┤
│                                                             │
│  Webhook List (left 35%)    │   Payload Inspector (right)   │
│  ─────────────────────     │   ──────────────────────     │
│  • GET /abc123              │   Headers tab                │
│    2024-01-15 14:23         │   Body tab                   │
│  • POST /xyz789              │   Query params tab          │
│    2024-01-15 14:20         │   Raw tab                    │
│                             │                              │
│                             │   [Replay] [Copy] [Delete]   │
└─────────────────────────────┴──────────────────────────────┘
```

### Responsive
- Desktop (>1024px): side-by-side list + inspector
- Tablet/Mobile: stacked, list above inspector with back navigation

---

## 4. Features & Interactions

### 4.1 Endpoint Generation
- Auto-generate unique UUID-based endpoint on first load: `https://yourhost/hooks/{uuid}`
- Copy button with "Copied!" tooltip feedback (1.5s)
- Custom endpoint aliases (user sets a slug like `/my-stripe`)
- All HTTP methods supported (GET, POST, PUT, PATCH, DELETE)

### 4.2 Webhook Capture
- Capture full request: headers, body (JSON/text/form/multipart), query params, method, IP
- Timestamp with millisecond precision
- Store up to 1000 webhooks per endpoint (configurable, default 500)
- Auto-expire old webhooks after 7 days (configurable)
- Support for binary payloads (file uploads) — store as base64

### 4.3 Payload Inspector
- **Headers tab:** key-value table, syntax highlighted
- **Body tab:** JSON tree view (collapsible) with search; raw view toggle
- **Query params tab:** parsed query string as table
- **Raw tab:** full raw HTTP body as-is
- Content-type auto-detection with syntax highlighting (JSON, XML, form-data)

### 4.4 Webhook List
- Chronological order, newest first
- Show: method badge (color-coded), relative time, content-type, size
- Click to select → loads in inspector
- Hover: shows preview of first 100 chars of body
- Search/filter by: method, content-type, body text (substring search)
- Bulk delete selected

### 4.5 Replay
- Replay webhook to any URL (configurable target in settings)
- Preserve original method, headers, body
- Add custom headers (e.g., `X-Debug: true`)
- Show replay response status + body in a modal
- Retry failed replays

### 4.6 Settings
- Endpoint management (create multiple endpoints, rename, delete)
- Expiration policy: 1h / 24h / 7d / 30d / forever
- Retention policy: 50 / 100 / 500 / 1000 webhooks per endpoint
- Replay default target URL
- API token for programmatic access
- Export all webhooks as JSON
- Dark/light mode toggle

### 4.7 Multi-tenancy (Cloud)
- Team workspaces
- Per-workspace custom subdomain
- Slack/Discord notification integrations
- Payload transformation rules (JQ expressions)
- Webhook signing verification (HMAC)

---

## 5. Component Inventory

### EndpointCard
- URL display with masked last 8 chars (click to reveal)
- Copy button (icon changes to checkmark on success)
- Stats: webhook count, last received
- States: active, expired, empty

### WebhookListItem
- Method badge: GET (blue), POST (green), PUT (yellow), DELETE (red), PATCH (purple)
- Timestamp (relative: "2 min ago", absolute on hover)
- Content-type pill
- Size (KB/MB)
- Selected state: blue left border + slightly lighter background

### PayloadViewer
- Tab bar: Headers | Body | Query | Raw
- Collapsible JSON tree with syntax colors
- Line numbers in raw view
- Word wrap toggle

### ReplayModal
- Target URL input (with history dropdown)
- Headers editor (add/remove key-value pairs)
- Send button with loading spinner
- Response panel: status code (colored), response body, timing

### SettingsPanel
- Section cards: Endpoints, Retention, Notifications, API Access
- Toggle switches for boolean options
- Number inputs with +/- steppers for numeric options
- Save button with optimistic UI

---

## 6. Technical Approach

### Stack
- **Backend:** Python 3.11+ with FastAPI
- **Frontend:** React 18 + Vite + TypeScript
- **Database:** SQLite (self-hosted, file-based), PostgreSQL (cloud)
- **ORM:** SQLAlchemy 2.0 with async support
- **UI Components:** shadcn/ui (Radix primitives + Tailwind)
- **Icons:** Lucide React
- **HTTP Server:** Uvicorn (ASGI)
- **Container:** Docker + Docker Compose

### API Design (REST)

```
GET    /api/v1/endpoints              — list all endpoints
POST   /api/v1/endpoints              — create endpoint
GET    /api/v1/endpoints/{id}         — get endpoint details
PUT    /api/v1/endpoints/{id}         — update endpoint
DELETE /api/v1/endpoints/{id}         — delete endpoint

GET    /api/v1/endpoints/{id}/webhooks         — list webhooks (paginated)
GET    /api/v1/endpoints/{id}/webhooks/{wid}   — get single webhook
DELETE /api/v1/endpoints/{id}/webhooks/{wid}   — delete webhook
DELETE /api/v1/endpoints/{id}/webhooks         — bulk delete

POST   /api/v1/webhooks/{id}/replay   — replay webhook to target URL
GET    /api/v1/webhooks/{id}/export   — export webhook as curl

POST   /api/v1/webhooks/verify        — verify HMAC signature
```

### Data Model

```
Endpoint
  id: UUID (PK)
  slug: String(64) UNIQUE
  name: String(128)
  created_at: DateTime
  expires_at: DateTime NULL
  retention_count: Integer DEFAULT 500
  retention_days: Integer DEFAULT 7
  replay_target_url: String NULL

Webhook
  id: UUID (PK)
  endpoint_id: UUID (FK → Endpoint)
  method: String(10)
  headers: JSON
  query_params: JSON
  body: Text
  body_binary: Text NULL (base64 for binary)
  content_type: String(128)
  size_bytes: Integer
  ip_address: String(45)
  received_at: DateTime
  replay_count: Integer DEFAULT 0
  last_replayed_at: DateTime NULL
```

### Webhook Ingestion Endpoint
```
POST /hooks/{slug}
GET  /hooks/{slug}
PUT  /hooks/{slug}
PATCH /hooks/{slug}
DELETE /hooks/{slug}
```
Any HTTP method. Returns 200 OK immediately (async processing).
Rate limiting: 100 req/min per IP (configurable).

### File Structure
```
webhookcatch/
├── SPEC.md
├── README.md
├── docker-compose.yml
├── Dockerfile
├── backend/
│   ├── main.py
│   ├── config.py
│   ├── models.py
│   ├── schemas.py
│   ├── database.py
│   ├── routers/
│   │   ├── endpoints.py
│   │   ├── webhooks.py
│   │   └── hooks.py
│   └── services/
│       ├── retention.py
│       └── replay.py
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   ├── src/
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── api/
│   │   ├── components/
│   │   ├── hooks/
│   │   └── lib/
│   └── tailwind.config.js
└── nginx/
    └── nginx.conf
```

### Docker Setup
- `backend` container: Python FastAPI on port 8000
- `frontend` container: Nginx serving React build on port 80
- `nginx` container: reverse proxy (optional, for production)
- Volume: `./data:/app/data` for SQLite file
- Environment variables: `DATABASE_URL`, `SECRET_KEY`, `MAX_WORKERS`

---

## 7. Non-Functional Requirements

- **Startup time:** < 3 seconds on VPS
- **Webhook capture latency:** < 50ms overhead
- **Payload size limit:** 10MB per webhook (configurable)
- **Concurrent webhooks:** handle 50 req/s on 1 CPU core
- **Privacy:** no external analytics, no phone home, all data stays local
- **Security:** HMAC verification for webhook sources, rate limiting, CORS configuration
