'use strict'

require('dotenv').config({ path: require('path').join(__dirname, '../.env') })

const Imap = require('imap')
const fetch = require('node-fetch')
const { simpleParser } = require('mailparser')
const { takeScreenshot } = require('./screenshotter')

// ── Logging helper ────────────────────────────────────────────────────────────

function log(msg) {
  console.log(`[${new Date().toISOString()}] [imap] ${msg}`)
}
function logErr(msg, err) {
  console.error(`[${new Date().toISOString()}] [imap] ${msg}`, err?.message || err || '')
}

// ── IMAP connection factory ───────────────────────────────────────────────────

function createConnection() {
  return new Imap({
    user: process.env.TEST_GMAIL_ADDRESS,
    password: process.env.TEST_GMAIL_APP_PASSWORD,
    host: process.env.IMAP_HOST || 'imap.gmail.com',
    port: parseInt(process.env.IMAP_PORT || '993', 10),
    tls: true,
    tlsOptions: { rejectUnauthorized: false },
    keepalive: {
      interval: 30000,
      idleInterval: 60000,
      forceNoop: true,
    },
  })
}

// ── Exponential backoff ───────────────────────────────────────────────────────

let retryCount = 0

function getRetryDelay() {
  const delay = Math.min(5000 * Math.pow(2, retryCount), 30000) // cap at 30s
  retryCount++
  return delay
}

function resetRetry() {
  retryCount = 0
}

// ── Fulfill the reserved test record with email content ───────────────────────

async function fulfillTest(testId, parsed) {
  const backendUrl = process.env.BACKEND_WEBHOOK_URL || 'http://localhost:4000'
  const secret = process.env.RENDERLY_BOT_SECRET

  const res = await fetch(`${backendUrl}/api/tests/${testId}/fulfill`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Renderly-Bot-Secret': secret || '',
    },
    body: JSON.stringify({
      from: parsed.from?.text || '',
      subject: parsed.subject || '(no subject)',
      html: parsed.html || parsed.textAsHtml || '',
    }),
    timeout: 10000,
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 100)}`)
  }

  log(`Test ${testId} fulfilled with email content`)
}

// ── Extract test ID from parsed email ─────────────────────────────────────────

function extractTestId(parsed) {
  // Primary: extract from Gmail +alias in the To address (renderly.test01+{testId}@gmail.com)
  const toAddresses = parsed.to?.value || []
  for (const addr of toAddresses) {
    const match = (addr.address || '').match(/\+([a-f0-9]{16})@/)
    if (match) {
      log(`Extracted testId from +alias: ${match[1]}`)
      return match[1]
    }
  }

  // Fallback: custom header (set when we distributed the email)
  const headerVal = parsed.headers?.get('x-renderly-testid')
  if (headerVal) {
    log(`Found X-Renderly-TestId header: ${headerVal}`)
    return typeof headerVal === 'string' ? headerVal.trim() : String(headerVal).trim()
  }

  // Fallback: legacy renderly.io format
  for (const addr of toAddresses) {
    const match = (addr.address || '').match(/test-([a-f0-9]+)@renderly\.io/)
    if (match) {
      log(`Extracted testId from legacy To address: ${match[1]}`)
      return match[1]
    }
  }

  return null
}

// ── Process a single message ──────────────────────────────────────────────────

async function processMessage(imap, msg) {
  return new Promise((resolve) => {
    let emailData = ''

    msg.on('body', (stream) => {
      stream.on('data', (chunk) => {
        emailData += chunk.toString('utf8')
      })

      stream.once('end', async () => {
        try {
          const parsed = await simpleParser(emailData)

          log(`New email — From: ${parsed.from?.text || 'unknown'}`)
          log(`Subject: ${parsed.subject || '(no subject)'}`)

          const testId = extractTestId(parsed)

          if (!testId) {
            log('No testId found — ignoring email')
            return resolve()
          }

          // Fulfill the reserved test record with email content
          await fulfillTest(testId, parsed).catch((e) =>
            log(`fulfillTest failed (non-fatal): ${e.message}`)
          )

          log(`Taking screenshots for testId: ${testId}`)
          await takeScreenshot(testId, parsed)
          log(`Screenshots complete for testId: ${testId}`)
          resolve()
        } catch (err) {
          logErr('Error processing message:', err)
          resolve()
        }
      })
    })

    // Mark as read
    msg.once('attributes', (attrs) => {
      imap.addFlags(attrs.uid, ['\\Seen'], (err) => {
        if (err) logErr('Error marking email as read:', err)
      })
    })
  })
}

// ── Fetch and process unseen messages ────────────────────────────────────────

function fetchUnseen(imap) {
  imap.search(['UNSEEN'], async (err, results) => {
    if (err) {
      logErr('Search error:', err)
      return
    }
    if (!results || results.length === 0) {
      log('No unseen messages')
      return
    }

    log(`Found ${results.length} unseen message(s) — processing...`)

    const fetch = imap.fetch(results, {
      bodies: '',
      markSeen: false, // we mark seen manually after processing
    })

    const promises = []

    fetch.on('message', (msg) => {
      promises.push(processMessage(imap, msg))
    })

    fetch.once('error', (err) => {
      logErr('Fetch error:', err)
    })

    fetch.once('end', async () => {
      await Promise.all(promises)
      log(`Finished processing ${results.length} message(s)`)
    })
  })
}

// ── Main polling loop ─────────────────────────────────────────────────────────

function startPolling() {
  const imap = createConnection()

  imap.once('ready', () => {
    resetRetry()
    log('IMAP connected. Opening inbox...')

    imap.openBox('INBOX', false, (err, box) => {
      if (err) {
        logErr('Failed to open inbox:', err)
        imap.end()
        return
      }

      log(`Inbox opened. Messages: ${box.messages.total}`)

      // Process any unseen messages that arrived while we were offline
      fetchUnseen(imap)

      // Listen for new arriving messages in real-time (IMAP IDLE)
      imap.on('mail', (numNew) => {
        log(`${numNew} new message(s) arrived`)
        fetchUnseen(imap)
      })

      // Handle mailbox updates
      imap.on('update', () => {
        log('Mailbox updated — checking for unseen messages')
        fetchUnseen(imap)
      })
    })
  })

  imap.once('error', (err) => {
    logErr('IMAP connection error:', err)
    const delay = getRetryDelay()
    log(`Reconnecting in ${delay / 1000}s... (attempt ${retryCount})`)
    setTimeout(startPolling, delay)
  })

  imap.once('end', () => {
    log('IMAP connection ended')
    const delay = getRetryDelay()
    log(`Reconnecting in ${delay / 1000}s...`)
    setTimeout(startPolling, delay)
  })

  imap.connect()
}

// ── Startup ───────────────────────────────────────────────────────────────────

log('Renderly IMAP bot starting...')
log(`Connecting to ${process.env.IMAP_HOST || 'imap.gmail.com'} as ${process.env.TEST_GMAIL_ADDRESS}`)
log(`Webhook target: ${process.env.BACKEND_WEBHOOK_URL || 'http://localhost:4000'}`)

if (!process.env.TEST_GMAIL_ADDRESS || !process.env.TEST_GMAIL_APP_PASSWORD) {
  logErr('Missing required env vars: TEST_GMAIL_ADDRESS and TEST_GMAIL_APP_PASSWORD')
  process.exit(1)
}

startPolling()
