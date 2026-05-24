const Bull = require('bull')

const QUEUE_NAME = 'render-jobs'

let queue = null

function getQueue() {
  if (!queue) {
    queue = new Bull(QUEUE_NAME, {
      redis: process.env.REDIS_URL || 'redis://localhost:6379',
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: 100, // keep last 100 completed jobs
        removeOnFail: 50,
      },
    })

    // ── Process jobs ─────────────────────────────────────────────────────────
    // In MVP, the actual rendering is done by the bot (which polls via IMAP).
    // The queue job here serves as an audit trail and can trigger additional
    // processing steps in future phases (e.g. notifying multiple bots).

    queue.process(async (job) => {
      const { testId, emailData } = job.data
      console.log(`[renderQueue] Processing job ${job.id} for testId: ${testId}`)

      // Phase 1: The bot picks up the email via IMAP and screenshots it.
      // Nothing more to do here — just log and resolve.
      // Phase 2+: Could notify a pool of bots via webhook here.

      console.log(`[renderQueue] Job ${job.id} queued. Bot will capture via IMAP.`)
      return { testId, queued: true }
    })

    // ── Event listeners ───────────────────────────────────────────────────────

    queue.on('completed', (job, result) => {
      console.log(`[renderQueue] Job ${job.id} completed:`, result)
    })

    queue.on('failed', (job, err) => {
      console.error(`[renderQueue] Job ${job.id} failed (attempt ${job.attemptsMade}):`, err.message)
    })

    queue.on('stalled', (job) => {
      console.warn(`[renderQueue] Job ${job.id} stalled`)
    })

    queue.on('error', (err) => {
      console.error('[renderQueue] Queue error:', err.message)
    })
  }

  return queue
}

/**
 * Adds a render job to the queue.
 *
 * @param {string} testId    - The test ID
 * @param {Object} emailData - The email data (from, subject, html, text)
 * @returns {Promise<Bull.Job>}
 */
async function addRenderJob(testId, emailData) {
  const q = getQueue()
  const job = await q.add({ testId, emailData }, { jobId: testId })
  console.log(`[renderQueue] Added job ${job.id} for testId: ${testId}`)
  return job
}

module.exports = { addRenderJob, getQueue }
