import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { formatDistanceToNow } from 'date-fns'
import { ArrowLeft, Monitor, Link2, Accessibility, ShieldAlert, FileCode } from 'lucide-react'
import { getTest } from '../lib/api.js'
import { socket, joinTestRoom, leaveTestRoom } from '../lib/socket.js'
import { useAuth } from '../context/AuthContext.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import RenderingGrid from '../components/RenderingGrid.jsx'
import SpamScore from '../components/SpamScore.jsx'
import LinkValidator from '../components/LinkValidator.jsx'
import AccessibilityScore from '../components/AccessibilityScore.jsx'

const BOT_GMAIL = import.meta.env.VITE_BOT_GMAIL || 'renderly.test01@gmail.com'

function getTestAddress(testId) {
  const [local, domain] = BOT_GMAIL.split('@')
  return `${local}+${testId}@${domain}`
}

// ── Mock data (used when API is unavailable) ────────────────────────────────
const MOCK_TEST = {
  id: 'abc123',
  subject: 'Summer Sale — Up to 50% Off Everything',
  fromAddress: 'marketing@acme.com',
  status: 'complete',
  createdAt: new Date(Date.now() - 3600000).toISOString(),
  screenshots: [
    {
      client: 'Gmail',
      screenshotUrl: 'https://placehold.co/600x800/f8fafc/334155?text=Gmail+Preview',
      status: 'success',
    },
    {
      client: 'Outlook Web',
      screenshotUrl: 'https://placehold.co/600x800/f8fafc/334155?text=Outlook+Preview',
      status: 'success',
    },
    {
      client: 'Yahoo Mail',
      screenshotUrl: null,
      status: 'pending',
    },
  ],
  spamResults: {
    score: 8,
    checks: [
      { label: 'No ALL CAPS words in subject', passed: true, detail: 'Subject line looks clean' },
      { label: 'No spam trigger words', passed: true, detail: 'No flagged words detected' },
      { label: 'Subject length under 60 chars', passed: false, detail: 'Subject is 62 characters — trim by 2' },
      { label: 'Plain text version present', passed: true, detail: 'text/plain part detected' },
      { label: 'Image-to-text ratio < 60%', passed: true, detail: 'Ratio: 35%' },
      { label: 'Link count under 10', passed: true, detail: '4 links found' },
      { label: 'No URL shorteners', passed: true, detail: 'No shortened URLs detected' },
      { label: 'From domain not blocklisted', passed: true, detail: 'acme.com is clean' },
      { label: 'No excessive punctuation', passed: true, detail: 'Punctuation looks normal' },
      { label: 'HTML size under 100KB', passed: true, detail: '42KB' },
    ],
  },
  linkResults: [
    { url: 'https://acme.com/sale', statusCode: 200, redirectCount: 0, broken: false },
    { url: 'https://acme.com/unsubscribe', statusCode: 200, redirectCount: 1, broken: false },
    { url: 'https://acme.com/broken-link', statusCode: 404, redirectCount: 0, broken: true },
  ],
  accessibilityResults: {
    score: 78,
    checks: [
      { label: 'Color contrast ratio ≥ 4.5:1', passed: true, detail: 'All text meets AA contrast', wcagCriteria: '1.4.3' },
      { label: 'All images have alt attributes', passed: false, detail: '2 images missing alt text', wcagCriteria: '1.1.1' },
      { label: 'HTML lang attribute set', passed: true, detail: 'lang="en" present', wcagCriteria: '3.1.1' },
      { label: 'Descriptive link text', passed: true, detail: 'No "click here" links found', wcagCriteria: '2.4.4' },
      { label: 'Minimum font size 14px', passed: false, detail: 'Found 3 elements with font-size: 12px', wcagCriteria: '1.4.4' },
      { label: 'Logical reading order', passed: true, detail: 'Heading hierarchy is correct', wcagCriteria: '1.3.2' },
    ],
  },
}

// ── Tabs config ─────────────────────────────────────────────────────────────
const TABS = [
  { id: 'preview', label: 'Preview', icon: FileCode },
  { id: 'rendering', label: 'Rendering', icon: Monitor },
  { id: 'links', label: 'Links', icon: Link2 },
  { id: 'accessibility', label: 'Accessibility', icon: Accessibility },
  { id: 'spam', label: 'Spam Score', icon: ShieldAlert },
]

