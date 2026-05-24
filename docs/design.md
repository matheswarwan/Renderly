# Renderly — Design & Architecture

> This document is the authoritative reference for Renderly's technical architecture,
> feature set, and design decisions. Update it whenever architecture changes or new
> features are added.

---

## System Architecture

### High-Level Flow

```
┌─────────────────────────────────────────────────────────────────┐
│  USER                                                           │
│  Sends HTML email from any client or ESP                        │
│  To: test-abc123@renderly.io                                    │
└─────────────────┬───────────────────────────────────────────────┘
                  │ SMTP
                  ▼
┌─────────────────────────────────────────────────────────────────┐
│  POSTFIX MTA  (self-hosted on VPS or laptop)                    │
│  Catches *@renderly.io via pipe transport                       │
│  Invokes: node backend/postfix-pipe.js                          │
└─────────────────┬───────────────────────────────────────────────┘
                  │ HTTP POST (raw RFC2822 email)
                  │ Header: X-Renderly-Secret
                  ▼
┌─────────────────────────────────────────────────────────────────┐
│  BACKEND API  (Node.js + Express)                               │
│  Deployed on Railway / any Node host                            │
│                                                                 │
│  On email receipt:                                              │
│   1. Parse recipient → extract testId (hex suffix)             │
│   2. Create test record in PostgreSQL                           │
│   3. Run fast checks in parallel:                               │
│      • linkValidator   — HEAD each <a href> URL                 │
│      • accessibilityChecker — axe-core via jsdom                │
│      • spamScorer      — 10-point heuristic checks              │
│   4. Forward email to test mailboxes via SMTP (nodemailer)      │
│   5. Add job to Bull render queue                               │
│   6. Emit test:created via Socket.io                            │
└────────┬────────────────────────────────┬───────────────────────┘
         │ PostgreSQL                     │ Socket.io (ws)
         │ (Supabase / self-hosted)       │
         ▼                                ▼
┌────────────────┐              ┌────────────────────────────────┐
│  PostgreSQL    │              │  FRONTEND DASHBOARD  (React)   │
│  tables:       │◄─────────────│  Deployed on Vercel            │
│  • users       │              │                                │
│  • tests       │              │  Pages:                        │
│  • screenshots │              │  • Dashboard — test list       │
└────────────────┘              │  • NewTest  — send instructions│
                                │  • TestDetail — results + tabs │
                                │  • Settings — account + address│
                                │                                │
                                │  Real-time: screenshotReady    │
                                │  event updates grid live       │
                                └────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  PLAYWRIGHT BOT  (always-on laptop / machine)                   │
│                                                                 │
│  imapPoller.js                                                  │
│   • Connects to test-gmail-001@gmail.com via IMAP               │
│   • Listens for new mail events (real-time IDLE)                │
│   • Extracts testId from X-Renderly-TestId header               │
│   • Calls takeScreenshot(testId, parsedEmail)                   │
│                                                                 │
│  screenshotter.js                                               │
│   • Launches persistent Chromium context (keeps login)         │
│   • Navigates to Gmail web (already logged in)                  │
│   • Finds the email by subject match                            │
│   • Screenshots the email body element                          │
│   • Calls uploader → S3                                         │
│   • Calls notifier → backend webhook                            │
└────────┬────────────────────────────────────────────────────────┘
         │ HTTP POST /api/tests/:testId/screenshot
         │ Header: X-Renderly-Bot-Secret
         ▼
┌─────────────────────────────────────────────────────────────────┐
│  BACKEND  receives screenshot callback                          │
│   • Saves screenshot URL to PostgreSQL                          │
│   • Emits screenshotReady via Socket.io to testId room          │
│   • If all clients done → marks test status = 'complete'        │
└─────────────────────────────────────────────────────────────────┘
```

---

## Component Map

### Frontend (`frontend/`)

| File | Purpose |
|------|---------|
| `src/main.jsx` | App entry — React Query provider, BrowserRouter |
| `src/App.jsx` | Shell with persistent sidebar nav + route definitions |
| `src/pages/Dashboard.jsx` | Test list table with status badges and client pills |
| `src/pages/NewTest.jsx` | Instructions + copy-to-clipboard test address |
| `src/pages/TestDetail.jsx` | 4-tab results view — Rendering, Links, Accessibility, Spam |
| `src/pages/Settings.jsx` | Account info, test address display, sign-out |
| `src/components/RenderingGrid.jsx` | Screenshot card grid + lightbox modal with prev/next |
| `src/components/SpamScore.jsx` | SVG score circle + check list |
| `src/components/LinkValidator.jsx` | Link table with status codes and redirect counts |
| `src/components/AccessibilityScore.jsx` | Score bar + WCAG criteria checklist |
| `src/components/StatusBadge.jsx` | Pill badge for pending/processing/complete/error |
| `src/lib/api.js` | Fetch wrapper for all backend API calls |
| `src/lib/socket.js` | Socket.io singleton + joinTestRoom/leaveTestRoom helpers |

