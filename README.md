# WebhookCatch

<!-- Badges -->
![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![Docker](https://img.shields.io/badge/Docker-Ready-2496ed?logo=docker&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)

**Debug webhooks without the headache.**

WebhookCatch is a self-hosted webhook debugging tool that lets you capture, inspect, and replay HTTP webhooks — no account needed, no data leaves your server.

---

## Why WebhookCatch?

When integrating third-party APIs (Stripe, GitHub, Slack, custom webhooks), debugging webhook payloads is a pain. Services like ngrok require accounts and cloud infrastructure. WebhookCatch is:

- **Self-hosted** — runs entirely on your infrastructure, your data never leaves
- **No account required** — no signup, no subscription, no tracking
- **Fast setup** — one Docker command and you're catching webhooks in under 60 seconds
- **Full replay support** — replay any captured webhook to test your handlers

---

## Features

- 🔍 **Capture & Inspect** — Capture all incoming webhook requests with full headers, body, and metadata
- 🎯 **Endpoint URLs** — Each endpoint gets a unique URL (`/hooks/{slug}`) to configure in your service
- 📋 **Request History** — Browse all received webhooks with timestamps, status codes, and payload previews
- 🔄 **Replay Webhooks** — Replay any captured webhook to your endpoint for testing
- 📊 **Payload Viewer** — Pretty-printed JSON with syntax highlighting and collapsible objects
- ⏱️ **Auto-Expiry** — Endpoints and webhooks automatically expire after a configurable retention period
- 🔒 **Private by Design** — No external services, no data leaves your server
- ⚡ **Real-time Updates** — Live webhook capture with instant UI refresh
- 🎨 **Modern UI** — Clean, intuitive interface built with React + Tailwind CSS

---

## Screenshots

> **Dashboard View**
> ![Dashboard](docs/screenshots/dashboard.png)

> **Webhook Inspector**
> ![Inspector](docs/screenshots/inspector.png)

> **Replay Modal**
> ![Replay](docs/screenshots/replay.png)

---

## Quick Start

### 1. Launch with Docker

```bash
git clone https://github.com/yourusername/webhookcatch.git
cd webhookcatch
docker compose up -d
```

### 2. Access the UI

Open [http://localhost](http://localhost) in your browser. No login required.

### 3. Create an endpoint and start catching

- Click **New Endpoint**
- Copy the generated URL (e.g., `http://your-server/hooks/abc123`)
- Paste it as your webhook target in Stripe, GitHub, or any service

That's it — webhooks will start appearing in real-time.

---

## Installation

### Option 1: Docker Compose (Recommended)

```bash
# Clone the repository
git clone https://github.com/yourusername/webhookcatch.git
cd webhookcatch

# Start services
docker compose up -d

# Access at http://localhost
```

### Option 2: Manual Installation

**Backend Requirements:**
- Python 3.11+
- SQLite (or PostgreSQL/MySQL via SQLAlchemy)

```bash
# Install dependencies
cd backend
pip install -r requirements.txt

# Run the server
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

**Frontend:**

```bash
cd frontend
npm install
npm run dev
```

---

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `sqlite+aiosqlite:///./data/webhookcatch.db` | Database connection string |
| `SECRET_KEY` | `change-me-in-production-use-random-32-char-string` | Secret key for session/security (change in production) |
| `API_PREFIX` | `/api/v1` | URL prefix for API endpoints |
| `CORS_ORIGINS` | `["http://localhost","http://localhost:80","http://localhost:8000"]` | Allowed CORS origins |
| `RETENTION_CHECK_INTERVAL` | `3600` | Interval (seconds) between retention cleanup checks |
| `DEFAULT_RETENTION_DAYS` | `7` | Default webhook retention period in days |

### Customizing Ports

To change the exposed port, modify `docker-compose.yml`:

```yaml
frontend:
  ports:
    - "8080:80"  # Change 80 to your preferred port
```

---

## API Reference

The WebhookCatch API is documented at `/docs` when the server is running.

### Core Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/endpoints` | List all endpoints |
| `POST` | `/api/v1/endpoints` | Create a new endpoint |
| `GET` | `/api/v1/endpoints/{id}` | Get endpoint details |
| `DELETE` | `/api/v1/endpoints/{id}` | Delete an endpoint |
| `GET` | `/api/v1/webhooks` | List webhooks (filter by endpoint ID) |
| `GET` | `/api/v1/webhooks/{id}` | Get webhook details |
| `POST` | `/api/v1/webhooks/{id}/replay` | Replay a webhook |
| `DELETE` | `/api/v1/webhooks/{id}` | Delete a webhook |
| `GET` | `/health` | Health check |

### Webhook Ingestion

To receive webhooks, use the auto-generated endpoint URL:

```
POST /hooks/{slug}
```

This endpoint accepts any HTTP method and captures the full request for inspection.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      WebhookCatch                            │
├──────────────────────┬──────────────────────────────────────┤
│         Frontend     │              Backend                  │
│  ┌────────────────┐  │  ┌─────────────────────────────────┐  │
│  │  React + Vite  │  │  │         FastAPI                  │  │
│  │  + Tailwind    │  │  │  ┌─────────┐  ┌──────────────┐  │  │
│  │  + TypeScript  │  │  │  │ Routers │  │  Services    │  │  │
│  └───────┬────────┘  │  │  │- webhooks│  │ - retention  │  │  │
│          │           │  │  │- endpoints│ │ - replay    │  │  │
│          │           │  │  │- hooks   │  │             │  │  │
│          │           │  │  └────┬─────┘  └──────┬───────┘  │  │
│          │           │  │       │                  │         │  │
└──────────┼───────────┴──┴───────┼──────────────────┼─────────┘
           │                     │                  │
           ▼                     ▼                  ▼
      [User Browser]    [FastAPI Server]      [SQLite DB]
```

- **Frontend**: React 18 + Vite + Tailwind CSS + TypeScript. Served via Nginx.
- **Backend**: FastAPI (Python 3.11+) with async SQLAlchemy and aiosqlite.
- **Database**: SQLite for lightweight, zero-config storage. Swap for PostgreSQL/MySQL via `DATABASE_URL`.
- **Ingestion**: Webhooks received at `/hooks/{slug}` — no auth required.

---

## Use Cases

### Stripe Payments

```bash
# Create endpoint, then set Stripe webhook URL to:
https://your-server.com/hooks/your-slug

# Inspect payment events, replay failed webhooks for retries
```

### GitHub Actions

```bash
# Monitor push, pull request, and release events
# Replay events to test CI/CD pipeline triggers
```

### Slack Integrations

```bash
# Capture outgoing webhooks from Slack apps
# Debug interactive message payloads and response handling
```

### Custom Integrations

```bash
# Any service that sends webhooks
# Monitor third-party API callbacks, health check pings, etc.
```

---

## Deployment

### VPS (DigitalOcean, Vultr, etc.)

```bash
# SSH into your VPS
git clone https://github.com/yourusername/webhookcatch.git
cd webhookcatch
docker compose up -d

# Access at http://your-server-ip
# Configure a reverse proxy (nginx/caddy) for HTTPS
```

### Railway

1. Connect your GitHub repository
2. Railway auto-detects Docker Compose
3. Deploy with environment variables configured

### Render

1. Create a new Web Service
2. Connect your repository
3. Use the following:
   - **Build Command**: `docker compose build`
   - **Start Command**: `docker compose up`

### fly.io

```bash
fly launch
fly deploy
```

> **Note**: For cloud deployments, change `SECRET_KEY` to a secure random value and configure HTTPS.

---

## Contributing

Contributions are welcome! Please read the contribution guidelines before submitting PRs.

### Development Setup

```bash
# Clone and install
git clone https://github.com/yourusername/webhookcatch.git
cd webhookcatch

# Backend
cd backend
python -m venv venv && source venv/bin/activate  # or venv\Scripts\activate on Windows
pip install -r requirements.txt

# Frontend
cd ../frontend
npm install
npm run dev
```

### Running Tests

```bash
# Backend tests
cd backend && pytest

# Frontend type checking
cd frontend && npm run build
```

---

## License

MIT License — see [LICENSE](LICENSE) for details.

---

<div align="center">
  <strong>Debug webhooks without the headache.</strong>
  <br>
  Built with FastAPI + React + Tailwind CSS
</div>