# Renderly — Production Deployment Guide

---

## Recommended Infrastructure

### Server Recommendation: **Railway + Fly.io hybrid**

| Component | Service | Why |
|---|---|---|
| Backend (Express) | [Railway](https://railway.app) | Zero-config Node.js, built-in Postgres, free tier, auto-deploys from GitHub |
| Database (PostgreSQL) | Railway (built-in) | Managed, automatic backups, same network as backend |
| Redis | Railway (built-in) | One-click add-on |
| Frontend (React) | [Vercel](https://vercel.com) | Free, CDN-backed, instant deploys from GitHub |
| Bot (Playwright) | Your Mac / a Linux VPS | Must run Chrome — needs a real machine, not serverless |
| S3 Screenshots | AWS S3 | Already set up |
| Inbound Email | [Mailgun](https://mailgun.com) or [SendGrid Inbound Parse](https://sendgrid.com) | Handles `@renderly.io` MX routing, free tiers available |

**Why not EC2/VPS for everything?**
The bot needs to run Chrome (Playwright). This works fine on a VPS (Ubuntu) but requires more setup. Railway/Vercel is simpler and cheaper for the backend + frontend.

**Alternative (all-in-one VPS):** DigitalOcean Droplet ($6/mo, 1GB RAM) or Hetzner CX11 (€4/mo) — run everything including the bot on one Ubuntu server. Simplest for solo projects.

---

## Architecture Overview (Production)

```
Browser → Vercel (frontend)
             ↓ /api proxy
         Railway (backend:3001)
             ↓                    ↓
         Railway Postgres      Railway Redis
             ↓
         Mailgun webhook (inbound email)
             ↓
         Your Mac / VPS (bot)
             ↓
         AWS S3 (screenshots)
```

---

## Option A — Railway + Vercel (Recommended)

### Step 1: Domain Setup

1. Buy `renderly.io` (or your domain) from Namecheap / Cloudflare (~$10/yr)
2. Point nameservers to Cloudflare (free DNS management)

### Step 2: Inbound Email via Mailgun

1. Sign up at [mailgun.com](https://mailgun.com) — free tier: 1000 emails/month
2. Add your domain in Mailgun → Domains → Add Domain → `mg.renderly.io`
3. Add Mailgun's DNS records in Cloudflare (MX, TXT, CNAME)
4. Set up an **Inbound Route** in Mailgun:
   - Match: `.*@renderly.io`
   - Forward to webhook: `https://your-backend.railway.app/api/webhooks/mailgun`
5. Add a Mailgun webhook handler in the backend (see below)

### Step 3: Deploy Backend to Railway

```bash
# Install Railway CLI
npm install -g @railway/cli
railway login

# From the backend directory
cd backend
railway init
railway add postgresql
railway add redis
railway up
```

Set environment variables in Railway dashboard:
```
NODE_ENV=production
PORT=3001
FRONTEND_URL=https://your-app.vercel.app
DATABASE_URL=(auto-set by Railway Postgres plugin)
REDIS_URL=(auto-set by Railway Redis plugin)
JWT_SECRET=<generate: openssl rand -hex 32>
RENDERLY_SECRET=<generate: openssl rand -hex 32>
RENDERLY_BOT_SECRET=<generate: openssl rand -hex 32>
SMTP_HOST=smtp.mailgun.org
SMTP_PORT=587
SMTP_USER=postmaster@mg.renderly.io
SMTP_PASS=<from Mailgun dashboard>
TEST_GMAIL_ADDRESS=renderly.test01@gmail.com
AWS_ACCESS_KEY_ID=<your key>
AWS_SECRET_ACCESS_KEY=<your secret>
AWS_REGION=us-east-2
S3_BUCKET_NAME=renderly-screenshots
MAILGUN_SIGNING_KEY=<from Mailgun dashboard>
```

Run the DB schema after first deploy:
```bash
railway run psql $DATABASE_URL < src/db/schema.sql
```

### Step 4: Deploy Frontend to Vercel

```bash
npm install -g vercel
cd frontend
vercel
```

Set environment variables in Vercel dashboard:
```
VITE_API_URL=https://your-backend.railway.app
VITE_WS_URL=https://your-backend.railway.app
```

Update `vite.config.js` — remove the proxy block (not needed in production, frontend calls backend directly with the env var set).

### Step 5: Add Mailgun Webhook to Backend

Add this route to `backend/src/routes/webhooks.js`:

```js
// POST /api/webhooks/mailgun
router.post('/mailgun', express.urlencoded({ extended: true }), async (req, res) => {
  // Verify Mailgun signature
  const crypto = require('crypto')
  const { timestamp, token, signature } = req.body
  const value = timestamp + token
  const hash = crypto.createHmac('sha256', process.env.MAILGUN_SIGNING_KEY).update(value).digest('hex')
  if (hash !== signature) return res.status(401).send('Invalid signature')

  const recipient = req.body.recipient
  const from = req.body.from
  const subject = req.body.subject
  const html = req.body['body-html'] || ''
  const text = req.body['body-plain'] || ''

  // Forward to email-received
  const fetch = (...args) => import('node-fetch').then(({ default: f }) => f(...args))
  await fetch(`http://localhost:${process.env.PORT}/api/tests/email-received`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-renderly-secret': process.env.RENDERLY_SECRET },
    body: JSON.stringify({ recipient, from, subject, html, text }),
  })

  res.status(200).send('OK')
})
```

### Step 6: Run the Bot on Your Mac (or VPS)

Update `bot/.env`:
```
BACKEND_WEBHOOK_URL=https://your-backend.railway.app
RENDERLY_BOT_SECRET=<same as Railway env>
PLAYWRIGHT_HEADLESS=true
```

Run the bot as a persistent background process:
```bash
cd bot
npm install -g pm2
pm2 start ecosystem.config.js
pm2 save
pm2 startup  # auto-start on reboot
```

---

## Option B — Single VPS (DigitalOcean / Hetzner)

Best if you want everything in one place and don't mind a bit more setup.

### Recommended: Hetzner CX21 (€6/mo, 4GB RAM, 2 vCPU)
4GB RAM is the minimum for running Chrome headlessly.

### Server Setup

```bash
# 1. Create Ubuntu 22.04 server on Hetzner/DigitalOcean

