# Renderly — Original Project Prompt

> This is the exact prompt used to generate the initial Renderly scaffold.
> Preserved here for reference and reproducibility.

---

# Renderly — Project Prompt & Architecture Document
> A Litmus / Email on Acid replacement built with real email client rendering

---

## 1. Project Overview

**Renderly** is an email QA platform that allows users to test how their HTML email templates render across real email clients (Gmail, Outlook, Yahoo, Apple Mail, etc.) — without paying for Litmus or Email on Acid.

### Core Problem Being Solved
- Litmus and Email on Acid are expensive ($50–$99/month with per-preview metering)
- Mailgun Inspect (built on Email on Acid) charged $5,000 in 15 days for a single team
- No good open-source, self-hostable alternative exists
- Teams need real rendering previews, not just simulated ones

### What Makes Renderly Different
- Uses **real email clients** (not CSS simulation) for accurate rendering
- Users send emails to a **distribution address** — no HTML upload required
- **Self-hostable** on your own hardware (even old laptops)
- Combines rendering previews + spam scoring + link validation + accessibility checks
- Built to be open-source, no license fees

---

## 2. Final Architecture Decision

### The Approach: Mail Distribution + Real Client Screenshots

**User workflow:**
1. User signs up and gets a unique test address: `test-abc123@renderly.io`
2. User sends their email template to that address (from any email client or ESP)
3. Behind the scenes, that address is a **distribution list** that forwards to all test mailboxes simultaneously
4. A Playwright bot on an always-on machine monitors each test mailbox
5. When email arrives, bot opens the actual email client and takes a screenshot
6. Screenshots are uploaded to cloud storage and returned to user's dashboard

### Why This Approach
- **Real rendering** — not CSS simulation (which is only ~60–70% accurate)
- **Zero user friction** — users just send an email, no file upload or HTML paste needed
- **Works with any ESP** — Mailchimp, HubSpot, Stripo, custom — they all send emails
- **No fake accounts** — you control and maintain the test mailboxes
- **Scales incrementally** — start with 1 laptop, 1 mailbox; add more over time

---

## 3. MVP Scope (Phase 1)

### Hardware
- **1 always-on laptop** (old laptop is fine, must have stable internet)
- Runs one email client (Gmail web, logged in permanently)
- Runs Playwright bot that monitors inbox and takes screenshots

### Software Components

#### Component 1: Mail Distribution Server
- Catches incoming emails sent to `test@renderly.io`
- Forwards copies to all test mailboxes (Gmail, Outlook, Yahoo, etc.)
- For MVP: forwards to just one Gmail test account on your laptop

#### Component 2: IMAP Polling Bot
- Runs continuously on your laptop
- Monitors the Gmail test inbox via IMAP every 10 seconds
- When new test email arrives, triggers the screenshot bot

#### Component 3: Playwright Screenshot Bot
- Runs on your laptop (headless or headed Chrome)
- Opens Gmail web (already logged in)
- Navigates to the inbox
- Finds the test email
- Takes a full-page screenshot
- Uploads screenshot to cloud storage (Cloudflare R2 or AWS S3)
- Notifies backend that screenshot is ready

#### Component 4: Backend API
- Runs on cloud (Railway, Render, or even same laptop)
- Receives test requests from user dashboard
- Triggers mail distribution
- Polls for screenshot completion
- Returns results to frontend

#### Component 5: Frontend Dashboard (React)
- User signs up / logs in
- Dashboard shows all past test runs
- Real-time status updates (pending → processing → complete)
- Screenshot gallery showing rendering per client
- Link validation results
- Accessibility score (WCAG 2.2)
- Spam score

---

## 4. Technical Stack

### Frontend
- **React** (deployed on Vercel — free tier)
- **Tailwind CSS** for styling
- **Socket.io** for real-time status updates
- **React Query** for data fetching

### Backend
- **Node.js + Express** (deployed on Railway or same laptop)
- **Bull + Redis** for job queue (parallel rendering jobs)
- **PostgreSQL** (Supabase — free tier for MVP)
- **nodemailer** for sending test emails
- **imap** + **mailparser** for reading test mailboxes

### Rendering
- **Playwright** (open-source, Microsoft, Apache 2.0 license — free)
- Runs on your always-on laptop
- Screenshots Gmail web, Outlook web, Yahoo Mail web

### Storage
- **Cloudflare R2** for screenshots ($0.015/GB — very cheap)
- OR **AWS S3** if preferred

