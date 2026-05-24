'use strict'

/**
 * First-time Gmail login setup.
 *
 * Run: node setup-login.js
 *
 * This opens Chrome, navigates to Gmail, and waits for you to log in manually.
 * Once you're logged in and the inbox is visible, press Enter in this terminal
 * to save the session and exit.
 *
 * You only need to run this once (or whenever the session expires).
 */

require('dotenv').config({ path: require('path').join(__dirname, '.env') })

const path = require('path')
const readline = require('readline')
const { chromium } = require('playwright')

const profileArg = process.argv.find((a) => a.startsWith('--profile='))?.split('=')[1]
  || process.argv[process.argv.indexOf('--profile') + 1]
const PROFILE = profileArg || 'Gmail'
const BROWSER_DATA_DIR = path.join(__dirname, 'browser-data', PROFILE)

async function main() {
  console.log('=== Renderly Gmail Login Setup ===\n')
  console.log(`Profile: ${PROFILE}`)
  console.log(`Browser profile will be saved to:\n  ${BROWSER_DATA_DIR}\n`)
  console.log('Launching Chrome...\n')

  const extraArgs = PROFILE === 'Gmail-Dark'
    ? ['--force-dark-mode', '--enable-features=WebUIDarkMode']
    : PROFILE === 'Gmail-Light'
    ? ['--disable-features=WebUIDarkMode']
    : []

  const browser = await chromium.launchPersistentContext(BROWSER_DATA_DIR, {
    headless: false,
    channel: 'chrome',
    viewport: { width: 1280, height: 900 },
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-blink-features=AutomationControlled',
      '--exclude-switches=enable-automation',
      '--disable-infobars',
      ...extraArgs,
    ],
    // Remove navigator.webdriver flag
    ignoreDefaultArgs: ['--enable-automation'],
  })

  const page = await browser.newPage()

  // Patch navigator.webdriver to avoid detection
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined })
  })

  console.log('Navigating to Gmail login...\n')
  await page.goto('https://accounts.google.com/signin/v2/identifier?service=mail', {
    waitUntil: 'domcontentloaded',
  })

  console.log('-----------------------------------------------')
  console.log('ACTION REQUIRED:')
  console.log('  1. Log in with: ' + (process.env.TEST_GMAIL_ADDRESS || 'your Gmail account'))
  console.log('  2. Complete any 2FA/verification steps')
  console.log('  3. Wait until the Gmail INBOX is fully visible')
  console.log('  4. Come back here and press ENTER to save the session')
  console.log('-----------------------------------------------\n')

  await waitForEnter()

  console.log('\nSession saved. Closing browser...')
  await browser.close()

  console.log('\nDone! You can now start the bot:')
  console.log('  npm start\n')
}

function waitForEnter() {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    rl.question('Press ENTER once you are logged in and the inbox is visible... ', () => {
      rl.close()
      resolve()
    })
  })
}

main().catch((err) => {
  console.error('Setup failed:', err.message)
  process.exit(1)
})
