'use client'

type Props = {
  label: string
  value: number
  prev: number
  change: number | null
  format: 'number' | 'percent' | 'position'
  invertChange?: boolean
}

function fmt(value: number, format: 'number' | 'percent' | 'position'): string {
  if (format === 'percent') return `${value.toFixed(1)}%`
  if (format === 'position') return value.toFixed(1)
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`
  return value.toLocaleString()
}

export function MetricCard({ label, value, prev, change, format, invertChange }: Props) {
  const isPositive = change !== null ? (invertChange ? change < 0 : change > 0) : null
  const isNeutral = change === null || Math.abs(change) < 0.5

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5">
      <p className="text-sm text-gray-500 mb-1">{label}</p>
      <p className="text-2xl font-bold text-gray-900">{fmt(value, format)}</p>
      <div className="flex items-center gap-2 mt-2">
        <span className="text-xs text-gray-400">vs {fmt(prev, format)}</span>
        {!isNeutral && change !== null && (
          <span
            className={`inline-flex items-center text-xs font-medium px-1.5 py-0.5 rounded-full ${
              isPositive
                ? 'bg-green-50 text-green-700'
                : 'bg-red-50 text-red-700'
            }`}
          >
            {isPositive ? '▲' : '▼'} {Math.abs(change).toFixed(1)}%
          </span>
        )}
      </div>
    </div>
  )
}
