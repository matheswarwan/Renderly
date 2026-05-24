'use strict'

require('dotenv').config({ path: require('path').join(__dirname, '../.env') })

const path = require('path')
const { chromium } = require('playwright')
const { uploadScreenshot } = require('./uploader')
const { notifyBackend } = require('./notifier')
const EMAIL_CLIENTS = require('../config/clients')

const BROWSER_DATA_DIR = path.join(__dirname, '../browser-data')
const HEADLESS = process.env.PLAYWRIGHT_HEADLESS !== 'false'

function log(msg) {
  console.log(`[${new Date().toISOString()}] [screenshotter] ${msg}`)
}
function logErr(msg, err) {
  console.error(`[${new Date().toISOString()}] [screenshotter] ${msg}`, err?.message || err || '')
}

/**
 * Takes screenshots of a test email across all active email clients.
 *
 * The browser contexts are persistent (keep login sessions between runs).
 * Each client has its own context stored under ./browser-data/{clientName}.
 *
 * First-time setup:
 *   For each client, run: PLAYWRIGHT_HEADLESS=false node src/screenshotter.js
 *   and log into the email client manually. The session is then saved.
 *
 * @param {string} testId      - The test ID
 * @param {Object} parsedEmail - Parsed email from mailparser
 */
async function takeScreenshot(testId, parsedEmail) {
  const activeClients = EMAIL_CLIENTS.filter((c) => c.active)

  if (activeClients.length === 0) {
    log('No active clients configured — nothing to screenshot')
    return []
  }

  const results = []

  for (const client of activeClients) {
    log(`Processing client: ${client.name}`)
    let browser = null

    try {
      const dataDir = path.join(
        BROWSER_DATA_DIR,
        client.browserDataSuffix || client.name.replace(/\s+/g, '-')
      )

      // Launch persistent context (preserves login session across restarts)
      browser = await chromium.launchPersistentContext(dataDir, {
        headless: HEADLESS,
        channel: 'chrome',
        viewport: client.viewport,
        userAgent: client.userAgent,
        colorScheme: client.colorScheme || 'light',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-blink-features=AutomationControlled',
          '--exclude-switches=enable-automation',
          '--disable-infobars',
          ...(client.extraArgs || []),
        ],
        ignoreDefaultArgs: ['--enable-automation'],
      })

      const page = await browser.newPage()

      // Suppress webdriver flag so Gmail doesn't flag as automation
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'webdriver', { get: () => undefined })
      })

      // Navigate to the email client
      log(`Navigating to ${client.url}`)
      await page.goto(client.url, { waitUntil: 'domcontentloaded', timeout: 30000 })

      // Wait for inbox to be ready
      await page.waitForSelector(client.inboxReadySelector, { timeout: 20000 })
      log(`Inbox ready for ${client.name}`)

      // Small delay to let any lazy-loading settle
      await page.waitForTimeout(2000)

      // Reload to ensure latest emails are visible
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.waitForSelector(client.inboxReadySelector, { timeout: 15000 })

      // Find the email in the inbox using Playwright locators (resilient to DOM re-renders)
      const emailSubject = parsedEmail.subject || ''
      const subjectSnippet = emailSubject.slice(0, 30)

      // Wait for at least one email row to exist
      await page.waitForSelector(client.emailRowSelector, { timeout: 10000 })

      // Try to click by subject text match first
      let clicked = false
      if (subjectSnippet || testId) {
        const rows = page.locator(client.emailRowSelector)
        const count = await rows.count()
        for (let i = 0; i < count; i++) {
          const row = rows.nth(i)
          const subjectEl = row.locator(client.subjectInRowSelector)
          try {
            const text = await subjectEl.textContent({ timeout: 1000 })
            if (
              (subjectSnippet && text?.includes(subjectSnippet)) ||
              text?.includes(`Renderly:${testId}`)
            ) {
              await row.click()
              clicked = true
              break
            }
          } catch (_) {}
        }
      }

      // Fallback: click the most recent email (first row)
      if (!clicked) {
        log(`Could not find email by subject — clicking most recent email`)
        await page.locator(client.emailRowSelector).first().click()
      }
      log(`Opened email in ${client.name}`)

      // In Gmail thread view, the latest message may be collapsed — expand it
      // Collapsed messages show as div.kv; clicking them reveals the body
      try {
        const collapsed = page.locator('div.kv').last()
        if (await collapsed.isVisible({ timeout: 2000 })) {
          log('Collapsed message detected — expanding...')
          await collapsed.click()
          await page.waitForTimeout(1000)
        }
      } catch (_) {}

      // Wait for the email body to render — try each selector in the comma-separated list
      const bodySelectors = client.emailBodySelector.split(',').map((s) => s.trim())
      let matchedBodySelector = null
      for (const sel of bodySelectors) {
        try {
          await page.waitForSelector(sel, { timeout: 8000 })
          matchedBodySelector = sel
          break
        } catch (_) {}
      }
      if (!matchedBodySelector) {
        throw new Error(`Email body not found. Tried: ${client.emailBodySelector}`)
      }
      await page.waitForTimeout(1500) // let images / fonts finish loading

      // Take a full-page screenshot of the entire Gmail view
      const screenshotPath = `/tmp/renderly-${testId}-${client.name.replace(/\s+/g, '-')}-${Date.now()}.png`
      await page.screenshot({ path: screenshotPath, fullPage: true })

      log(`Screenshot saved: ${screenshotPath}`)

      // Upload to S3
      const screenshotUrl = await uploadScreenshot(screenshotPath, testId, client.name)

      results.push({ client: client.name, screenshotUrl, status: 'success' })

      // Close the page (not the entire context — keeps session alive)
      await page.close()
    } catch (err) {
      logErr(`Screenshot failed for ${client.name}:`, err)
      results.push({ client: client.name, screenshotUrl: null, status: 'error', error: err.message })

      // Notify backend of the failure immediately
      await notifyBackend(testId, [
        { client: client.name, screenshotUrl: null, status: 'error', error: err.message },
      ]).catch((e) => logErr('notifyBackend error:', e))
    } finally {
      // Close browser context (will reopen with session next time)
      if (browser) {
        try {
          await browser.close()
        } catch (_) {}
      }
    }
  }

  // Notify backend for successful screenshots
  const successes = results.filter((r) => r.status === 'success')
  if (successes.length > 0) {
    await notifyBackend(testId, successes).catch((e) =>
      logErr('notifyBackend error for successes:', e)
    )
  }

  log(`Done. ${results.filter((r) => r.status === 'success').length}/${results.length} clients succeeded.`)
  return results
}

module.exports = { takeScreenshot }
