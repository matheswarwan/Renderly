import { useState } from 'react'
import { X, ChevronLeft, ChevronRight, Loader2, AlertCircle, Monitor } from 'lucide-react'
import clsx from 'clsx'

function LightboxModal({ screenshots, initialIndex, onClose }) {
  const [index, setIndex] = useState(initialIndex)
  const current = screenshots[index]

  const prev = () => setIndex((i) => (i > 0 ? i - 1 : screenshots.length - 1))
  const next = () => setIndex((i) => (i < screenshots.length - 1 ? i + 1 : 0))

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative bg-white rounded-xl shadow-2xl max-w-4xl w-full mx-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center gap-2">
            <Monitor className="w-4 h-4 text-gray-500" />
            <span className="text-sm font-semibold text-gray-800">{current.client}</span>
            <span className="text-xs text-gray-400">
              {index + 1} / {screenshots.length}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md hover:bg-gray-200 transition-colors"
          >
            <X className="w-4 h-4 text-gray-600" />
          </button>
        </div>

        {/* Image */}
        <div className="relative bg-gray-100 flex items-center justify-center min-h-[500px] max-h-[70vh] overflow-auto">
          {current.screenshotUrl ? (
            <img
              src={current.screenshotUrl}
              alt={`${current.client} rendering`}
              className="max-w-full object-contain"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-gray-400 py-16">
              <AlertCircle className="w-8 h-8" />
              <p className="text-sm">Screenshot not available</p>
            </div>
          )}

          {/* Prev / Next */}
          {screenshots.length > 1 && (
            <>
              <button
                onClick={prev}
                className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-white/90 rounded-full shadow-md hover:bg-white transition-colors"
              >
                <ChevronLeft className="w-5 h-5 text-gray-700" />
              </button>
              <button
                onClick={next}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-white/90 rounded-full shadow-md hover:bg-white transition-colors"
              >
                <ChevronRight className="w-5 h-5 text-gray-700" />
              </button>
            </>
          )}
        </div>

        {/* Thumbnail strip */}
        {screenshots.length > 1 && (
          <div className="flex gap-2 px-4 py-3 overflow-x-auto border-t border-gray-200 bg-gray-50">
            {screenshots.map((s, i) => (
              <button
                key={s.client}
                onClick={() => setIndex(i)}
                className={clsx(
                  'shrink-0 rounded-md overflow-hidden border-2 transition-all',
                  i === index ? 'border-brand-600' : 'border-transparent opacity-60 hover:opacity-100'
                )}
              >
                {s.screenshotUrl ? (
                  <img src={s.screenshotUrl} alt={s.client} className="w-16 h-12 object-cover" />
                ) : (
                  <div className="w-16 h-12 bg-gray-200 flex items-center justify-center">
                    <Monitor className="w-4 h-4 text-gray-400" />
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function ScreenshotCard({ screenshot, onClick }) {
  const { client, screenshotUrl, status } = screenshot

  return (
    <div
      className={clsx(
        'bg-white rounded-xl border overflow-hidden shadow-sm transition-shadow',
        status === 'success' && screenshotUrl
          ? 'border-gray-200 hover:shadow-md cursor-pointer'
          : 'border-gray-200'
      )}
      onClick={status === 'success' && screenshotUrl ? onClick : undefined}
    >
      {/* Card header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-gray-100 bg-gray-50">
        <div className="flex items-center gap-2">
          <Monitor className="w-3.5 h-3.5 text-gray-500" />
          <span className="text-xs font-semibold text-gray-700">{client}</span>
        </div>
        <span
          className={clsx(
            'inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium',
            status === 'success'
              ? 'bg-green-50 text-green-700 ring-1 ring-green-200'
              : status === 'error'
              ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
              : 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
          )}
        >
          {status === 'success' ? 'Ready' : status === 'error' ? 'Failed' : 'Rendering…'}
        </span>
      </div>

      {/* Screenshot area */}
      <div className="relative bg-gray-50 flex items-center justify-center h-56 overflow-hidden">
        {status === 'pending' && (
          <div className="flex flex-col items-center gap-2 text-gray-400">
            <Loader2 className="w-6 h-6 animate-spin" />
            <p className="text-xs">Rendering…</p>
          </div>
        )}
        {status === 'error' && (
          <div className="flex flex-col items-center gap-2 text-red-400 px-4 text-center">
            <AlertCircle className="w-6 h-6" />
            <p className="text-xs text-red-500">Screenshot failed</p>
          </div>
        )}
        {status === 'success' && screenshotUrl && (
          <img
            src={screenshotUrl}
            alt={`${client} rendering preview`}
            className="w-full h-full object-cover object-top transition-transform duration-200 hover:scale-105"
          />
        )}
        {status === 'success' && !screenshotUrl && (
          <div className="flex flex-col items-center gap-2 text-gray-400">
            <Monitor className="w-6 h-6" />
            <p className="text-xs">No preview available</p>
          </div>
        )}

        {/* Click-to-expand hint */}
        {status === 'success' && screenshotUrl && (
          <div className="absolute inset-0 bg-black/0 hover:bg-black/10 transition-colors flex items-center justify-center">
            <span className="opacity-0 hover:opacity-100 text-white text-xs bg-black/50 px-2 py-1 rounded-full transition-opacity">
              Click to expand
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

export default function RenderingGrid({ screenshots = [] }) {
  const [lightboxIndex, setLightboxIndex] = useState(null)

  const viewableScreenshots = screenshots.filter(
    (s) => s.status === 'success' && s.screenshotUrl
  )

  if (screenshots.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
          <Monitor className="w-6 h-6 text-gray-400" />
        </div>
        <p className="text-sm font-medium text-gray-700 mb-1">No screenshots yet</p>
        <p className="text-xs text-gray-400">Screenshots will appear here as rendering completes.</p>
      </div>
    )
  }

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {screenshots.map((screenshot, i) => {
          const viewableIndex = viewableScreenshots.findIndex(
            (s) => s.client === screenshot.client
          )
          return (
            <ScreenshotCard
              key={screenshot.client}
              screenshot={screenshot}
              onClick={() => setLightboxIndex(viewableIndex >= 0 ? viewableIndex : 0)}
            />
          )
        })}
      </div>

      {lightboxIndex !== null && viewableScreenshots.length > 0 && (
        <LightboxModal
          screenshots={viewableScreenshots}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </>
  )
}
