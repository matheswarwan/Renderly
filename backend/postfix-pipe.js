#!/usr/bin/env node
/**
 * Renderly Postfix Pipe Script
 *
 * This script is called by Postfix for every email delivered to @renderly.io.
 * It reads the raw email from stdin and POSTs it to the backend webhook.
 *
 * Postfix master.cf entry:
 *   renderly unix - n n - - pipe
 *     flags=Rq user=renderly argv=/usr/bin/node /path/to/renderly/backend/postfix-pipe.js
 *
 * Config file: /etc/renderly/pipe.env
 *   BACKEND_URL=http://localhost:3001
 *   RENDERLY_SECRET=your-shared-secret
 */

'use strict'

const fs = require('fs')
const path = require('path')
const https = require('https')
const http = require('http')

// ── Load config from /etc/renderly/pipe.env ───────────────────────────────────

const CONFIG_PATH = '/etc/renderly/pipe.env'
const config = {}

try {
  const raw = fs.readFileSync(CONFIG_PATH, 'utf8')
  raw.split('\n').forEach((line) => {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) return
    const eq = trimmed.indexOf('=')
    if (eq < 0) return
    const key = trimmed.slice(0, eq).trim()
    const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '')
    config[key] = val
  })
} catch (err) {
  log(`ERROR: Could not read config from ${CONFIG_PATH}: ${err.message}`)
  process.exit(1)
}

const BACKEND_URL = config.BACKEND_URL || 'http://localhost:3001'
const RENDERLY_SECRET = config.RENDERLY_SECRET || ''
const LOG_FILE = config.LOG_FILE || '/var/log/renderly-pipe.log'

// ── Logging ──────────────────────────────────────────────────────────────────

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`
  try {
    fs.appendFileSync(LOG_FILE, line)
  } catch {
    // If we can't write to log, write to stderr
    process.stderr.write(line)
  }
}

// ── Read stdin ────────────────────────────────────────────────────────────────

const chunks = []

process.stdin.on('data', (chunk) => chunks.push(chunk))

process.stdin.on('end', () => {
  const rawEmail = Buffer.concat(chunks)
  log(`Received email: ${rawEmail.length} bytes`)

  postToBackend(rawEmail)
})

process.stdin.on('error', (err) => {
  log(`stdin error: ${err.message}`)
  process.exit(1)
})

// ── POST to backend ───────────────────────────────────────────────────────────

function postToBackend(rawEmail) {
  const url = new URL(`${BACKEND_URL}/api/webhooks/postfix`)
  const isHttps = url.protocol === 'https:'
  const lib = isHttps ? https : http

  const options = {
    hostname: url.hostname,
    port: url.port || (isHttps ? 443 : 80),
    path: url.pathname + url.search,
    method: 'POST',
    headers: {
      'Content-Type': 'message/rfc822',
      'Content-Length': rawEmail.length,
      'X-Renderly-Secret': RENDERLY_SECRET,
    },
  }

  const req = lib.request(options, (res) => {
    let body = ''
    res.on('data', (chunk) => { body += chunk })
    res.on('end', () => {
      log(`Backend response: ${res.statusCode} ${body.slice(0, 200)}`)
      // Exit 0 so Postfix marks delivery as successful
      process.exit(0)
    })
  })

  req.on('error', (err) => {
    log(`ERROR posting to backend: ${err.message}`)
    // Exit 1 so Postfix can retry or bounce
    process.exit(1)
  })

  req.write(rawEmail)
  req.end()
}
