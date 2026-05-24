# Bot Email Client Authentication

The Playwright bot uses persistent browser contexts to maintain login sessions across restarts.
Each email client profile needs to be logged in once manually, then the session is saved to disk.

---

## How it works

- Sessions are stored under `bot/browser-data/<profile-name>/`
- On each run, the bot launches Chrome using that saved session — no re-login needed
- If a session expires, re-run the setup script for that client

---

## Setup script

```bash
cd bot
node setup-login.js --profile <ProfileName>
```

This opens a headed Chrome window. Log in manually, then press **Enter** in the terminal to save the session and exit.

---

## Client profiles

### Gmail (standard) — active by default

```bash
node setup-login.js --profile Gmail
```

1. Log in to `renderly.test01@gmail.com` in the browser window
2. Complete any 2FA if prompted
3. Press Enter in the terminal once the inbox is visible
4. In `bot/config/clients.js`, confirm `active: true` for the `Gmail` entry

---

### Gmail Dark Mode

```bash
node setup-login.js --profile Gmail-Dark
```

1. Log in to the same Gmail account — the browser will launch with `--force-dark-mode`
2. In Gmail settings → Themes, select a dark theme if not already applied
3. Press Enter once inbox is visible
4. In `bot/config/clients.js`, set `active: true` for `Gmail Dark`

---

### Gmail Light Mode

```bash
node setup-login.js --profile Gmail-Light
```

1. Log in — browser launches without dark mode flags
2. In Gmail settings → Themes, select a light theme
3. Press Enter once inbox is visible
4. In `bot/config/clients.js`, set `active: true` for `Gmail Light`

---

### Gmail Mobile (viewport emulation)

```bash
node setup-login.js --profile Gmail-Mobile
```

1. Log in — browser launches at 390×844 with an iPhone user agent
2. Gmail may show a mobile-style layout
3. Press Enter once inbox is visible
4. In `bot/config/clients.js`, set `active: true` for `Gmail Mobile`

---

### Outlook Web

```bash
node setup-login.js --profile Outlook-Web
```

1. Log in to your Outlook test account at `https://outlook.live.com`
2. Press Enter once the inbox is visible
3. In `bot/config/clients.js`, set `active: true` for `Outlook Web`

---

### Yahoo Mail

```bash
node setup-login.js --profile Yahoo-Mail
```

1. Log in to your Yahoo Mail test account at `https://mail.yahoo.com`
2. Press Enter once the inbox is visible
3. In `bot/config/clients.js`, set `active: true` for `Yahoo Mail`

---

## Enabling a client

After logging in, open `bot/config/clients.js` and set `active: true` for that client:

```js
{
  name: 'Gmail Dark',
  active: true,   // ← change this
  ...
}
```

Then restart the bot:

```bash
sudo node src/imapPoller.js
```

---

## Session expiry

If a client starts failing with login/redirect errors:

1. Delete the browser data directory: `rm -rf bot/browser-data/<ProfileName>`
2. Re-run `node setup-login.js --profile <ProfileName>`
3. Log in again manually

---

## Notes

- Each profile needs its own Gmail (or provider) account, or at minimum its own browser session
- Running multiple active clients simultaneously is fine — they run sequentially per email
- On macOS, the bot must be run with `sudo` for Chrome to open correctly
- `PLAYWRIGHT_HEADLESS=true` in `bot/.env` keeps Chrome hidden during normal operation; set to `false` only for setup
