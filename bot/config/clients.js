'use strict'

/**
 * Email client configurations for the Playwright screenshot bot.
 *
 * To enable a client:
 * 1. Create the test mailbox (e.g. test-gmail-001@gmail.com)
 * 2. Log into that mailbox in Chrome on your test machine
 * 3. Set active: true here
 * 4. Update the corresponding TEST_*_ADDRESS env var in backend/.env
 */

module.exports = [
  // ── Gmail (desktop) ────────────────────────────────────────────────────────
  {
    name: 'Gmail',
    active: true, // Phase 1 — enabled by default
    url: 'https://mail.google.com',
    viewport: { width: 1280, height: 900 },
    // Selectors (as of 2025 — may need updating if Gmail changes DOM)
    inboxReadySelector: 'div[data-tooltip="Inbox"], a[aria-label="Inbox"]',
    emailRowSelector: 'tr.zA',
    emailBodySelector: '.ii.gt, .a3s.aiL, div[dir="ltr"][class*="gmail"]',
    subjectInRowSelector: 'span.bog',
  },

  // ── Gmail Dark Mode ───────────────────────────────────────────────────────
  {
    name: 'Gmail Dark',
    active: true,
    url: 'https://mail.google.com',
    viewport: { width: 1280, height: 900 },
    colorScheme: 'dark', // emulates prefers-color-scheme: dark — Gmail responds natively
    inboxReadySelector: 'div[data-tooltip="Inbox"], a[aria-label="Inbox"]',
    emailRowSelector: 'tr.zA',
    emailBodySelector: '.ii.gt, .a3s.aiL, div[dir="ltr"][class*="gmail"]',
    subjectInRowSelector: 'span.bog',
    browserDataSuffix: 'Gmail-Dark',
  },

  // ── Gmail Light Mode (explicit) ───────────────────────────────────────────
  {
    name: 'Gmail Light',
    active: false, // enable after running: node setup-login.js --profile Gmail-Light
    url: 'https://mail.google.com',
    viewport: { width: 1280, height: 900 },
    inboxReadySelector: 'div[data-tooltip="Inbox"], a[aria-label="Inbox"]',
    emailRowSelector: 'tr.zA',
    emailBodySelector: '.ii.gt, .a3s.aiL, div[dir="ltr"][class*="gmail"]',
    subjectInRowSelector: 'span.bog',
    browserDataSuffix: 'Gmail-Light',
    extraArgs: ['--disable-features=WebUIDarkMode'],
  },

  // ── Gmail Mobile (Playwright device emulation) ────────────────────────────
  {
    name: 'Gmail Mobile',
    active: false, // Phase 3
    url: 'https://mail.google.com',
    viewport: { width: 390, height: 844 },
    inboxReadySelector: 'div[data-tooltip="Inbox"], a[aria-label="Inbox"]',
    emailRowSelector: 'tr.zA',
    emailBodySelector: '.ii.gt, .a3s.aiL, div[dir="ltr"][class*="gmail"]',
    subjectInRowSelector: 'span.bog',
    browserDataSuffix: 'Gmail-Mobile',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  },

  // ── Outlook Web ───────────────────────────────────────────────────────────
  {
    name: 'Outlook Web',
    active: false, // Phase 2
    url: 'https://outlook.live.com/mail/',
    viewport: { width: 1280, height: 900 },
    inboxReadySelector: '[aria-label="Message list"], div[role="list"]',
    emailRowSelector: 'div[role="option"]',
    emailBodySelector: 'div[aria-label="Message body"], div[class*="ReadingPane"] div[class*="bodyContainer"]',
    subjectInRowSelector: 'span[title]',
  },

  // ── Outlook Mobile viewport ───────────────────────────────────────────────
  {
    name: 'Outlook Mobile',
    active: false, // Phase 3
    url: 'https://outlook.live.com/mail/',
    viewport: { width: 390, height: 844 },
    inboxReadySelector: '[aria-label="Message list"]',
    emailRowSelector: 'div[role="option"]',
    emailBodySelector: 'div[aria-label="Message body"]',
    subjectInRowSelector: 'span[title]',
    browserDataSuffix: 'Outlook-Mobile',
  },

  // ── Yahoo Mail ────────────────────────────────────────────────────────────
  {
    name: 'Yahoo Mail',
    active: false, // Phase 2
    url: 'https://mail.yahoo.com',
    viewport: { width: 1280, height: 900 },
    inboxReadySelector: '[data-test-id="virtual-list"]',
    emailRowSelector: 'li[data-test-id="message-list-item"]',
    emailBodySelector: '[data-test-id="message-view-body-content"]',
    subjectInRowSelector: 'span[data-test-id="message-subject"]',
  },

  // ── AOL Mail ──────────────────────────────────────────────────────────────
  {
    name: 'AOL Mail',
    active: false, // Phase 2
    url: 'https://mail.aol.com',
    viewport: { width: 1280, height: 900 },
    inboxReadySelector: '[data-test-id="virtual-list"]',
    emailRowSelector: 'li[data-test-id="message-list-item"]',
    emailBodySelector: '[data-test-id="message-view-body-content"]',
    subjectInRowSelector: 'span[data-test-id="message-subject"]',
  },

  // ── iCloud Mail ───────────────────────────────────────────────────────────
  {
    name: 'iCloud Mail',
    active: false, // Phase 2
    url: 'https://www.icloud.com/mail',
    viewport: { width: 1280, height: 900 },
    inboxReadySelector: '.mail-message-list, [data-type="inbox"]',
    emailRowSelector: '.mail-message-listitem',
    emailBodySelector: '.mail-message-detail-body, .mail-message-content',
    subjectInRowSelector: '.mail-message-listitem-subject',
  },
]
