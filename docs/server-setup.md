# Server Setup Guide

---

## 1. AWS S3 (Screenshot Storage)

### Create the S3 Bucket

1. Sign in to [AWS Console](https://console.aws.amazon.com) → go to **S3**
2. Click **Create bucket**
3. Set:
   - **Bucket name:** `renderly-screenshots` (must match `S3_BUCKET_NAME` in `.env`)
   - **Region:** `us-east-1` (or your preferred region — must match `AWS_REGION` in `.env`)
   - **Block all public access:** leave ON (screenshots are served via presigned URLs)
4. Leave all other defaults and click **Create bucket**

### Create an IAM User

1. Go to **IAM → Users → Create user**
2. **Username:** `renderly-s3-user`
3. Select **"Attach policies directly"** → click **Create policy**
4. Switch to the **JSON** tab and paste:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject"
      ],
      "Resource": "arn:aws:s3:::renderly-screenshots/*"
    }
  ]
}
```

5. Name the policy `renderly-s3-policy` → **Create policy**
6. Back on the user creation screen, attach `renderly-s3-policy` → **Create user**

### Generate Access Keys

1. Open the newly created user → **Security credentials** tab
2. Click **Create access key** → select **"Application running outside AWS"**
3. Copy the **Access key ID** and **Secret access key**

### Where to put the values

In the root `.env`:

```env
AWS_ACCESS_KEY_ID=<access key id>
AWS_SECRET_ACCESS_KEY=<secret access key>
AWS_REGION=us-east-1
S3_BUCKET_NAME=renderly-screenshots
```

Also add the same three `AWS_*` vars to `bot/.env` (the bot uploads screenshots directly to S3).

---

## 2. SMTP (Outbound Mail to Test Accounts)

The backend uses SMTP to forward incoming emails to the test mailboxes (Gmail, Outlook, etc.). Any transactional mail provider works.

### Option A — Gmail SMTP (simplest for testing)

Use an existing Google account with an App Password:

1. Go to [myaccount.google.com/security](https://myaccount.google.com/security)
2. Enable **2-Step Verification** if not already on
3. Search for **"App passwords"** → create one, name it `renderly-smtp`
4. Copy the 16-character password

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=youraddress@gmail.com
SMTP_PASS=xxxx xxxx xxxx xxxx
```

### Option B — Mailgun (recommended for production)

1. Sign up at [mailgun.com](https://www.mailgun.com) (free tier: 1,000 emails/month)
2. Add and verify your domain (e.g. `mg.renderly.io`) under **Sending → Domains**
3. Go to **Sending → Domain settings → SMTP credentials**
4. Copy the `postmaster@mg.yourdomain.com` username and generated password

```env
SMTP_HOST=smtp.mailgun.org
SMTP_PORT=587
SMTP_USER=postmaster@mg.renderly.io
SMTP_PASS=<mailgun smtp password>
```

### Option C — SendGrid

1. Sign up at [sendgrid.com](https://sendgrid.com) (free tier: 100 emails/day)
2. Go to **Settings → API Keys → Create API Key** (Full Access)
3. Copy the key

```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=<sendgrid api key>
```

### Where to put the values

All SMTP vars go in the root `.env`. They are read by `backend/src/services/mailDistribution.js`.

---

## 3. Gmail Test Account

The bot polls this inbox via IMAP, then opens it in a real Chrome session to take a screenshot.

### Create the account

1. Create a new Google account — e.g. `test-gmail-001@gmail.com`
   - Use a dedicated account, not a personal one
2. Log into it and go to **Settings (gear icon) → See all settings → Forwarding and POP/IMAP**
3. Under **IMAP access**, select **Enable IMAP** → Save

### Generate an App Password

1. Go to [myaccount.google.com/security](https://myaccount.google.com/security)
2. Enable **2-Step Verification** if not already on
3. Search **"App passwords"** → create one, name it `renderly-imap`
4. Copy the 16-character password

### Where to put the values

In `bot/.env`:

```env
TEST_GMAIL_ADDRESS=test-gmail-001@gmail.com
TEST_GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx
IMAP_HOST=imap.gmail.com
IMAP_PORT=993
```

In the root `.env`:

```env
TEST_GMAIL_ADDRESS=test-gmail-001@gmail.com
```

### First-time browser login (required)

The bot uses Playwright to open the Gmail web UI and take screenshots. Chrome needs to be logged into the test account once in headed mode:

```bash
cd bot
PLAYWRIGHT_HEADLESS=false node src/imapPoller.js
```

A Chrome window will open. Log into `test-gmail-001@gmail.com` and close it. After that, restart the bot in headless mode:

```bash
PLAYWRIGHT_HEADLESS=true node src/imapPoller.js
```

The session is persisted in `bot/chrome-data/` and reused on every subsequent run.