### Backend (`backend/`)

| File | Purpose |
|------|---------|
| `src/index.js` | Express app + Socket.io server setup, route mounting |
| `src/routes/auth.js` | POST /register, POST /login, GET /me + authMiddleware export |
| `src/routes/tests.js` | GET / (list), GET /:id, POST /email-received, POST /:id/screenshot |
| `src/routes/webhooks.js` | POST /postfix — receives raw email from Postfix pipe |
| `src/services/mailDistribution.js` | Forwards test emails to all active test mailboxes via SMTP |
| `src/services/linkValidator.js` | HEAD-checks all `<a href>` links, follows redirects |
| `src/services/accessibilityChecker.js` | Runs axe-core against email HTML via jsdom |
| `src/services/spamScorer.js` | 10-point heuristic spam/deliverability scoring |
| `src/services/storageService.js` | AWS S3 upload, presigned URL, delete |
| `src/queue/renderQueue.js` | Bull queue for render jobs (audit trail + future multi-bot) |
| `src/db/schema.sql` | PostgreSQL DDL — users, tests, screenshots tables |
| `src/db/queries.js` | Parameterized query functions for all DB operations |
| `postfix-pipe.js` | Standalone script called by Postfix — pipes stdin to backend webhook |

### Bot (`bot/`)

| File | Purpose |
|------|---------|
| `src/imapPoller.js` | IMAP connection to Gmail, new-mail detection, exponential backoff |
| `src/screenshotter.js` | Playwright persistent context, email find + screenshot logic |
| `src/uploader.js` | Uploads PNG to S3, returns public URL, deletes local temp file |
| `src/notifier.js` | POSTs screenshot result to backend with 3-attempt retry |
| `config/clients.js` | Email client definitions — selectors, viewports, active flag |
| `ecosystem.config.js` | PM2 process config — auto-restart, log paths |

### Infra (`infra/`)

| File | Purpose |
|------|---------|
| `docker-compose.yml` | Local dev Postgres + Redis (auto-initialises schema) |
| `nginx.conf` | Reverse proxy — API, WebSocket, frontend with security headers |
| `postfix-setup.md` | Step-by-step guide to configure Postfix for inbound mail |

---

## Data Model

### `users`
| Column | Type | Notes |
|--------|------|-------|
| id | UUID | PK, gen_random_uuid() |
| email | TEXT | UNIQUE, login identifier |
| password_hash | TEXT | bcryptjs, 10 rounds |
| test_address | TEXT | UNIQUE, e.g. `test-a1b2c3d4@renderly.io` |
| created_at | TIMESTAMPTZ | |

### `tests`
| Column | Type | Notes |
|--------|------|-------|
| id | TEXT | PK — hex suffix from test address |
| user_id | UUID | FK → users |
| subject | TEXT | Email subject line |
| from_address | TEXT | Sender |
| html | TEXT | Full HTML body |
| status | TEXT | `processing` \| `complete` \| `error` |
| spam_score | INTEGER | 0–10 |
| spam_results | JSONB | `{score, checks[]}` |
| link_results | JSONB | `[{url, statusCode, redirectCount, broken}]` |
| accessibility_results | JSONB | `{score, checks[]}` |
| created_at | TIMESTAMPTZ | |
| completed_at | TIMESTAMPTZ | Set when status → complete |

### `screenshots`
| Column | Type | Notes |
|--------|------|-------|
| id | UUID | PK |
| test_id | TEXT | FK → tests |
| client | TEXT | e.g. `Gmail`, `Outlook Web` |
| screenshot_url | TEXT | S3 public URL |
| status | TEXT | `pending` \| `success` \| `error` |
| error_message | TEXT | If status = error |
| captured_at | TIMESTAMPTZ | |

---

## API Reference

### Auth

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | /api/auth/register | — | Create account, returns JWT + user |
| POST | /api/auth/login | — | Sign in, returns JWT + user |
| GET | /api/auth/me | Bearer JWT | Returns current user |