# 2. SSH in
ssh root@your-server-ip

# 3. Install dependencies
apt update && apt upgrade -y
apt install -y curl git nginx certbot python3-certbot-nginx

# 4. Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs

# 5. Install PostgreSQL
apt install -y postgresql postgresql-contrib
sudo -u postgres createuser renderly
sudo -u postgres createdb renderly -O renderly
sudo -u postgres psql -c "ALTER USER renderly PASSWORD 'your-db-password';"

# 6. Install Redis
apt install -y redis-server
systemctl enable redis-server

# 7. Install Chrome (for Playwright bot)
wget https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
apt install -y ./google-chrome-stable_current_amd64.deb

# 8. Install PM2
npm install -g pm2

# 9. Clone your repo
git clone https://github.com/your-org/renderly.git /opt/renderly
cd /opt/renderly

# 10. Install dependencies
cd backend && npm install
cd ../frontend && npm install && npm run build
cd ../bot && npm install
```

### Nginx Config

```nginx
# /etc/nginx/sites-available/renderly
server {
    server_name renderly.io www.renderly.io;

    # Frontend (built static files)
    root /opt/renderly/frontend/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Backend API
    location /api/ {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # WebSocket
    location /socket.io/ {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

```bash
ln -s /etc/nginx/sites-available/renderly /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx

# SSL
certbot --nginx -d renderly.io -d www.renderly.io
```

### PM2 Process Config

Create `/opt/renderly/ecosystem.config.js`:
```js
module.exports = {
  apps: [
    {
      name: 'renderly-backend',
      cwd: '/opt/renderly/backend',
      script: 'src/index.js',
      env: { NODE_ENV: 'production' },
    },
    {
      name: 'renderly-bot',
      cwd: '/opt/renderly/bot',
      script: 'src/imapPoller.js',
      env: { NODE_ENV: 'production', PLAYWRIGHT_HEADLESS: 'true' },
    },
  ],
}
```

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

---

## Phase 2: Physical Device Screenshots (iOS / Android)

### How it works

```
Bot (Mac/Linux) → Appium Server → USB → Physical Device → Gmail App → Screenshot
```

Appium is a mobile automation framework that controls real devices via USB, the same way Playwright controls Chrome.

### iOS Setup (requires a Mac)

```bash
# 1. Install Xcode from App Store (required)
# 2. Install Appium
npm install -g appium
appium driver install xcuitest

# 3. Install WebDriverAgent on the device (via Xcode)
# Open Xcode → Open Developer Tool → Instruments
# Or: appium driver run xcuitest build-wda

# 4. Connect iPhone via USB
# Trust the computer when prompted on the phone
```

### Android Setup (Mac or Linux)

```bash
# 1. Install Android Studio or just ADB
brew install android-platform-tools  # macOS
# or: apt install android-tools-adb  # Linux

# 2. Install Appium Android driver
appium driver install uiautomator2

# 3. Enable developer mode on Android device
# Settings → About Phone → tap Build Number 7 times
# Settings → Developer Options → enable USB Debugging

# 4. Connect device via USB
adb devices  # should list your device
```

### Bot Integration (Phase 2)

Add to `bot/src/screenshotter.js` alongside Playwright:

```js
const { remote } = require('webdriverio')  // npm install webdriverio

async function takeIOSScreenshot(testId, parsedEmail) {
  const driver = await remote({
    hostname: 'localhost',
    port: 4723,  // Appium server
    capabilities: {
      platformName: 'iOS',
      'appium:deviceName': 'iPhone',  // your device name
      'appium:bundleId': 'com.google.Gmail',
      'appium:automationName': 'XCUITest',
    },
  })

  // Open Gmail, find email, screenshot
  // (Gmail deep link or search by subject)
  const screenshot = await driver.takeScreenshot()  // base64 PNG
  await driver.deleteSession()
  return screenshot
}
```

### Appium Notes

- iOS requires a **Mac** — XCUITest only runs on macOS with Xcode
- Android works on Mac or Linux
- One physical device per client (can't run two Gmail apps simultaneously on one phone)
- Device must stay connected via USB or use wireless ADB (Android) / network (iOS)
- Gmail app must already be logged in on the device

---

## DNS Records Summary (Cloudflare)

| Type | Name | Value | Purpose |
|---|---|---|---|
| A | `@` | `your-server-ip` | Main site |
| A | `www` | `your-server-ip` | www redirect |
| MX | `@` | `mxa.mailgun.org` (priority 10) | Inbound email |
| MX | `@` | `mxb.mailgun.org` (priority 10) | Inbound email fallback |
| TXT | `@` | `v=spf1 include:mailgun.org ~all` | SPF |
| TXT | `mg._domainkey` | (from Mailgun dashboard) | DKIM |
| CNAME | `mg` | `mailgun.org` | Mailgun tracking |

---

## Checklist Before Going Live

- [ ] Domain purchased and DNS configured
- [ ] SSL certificate issued (Certbot auto-renews)
- [ ] Mailgun domain verified (check MX records)
- [ ] `JWT_SECRET`, `RENDERLY_SECRET`, `RENDERLY_BOT_SECRET` are long random strings (not dev values)
- [ ] DB schema applied on production database
- [ ] Bot Gmail session set up on production machine (`node setup-login.js`)
- [ ] PM2 processes running and set to auto-start
- [ ] S3 bucket policy allows bot IAM user to PutObject/GetObject
- [ ] Test end-to-end: send email → screenshot appears in dashboard

---

*Last updated: 2026-05-24*
