const { JSDOM } = require('jsdom')
const axe = require('axe-core')

/**
 * Runs axe-core accessibility checks against an HTML email body.
 *
 * @param {string} html - Raw HTML of the email
 * @returns {Promise<{score: number, checks: Array<{label, passed, detail, wcagCriteria}>}>}
 */
async function checkAccessibility(html) {
  if (!html || typeof html !== 'string') {
    return { score: 0, checks: [] }
  }

  // Wrap bare email HTML in a full document if needed
  const fullHtml = html.toLowerCase().includes('<!doctype') || html.toLowerCase().includes('<html')
    ? html
    : `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"></head><body>${html}</body></html>`

  let dom
  try {
    dom = new JSDOM(fullHtml, {
      runScripts: 'dangerously',
      resources: 'usable',
    })
  } catch (err) {
    console.error('[accessibilityChecker] JSDOM error:', err.message)
    return { score: 0, checks: [] }
  }

  const { window } = dom

  // Inject axe-core into the JSDOM window
  const axeSource = axe.source
  try {
    const script = window.document.createElement('script')
    script.textContent = axeSource
    window.document.head.appendChild(script)
  } catch (err) {
    console.error('[accessibilityChecker] axe inject error:', err.message)
    return { score: 0, checks: [] }
  }

  let axeResults
  try {
    axeResults = await new Promise((resolve, reject) => {
      window.axe.run(
        window.document,
        {
          runOnly: {
            type: 'tag',
            values: ['wcag2a', 'wcag2aa', 'best-practice'],
          },
        },
        (err, results) => {
          if (err) return reject(err)
          resolve(results)
        }
      )
    })
  } catch (err) {
    console.error('[accessibilityChecker] axe.run error:', err.message)
    return { score: 0, checks: [] }
  }

  const checks = []

  // Map violations (failed checks)
  for (const violation of axeResults.violations) {
    const wcagTags = violation.tags.filter((t) => /wcag\d+\w+/.test(t))
    const wcagCriteria = wcagTags[0]
      ? wcagTags[0].replace('wcag', '').replace(/(\d)(\d)(\d)/, '$1.$2.$3')
      : null

    const nodeDetails = violation.nodes
      .slice(0, 2)
      .map((n) => n.failureSummary?.replace(/^Fix.*?\n/, '').trim())
      .filter(Boolean)
      .join('; ')

    checks.push({
      label: violation.description,
      passed: false,
      detail: nodeDetails || violation.help,
      wcagCriteria,
    })
  }

  // Map passes (passing checks)
  for (const pass of axeResults.passes) {
    const wcagTags = pass.tags.filter((t) => /wcag\d+\w+/.test(t))
    const wcagCriteria = wcagTags[0]
      ? wcagTags[0].replace('wcag', '').replace(/(\d)(\d)(\d)/, '$1.$2.$3')
      : null

    checks.push({
      label: pass.description,
      passed: true,
      detail: `Passed on ${pass.nodes.length} element(s)`,
      wcagCriteria,
    })
  }

  const totalChecks = checks.length
  const passedChecks = checks.filter((c) => c.passed).length
  const score = totalChecks > 0 ? Math.round((passedChecks / totalChecks) * 100) : 0

  // Clean up DOM
  window.close()

  return { score, checks }
}

module.exports = { checkAccessibility }