### Email Infrastructure
- **Mailgun** or **SendGrid** for incoming mail handling (catch-all inbox)
- OR self-hosted **Postfix** on your laptop
- Distribution list configured to forward to all test mailboxes

---

## 5. Mail Distribution Architecture

```
User sends to: test-abc123@renderly.io
        ↓
Mail server catches it (Mailgun/SendGrid webhook or Postfix)
        ↓
Forwarded simultaneously to:
  ├── test-gmail-001@gmail.com       (on your laptop)
  ├── test-outlook-001@outlook.com   (future)
  ├── test-yahoo-001@yahoo.com       (future)
  ├── test-apple-001@icloud.com      (future)
  └── test-aol-001@aol.com           (future)
        ↓
Playwright bot on each machine:
  1. Detects new email via IMAP polling
  2. Opens email client web UI (already logged in)
  3. Takes screenshot
  4. Uploads to R2/S3
  5. Notifies backend via webhook
        ↓
Backend stores screenshot URL in PostgreSQL
        ↓
Frontend dashboard shows screenshot to user
```

---

## 6. Credential & Security Model

### Test Account Credentials (Your Accounts, Not Users')
- You create and own 10–15 email accounts across providers
- Credentials stored **locally on the test machine** (not in your cloud database)
- Gmail test account stays **permanently logged in** on the laptop browser
- Playwright navigates an already-logged-in browser — no credential injection at runtime

### User Accounts (OAuth, Not Passwords)
- Users sign up via email/password or Google OAuth
- Users never provide email credentials
- Users only interact via the web dashboard

### Security Checklist
- [ ] All test account passwords stored in encrypted local vault on test machine
- [ ] HTTPS on all API endpoints
- [ ] User data stored encrypted at rest in PostgreSQL
- [ ] Screenshots in private R2/S3 bucket (signed URLs for access)
- [ ] Rate limiting on API endpoints
- [ ] Test emails purged from test mailboxes after 24 hours

---

## 7. Rendering Accuracy & Limitations

### What This Approach Gets Right (vs. CSS Simulation)
- Real Gmail rendering — actual Gmail DOM, actual CSS stripping behavior
- Real Outlook web rendering — actual Microsoft rendering engine
- Real dark mode behavior per client
- Real image blocking behavior
- Real font fallback behavior

### Known Limitations
- **Outlook Desktop (Word rendering engine)** — not possible via web screenshot. Outlook Desktop uses Microsoft Word's HTML engine which cannot be replicated in a browser. Requires a Windows machine running Outlook Desktop app. (Phase 2)
- **Apple Mail native app** — requires macOS machine running Apple Mail. (Phase 2)
- **Mobile native clients** — requires actual devices or emulators. (Phase 3)
- **Latency** — 30–60 seconds from send to screenshot (email delivery + IMAP polling + screenshot + upload)

### Accuracy by Client (Phase 1 Web Clients)

| Client | Accuracy | Notes |
|--------|----------|-------|
| Gmail Web | ~95% | Real Gmail rendering |
| Outlook Web | ~95% | Real Outlook web rendering |
| Yahoo Mail | ~95% | Real Yahoo rendering |
| AOL Mail | ~90% | Real AOL rendering |
| iCloud Mail | ~90% | Real iCloud rendering |
| Outlook Desktop | ❌ | Phase 2 (requires Windows VM) |
| Apple Mail native | ❌ | Phase 2 (requires macOS machine) |
| Mobile Gmail | ~70% | Approximated via viewport simulation |
| Mobile Outlook | ~70% | Approximated via viewport simulation |

---

## 8. Core Features (v1)

### 1. Email Rendering Previews
- Send once, see how it renders in all connected clients
- Screenshot gallery with pass/warn/fail status
- Click any client for full-size preview
- Toggle light/dark mode view

### 2. Link Validation
- Scan all `<a href>` tags in the email
- HTTP HEAD request to each URL
- Report: status code, redirect count, broken links
- Flag missing alt text on linked images

### 3. Accessibility Checks (WCAG 2.2)
- Color contrast ratio ≥ 4.5:1 (AA)
- All images have alt attributes
- HTML lang attribute set
- Descriptive link text
- Minimum font size 14px
- Logical reading order
- Focus indicators visible
- ARIA roles on interactive elements
- Score: percentage of checks passed

### 4. Spam & Deliverability Score
- Subject line analysis (caps, spam words)
- Image-to-text ratio check
- Plain text version present
- SPF record valid
- DKIM signature present
- DMARC policy configured
- Link count reasonable
- Score: 1–10 (10 = excellent)

