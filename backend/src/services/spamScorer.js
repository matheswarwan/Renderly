const { parse } = require('node-html-parser')

const SPAM_TRIGGER_WORDS = [
  'FREE', 'WIN', 'WINNER', 'URGENT', 'ACT NOW', 'CLICK HERE', 'GUARANTEE',
  'CASH PRIZE', 'PRIZE', 'LIMITED TIME', 'RISK FREE', 'ORDER NOW',
  'EARN MONEY', 'MAKE MONEY', 'FAST CASH', 'NO COST', 'MILLION DOLLARS',
  '100% FREE', 'WHILE SUPPLIES LAST', 'SPECIAL PROMOTION', 'DEAR FRIEND',
  'YOU HAVE BEEN SELECTED', 'CONGRATULATIONS YOU WON', 'CLAIM YOUR PRIZE',
  'NO OBLIGATION', 'SATISFACTION GUARANTEED',
]

const URL_SHORTENERS = [
  'bit.ly', 'tinyurl.com', 't.co', 'ow.ly', 'goo.gl',
  'short.io', 'buff.ly', 'rebrand.ly', 'is.gd', 'tiny.cc',
]

/**
 * Scores an email for spam/deliverability risk.
 * Returns a score from 0–10 (10 = excellent deliverability).
 *
 * @param {Object} params
 * @param {string} params.subject - Email subject line
 * @param {string} params.html    - HTML body
 * @param {string} params.from    - Sender address
 * @returns {{ score: number, checks: Array<{label, passed, detail}> }}
 */
function scoreSpam({ subject = '', html = '', from = '' }) {
  const checks = []

  // ── Check 1: No ALL CAPS words ────────────────────────────────────────────
  const words = subject.split(/\s+/)
  const capsWords = words.filter((w) => w.length > 2 && w === w.toUpperCase() && /[A-Z]/.test(w))
  checks.push({
    label: 'No ALL CAPS words in subject',
    passed: capsWords.length === 0,
    detail: capsWords.length > 0
      ? `Found: ${capsWords.slice(0, 3).join(', ')}`
      : 'Subject line looks clean',
  })

  // ── Check 2: No spam trigger words ───────────────────────────────────────
  const upperSubject = subject.toUpperCase()
  const foundTriggers = SPAM_TRIGGER_WORDS.filter((w) => upperSubject.includes(w))
  checks.push({
    label: 'No spam trigger words',
    passed: foundTriggers.length === 0,
    detail: foundTriggers.length > 0
      ? `Found: ${foundTriggers.slice(0, 3).join(', ')}`
      : 'No flagged words detected',
  })

  // ── Check 3: Subject length ───────────────────────────────────────────────
  checks.push({
    label: 'Subject length under 60 chars',
    passed: subject.length < 60,
    detail: `Subject is ${subject.length} character${subject.length !== 1 ? 's' : ''}${
      subject.length >= 60 ? ` — trim by ${subject.length - 59}` : ''
    }`,
  })

  // ── Check 4: Plain text equivalent ───────────────────────────────────────
  // We infer presence from whether there's visible text content in the HTML
  let hasVisibleText = false
  try {
    const root = parse(html)
    const textContent = root.innerText?.replace(/\s+/g, ' ').trim()
    hasVisibleText = textContent && textContent.length > 20
  } catch (_) {}
  checks.push({
    label: 'Readable text content present',
    passed: hasVisibleText,
    detail: hasVisibleText
      ? 'Email contains sufficient visible text'
      : 'Email appears to be images-only — add plain text content',
  })

  // ── Check 5: Image-to-text ratio ─────────────────────────────────────────
  let imgCount = 0
  let textLength = 0
  try {
    const root = parse(html)
    imgCount = root.querySelectorAll('img').length
    textLength = (root.innerText || '').replace(/\s+/g, ' ').trim().length
  } catch (_) {}

  // Rough heuristic: each image "costs" ~200 chars of text equivalent
  const imageEquiv = imgCount * 200
  const ratio = textLength + imageEquiv > 0 ? imageEquiv / (textLength + imageEquiv) : 0
  const ratioPercent = Math.round(ratio * 100)
  checks.push({
    label: 'Image-to-text ratio under 60%',
    passed: ratio < 0.6,
    detail: `Ratio: ${ratioPercent}% images vs text${ratio >= 0.6 ? ' — add more text content' : ''}`,
  })

  // ── Check 6: Link count reasonable ───────────────────────────────────────
  let linkCount = 0
  try {
    const root = parse(html)
    linkCount = root.querySelectorAll('a[href]').length
  } catch (_) {}
  checks.push({
    label: 'Link count under 10',
    passed: linkCount < 10,
    detail: `${linkCount} link${linkCount !== 1 ? 's' : ''} found${linkCount >= 10 ? ' — reduce to under 10' : ''}`,
  })

  // ── Check 7: No URL shorteners ────────────────────────────────────────────
  const foundShorteners = URL_SHORTENERS.filter((s) => html.includes(s) || subject.includes(s))
  checks.push({
    label: 'No URL shorteners',
    passed: foundShorteners.length === 0,
    detail: foundShorteners.length > 0
      ? `Found shortener domains: ${foundShorteners.join(', ')}`
      : 'No shortened URLs detected',
  })

  // ── Check 8: No excessive punctuation ────────────────────────────────────
  const excessivePunct = /[!?]{2,}/.test(subject)
  checks.push({
    label: 'No excessive punctuation in subject',
    passed: !excessivePunct,
    detail: excessivePunct
      ? 'Found repeated !! or ?? in subject line'
      : 'Punctuation looks normal',
  })

  // ── Check 9: HTML size under 100KB ───────────────────────────────────────
  const htmlBytes = Buffer.byteLength(html, 'utf8')
  const htmlKB = Math.round(htmlBytes / 1024)
  checks.push({
    label: 'HTML size under 100KB',
    passed: htmlBytes < 102400,
    detail: `${htmlKB}KB${htmlBytes >= 102400 ? ' — Gmail may clip this email' : ''}`,
  })

  // ── Check 10: Sender address looks legitimate ────────────────────────────
  const suspiciousFromPattern = /\d{4,}@/.test(from) || /[a-z0-9]{20,}@/.test(from)
  checks.push({
    label: 'Sender address looks legitimate',
    passed: !suspiciousFromPattern,
    detail: suspiciousFromPattern
      ? 'From address has unusual pattern (long random string or many digits)'
      : from
      ? `${from.split('@')[1] || 'domain'} looks clean`
      : 'No from address provided',
  })

  const passedCount = checks.filter((c) => c.passed).length

  return {
    score: passedCount,
    checks,
  }
}

module.exports = { scoreSpam }
