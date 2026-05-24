'use strict'

require('dotenv').config({ path: require('path').join(__dirname, '../.env') })

const fetch = require('node-fetch')

const RETRY_ATTEMPTS = 3
const RETRY_DELAY_MS = 2000

function log(msg) {
  console.log(`[${new Date().toISOString()}] [notifier] ${msg}`)
}
function logErr(msg, err) {
  console.error(`[${new Date().toISOString()}] [notifier] ${msg}`, err?.message || err || '')
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Notifies the backend that a screenshot is ready (or failed) for a given client.
 *
 * @param {string} testId  - The test ID
 * @param {Array}  results - Array of { client, screenshotUrl, status, error }
 * @returns {Promise<void>}
 */
async function notifyBackend(testId, results) {
  const backendUrl = process.env.BACKEND_WEBHOOK_URL
  const secret = process.env.RENDERLY_BOT_SECRET

  if (!backendUrl) {
    logErr('BACKEND_WEBHOOK_URL is not set — cannot notify backend')
    return
  }

  for (const result of results) {
    const url = `${backendUrl}/api/tests/${testId}/screenshot`
    const body = JSON.stringify({
      client: result.client,
      screenshotUrl: result.screenshotUrl || null,
      status: result.status,
      error: result.error || null,
    })

    let lastErr = null

    for (let attempt = 1; attempt <= RETRY_ATTEMPTS; attempt++) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Renderly-Bot-Secret': secret || '',
          },
          body,
          timeout: 10000,
        })

        if (res.ok) {
          log(`Notified backend: ${result.client} → ${result.status} (attempt ${attempt})`)
          break
        } else {
          const text = await res.text().catch(() => '')
          lastErr = new Error(`HTTP ${res.status}: ${text.slice(0, 100)}`)
          logErr(`Attempt ${attempt} failed for ${result.client}:`, lastErr)
        }
      } catch (err) {
        lastErr = err
        logErr(`Attempt ${attempt} error for ${result.client}:`, err)
      }

      if (attempt < RETRY_ATTEMPTS) {
        log(`Retrying in ${RETRY_DELAY_MS / 1000}s...`)
        await sleep(RETRY_DELAY_MS)
      }
    }

    if (lastErr) {
      logErr(`All ${RETRY_ATTEMPTS} attempts failed for ${result.client}. Giving up.`, lastErr)
    }
  }
}

module.exports = { notifyBackend }
