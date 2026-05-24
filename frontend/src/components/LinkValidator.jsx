import { CheckCircle2, XCircle, AlertCircle, ExternalLink, ArrowRight } from 'lucide-react'
import clsx from 'clsx'

function StatusPill({ statusCode }) {
  if (!statusCode) return <span className="text-xs text-gray-400">—</span>

  const color =
    statusCode >= 200 && statusCode < 300
      ? 'bg-green-50 text-green-700 ring-1 ring-green-200'
      : statusCode >= 300 && statusCode < 400
      ? 'bg-yellow-50 text-yellow-700 ring-1 ring-yellow-200'
      : 'bg-red-50 text-red-700 ring-1 ring-red-200'

  return (
    <span className={clsx('inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-medium', color)}>
      {statusCode}
    </span>
  )
}

export default function LinkValidator({ linkResults }) {
  if (!linkResults) {
    return (
      <div className="flex items-center justify-center py-12 text-gray-400">
        <AlertCircle className="w-5 h-5 mr-2" />
        <span className="text-sm">Link validation not available</span>
      </div>
    )
  }

  if (linkResults.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-gray-400">
        <ExternalLink className="w-8 h-8 mb-3 text-gray-300" />
        <p className="text-sm font-medium text-gray-600">No links found</p>
        <p className="text-xs mt-1">This email contains no anchor links.</p>
      </div>
    )
  }

  const broken = linkResults.filter((l) => l.broken)
  const passed = linkResults.filter((l) => !l.broken)

  return (
    <div className="space-y-5">
      {/* Summary bar */}
      <div className="flex items-center gap-6 p-4 bg-gray-50 rounded-xl border border-gray-200">
        <div className="flex items-center gap-2 text-sm">
          <CheckCircle2 className="w-4 h-4 text-green-500" />
          <span className="font-semibold text-gray-800">{passed.length}</span>
          <span className="text-gray-500">working</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <XCircle className="w-4 h-4 text-red-500" />
          <span className="font-semibold text-gray-800">{broken.length}</span>
          <span className="text-gray-500">broken</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <ArrowRight className="w-4 h-4 text-amber-500" />
          <span className="font-semibold text-gray-800">
            {linkResults.reduce((sum, l) => sum + (l.redirectCount || 0), 0)}
          </span>
          <span className="text-gray-500">total redirects</span>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="min-w-full divide-y divide-gray-100">
          <thead className="bg-gray-50">
            <tr>
              <th className="pl-4 pr-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                URL
              </th>
              <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Redirects
              </th>
              <th className="pl-3 pr-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Result
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-100">
            {linkResults.map((link, i) => (
              <tr
                key={i}
                className={clsx(link.broken && 'bg-red-50')}
              >
                <td className="pl-4 pr-3 py-3 max-w-xs">
                  <div className="flex items-center gap-1.5">
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-xs text-brand-600 hover:text-brand-700 font-mono truncate max-w-[280px] block"
                      title={link.url}
                    >
                      {link.url}
                    </a>
                    <ExternalLink className="w-3 h-3 text-gray-400 shrink-0" />
                  </div>
                </td>
                <td className="px-3 py-3">
                  <StatusPill statusCode={link.statusCode} />
                </td>
                <td className="px-3 py-3">
                  <span className="text-sm text-gray-600">
                    {link.redirectCount > 0 ? (
                      <span className="flex items-center gap-1 text-amber-600">
                        <ArrowRight className="w-3.5 h-3.5" />
                        {link.redirectCount}
                      </span>
                    ) : (
                      <span className="text-gray-400">0</span>
                    )}
                  </span>
                </td>
                <td className="pl-3 pr-4 py-3">
                  {link.broken ? (
                    <span className="flex items-center gap-1.5 text-xs text-red-600 font-medium">
                      <XCircle className="w-3.5 h-3.5" />
                      Broken
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 text-xs text-green-600 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      OK
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
