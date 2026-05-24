import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Copy, Check, Mail, Send, Eye, BarChart2, Loader2, AlertCircle, Code2,
} from 'lucide-react'
import clsx from 'clsx'
import { useAuth } from '../context/AuthContext.jsx'

const STEPS = [
  { number: 1, icon: Copy,      title: 'Copy your test address',  description: 'A unique address is generated for this test. Send your email there.' },
  { number: 2, icon: Send,      title: 'Send your email',         description: 'In your email tool (Mailchimp, HubSpot, SFMC, or plain SMTP), send a test to the address above.' },
  { number: 3, icon: Eye,       title: 'We capture renders',      description: 'Renderly opens your email in Gmail, Outlook, Yahoo, and more, and takes pixel-perfect screenshots.' },
  { number: 4, icon: BarChart2, title: 'Review your results',     description: 'Rendering previews, spam score, link validation, and accessibility checks — all in your dashboard.' },
]

const PLACEHOLDER_HTML = `<html>
<body style="font-family: sans-serif; padding: 24px;">
  <h1 style="color: #4f46e5;">Hello from Renderly!</h1>
  <p>This is a test email. Replace this with your real HTML.</p>
  <a href="https://example.com" style="color: #4f46e5;">Click here</a>
</body>
</html>`

export default function NewTest() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [copied, setCopied] = useState(false)
  const [tab, setTab] = useState('address')

  // "Send via email" tab state
  const [reservedAddress, setReservedAddress] = useState(null)
  const [reservedTestId, setReservedTestId] = useState(null)
  const [reserving, setReserving] = useState(false)

  // "Paste HTML" tab state
  const [subject, setSubject] = useState('')
  const [from, setFrom] = useState('')
  const [html, setHtml] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Reserve a test address when the "Send via email" tab is active
  useEffect(() => {
    if (tab !== 'address' || reservedAddress) return
    setReserving(true)
    fetch('/api/tests/reserve', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localStorage.getItem('renderly_token')}`,
      },
    })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((data) => { setReservedAddress(data.testAddress); setReservedTestId(data.testId) })
      .catch((e) => { console.error('[reserve]', e); setReservedAddress(null) })
      .finally(() => setReserving(false))
  }, [tab])

  async function handleCopy() {
    const addr = reservedAddress || ''
    try {
      await navigator.clipboard.writeText(addr)
    } catch (_) {
      const el = document.createElement('textarea')
      el.value = addr
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
    }
    setCopied(true)
    setTimeout(() => {
      if (reservedTestId) navigate(`/tests/${reservedTestId}`)
    }, 1000)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (!html.trim()) { setError('HTML content is required'); return }

    setSubmitting(true)
    try {
      const res = await fetch('/api/tests/email-received', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-renderly-secret': 'renderly-dev-webhook-secret',
        },
        body: JSON.stringify({
          userId: user?.id,
          from: from || 'test@renderly.io',
          subject: subject || 'Renderly Test',
          html,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to create test')
      navigate(`/tests/${data.testId}`)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-gray-900">New Test</h1>
        <p className="text-sm text-gray-500 mt-1">
          Send an email to your test address, or paste HTML directly to run a QA test.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 mb-6">
        <button
          onClick={() => setTab('address')}
          className={clsx(
            'flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-medium transition-all',
            tab === 'address' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
          )}
        >
          <Mail className="w-4 h-4" />
          Send via email
        </button>
        <button
          onClick={() => setTab('paste')}
          className={clsx(
            'flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-medium transition-all',
            tab === 'paste' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
          )}
        >
          <Code2 className="w-4 h-4" />
          Paste HTML
        </button>
      </div>

      {tab === 'address' ? (
        <>
          {/* Address card */}
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6 mb-8">
            <div className="flex items-center gap-2 mb-2">
              <Mail className="w-4 h-4 text-brand-600" />
              <p className="text-sm font-medium text-gray-700">Your test address for this run</p>
            </div>
            <div className="flex items-center gap-3 mt-3">
              <div className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-4 py-3 font-mono text-sm text-gray-800 select-all min-h-[46px] flex items-center">
                {reserving ? (
                  <span className="text-gray-400 flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating address…
                  </span>
                ) : (
                  reservedAddress || <span className="text-red-400">Failed to generate — refresh and try again</span>
                )}
              </div>
              <button
                onClick={handleCopy}
                disabled={!reservedAddress}
                className={clsx(
                  'inline-flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 shrink-0 disabled:opacity-40 disabled:cursor-not-allowed',
                  copied ? 'bg-green-600 text-white' : 'bg-brand-600 text-white hover:bg-brand-700'
                )}
              >
                {copied ? <><Check className="w-4 h-4" />Copied!</> : <><Copy className="w-4 h-4" />Copy</>}
              </button>
            </div>
            <p className="text-xs text-gray-400 mt-2">This address is unique to this test run. Send exactly one email to it.</p>
          </div>

          {/* Steps */}
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm divide-y divide-gray-100">
            <div className="px-6 py-4">
              <h2 className="text-sm font-semibold text-gray-900">How it works</h2>
            </div>
            {STEPS.map(({ number, icon: Icon, title, description }) => (
              <div key={number} className="flex gap-4 px-6 py-5">
                <div className="flex items-center justify-center w-9 h-9 rounded-full bg-brand-50 border border-brand-100 shrink-0 mt-0.5">
                  <span className="text-sm font-bold text-brand-600">{number}</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <Icon className="w-4 h-4 text-brand-500" />
                    <p className="text-sm font-semibold text-gray-900">{title}</p>
                  </div>
                  <p className="text-sm text-gray-500 leading-relaxed">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        /* Paste HTML form */
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="flex items-center gap-2.5 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="My email subject"
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">From</label>
              <input
                type="email"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                placeholder="sender@example.com"
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              HTML Content <span className="text-red-500">*</span>
            </label>
            <textarea
              value={html}
              onChange={(e) => setHtml(e.target.value)}
              placeholder={PLACEHOLDER_HTML}
              rows={14}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm font-mono text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? (
              <><Loader2 className="w-4 h-4 animate-spin" />Running test…</>
            ) : (
              <><Send className="w-4 h-4" />Run test</>
            )}
          </button>
        </form>
      )}
    </div>
  )
}
