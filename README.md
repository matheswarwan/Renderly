# Renderly

**Real email rendering previews — without paying for Litmus.**

Renderly is an open-source email QA platform that tests how your HTML emails render across real email clients (Gmail, Outlook, Yahoo, Apple Mail, and more). Instead of CSS simulation, Renderly uses actual logged-in browsers driven by Playwright to take real screenshots — the same rendering engine your subscribers see.

Unlike Litmus ($99/month) or Email on Acid ($50/month), Renderly is self-hostable, costs under $30/month to run, and has no per-preview charges. One team was charged $5,000 in 15 days by a competing service. Renderly fixes that.

---

## Architecture

```
Your email client / ESP
        │
        │  Send to test-abc123@renderly.io
        ▼
┌─────────────────────┐
│   Postfix MTA       │  Catches *@renderly.io
│   (your server)     │  Pipes raw email to postfix-pipe.js
└────────┬────────────┘
         │ HTTP POST (raw RFC2822)
         ▼
┌─────────────────────┐
│   Backend API       │  Node.js + Express
│   (Railway/VPS)     │  Runs fast checks:
│                     │   • Link validation
│                     │   • Accessibility (axe-core)
│                     │   • Spam scoring
│                     │  Distributes email to test mailboxes via SMTP
└────────┬────────────┘
         │ SMTP forward (with X-Renderly-TestId header)
         ▼
┌─────────────────────┐
│  Test mailboxes     │
│  Gmail, Outlook,    │  Real inboxes you control
│  Yahoo, iCloud...   │
└────────┬────────────┘
         │ IMAP polling (every ~10s)
         ▼
┌─────────────────────┐
│   Playwright Bot    │  Runs on your always-on laptop
│   (your hardware)   │  Opens real Gmail/Outlook web UI
│                     │  Takes screenshot of email body
│                     │  Uploads to S3
└────────┬────────────┘
         │ Webhook (X-Renderly-Bot-Secret)
         ▼
┌─────────────────────┐
│   Backend API       │  Stores screenshot URL in PostgreSQL
│                     │  Emits screenshotReady via Socket.io
└────────┬────────────┘
         │ WebSocket
         ▼
┌─────────────────────┐
│   Dashboard         │  React + Tailwind
│   (Vercel)          │  Live updates, screenshot gallery,
│                     │  spam + accessibility + link reports
└─────────────────────┘
```

**Total latency:** ~30–60 seconds from send to screenshot.

---

## Prerequisites

- Node.js 18+
- Docker + Docker Compose (for local Postgres + Redis)
- An always-on laptop or machine for the Playwright bot
- An AWS account with an S3 bucket for screenshots
- A domain (e.g. `renderly.io`) for inbound mail routing

---

## Quick Start (Local Dev)

```bash
# 1. Clone and install
git clone https://github.com/your-org/renderly.git
cd renderly

# 2. Configure environment
cp .env.example .env
# Edit .env — fill in JWT_SECRET, RENDERLY_SECRET, RENDERLY_BOT_SECRET, AWS credentials

# 3. Start Postgres + Redis
docker-compose -f infra/docker-compose.yml up postgres redis -d

# 4. Install and start backend
cd backend && npm install
node src/index.js

# 5. Install and start frontend (new terminal)
cd frontend && npm install
npm run dev

# 6. Install bot (new terminal, on your test machine)
cd bot && npm install
npx playwright install chromium
cp .env.example .env
# Edit bot/.env with Gmail credentials and backend URL
PLAYWRIGHT_HEADLESS=false node src/imapPoller.js
# First run: browser will open — log into Gmail manually, then restart in headless mode
```

Open http://localhost:5173 — you'll see the dashboard with mock data.

---

## Setup Checklist

### Gmail Test Account
1. Create a new Gmail: `test-gmail-001@gmail.com`
2. Enable IMAP: Settings → See all settings → Forwarding and POP/IMAP → Enable IMAP
3. Create App Password: Google Account → Security → 2-Step Verification → App passwords
4. Add credentials to `bot/.env`
5. Run bot with `PLAYWRIGHT_HEADLESS=false` once to log Chrome into Gmail
6. Restart bot in headless mode

### Postfix (Inbound Mail)
See [infra/postfix-setup.md](infra/postfix-setup.md) for full instructions.

### AWS S3
1. Create a bucket: `renderly-screenshots`
2. Create an IAM user with `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` on the bucket
3. Add credentials to `.env`

### Deploy Backend (Railway)
```bash
npm install -g @railway/cli
railway login
cd backend
railway new
railway up
railway variables set NODE_ENV=production DATABASE_URL=... # (set all .env vars)
```

### Deploy Frontend (Vercel)
```bash
npm install -g vercel
cd frontend
vercel --prod
# Set env vars in Vercel dashboard: VITE_API_URL, VITE_WS_URL
```

---

## Adding More Email Clients

1. Create the test mailbox (e.g. `test-outlook-001@outlook.com`)
2. Log into that mailbox in Chrome on your test machine (headless=false first run)
3. In `bot/config/clients.js`, set `active: true` for the client
4. In `.env`, set the corresponding `TEST_OUTLOOK_ADDRESS` var
5. In `backend/src/services/mailDistribution.js`, the account will be enabled automatically

---

## Cost Comparison

| Service | Monthly Cost |
|---------|-------------|
| **Renderly (self-hosted)** | **~$10–30** |
| Litmus | $99 |
| Email on Acid | $50 |
| Mailgun Inspect | $333+ (charged $5k/15 days in one reported case) |

Renderly breakdown: Railway backend (~$5–10) + AWS S3 screenshots (~$1–5) + domain (~$1) = ~$7–16/month.

---

## Roadmap

**Phase 1 — MVP (current)**
- 1 laptop, Gmail web rendering
- Link validation, accessibility checks, spam scoring
- Single-user dashboard

**Phase 2 — Multi-client (3–6 months)**
- Outlook Web, Yahoo Mail, AOL Mail, iCloud Mail
- Outlook Desktop (Windows VM)
- Multi-user auth, shareable report URLs

**Phase 3 — Mobile + CI/CD (6–12 months)**
- Mobile viewport rendering
- Apple Mail native (macOS machine)
- GitHub Actions webhook integration
- API for programmatic access

**Phase 4 — SaaS features (12+ months)**
- "Bring your own mailbox" (OAuth)
- Inbox placement testing (Primary vs. Promotions)
- Historical comparison
- White-label offering

---

## Contributing

Pull requests welcome. Please open an issue first to discuss larger changes.

```bash
# Run backend tests
cd backend && npm test

# Run frontend lint
cd frontend && npm run lint
```

---

## License

MIT — see [LICENSE](LICENSE).

---

*Built as an open-source alternative to Litmus and Email on Acid.*
