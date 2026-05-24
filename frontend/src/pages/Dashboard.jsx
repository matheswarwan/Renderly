import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { Plus, Inbox, ArrowRight, RefreshCw } from 'lucide-react'
import clsx from 'clsx'
import { getTests } from '../lib/api.js'
import StatusBadge from '../components/StatusBadge.jsx'


function ClientPills({ screenshots }) {
  if (!screenshots || screenshots.length === 0) {
    return <span className="text-gray-400 text-sm">—</span>
  }
  return (
    <div className="flex flex-wrap gap-1">
      {screenshots.map((s) => (
        <span
          key={s.client}
          className={clsx(
            'inline-flex items-center px-2 py-0.5 rounded text-xs font-medium',
            s.status === 'success'
              ? 'bg-green-50 text-green-700 ring-1 ring-green-200'
              : s.status === 'error'
              ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
              : 'bg-gray-100 text-gray-600 ring-1 ring-gray-200'
          )}
        >
          {s.client}
        </span>
      ))}
    </div>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()

  const { data: tests, isLoading, isError, refetch } = useQuery({
    queryKey: ['tests'],
    queryFn: getTests,
    retry: 1,
  })

  const displayTests = tests || []

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Tests</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            All email rendering and QA tests
          </p>
        </div>
        <Link
          to="/tests/new"
          className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          New Test
        </Link>
      </div>

      {/* Table card */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-24 text-gray-400">
            <RefreshCw className="w-5 h-5 animate-spin mr-2" />
            Loading tests…
          </div>
        ) : displayTests.length === 0 ? (
          /* Empty state */
          <div className="flex flex-col items-center justify-center py-24 px-6 text-center">
            <div className="flex items-center justify-center w-14 h-14 rounded-full bg-gray-100 mb-4">
              <Inbox className="w-7 h-7 text-gray-400" />
            </div>
            <h3 className="text-base font-semibold text-gray-900 mb-1">No tests yet</h3>
            <p className="text-sm text-gray-500 max-w-xs mb-6">
              Send your first email to your Renderly test address to see rendering previews, spam scores, and more.
            </p>
            <Link
              to="/tests/new"
              className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Send your first test
            </Link>
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-100">
            <thead>
              <tr className="bg-gray-50">
                <th className="pl-6 pr-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-2/5">
                  Subject
                </th>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  From
                </th>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Clients
                </th>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Created
                </th>
                <th className="pl-3 pr-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {displayTests.map((test) => (
                <tr
                  key={test.id}
                  className="hover:bg-gray-50 cursor-pointer transition-colors"
                  onClick={() => navigate(`/tests/${test.id}`)}
                >
                  <td className="pl-6 pr-3 py-4">
                    <p className="text-sm font-medium text-gray-900 truncate max-w-xs">
                      {test.subject}
                    </p>
                  </td>
                  <td className="px-3 py-4">
                    <span className="text-sm text-gray-600 font-mono text-xs">
                      {test.fromAddress}
                    </span>
                  </td>
                  <td className="px-3 py-4">
                    <StatusBadge status={test.status} />
                  </td>
                  <td className="px-3 py-4">
                    <ClientPills screenshots={test.screenshots} />
                  </td>
                  <td className="px-3 py-4">
                    <span className="text-sm text-gray-500">
                      {formatDistanceToNow(new Date(test.createdAt), { addSuffix: true })}
                    </span>
                  </td>
                  <td className="pl-3 pr-6 py-4 text-right">
                    <Link
                      to={`/tests/${test.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-sm text-brand-600 hover:text-brand-700 font-medium"
                    >
                      View
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Footer count */}
      {!isLoading && displayTests.length > 0 && (
        <p className="text-xs text-gray-400 mt-3 text-right">
          Showing {displayTests.length} test{displayTests.length !== 1 ? 's' : ''}
        </p>
      )}
    </div>
  )
}