export default function TestDetail() {
  const { testId } = useParams()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState('preview')

  const { data: test, isLoading, isError } = useQuery({
    queryKey: ['tests', testId],
    queryFn: () => getTest(testId),
    retry: 1,
    refetchInterval: (query) =>
      query.state.data?.status === 'processing' ? 5000 : false,
  })

  const displayTest = test

  // ── Real-time socket updates ─────────────────────────────────────────────
  useEffect(() => {
    joinTestRoom(testId)

    const handleScreenshotReady = (payload) => {
      queryClient.setQueryData(['tests', testId], (old) => {
        if (!old) return old
        const existing = old.screenshots || []
        const idx = existing.findIndex((s) => s.client === payload.client)
        const updated =
          idx >= 0
            ? existing.map((s, i) => (i === idx ? { ...s, ...payload } : s))
            : [...existing, payload]
        return { ...old, screenshots: updated }
      })
    }

    socket.on('screenshotReady', handleScreenshotReady)

    return () => {
      leaveTestRoom(testId)
      socket.off('screenshotReady', handleScreenshotReady)
    }
  }, [testId, queryClient])

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center h-64">
        <div className="w-5 h-5 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (isError || !displayTest) {
    return (
      <div className="p-8">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-6">
          <ArrowLeft className="w-4 h-4" /> Back to tests
        </Link>
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-12 text-center">
          <p className="text-gray-500 text-sm">Test not found.</p>
          <Link to="/" className="mt-4 inline-block text-sm text-brand-600 hover:underline">Go to dashboard</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="p-8 max-w-6xl">
      {/* Back nav */}
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to tests
      </Link>

      {/* Header card */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 mb-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-gray-900 truncate mb-1">
              {displayTest.subject || <span className="text-gray-400 italic">Awaiting email…</span>}
            </h1>
            <div className="flex items-center gap-3 text-sm text-gray-500 flex-wrap">
              {displayTest.fromAddress && (
                <>
                  <span className="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">
                    {displayTest.fromAddress}
                  </span>
                  <span>·</span>
                </>
              )}
              <span>
                {formatDistanceToNow(new Date(displayTest.createdAt), { addSuffix: true })}
              </span>
              <span>·</span>
              <span className="font-mono text-xs text-gray-400">{testId}</span>
            </div>
            <div className="flex items-center gap-4 mt-2 text-xs text-gray-400 flex-wrap">
              <span>Sent to: <span className="font-mono text-gray-600">{getTestAddress(testId)}</span></span>
              {user?.email && <span>Requested by: <span className="text-gray-600">{user.email}</span></span>}
            </div>
          </div>
          <StatusBadge status={displayTest.status} />
        </div>

        {/* Quick stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-gray-100">
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">
              {displayTest.screenshots?.filter((s) => s.status === 'success').length ?? 0}
            </div>
            <div className="text-xs text-gray-500 mt-0.5">Renders ready</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">
              {displayTest.spamResults?.score ?? '—'}<span className="text-sm text-gray-400">/10</span>
            </div>
            <div className="text-xs text-gray-500 mt-0.5">Spam score</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">
              {displayTest.accessibilityResults?.score ?? '—'}<span className="text-sm text-gray-400">%</span>
            </div>
            <div className="text-xs text-gray-500 mt-0.5">Accessibility</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">
              {displayTest.linkResults?.filter((l) => l.broken).length ?? '—'}
            </div>
            <div className="text-xs text-gray-500 mt-0.5">Broken links</div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {/* Tab bar */}
        <div className="flex border-b border-gray-200 overflow-x-auto">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium whitespace-nowrap transition-colors border-b-2 -mb-px ${
                activeTab === id
                  ? 'border-brand-600 text-brand-700 bg-white'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="p-6">
          {activeTab === 'preview' && (
            <div>
              {displayTest.html ? (
                <div className="border border-gray-200 rounded-lg overflow-hidden">
                  {/* Email metadata header */}
                  <div className="bg-gray-50 border-b border-gray-200 px-5 py-4 space-y-2 text-sm">
                    <div className="flex gap-3">
                      <span className="text-gray-400 w-16 shrink-0">From</span>
                      <span className="text-gray-800 font-medium">{displayTest.fromAddress || '—'}</span>
                    </div>
                    <div className="flex gap-3">
                      <span className="text-gray-400 w-16 shrink-0">To</span>
                      <span className="text-gray-800 font-mono text-xs">{getTestAddress(testId)}</span>
                    </div>
                    <div className="flex gap-3">
                      <span className="text-gray-400 w-16 shrink-0">Subject</span>
                      <span className="text-gray-800 font-medium">{displayTest.subject || '—'}</span>
                    </div>
                    <div className="flex gap-3">
                      <span className="text-gray-400 w-16 shrink-0">Date</span>
                      <span className="text-gray-600">{displayTest.createdAt ? new Date(displayTest.createdAt).toLocaleString() : '—'}</span>
                    </div>
                  </div>
                  {/* HTML body */}
                  <iframe
                    srcDoc={displayTest.html}
                    sandbox="allow-same-origin"
                    title="Email Preview"
                    className="w-full"
                    style={{ height: '700px' }}
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-48 text-gray-400 gap-2">
                  <FileCode className="w-8 h-8 opacity-40" />
                  <p className="text-sm">No HTML content available for this test.</p>
                </div>
              )}
            </div>
          )}
          {activeTab === 'rendering' && (
            <RenderingGrid screenshots={displayTest.screenshots || []} />
          )}
          {activeTab === 'links' && (
            <LinkValidator linkResults={displayTest.linkResults} />
          )}
          {activeTab === 'accessibility' && (
            <AccessibilityScore accessibilityResults={displayTest.accessibilityResults} />
          )}
          {activeTab === 'spam' && (
            <SpamScore spamResults={displayTest.spamResults} />
          )}
        </div>
      </div>
    </div>
  )
}
