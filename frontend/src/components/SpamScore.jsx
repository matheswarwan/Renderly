import { CheckCircle2, XCircle, AlertCircle } from 'lucide-react'
import clsx from 'clsx'

function ScoreCircle({ score }) {
  const radius = 52
  const circumference = 2 * Math.PI * radius
  const pct = Math.min(Math.max(score / 10, 0), 1)
  const dash = circumference * pct
  const gap = circumference - dash

  const color =
    score >= 8
      ? { stroke: '#16a34a', text: 'text-green-600', bg: 'bg-green-50', label: 'Excellent' }
      : score >= 5
      ? { stroke: '#d97706', text: 'text-amber-600', bg: 'bg-amber-50', label: 'Needs Work' }
      : { stroke: '#dc2626', text: 'text-red-600', bg: 'bg-red-50', label: 'Poor' }

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-36 h-36">
        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
          {/* Track */}
          <circle cx="60" cy="60" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="10" />
          {/* Progress */}
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke={color.stroke}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${gap}`}
            style={{ transition: 'stroke-dasharray 0.6s ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={clsx('text-4xl font-bold', color.text)}>{score}</span>
          <span className="text-xs text-gray-400 font-medium">/ 10</span>
        </div>
      </div>
      <span
        className={clsx(
          'inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold',
          color.bg,
          color.text
        )}
      >
        {color.label}
      </span>
    </div>
  )
}

export default function SpamScore({ spamResults }) {
  if (!spamResults) {
    return (
      <div className="flex items-center justify-center py-12 text-gray-400">
        <AlertCircle className="w-5 h-5 mr-2" />
        <span className="text-sm">Spam analysis not available</span>
      </div>
    )
  }

  const { score, checks = [] } = spamResults
  const passed = checks.filter((c) => c.passed).length

  return (
    <div className="space-y-6">
      {/* Score + summary */}
      <div className="flex flex-col sm:flex-row items-center gap-8 p-6 bg-gray-50 rounded-xl border border-gray-200">
        <ScoreCircle score={score} />
        <div className="text-center sm:text-left">
          <h3 className="text-base font-semibold text-gray-900 mb-1">Spam & Deliverability Score</h3>
          <p className="text-sm text-gray-500 mb-3 max-w-xs">
            Based on {checks.length} checks covering subject line, content patterns, and sender reputation signals.
          </p>
          <div className="flex items-center gap-4 text-sm">
            <span className="flex items-center gap-1.5 text-green-600 font-medium">
              <CheckCircle2 className="w-4 h-4" />
              {passed} passed
            </span>
            <span className="flex items-center gap-1.5 text-red-500 font-medium">
              <XCircle className="w-4 h-4" />
              {checks.length - passed} failed
            </span>
          </div>
        </div>
      </div>

      {/* Checks list */}
      <div className="space-y-2">
        {checks.map((check, i) => (
          <div
            key={i}
            className={clsx(
              'flex items-start gap-3 p-4 rounded-lg border',
              check.passed ? 'bg-white border-gray-200' : 'bg-red-50 border-red-200'
            )}
          >
            {check.passed ? (
              <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className={clsx('text-sm font-medium', check.passed ? 'text-gray-800' : 'text-red-800')}>
                {check.label}
              </p>
              {check.detail && (
                <p className={clsx('text-xs mt-0.5', check.passed ? 'text-gray-500' : 'text-red-600')}>
                  {check.detail}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
