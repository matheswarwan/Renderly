# Renderly — Claude Context

> **Read this first.** This file is the working context for Claude on this project.
> Update "Current State" and "Next Up" at the end of every session.

---

## What is Renderly?

An email QA platform. Users send HTML emails to a unique Gmail `+alias` address, and Renderly screenshots them across real email clients (Gmail, Outlook, etc.) using Playwright, then reports on link health, accessibility (WCAG 2.2), and spam/deliverability. Test detail pages are publicly shareable.

**Stack:** React + Vite + Tailwind (frontend) · Node/Express + Socket.io (backend) · Playwright + IMAP (bot) · PostgreSQL + Redis · AWS S3

---

## Repo Structure

```
Renderly/
├── docs/               ← context, design, work-log, server-setup, bot-email-authentication
├── frontend/           ← React dashboard (Vite + Tailwind)
│   └── src/
│       ├── pages/      ← Dashboard, NewTest, TestDetail, Settings, Login
│       ├── components/ ← RenderingGrid, SpamScore, LinkValidator, AccessibilityScore, StatusBadge
│       ├── context/    ← AuthContext.jsx
│       └── lib/        ← api.js, socket.js
├── backend/
│   └── src/
│       ├── routes/     ← auth.js, tests.js, webhooks.js
│       ├── services/   ← mailDistribution, linkValidator, accessibilityChecker, spamScorer
│       ├── queue/      ← renderQueue.js
│       └── db/         ← schema.sql, queries.js
├── bot/
│   ├── src/            ← imapPoller.js, screenshotter.js, uploader.js, notifier.js
│   ├── config/         ← clients.js
│   └── setup-login.js  ← one-time Chrome login script (supports --profile flag)
└── infra/
```

---

## Local Dev — Ports

| Service | Port | Notes |
|---|---|---|
| Frontend (Vite) | 5173 | |
| Backend (Express) | 4000 | Set in `backend/.env` as `PORT=4000` |
| PostgreSQL | 5432 | DB: `renderly`, user: `renderly/renderly_dev` |
| Redis | 6379 | Auto-started via launchagent |
| Unrelated project backend | 3000 | Do NOT use port 3000 for Renderly |

---

## Starting Services

```bash
# 1. PostgreSQL (if not running)
brew services start postgresql@16

# 2. Backend
cd /Desktop/SideQuest/Renderly/backend && node src/index.js

# 3. Frontend
cd /Desktop/SideQuest/Renderly/frontend && npm run dev

# 4. Bot (requires sudo on macOS for Chrome)
cd /Desktop/SideQuest/Renderly/bot && sudo node src/imapPoller.js
```

Verify backend is up: `curl http://localhost:4000/health` → `{"status":"ok",...}`

---

## Environment Files

### backend/.env
```
PORT=4000
FRONTEND_URL=http://localhost:5173
DATABASE_URL=postgresql://renderly:renderly_dev@localhost:5432/renderly
REDIS_URL=redis://localhost:6379
JWT_SECRET=renderly-dev-jwt-secret-change-in-prod
RENDERLY_SECRET=renderly-dev-webhook-secret
RENDERLY_BOT_SECRET=renderly-dev-bot-secret
TEST_GMAIL_ADDRESS=renderly.test01@gmail.com
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=renderly.test01@gmail.com
SMTP_PASS=<gmail-app-password>
AWS_ACCESS_KEY_ID=<your-aws-key>
AWS_SECRET_ACCESS_KEY=<your-aws-secret>
AWS_REGION=us-east-2
S3_BUCKET_NAME=renderly-screenshots
```

### bot/.env
```
TEST_GMAIL_ADDRESS=renderly.test01@gmail.com
TEST_GMAIL_APP_PASSWORD=<gmail-app-password>
IMAP_HOST=imap.gmail.com
IMAP_PORT=993
BACKEND_WEBHOOK_URL=http://localhost:4000
RENDERLY_BOT_SECRET=renderly-dev-bot-secret
AWS_ACCESS_KEY_ID=<your-aws-key>
AWS_SECRET_ACCESS_KEY=<your-aws-secret>
AWS_REGION=us-east-2
S3_BUCKET_NAME=renderly-screenshots
PLAYWRIGHT_HEADLESS=true
```

