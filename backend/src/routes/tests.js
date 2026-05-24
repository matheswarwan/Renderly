const express = require('express')
const router = express.Router()
const { v4: uuidv4 } = require('uuid')
const { authMiddleware } = require('./auth')
const { distributeEmail } = require('../services/mailDistribution')
const { checkLinks } = require('../services/linkValidator')
const { checkAccessibility } = require('../services/accessibilityChecker')
const { scoreSpam } = require('../services/spamScorer')
const { addRenderJob } = require('../queue/renderQueue')
const db = require('../db/queries')

function newTestId() {
  return uuidv4().replace(/-/g, '').slice(0, 16)
}

function buildTestAddress(testId) {
  const base = process.env.TEST_GMAIL_ADDRESS || 'renderly.test01@gmail.com'
  const [local, domain] = base.split('@')
  return `${local}+${testId}@${domain}`
}

async function runAnalysis(testId, { subject, html, from }) {
  const [linkResults, accessibilityResults, spamResults] = await Promise.all([
    checkLinks(html || '').catch((e) => {
      console.error('[analysis] linkValidator error:', e.message)
      return []
    }),
    checkAccessibility(html || '').catch((e) => {
      console.error('[analysis] accessibilityChecker error:', e.message)
      return { score: 0, checks: [] }
    }),
    scoreSpam({ subject: subject || '', html: html || '', from: from || '' }),
  ])
  await db.updateTestResults(testId, { linkResults, accessibilityResults, spamResults })
}

// ── GET /api/tests ────────────────────────────────────────────────────────────

router.get('/', authMiddleware, async (req, res) => {
  try {
    const tests = await db.getTestsByUser(req.user.id)
    res.json(tests)
  } catch (err) {
    console.error('[tests/list]', err.message)
    res.status(500).json({ error: 'Failed to fetch tests' })
  }
})

// ── GET /api/tests/:testId ────────────────────────────────────────────────────
// Publicly readable — anyone with the testId URL can view the results

router.get('/:testId', async (req, res) => {
  try {
    const test = await db.getTest(req.params.testId)
    if (!test) return res.status(404).json({ error: 'Test not found' })
    res.json(test)
  } catch (err) {
    console.error('[tests/get]', err.message)
    res.status(500).json({ error: 'Failed to fetch test' })
  }
})

// ── POST /api/tests/reserve ───────────────────────────────────────────────────
// Creates a pending test record and returns the +alias address to send to.
// Called by the frontend "Send via email" tab.

router.post('/reserve', authMiddleware, async (req, res) => {
  try {
    const testId = newTestId()
    await db.createTest({
      id: testId,
      userId: req.user.id,
      subject: '',
      fromAddress: '',
      html: '',
    })

    const testAddress = buildTestAddress(testId)
    res.json({ testId, testAddress })
  } catch (err) {
    console.error('[tests/reserve]', err.message)
    res.status(500).json({ error: 'Failed to reserve test' })
  }
})

// ── POST /api/tests/:testId/fulfill ──────────────────────────────────────────
// Called by the bot after it receives the email via IMAP.
// Updates the pending test record with email content and runs analysis.

router.post('/:testId/fulfill', async (req, res) => {
  const secret = req.headers['x-renderly-bot-secret']
  if (!secret || secret !== process.env.RENDERLY_BOT_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' })
  }

  const { testId } = req.params
  const { from, subject, html } = req.body

  try {
    await db.fulfillTest(testId, { subject: subject || '(no subject)', fromAddress: from || '', html: html || '' })
    await db.updateTestStatus(testId, 'processing')
    await runAnalysis(testId, { subject, html, from })
    req.io.to(testId).emit('test:updated', { testId, status: 'processing', subject, fromAddress: from })
    res.json({ success: true })
  } catch (err) {
    console.error('[tests/fulfill]', err.message)
    res.status(500).json({ error: 'Failed to fulfill test' })
  }
})

// ── POST /api/tests/email-received ────────────────────────────────────────────
// Called by the frontend "Paste HTML" tab (with x-renderly-secret).
// Creates a new test, runs analysis, and distributes the email to the bot inbox.

router.post('/email-received', async (req, res) => {
  const secret = req.headers['x-renderly-secret']
  if (!secret || secret !== process.env.RENDERLY_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' })
  }

  const { from, subject, html, text, attachments, userId } = req.body

  if (!userId) {
    return res.status(400).json({ error: 'Missing userId' })
  }

  const testId = newTestId()

  try {
    await db.createTest({
      id: testId,
      userId,
      subject: subject || '(no subject)',
      fromAddress: from || '',
      html: html || '',
    })

    await runAnalysis(testId, { subject, html, from })

    await addRenderJob(testId, { from, subject, html, text }).catch((e) =>
      console.warn('[tests/email-received] renderQueue error:', e.message)
    )

    await distributeEmail({ from, subject, html, text, attachments }, testId).catch((e) =>
      console.error('[tests/email-received] distributeEmail error:', e.message)
    )

    req.io.emit('test:created', { testId, status: 'processing' })
    res.json({ testId, status: 'processing' })
  } catch (err) {
    console.error('[tests/email-received]', err.message, err.stack)
    res.status(500).json({ error: 'Failed to process test email' })
  }
})

// ── POST /api/tests/:testId/screenshot ───────────────────────────────────────
// Called by the bot after it captures a screenshot.

router.post('/:testId/screenshot', async (req, res) => {
  const secret = req.headers['x-renderly-bot-secret']
  if (!secret || secret !== process.env.RENDERLY_BOT_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' })
  }

  const { testId } = req.params
  const { client, screenshotUrl, status, error: errorMessage } = req.body

  if (!client || !status) {
    return res.status(400).json({ error: 'Missing client or status' })
  }

  try {
    await db.addScreenshot(testId, { client, screenshotUrl, status, errorMessage })
    req.io.to(testId).emit('screenshotReady', { client, screenshotUrl, status })

    const screenshots = await db.getScreenshots(testId)
    const allDone = screenshots.every((s) => s.status === 'success' || s.status === 'error')
    if (allDone && screenshots.length > 0) {
      await db.updateTestStatus(testId, 'complete')
      req.io.to(testId).emit('test:complete', { testId })
    }

    res.json({ success: true })
  } catch (err) {
    console.error('[tests/screenshot]', err.message)
    res.status(500).json({ error: 'Failed to save screenshot' })
  }
})

module.exports = router
