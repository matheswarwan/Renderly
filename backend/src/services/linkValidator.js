const { parse } = require('node-html-parser')

const URL_SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'ow.ly', 'goo.gl', 'short.io',
  'buff.ly', 'rebrand.ly', 'is.gd', 'tiny.cc', 'lnkd.in', 'ift.tt',
])

const TIMEOUT_MS = 5000
const MAX_REDIRECTS = 5

/**
 * Follows redirects manually and counts hops.
 * Returns { statusCode, redirectCount, finalUrl }
 */
async function fetchWithRedirects(url, maxRedirects = MAX_REDIRECTS) {
  const fetch = (...args) => import('node-fetch').then(({ default: f }) => f(...args))
  let current = url
  let redirectCount = 0

  for (let i = 0; i <= maxRedirects; i++) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS)

    try {
      const res = await fetch(current, {
        method: 'HEAD',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Renderly-LinkValidator/1.0',
        },
      })
      clearTimeout(timeout)

      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        current = new URL(res.headers.get('location'), current).href
        redirectCount++
        continue
      }

      return { statusCode: res.status, redirectCount, finalUrl: current }
    } catch (err) {
      clearTimeout(timeout)
      throw err
    }
  }

  // Exceeded max redirects
  return { statusCode: 0, redirectCount, finalUrl: current, error: 'Too many redirects' }
}

/**
 * Checks all links in an HTML email body.
 *
 * @param {string} html - Raw HTML of the email
 * @returns {Promise<Array<{url, statusCode, redirectCount, broken}>>}
 */
async function checkLinks(html) {
  if (!html || typeof html !== 'string') return []

  let root
  try {
    root = parse(html)
  } catch {
    return []
  }

  const anchors = root.querySelectorAll('a[href]')
  const seen = new Set()
  const urls = []

  for (const a of anchors) {
    const href = (a.getAttribute('href') || '').trim()
    if (!href) continue
    if (href.startsWith('mailto:') || href.startsWith('#') || href.startsWith('tel:')) continue

    let normalized
    try {
      normalized = new URL(href).href
    } catch {
      // Relative or malformed URL — skip
      continue
    }

    if (seen.has(normalized)) continue
    seen.add(normalized)
    urls.push(normalized)
  }

  const results = await Promise.all(
    urls.map(async (url) => {
      try {
        const hostname = new URL(url).hostname.replace(/^www\./, '')
        const isShortener = URL_SHORTENERS.has(hostname)

        const { statusCode, redirectCount } = await fetchWithRedirects(url)
        const broken = statusCode === 0 || statusCode >= 400

        return {
          url,
          statusCode,
          redirectCount,
          broken,
          isShortener,
        }
      } catch (err) {
        return {
          url,
          statusCode: 0,
          redirectCount: 0,
          broken: true,
          error: err.message,
        }
      }
    })
  )

  return results
}

module.exports = { checkLinks }