### frontend/.env.local
```
VITE_API_URL=          ← MUST BE EMPTY — so Vite proxy handles API calls
VITE_WS_URL=           ← MUST BE EMPTY
VITE_BOT_GMAIL=renderly.test01@gmail.com   ← used to derive +alias addresses in UI
```

### frontend/vite.config.js proxy
Points to `http://localhost:4000`. Must match backend PORT.
**If PORT changes, update both backend/.env and vite.config.js.**

---

## Database

- Schema already applied: `backend/src/db/schema.sql`
- Tables: `users`, `tests`, `screenshots`
- All queries in `queries.js` return **camelCase** fields (aliased in SQL) — no snake_case in frontend

### Existing test user
| Field | Value |
|---|---|
| Email | `mathes.btech@gmail.com` |
| Password | `renderly123` |

---

## Email Addressing (MVP — no domain yet)

Instead of `test-xxx@renderly.io`, Renderly uses Gmail `+alias` routing:

- **Per-test address:** `renderly.test01+{testId}@gmail.com`
- Gmail delivers `+alias` emails to the same inbox as the base account
- Bot extracts `testId` from the `+` part of the To address
- On domain acquisition, switch to `test-{testId}@renderly.io` — see `extractTestId` in `imapPoller.js`

---

## Test Flow

### "Send via email" tab
1. Frontend calls `POST /api/tests/reserve` (auth required) → creates pending test record, returns `{testId, testAddress}`
2. Frontend shows `renderly.test01+{testId}@gmail.com` — user copies it and navigates to test detail page
3. User sends their email to that address from any tool
4. Bot receives via IMAP, extracts `testId` from `+alias`
5. Bot calls `POST /api/tests/:testId/fulfill` (bot secret) → updates test record with subject/from/html, runs spam/link/accessibility analysis
6. Bot takes Playwright screenshots → uploads to S3 → calls `POST /api/tests/:testId/screenshot`
7. Backend emits `screenshotReady` via Socket.io → frontend updates in real-time

### "Paste HTML" tab
1. Frontend calls `POST /api/tests/email-received` with `x-renderly-secret` header and `{userId, from, subject, html}`
2. Backend creates test, runs analysis, distributes email to test Gmail inbox
3. Bot picks up via IMAP → screenshots → same webhook flow as above

---

## Bot — Email Clients

Configured in `bot/config/clients.js`. Each client needs a browser session saved under `bot/browser-data/{profileName}/`.

| Client | Active | Profile dir | Notes |
|---|---|---|---|
| Gmail | ✅ | `Gmail` | Primary, working |
| Gmail Dark | ✅ | `Gmail-Dark` | Uses `colorScheme: 'dark'` (Playwright) — emulates `prefers-color-scheme: dark` |
| Gmail Light | ❌ | `Gmail-Light` | Not set up |
| Gmail Mobile | ❌ | `Gmail-Mobile` | Not set up |
| Outlook Web | ❌ | `Outlook-Web` | Not set up |
| Yahoo Mail | ❌ | `Yahoo-Mail` | Not set up |

**Gmail Dark note:** `colorScheme: 'dark'` is the correct approach — it emulates `prefers-color-scheme: dark` which Gmail respects natively. The previous `--force-dark-mode` Chrome flag only darkened Chrome's own UI, not Gmail content. Results may still vary depending on Gmail's theme setting in the account.

### Setup a new client profile
```bash
cd bot
node setup-login.js --profile Gmail-Dark   # or any profile name
```
Log in manually, press Enter. Then set `active: true` in `clients.js`. See `docs/bot-email-authentication.md` for full details.

### Bot flow (per email received)
1. IMAP IDLE — Gmail pushes notification instantly (no polling timer)
2. `extractTestId` — reads `+alias` from To address (16-char hex)
3. `fulfillTest` — calls `POST /api/tests/:testId/fulfill` to update test record + run analysis
4. `takeScreenshot` — opens Gmail in Playwright, expands collapsed thread messages, screenshots full page
5. `uploadScreenshot` — S3 pre-signed URL (7-day expiry)
6. `notifyBackend` — calls `POST /api/tests/:testId/screenshot` with result

