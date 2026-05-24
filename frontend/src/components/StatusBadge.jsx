import { Clock, Loader2, CheckCircle2, XCircle } from 'lucide-react'
import clsx from 'clsx'

const STATUS_CONFIG = {
  pending: {
    label: 'Pending',
    icon: Clock,
    className: 'bg-gray-100 text-gray-600 ring-1 ring-gray-200',
    iconClass: 'text-gray-400',
  },
  processing: {
    label: 'Processing',
    icon: Loader2,
    className: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200',
    iconClass: 'text-blue-500 animate-spin',
  },
  complete: {
    label: 'Complete',
    icon: CheckCircle2,
    className: 'bg-green-50 text-green-700 ring-1 ring-green-200',
    iconClass: 'text-green-500',
  },
  error: {
    label: 'Error',
    icon: XCircle,
    className: 'bg-red-50 text-red-700 ring-1 ring-red-200',
    iconClass: 'text-red-500',
  },
}

export default function StatusBadge({ status }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.pending
  const Icon = config.icon

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium',
        config.className
      )}
    >
      <Icon className={clsx('w-3.5 h-3.5 shrink-0', config.iconClass)} />
      {config.label}
    </span>
  )
}