---

## 9. File & Folder Structure

```
renderly/
├── frontend/                         # React app
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx         # Main test results page
│   │   │   ├── NewTest.jsx           # Start new test
│   │   │   ├── TestDetail.jsx        # Individual test result
│   │   │   └── Settings.jsx          # Account settings
│   │   ├── components/
│   │   │   ├── RenderingGrid.jsx     # Screenshot gallery
│   │   │   ├── SpamScore.jsx         # Spam analysis panel
│   │   │   ├── LinkValidator.jsx     # Link check panel
│   │   │   ├── AccessibilityScore.jsx # WCAG panel
│   │   │   └── StatusBadge.jsx       # Pass/warn/fail badge
│   │   └── lib/
│   │       ├── api.js                # API client
│   │       └── socket.js             # WebSocket client
│   └── package.json
│
├── backend/                          # Node.js API
│   ├── src/
│   │   ├── routes/
│   │   │   ├── tests.js              # Test CRUD endpoints
│   │   │   ├── auth.js               # User auth endpoints
│   │   │   └── webhooks.js           # Mail server webhooks
│   │   ├── services/
│   │   │   ├── mailDistribution.js   # Forwards emails to test accounts
│   │   │   ├── linkValidator.js      # HTTP HEAD checks
│   │   │   ├── accessibilityChecker.js # WCAG checks (axe-core)
│   │   │   ├── spamScorer.js         # Spam analysis
│   │   │   └── storageService.js     # R2/S3 upload
│   │   ├── queue/
│   │   │   └── renderQueue.js        # Bull job queue for renders
│   │   └── db/
│   │       ├── schema.sql            # PostgreSQL schema
│   │       └── queries.js            # DB query functions
│   └── package.json
│
├── bot/                              # Runs on your always-on laptop
│   ├── src/
│   │   ├── imapPoller.js             # Monitors test mailbox via IMAP
│   │   ├── screenshotter.js          # Playwright screenshot logic
│   │   ├── uploader.js               # Uploads to R2/S3
│   │   └── notifier.js               # Webhooks back to backend
│   ├── config/
│   │   └── clients.js                # Email client configs (viewport, etc.)
│   └── package.json
│
├── infra/                            # Infrastructure config
│   ├── docker-compose.yml            # Local dev setup
│   ├── nginx.conf                    # Reverse proxy
│   └── postfix-setup.md              # Postfix configuration guide
│
└── README.md
```

---

## 10. Database Schema

```sql
-- Users
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  test_address TEXT UNIQUE NOT NULL, -- e.g. test-abc123@renderly.io
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tests (each email submission)
CREATE TABLE tests (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  subject TEXT,
  from_address TEXT,
  html TEXT,
  status TEXT DEFAULT 'processing',
  spam_score INTEGER,
  spam_results JSONB,
  link_results JSONB,
  accessibility_results JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- Screenshots (one per client per test)
CREATE TABLE screenshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id TEXT REFERENCES tests(id),
  client TEXT NOT NULL,
  screenshot_url TEXT,
  status TEXT DEFAULT 'pending',
  error_message TEXT,
  captured_at TIMESTAMPTZ
);
```

---

## 11. Cost Estimate (MVP)

| Service | Cost | Notes |
|---------|------|-------|
| Laptop (already owned) | $0 | Always-on, internet connected |
| AWS S3 storage | ~$1–5/month | Screenshots storage |
| Railway (backend) | $5–10/month | Hobby plan |
| Vercel (frontend) | $0 | Free tier |
| Supabase (DB) | $0 | Free tier for MVP |
| Domain (renderly.io) | ~$10/year | One-time |
| **Total** | **~$10–20/month** | vs. $50–99/month Litmus |

---

## 12. Open Questions / Decisions Made

- **Mail server:** Self-hosted Postfix (chosen over Mailgun)
- **Storage:** AWS S3 (chosen over Cloudflare R2)
- **Auth:** Email/password with JWT (open question: add Google OAuth in Phase 2?)
- **Pricing model:** Open-source, self-hostable (open question: freemium SaaS later?)
- **Screenshot bot mode:** Headless by default, headed for first-time login setup
- **Test email retention:** Not yet implemented — suggest 30 days (Phase 2)
- **Unique test addresses:** One per user (assigned at registration)

---

*Prompt used: May 2026*
*Generated by: Claude (Anthropic) via Cowork*
