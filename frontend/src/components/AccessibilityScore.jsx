import { CheckCircle2, XCircle, AlertCircle, Accessibility } from 'lucide-react'
import clsx from 'clsx'

function ScoreBar({ score }) {
  const color =
    score >= 90
      ? { bar: 'bg-green-500', text: 'text-green-600', label: 'Excellent' }
      : score >= 70
      ? { bar: 'bg-amber-500', text: 'text-amber-600', label: 'Good' }
      : score >= 50
      ? { bar: 'bg-orange-500', text: 'text-orange-600', label: 'Needs Work' }
      : { bar: 'bg-red-500', text: 'text-red-600', label: 'Poor' }

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6 p-6 bg-gray-50 rounded-xl border border-gray-200">
      {/* Score number */}
      <div className="text-center">
        <div className={clsx('text-5xl font-bold', color.text)}>{score}</div>
        <div className="text-xs text-gray-400 mt-0.5">/ 100</div>
      </div>

      {/* Bar + label */}
      <div className="flex-1 w-full">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-semibold text-gray-800">Accessibility Score</span>
          <span className={clsx('text-sm font-semibold', color.text)}>{color.label}</span>
        </div>
        <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
          <div
            className={clsx('h-full rounded-full transition-all duration-700', color.bar)}
            style={{ width: `${score}%` }}
          />
        </div>
        <p className="text-xs text-gray-500 mt-2">
          Based on WCAG 2.2 Level AA guidelines. Higher scores indicate better email accessibility.
        </p>
      </div>
    </div>
  )
}

export default function AccessibilityScore({ accessibilityResults }) {
  if (!accessibilityResults) {
    return (
      <div className="flex items-center justify-center py-12 text-gray-400">
        <AlertCircle className="w-5 h-5 mr-2" />
        <span className="text-sm">Accessibility results not available</span>
      </div>
    )
  }

  const { score, checks = [] } = accessibilityResults
  const passed = checks.filter((c) => c.passed).length
  const failed = checks.filter((c) => !c.passed)
  const passing = checks.filter((c) => c.passed)

  return (
    <div className="space-y-6">
      <ScoreBar score={score} />

      {/* Summary counts */}
      <div className="flex items-center gap-6 text-sm">
        <span className="flex items-center gap-1.5 text-green-600 font-medium">
          <CheckCircle2 className="w-4 h-4" />
          {passed} passed
        </span>
        <span className="flex items-center gap-1.5 text-red-500 font-medium">
          <XCircle className="w-4 h-4" />
          {failed.length} failed
        </span>
        <span className="flex items-center gap-1.5 text-gray-500">
          <Accessibility className="w-4 h-4" />
          WCAG 2.2 AA
        </span>
      </div>

      {/* Failures first */}
      {failed.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-red-600 uppercase tracking-wider mb-2">
            Issues to fix ({failed.length})
          </h4>
          <div className="space-y-2">
            {failed.map((check, i) => (
              <div
                key={i}
                className="flex items-start gap-3 p-4 rounded-lg bg-red-50 border border-red-200"
              >
                <XCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-red-800">{check.label}</p>
                    {check.wcagCriteria && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-mono bg-red-100 text-red-700 ring-1 ring-red-200">
                        WCAG {check.wcagCriteria}
                      </span>
                    )}
                  </div>
                  {check.detail && (
                    <p className="text-xs text-red-600 mt-0.5">{check.detail}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Passing checks */}
      {passing.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-green-600 uppercase tracking-wider mb-2">
            Passing ({passing.length})
          </h4>
          <div className="space-y-2">
            {passing.map((check, i) => (
              <div
                key={i}
                className="flex items-start gap-3 p-3 rounded-lg bg-white border border-gray-200"
              >
                <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-gray-800">{check.label}</p>
                    {check.wcagCriteria && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-mono bg-gray-100 text-gray-600 ring-1 ring-gray-200">
                        WCAG {check.wcagCriteria}
                      </span>
                    )}
                  </div>
                  {check.detail && (
                    <p className="text-xs text-gray-500 mt-0.5">{check.detail}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
