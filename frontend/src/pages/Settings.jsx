import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Copy, Check, RefreshCw, Mail, ShieldCheck } from 'lucide-react'
import clsx from 'clsx'
import { useAuth } from '../context/AuthContext.jsx'

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // fallback: select input
    }
  }

  return (
    <button
      onClick={handleCopy}
      className={clsx(
        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all',
        copied
          ? 'bg-green-50 text-green-700 ring-1 ring-green-200'
          : 'bg-gray-100 text-gray-600 hover:bg-gray-200 ring-1 ring-gray-200'
      )}
    >
      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? 'Copied!' : 'Copy'}
    </button>
  )
}

function SettingsSection({ title, description, children }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 bg-gray-50">
        <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
        {description && <p className="text-xs text-gray-500 mt-0.5">{description}</p>}
      </div>
      <div className="px-6 py-5">{children}</div>
    </div>
  )
}

export default function Settings() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const TEST_ADDRESS = user?.testAddress || '…'
  const USER_EMAIL = user?.email || ''

  function handleSignOut() {
    logout()
    navigate('/login')
  }

  return (
    <div className="p-8 max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-0.5">Manage your account and test address</p>
      </div>

      {/* Test address */}
      <SettingsSection
        title="Your Test Address"
        description="Send any HTML email to this address to run a Renderly test."
      >
        <div className="flex items-center gap-3">
          <div className="flex-1 flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5">
            <Mail className="w-4 h-4 text-gray-400 shrink-0" />
            <code className="text-sm text-gray-800 font-mono select-all flex-1">
              {TEST_ADDRESS}
            </code>
          </div>
          <CopyButton text={TEST_ADDRESS} />
        </div>

        <div className="mt-4 flex items-center justify-between">
          <p className="text-xs text-gray-500">
            This is your unique inbound address. Emails sent here are distributed to all test mailboxes.
          </p>
          <div className="relative ml-4">
            <button
              disabled
              title="Address regeneration coming soon"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-100 text-gray-400 ring-1 ring-gray-200 cursor-not-allowed opacity-60"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Regenerate
            </button>
            <span className="absolute -top-7 left-1/2 -translate-x-1/2 text-xs bg-gray-800 text-white px-2 py-0.5 rounded whitespace-nowrap opacity-0 hover:opacity-100 pointer-events-none transition-opacity">
              Coming soon
            </span>
          </div>
        </div>
      </SettingsSection>

      {/* Account */}
      <SettingsSection
        title="Account"
        description="Your Renderly account details."
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-brand-600 flex items-center justify-center shrink-0">
            <span className="text-white font-semibold text-sm uppercase">
              {USER_EMAIL.charAt(0)}
            </span>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900">{USER_EMAIL}</p>
            <p className="text-xs text-gray-500">Free plan</p>
          </div>
        </div>
      </SettingsSection>

      {/* Security */}
      <SettingsSection
        title="Security"
        description="Manage your password and session."
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between py-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-gray-400" />
              <div>
                <p className="text-sm font-medium text-gray-800">Password</p>
                <p className="text-xs text-gray-500">Last changed: never</p>
              </div>
            </div>
            <button
              disabled
              className="text-xs text-brand-600 hover:text-brand-700 font-medium opacity-50 cursor-not-allowed"
              title="Coming soon"
            >
              Change password
            </button>
          </div>

          <div className="border-t border-gray-100 pt-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-800">Sign out</p>
              <p className="text-xs text-gray-500">Sign out of all sessions</p>
            </div>
            <button
              onClick={handleSignOut}
              className="text-xs text-red-500 hover:text-red-600 font-medium transition-colors"
            >
              Sign out
            </button>
          </div>
        </div>
      </SettingsSection>

      {/* About */}
      <SettingsSection title="About Renderly">
        <div className="space-y-2 text-xs text-gray-500">
          <div className="flex justify-between">
            <span>Version</span>
            <span className="font-mono">1.0.0-mvp</span>
          </div>
          <div className="flex justify-between">
            <span>License</span>
            <span>MIT — Open Source</span>
          </div>
          <div className="flex justify-between">
            <span>GitHub</span>
            <a
              href="https://github.com/your-org/renderly"
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-600 hover:underline"
            >
              your-org/renderly
            </a>
          </div>
        </div>
      </SettingsSection>
    </div>
  )
}