### Tests

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | /api/tests | Bearer JWT | List user's tests |
| GET | /api/tests/:testId | Bearer JWT | Get test + screenshots |
| POST | /api/tests/email-received | X-Renderly-Secret | Postfix/webhook triggers test |
| POST | /api/tests/:testId/screenshot | X-Renderly-Bot-Secret | Bot posts screenshot result |

### Webhooks

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | /api/webhooks/postfix | X-Renderly-Secret | Raw email from Postfix pipe |

### WebSocket Events

| Event | Direction | Payload | Description |
|-------|-----------|---------|-------------|
| `join:test` | client → server | `testId` | Subscribe to test room |
| `leave:test` | client → server | `testId` | Unsubscribe from test room |
| `screenshotReady` | server → client | `{client, screenshotUrl, status}` | New screenshot available |
| `test:created` | server → all | `{testId, status}` | New test started |
| `test:complete` | server → room | `{testId}` | All screenshots done |

---

## Security Model

### Secrets

| Secret | Where stored | Used for |
|--------|-------------|----------|
| `JWT_SECRET` | backend `.env` | Signing user auth tokens |
| `RENDERLY_SECRET` | backend `.env` + `/etc/renderly/pipe.env` | Postfix pipe → backend webhook auth |
| `RENDERLY_BOT_SECRET` | backend `.env` + bot `.env` | Bot → backend screenshot callback auth |

### Rules
- User JWTs expire in 24 hours
- Test ownership is verified on every GET /:testId (user_id match)
- Bot and Postfix endpoints are secret-gated, not JWT-gated (machine-to-machine)
- S3 bucket should be private; use presigned URLs for screenshot access in future (currently public URL in MVP)
- Rate limiting: 100 requests / 15 minutes per IP on all `/api/` routes

---

## Feature Status

### Phase 1 — MVP (complete)

- [x] Self-hosted Postfix inbound mail
- [x] Email distribution to test mailboxes via SMTP
- [x] IMAP polling bot with exponential backoff
- [x] Playwright screenshot bot (Gmail web)
- [x] AWS S3 screenshot storage
- [x] Link validation (HEAD checks + redirect counting)
- [x] Accessibility checking (axe-core, WCAG 2.2 AA)
- [x] Spam scoring (10-point heuristic)
- [x] Real-time dashboard via Socket.io
- [x] JWT auth (register / login / me)
- [x] Test detail view with 4-tab layout
- [x] Screenshot lightbox with prev/next
- [x] Docker Compose for local dev

### Phase 2 — Multi-client (not started)

- [ ] Outlook Web bot (`active: false` in `bot/config/clients.js` — flip to enable)
- [ ] Yahoo Mail bot
- [ ] AOL Mail bot
- [ ] iCloud Mail bot
- [ ] Outlook Desktop (Windows VM + Playwright)
- [ ] Shareable test report URLs (public link with token)
- [ ] Test email retention / purge after 30 days (cron job)
- [ ] Address regeneration in Settings
- [ ] Google OAuth for user login

### Phase 3 — Mobile + CI/CD (not started)

- [ ] Mobile viewport rendering (390×844)
- [ ] Apple Mail native (macOS machine)
- [ ] GitHub Actions webhook trigger
- [ ] REST API for programmatic access
- [ ] Team collaboration (comments on screenshots)

### Phase 4 — SaaS (not started)

- [ ] "Bring your own mailbox" (OAuth connect Gmail/Outlook)
- [ ] Inbox placement testing (Primary vs. Promotions tab)
- [ ] Historical comparison (render diff vs. previous test)
- [ ] White-label offering
- [ ] Usage-based billing

---

## Environment Variables

See `.env.example` at the repo root for the full list with descriptions.

Key variables and which service uses them:

| Variable | Backend | Bot | Notes |
|----------|---------|-----|-------|
| `DATABASE_URL` | ✓ | — | PostgreSQL connection string |
| `REDIS_URL` | ✓ | — | Bull queue |
| `JWT_SECRET` | ✓ | — | 64-char random hex |
| `RENDERLY_SECRET` | ✓ | — | Postfix pipe shared secret |
| `RENDERLY_BOT_SECRET` | ✓ | ✓ | Bot callback shared secret |
| `SMTP_HOST/USER/PASS` | ✓ | — | For distributing emails |
| `TEST_GMAIL_ADDRESS` | ✓ | ✓ | Distribution + IMAP target |
| `AWS_*` / `S3_BUCKET_NAME` | — | ✓ | Screenshot storage |
| `BACKEND_WEBHOOK_URL` | — | ✓ | Bot notifies backend here |
| `PLAYWRIGHT_HEADLESS` | — | ✓ | `false` for first-time login |