---

## Frontend — Key Behaviours

- **TestDetail page is publicly shareable** — no login required to view `/tests/:testId`
- **Logged-in users** see TestDetail with full sidebar
- **Unauthenticated visitors** see TestDetail without sidebar (clean share view)
- **Preview tab** shows email metadata (From/To/Subject/Date) above the HTML iframe
- **Rendering tab** shows Playwright screenshots with lightbox
- **Spam / Links / Accessibility tabs** show analysis results from backend services
- **Token key in localStorage:** `renderly_token` — all API calls and manual fetches must use this key

---

## Backend — API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | Register new user |
| POST | `/api/auth/login` | — | Login |
| GET | `/api/auth/me` | JWT | Get current user |
| GET | `/api/tests` | JWT | List user's tests |
| GET | `/api/tests/:testId` | — | Get test (public) |
| POST | `/api/tests/reserve` | JWT | Reserve a pending test, get +alias address |
| POST | `/api/tests/email-received` | x-renderly-secret | Paste HTML flow — create + analyze + distribute |
| POST | `/api/tests/:testId/fulfill` | x-renderly-bot-secret | Bot updates test with email content + runs analysis |
| POST | `/api/tests/:testId/screenshot` | x-renderly-bot-secret | Bot saves screenshot result |

---

## Known Gotchas

1. **Port 3000** — occupied by an unrelated project, never use for Renderly
2. **Bot needs `sudo`** — on macOS, Chrome/Playwright requires elevated permissions
3. **Vite must restart** when `vite.config.js` or `.env.local` changes
4. **Backend must restart** when `.env` changes
5. **`VITE_API_URL` must be empty** in `.env.local` — any value bypasses Vite proxy and causes CORS errors
6. **Pre-signed S3 URLs expire in 7 days**
7. **`renderly.io` has no DNS** — cannot receive external email; use Paste HTML or send directly to `renderly.test01+{testId}@gmail.com`
8. **Gmail Dark mode** — `colorScheme: 'dark'` in Playwright emulates `prefers-color-scheme`. Gmail may still show light if the account's theme is set to "Default" rather than "Dark". To fix: open the Gmail-Dark browser profile headed, go to Gmail Settings → Themes → select Dark, save.
9. **Collapsed thread emails** — bot clicks `div.kv` to expand collapsed messages before screenshotting
10. **JWT token** stored as `renderly_token` in localStorage — any manual fetch in frontend must use this key

---

## Current State (2026-05-24)

### Working ✅
- Full end-to-end flow: Paste HTML → analysis → distribute → bot → S3 → webhook → real-time UI
- "Send via email" flow: reserve testId → `+alias` address → copy navigates to test detail → bot fulfills
- Auth: register, login, logout, session restore, invalid token auto-clears
- Dashboard: real data, camelCase from backend
- TestDetail: publicly shareable, Preview tab with email metadata, Rendering tab with lightbox
- Spam score, link validator, accessibility score tabs
- Gmail client: active and working
- Gmail Dark client: active, `colorScheme: 'dark'` set — partial (see gotcha #8)
- S3 pre-signed URLs, 7-day expiry
- Socket.io real-time updates (screenshotReady, test:complete)
- Bot: IMAP IDLE, anti-detection, collapsed thread expansion, +alias extraction, fulfill endpoint

### Pending / Known Issues 🔧
- **Gmail Dark mode rendering** — Gmail may still appear light if account theme isn't set to Dark. Needs manual theme change inside the Gmail-Dark browser profile.
- **Gmail Dark colorScheme** — investigate if Playwright's `colorScheme` works with `launchPersistentContext` or if it needs to be set per-page after launch
- **Other clients** (Gmail Light, Gmail Mobile, Outlook, Yahoo) — not set up, need `setup-login.js` + `active: true`
- **Production deployment** — see `docs/production-deployment.md`
- **`renderly.io` domain** — not procured yet; using Gmail `+alias` as temporary solution

---

*Last updated: 2026-05-24*
*Updated by: Claude (session 3 — +alias flow, public sharing, preview tab, camelCase normalization, Gmail Dark)*
