# Renderly — Work Log

> Running log of all changes, decisions, bugs, and feature requests.
> Add a new entry at the top whenever work is done.
> Format: `## YYYY-MM-DD — <short description>`

---

## 2026-05-22 — Initial scaffold (Phase 1 MVP)

**Type:** Feature — initial build  
**Author:** Prasanna (via Claude / Cowork)

### What was built

Full MVP scaffold across 48 files covering all five components defined in the project brief:

**Frontend** (`frontend/`)
- Vite + React 18 + Tailwind CSS v3 + React Query v5 + Socket.io-client
- Pages: Dashboard, NewTest, TestDetail (4-tab), Settings
- Components: RenderingGrid (with lightbox), SpamScore (SVG circle), LinkValidator (table), AccessibilityScore (progress bar), StatusBadge (pill)
- Mock data wired in as fallback so UI is fully interactive before backend is connected
- Dark sidebar (`bg-gray-900`), light main content (`bg-gray-50`) — Linear/Vercel aesthetic

**Backend** (`backend/`)
- Node.js + Express + Socket.io
- JWT auth (register / login / me) with bcryptjs
- Test lifecycle: email-received → fast checks → distribute → screenshot callback
- Services: linkValidator (HEAD + redirect counting), accessibilityChecker (axe-core + jsdom), spamScorer (10 heuristics), storageService (AWS S3), mailDistribution (nodemailer)
- Bull render queue (Redis) with 3-attempt exponential backoff
- PostgreSQL schema with indexes on tests.user_id, tests.created_at, screenshots.test_id
- `postfix-pipe.js` — standalone stdin→webhook script for Postfix pipe transport

**Bot** (`bot/`)
- IMAP poller (imap library) with exponential backoff reconnection (5s → 30s cap)
- Playwright screenshotter using persistent browser contexts (sessions survive restarts)
- S3 uploader with local temp file cleanup
- Backend notifier with 3-attempt retry and 2s delay
- Email client config: Gmail active, Outlook/Yahoo/AOL/iCloud stubbed with `active: false`
- PM2 ecosystem config for production process management

**Infra** (`infra/`)
- Docker Compose: Postgres 15 + Redis 7, auto-initialises schema from `schema.sql`
- Nginx reverse proxy with WebSocket support, gzip, and security headers
- Postfix setup guide (step-by-step, includes master.cf and main.cf snippets)

**Docs** (`docs/`)
- `prompt.md` — original project brief preserved verbatim
- `design.md` — architecture, component map, data model, API reference, feature status
- `work-log.md` — this file
- `claude-context.md` — AI context and next-steps guide

### Decisions made during this session
- Mail server: **Postfix** (self-hosted, chosen over Mailgun)
- Screenshot storage: **AWS S3** (chosen over Cloudflare R2)
- Auth: **email/password + JWT** (Google OAuth deferred to Phase 2)
- Bot default mode: **headless=true** (first-time login requires `PLAYWRIGHT_HEADLESS=false`)
- Test addresses: **one per user**, assigned at registration as `test-{8-hex}@renderly.io`

### Known issues / rough edges at time of writing
- `accessibilityChecker.js` uses `axe.source` + JSDOM script injection — may need adjustment depending on axe-core version; consider switching to `axe-playwright` when bot is more mature
- `linkValidator.js` uses dynamic `import('node-fetch')` — works on Node 18+, but requires ESM interop; if issues arise, pin `node-fetch@2` (CommonJS)
- `webhooks.js` re-POSTs to its own server (localhost self-call) — acceptable for MVP, but for production consider extracting shared logic into a service function to avoid the HTTP round-trip
- Playwright selectors in `bot/config/clients.js` are accurate as of May 2026 — Gmail / Outlook DOM changes periodically and selectors may need updating
- No email HTML is stored encrypted at rest — fine for MVP but add pgcrypto encryption for `tests.html` in Phase 2 if handling sensitive campaigns
- S3 screenshots are public URLs — add presigned URL generation before launch if bucket must be private

### Not yet done (carry forward)
- [ ] `backend/Dockerfile` and `frontend/Dockerfile` referenced in `docker-compose.yml` but not created yet — needed before running Docker Compose for full-stack
- [ ] No test suite (unit or integration) — add Jest for backend services
- [ ] No login / register UI pages — `auth.js` routes exist but frontend has no `/login` or `/register` page yet
- [ ] `Settings.jsx` sign-out button calls `window.location.href = '/login'` but that route doesn't exist
- [ ] `api.js` reads token from `localStorage('renderly_token')` but no code sets it on login yet
- [ ] Test email purge after 30 days (cron job) — not implemented

---

## Template for future entries

```
## YYYY-MM-DD — <short description>

**Type:** Bug fix | Feature | Refactor | Config | Docs  
**Author:** <name>

### What changed
- ...

### Why
- ...

### Files modified
- `path/to/file.js` — description of change

### Bugs fixed
- Issue: ...
  Fix: ...

### Known issues introduced
- ...
```

---

*This log is maintained manually. Update it every session.*
