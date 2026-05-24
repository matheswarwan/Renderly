# Postfix Setup Guide for Renderly

This guide configures Postfix to pipe all emails arriving at `*@renderly.io` to the Renderly backend via `postfix-pipe.js`.

## Prerequisites

- Ubuntu 20.04+ server with a static IP
- Domain `renderly.io` pointing to this server's IP (MX record)
- Node.js 18+ installed

---

## Step 1 — Install Postfix

```bash
sudo apt update
sudo apt install -y postfix
# Choose "Internet Site" during the interactive setup
# Set mail name to: renderly.io
```

---

## Step 2 — Configure DNS

Add these DNS records at your domain registrar:

| Type | Name | Value | TTL |
|------|------|-------|-----|
| MX   | @    | mail.renderly.io | 300 |
| A    | mail | YOUR_SERVER_IP   | 300 |
| TXT  | @    | `v=spf1 mx ~all` | 300 |

---

## Step 3 — Configure `/etc/postfix/main.cf`

Add or update these lines:

```
myhostname = mail.renderly.io
mydomain = renderly.io
myorigin = $mydomain
inet_interfaces = all
mydestination = $myhostname, localhost.$mydomain, localhost
relay_domains = renderly.io
virtual_alias_domains = renderly.io
virtual_alias_maps = hash:/etc/postfix/virtual
transport_maps = hash:/etc/postfix/transport
```

---

## Step 4 — Configure the pipe transport in `/etc/postfix/master.cf`

Add this block at the end of the file:

```
# Renderly pipe transport
renderly unix  -       n       n       -       -       pipe
  flags=Rq user=renderly argv=/usr/bin/node /opt/renderly/backend/postfix-pipe.js
```

> Replace `/opt/renderly/backend/postfix-pipe.js` with the actual path to the script on your server.
> Replace `user=renderly` with the OS user that should run the script (create it if needed: `sudo adduser --system renderly`).

---

## Step 5 — Create `/etc/postfix/transport`

```
renderly.io    renderly:
```

Then run:
```bash
sudo postmap /etc/postfix/transport
```

---

## Step 6 — Create `/etc/postfix/virtual`

```
@renderly.io    renderly-catchall
```

Then run:
```bash
sudo postmap /etc/postfix/virtual
```

---

## Step 7 — Create the Renderly pipe config file

```bash
sudo mkdir -p /etc/renderly
sudo nano /etc/renderly/pipe.env
```

Contents:
```
BACKEND_URL=http://localhost:3001
RENDERLY_SECRET=your-shared-secret-here
LOG_FILE=/var/log/renderly-pipe.log
```

```bash
sudo chmod 640 /etc/renderly/pipe.env
sudo chown renderly:renderly /etc/renderly/pipe.env
```

---

## Step 8 — Reload Postfix

```bash
sudo postfix check    # verify config has no errors
sudo systemctl reload postfix
```

---

## Step 9 — Test the pipeline

```bash
# Send a test email (from the same server)
echo "Subject: Test from postfix" | sendmail -v test-abc123@renderly.io

# Watch the Renderly pipe log
tail -f /var/log/renderly-pipe.log

# Watch Postfix mail log
tail -f /var/log/mail.log
```

You should see:
1. Postfix accept the message
2. Postfix invoke the pipe transport
3. `postfix-pipe.js` log a POST to the backend
4. Backend log `[webhooks/postfix] Processed email → testId: abc123`

---

## Troubleshooting

**"Permission denied" running the pipe script**
- Make sure the `user=renderly` in master.cf matches an existing OS user
- Make sure that user can execute `node` and read the script file

**Postfix logs show "command not found"**
- Use the full path to node: `which node` → use that path in master.cf

**Backend not receiving the POST**
- Check `/var/log/renderly-pipe.log` for errors
- Make sure the backend is running: `curl http://localhost:3001/health`
- Verify `RENDERLY_SECRET` matches in both `/etc/renderly/pipe.env` and backend `.env`

**Emails going to spam**
- Set up DKIM signing with Postfix + OpenDKIM
- Ensure SPF record covers your server IP
- Add DMARC: `TXT _dmarc.renderly.io → v=DMARC1; p=none; rua=mailto:admin@renderly.io`
