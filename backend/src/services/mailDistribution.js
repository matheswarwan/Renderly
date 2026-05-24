const nodemailer = require('nodemailer')

// ── Test accounts (add more as you scale) ────────────────────────────────────
//
// Set active: true once you've created the mailbox and configured the bot
// for that client. The bot only screenshots clients that are active here.

const TEST_ACCOUNTS = [
  {
    name: 'Gmail',
    address: process.env.TEST_GMAIL_ADDRESS,
    active: true,
  },
  {
    name: 'Outlook',
    address: process.env.TEST_OUTLOOK_ADDRESS,
    active: false, // Enable when Outlook bot is set up
  },
  {
    name: 'Yahoo',
    address: process.env.TEST_YAHOO_ADDRESS,
    active: false, // Enable when Yahoo bot is set up
  },
  {
    name: 'iCloud',
    address: process.env.TEST_ICLOUD_ADDRESS,
    active: false, // Enable when iCloud bot is set up
  },
]

// ── SMTP transporter ─────────────────────────────────────────────────────────

let transporter = null

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_PORT === '465',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    })
  }
  return transporter
}

// ── distributeEmail ───────────────────────────────────────────────────────────
/**
 * Forwards an incoming test email to all active test mailboxes simultaneously.
 *
 * @param {Object} incomingEmail - Parsed email data
 * @param {string} incomingEmail.from    - Sender address
 * @param {string} incomingEmail.subject - Subject line
 * @param {string} incomingEmail.html    - HTML body
 * @param {string} incomingEmail.text    - Plain text body
 * @param {Array}  incomingEmail.attachments - Attachments array
 * @param {string} testId - The test ID (used for tracking headers)
 * @returns {Promise<Array>} Results array with per-account success/failure
 */
async function distributeEmail(incomingEmail, testId) {
  const activeAccounts = TEST_ACCOUNTS.filter(
    (a) => a.active && a.address && a.address.trim()
  )

  if (activeAccounts.length === 0) {
    console.warn('[mailDistribution] No active test accounts configured')
    return []
  }

  const smtp = getTransporter()

  const messages = activeAccounts.map((account) => ({
    from: incomingEmail.from || `noreply@renderly.io`,
    to: account.address,
    subject: incomingEmail.subject,
    html: incomingEmail.html,
    text: incomingEmail.text,
    attachments: incomingEmail.attachments || [],
    headers: {
      'X-Renderly-TestId': testId,
      'X-Renderly-Client': account.name,
      'X-Renderly-Forwarded': '1',
    },
  }))

  const results = await Promise.allSettled(
    messages.map((msg) => smtp.sendMail(msg))
  )

  return results.map((result, i) => {
    const account = activeAccounts[i]
    if (result.status === 'fulfilled') {
      console.log(`[mailDistribution] ✓ Sent to ${account.name} (${account.address})`)
      return { account: account.name, success: true }
    } else {
      console.error(
        `[mailDistribution] ✗ Failed to send to ${account.name}:`,
        result.reason?.message
      )
      return { account: account.name, success: false, error: result.reason?.message }
    }
  })
}

module.exports = { distributeEmail, TEST_ACCOUNTS }
