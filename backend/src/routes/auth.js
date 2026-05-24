const express = require('express')
const router = express.Router()
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const crypto = require('crypto')
const db = require('../db/queries')

// ── Helpers ──────────────────────────────────────────────────────────────────

function signToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, { expiresIn: '24h' })
}

function generateTestAddress() {
  const hex = crypto.randomBytes(4).toString('hex') // 8-char hex
  return `test-${hex}@renderly.io`
}

// ── Auth middleware (exported for use in other routes) ───────────────────────

async function authMiddleware(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null

  if (!token) {
    return res.status(401).json({ error: 'Missing auth token' })
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    const user = await db.getUserById(payload.sub)
    if (!user) return res.status(401).json({ error: 'User not found' })
    req.user = user
    next()
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' })
  }
}

// ── POST /api/auth/register ──────────────────────────────────────────────────

router.post('/register', async (req, res) => {
  const { email, password } = req.body

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' })
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' })
  }

  try {
    const existing = await db.getUserByEmail(email.toLowerCase().trim())
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const testAddress = generateTestAddress()

    const user = await db.createUser({
      email: email.toLowerCase().trim(),
      passwordHash,
      testAddress,
    })

    const token = signToken(user.id)

    res.status(201).json({
      token,
      user: {
        id: user.id,
        email: user.email,
        testAddress: user.testAddress,
        createdAt: user.createdAt,
      },
    })
  } catch (err) {
    console.error('[auth/register]', err.message)
    res.status(500).json({ error: 'Registration failed' })
  }
})

// ── POST /api/auth/login ─────────────────────────────────────────────────────

router.post('/login', async (req, res) => {
  const { email, password } = req.body

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' })
  }

  try {
    const user = await db.getUserByEmail(email.toLowerCase().trim())
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' })
    }

    const valid = await bcrypt.compare(password, user.passwordHash)
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' })
    }

    const token = signToken(user.id)

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        testAddress: user.testAddress,
        createdAt: user.createdAt,
      },
    })
  } catch (err) {
    console.error('[auth/login]', err.message)
    res.status(500).json({ error: 'Login failed' })
  }
})

// ── GET /api/auth/me ─────────────────────────────────────────────────────────

router.get('/me', authMiddleware, (req, res) => {
  const { id, email, testAddress, createdAt } = req.user
  res.json({ id, email, testAddress, createdAt })
})

module.exports = router
module.exports.authMiddleware = authMiddleware
