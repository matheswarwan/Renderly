const express = require('express')
const router = express.Router()
const { simpleParser } = require('mailparser')
const { distributeEmail } = require('../services/mailDistribution')

// ── POST /api/webhooks/postfix ────────────────────────────────────────────────
//
// Receives raw RFC 2822 email piped from Postfix via postfix-pipe.js.
// The body is the raw email bytes (Content-Type: message/rfc822 or application/octet-stream).
// This handler parses the email and delegates to the tests route logic.

router.post('/postfix', async (req, res) => {
  // Validate shared secret
  const secret = req.headers['x-renderly-secret']
  if (!secret || secret !== process.env.RENDERLY_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' })
  }

  try {
    // req.body is a Buffer (raw middleware applied in index.js for this path)
    const rawEmail = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body)
    const parsed = await simpleParser(rawEmail)

    // Extract recipient address from the To field
    const toAddresses = parsed.to?.value || []
    const recipient = toAddresses.find((a) => /test-[a-f0-9]+@renderly\.io/.test(a.address))

    if (!recipient) {
      console.warn('[webhooks/postfix] No valid test address found in To:', toAddresses)
      // Accept the email anyway (Postfix expects 2xx or it will retry)
      return res.status(200).json({ message: 'Ignored — no test address found' })
    }

    // Extract test ID
    const match = recipient.address.match(/test-([a-f0-9]+)@renderly\.io/)
    const testId = match ? match[1] : null

    if (!testId) {
      return res.status(200).json({ message: 'Ignored — could not extract test ID' })
    }

    // Build a request to the tests/email-received endpoint internally
    // by forwarding to the same Express app
    const fetch = (...args) => import('node-fetch').then(({ default: f }) => f(...args))
    const backendUrl = `http://localhost:${process.env.PORT || 3001}/api/tests/email-received`

    const payload = {
      from: parsed.from?.text || '',
      subject: parsed.subject || '',
      html: parsed.html || parsed.textAsHtml || '',
      text: parsed.text || '',
      recipient: recipient.address,
      attachments: (parsed.attachments || []).map((a) => ({
        filename: a.filename,
        contentType: a.contentType,
        size: a.size,
      })),
    }

    const response = await fetch(backendUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Renderly-Secret': process.env.RENDERLY_SECRET,
      },
      body: JSON.stringify(payload),
    })

    const result = await response.json()
    console.log(`[webhooks/postfix] Processed email → testId: ${result.testId}`)

    res.status(200).json(result)
  } catch (err) {
    console.error('[webhooks/postfix]', err.message, err.stack)
    // Return 200 to prevent Postfix from bouncing the email
    res.status(200).json({ error: 'Processing error (logged)' })
  }
})

module.exports = router
