'use strict';

const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client:', err.message);
});

// Create a new user
async function createUser({ email, passwordHash, testAddress }) {
  const result = await pool.query(
    `INSERT INTO users (email, password_hash, test_address)
     VALUES ($1, $2, $3)
     RETURNING id, email, password_hash AS "passwordHash", test_address AS "testAddress", created_at AS "createdAt"`,
    [email, passwordHash, testAddress]
  );
  return result.rows[0];
}

// Get a user by email
async function getUserByEmail(email) {
  const result = await pool.query(
    `SELECT id, email, password_hash AS "passwordHash", test_address AS "testAddress", created_at AS "createdAt"
     FROM users
     WHERE email = $1`,
    [email]
  );
  return result.rows[0] || null;
}

// Get a user by id
async function getUserById(id) {
  const result = await pool.query(
    `SELECT id, email, password_hash AS "passwordHash", test_address AS "testAddress", created_at AS "createdAt"
     FROM users
     WHERE id = $1`,
    [id]
  );
  return result.rows[0] || null;
}

// Create a new test
async function createTest({ id, userId, subject, fromAddress, html }) {
  const result = await pool.query(
    `INSERT INTO tests (id, user_id, subject, from_address, html)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, user_id, subject, from_address, status, created_at`,
    [id, userId, subject, fromAddress, html]
  );
  return result.rows[0];
}

// Get a single test with nested screenshots array
async function getTest(testId) {
  const testResult = await pool.query(
    `SELECT
       t.id,
       t.user_id        AS "userId",
       t.subject,
       t.from_address   AS "fromAddress",
       t.html,
       t.status,
       t.spam_score     AS "spamScore",
       t.spam_results   AS "spamResults",
       t.link_results   AS "linkResults",
       t.accessibility_results AS "accessibilityResults",
       t.created_at     AS "createdAt",
       t.completed_at   AS "completedAt"
     FROM tests t
     WHERE t.id = $1`,
    [testId]
  );

  if (!testResult.rows[0]) return null;

  const test = testResult.rows[0];

  const screenshotResult = await pool.query(
    `SELECT id, client, screenshot_url AS "screenshotUrl", status, error_message AS "errorMessage", captured_at AS "capturedAt"
     FROM screenshots
     WHERE test_id = $1
     ORDER BY captured_at ASC`,
    [testId]
  );

  test.screenshots = screenshotResult.rows;
  return test;
}

// Get all tests for a user with screenshot counts
async function getTestsByUser(userId) {
  const result = await pool.query(
    `SELECT
       t.id,
       t.user_id        AS "userId",
       t.subject,
       t.from_address   AS "fromAddress",
       t.status,
       t.spam_score     AS "spamScore",
       t.created_at     AS "createdAt",
       t.completed_at   AS "completedAt",
       COUNT(s.id)::INTEGER AS "screenshotCount"
     FROM tests t
     LEFT JOIN screenshots s ON s.test_id = t.id
     WHERE t.user_id = $1
     GROUP BY t.id
     ORDER BY t.created_at DESC`,
    [userId]
  );
  return result.rows;
}

// Update a reserved test with actual email content (from bot after receiving via IMAP)
async function fulfillTest(testId, { subject, fromAddress, html }) {
  await pool.query(
    `UPDATE tests SET subject = $1, from_address = $2, html = $3 WHERE id = $4`,
    [subject, fromAddress, html, testId]
  )
}

// Update test analysis results
async function updateTestResults(testId, { linkResults, accessibilityResults, spamResults }) {
  const spamScore = spamResults && typeof spamResults.score === 'number'
    ? spamResults.score
    : null;

  await pool.query(
    `UPDATE tests
     SET link_results = $1,
         accessibility_results = $2,
         spam_results = $3,
         spam_score = $4
     WHERE id = $5`,
    [
      JSON.stringify(linkResults),
      JSON.stringify(accessibilityResults),
      JSON.stringify(spamResults),
      spamScore,
      testId,
    ]
  );
}

// Update test status
async function updateTestStatus(testId, status) {
  const completedAt = status === 'complete' || status === 'error' ? new Date() : null;
  await pool.query(
    `UPDATE tests
     SET status = $1,
         completed_at = COALESCE($2, completed_at)
     WHERE id = $3`,
    [status, completedAt, testId]
  );
}

// Add a screenshot record
async function addScreenshot(testId, { client, screenshotUrl, status, errorMessage }) {
  const result = await pool.query(
    `INSERT INTO screenshots (test_id, client, screenshot_url, status, error_message, captured_at)
     VALUES ($1, $2, $3, $4, $5, NOW())
     RETURNING id, test_id, client, screenshot_url, status, error_message, captured_at`,
    [testId, client, screenshotUrl || null, status || 'pending', errorMessage || null]
  );
  return result.rows[0];
}

// Get all screenshots for a test
async function getScreenshots(testId) {
  const result = await pool.query(
    `SELECT id, test_id, client, screenshot_url, status, error_message, captured_at
     FROM screenshots
     WHERE test_id = $1
     ORDER BY captured_at ASC`,
    [testId]
  );
  return result.rows;
}

module.exports = {
  pool,
  createUser,
  getUserByEmail,
  getUserById,
  createTest,
  fulfillTest,
  getTest,
  getTestsByUser,
  updateTestResults,
  updateTestStatus,
  addScreenshot,
  getScreenshots,
};
