require('dotenv').config()
const http = require('http')
const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const { Server } = require('socket.io')
const rateLimit = require('express-rate-limit')
const { Pool } = require('pg')

const authRouter = require('./routes/auth')
const testsRouter = require('./routes/tests')
const webhooksRouter = require('./routes/webhooks')

// ── Express app ──────────────────────────────────────────────────────────────
const app = express()
const server = http.createServer(app)

// ── Socket.io ────────────────────────────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
})

io.on('connection', (socket) => {
  console.log(`[ws] client connected: ${socket.id}`)

  socket.on('join:test', (testId) => {
    socket.join(testId)
    console.log(`[ws] ${socket.id} joined room: ${testId}`)
  })

  socket.on('leave:test', (testId) => {
    socket.leave(testId)
    console.log(`[ws] ${socket.id} left room: ${testId}`)
  })

  socket.on('disconnect', () => {
    console.log(`[ws] client disconnected: ${socket.id}`)
  })
})

// ── Middleware ───────────────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }))
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }))

// Raw body for postfix webhook (message/rfc822)
app.use('/api/webhooks/postfix', express.raw({ type: '*/*', limit: '10mb' }))

// JSON for everything else
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
})
app.use('/api/', limiter)

// Attach io to every request so route handlers can emit events
app.use((req, _res, next) => {
  req.io = io
  next()
})

// ── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/auth', authRouter)
app.use('/api/tests', testsRouter)
app.use('/api/webhooks', webhooksRouter)

// Health check
app.get('/health', (_req, res) => res.json({ status: 'ok', ts: new Date().toISOString() }))

// 404 fallthrough
app.use((_req, res) => res.status(404).json({ error: 'Not found' }))

// Error handler
app.use((err, _req, res, _next) => {
  console.error('[error]', err.message, err.stack)
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' })
})

// ── PostgreSQL ───────────────────────────────────────────────────────────────
const pool = new Pool({ connectionString: process.env.DATABASE_URL })

pool.connect()
  .then(() => console.log('[db] PostgreSQL connected'))
  .catch((err) => console.error('[db] PostgreSQL connection error:', err.message))

// Export pool for use in queries module
module.exports.pool = pool

// ── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001
server.listen(PORT, () => {
  console.log(`[server] Renderly backend running on port ${PORT}`)
})

module.exports.app = app
module.exports.io = io
