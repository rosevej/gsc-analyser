'use client'

import { useState } from 'react'

type KeywordRow = {
  keyword: string
  thisWeek: { clicks: number; impressions: number; ctr: number; position: number }
  lastWeek: { clicks: number; impressions: number; ctr: number; position: number }
  clicksDelta: number
  clicksGrowth: number | null
  impressionsDelta: number
  impressionsGrowth: number | null
  positionDelta: number
  isNew: boolean
}

type SortKey = 'clicks' | 'impressions' | 'ctr' | 'position' | 'clicksGrowth'

function DeltaBadge({ value, invert = false }: { value: number | null; invert?: boolean }) {
  if (value === null || Math.abs(value) < 0.5) return null
  const positive = invert ? value < 0 : value > 0
  return (
    <span
      className={`ml-1 text-xs ${positive ? 'text-green-600' : 'text-red-500'}`}
    >
      {positive ? '▲' : '▼'} {Math.abs(Math.round(value))}%
    </span>
  )
}

export function KeywordsTable({ keywords, showNew = false }: { keywords: KeywordRow[]; showNew?: boolean }) {
  const [sortKey, setSortKey] = useState<SortKey>('clicks')
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc')
  const [search, setSearch] = useState('')

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  const filtered = keywords
    .filter((k) => !search || k.keyword.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      let va = 0, vb = 0
      if (sortKey === 'clicks') { va = a.thisWeek.clicks; vb = b.thisWeek.clicks }
      if (sortKey === 'impressions') { va = a.thisWeek.impressions; vb = b.thisWeek.impressions }
      if (sortKey === 'ctr') { va = a.thisWeek.ctr; vb = b.thisWeek.ctr }
      if (sortKey === 'position') { va = a.thisWeek.position; vb = b.thisWeek.position }
      if (sortKey === 'clicksGrowth') { va = a.clicksGrowth ?? 0; vb = b.clicksGrowth ?? 0 }
      return sortDir === 'desc' ? vb - va : va - vb
    })

  const SortHeader = ({ col, label }: { col: SortKey; label: string }) => (
    <th
      onClick={() => toggleSort(col)}
      className="text-right px-4 py-3 cursor-pointer select-none hover:text-gray-700 whitespace-nowrap"
    >
      {label} {sortKey === col ? (sortDir === 'desc' ? '↓' : '↑') : ''}
    </th>
  )

  if (keywords.length === 0) {
    return (
      <div className="bg-gray-50 rounded-xl p-8 text-center text-gray-400">
        No keywords found.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <input
        type="text"
        placeholder="Filter keywords..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full max-w-xs border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm min-w-[640px]">
          <thead className="bg-gray-50 text-xs text-gray-400 uppercase tracking-wider">
            <tr>
              <th className="text-left px-4 py-3">Keyword</th>
              <SortHeader col="clicks" label="Clicks" />
              <SortHeader col="impressions" label="Impr." />
              <SortHeader col="ctr" label="CTR" />
              <SortHeader col="position" label="Position" />
              <SortHeader col="clicksGrowth" label="Growth" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((k) => (
              <tr key={k.keyword} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 font-medium text-gray-800 max-w-[240px] truncate">
                  {k.keyword}
                  {showNew && k.isNew && (
                    <span className="ml-2 text-xs bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded-full">
                      new
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {k.thisWeek.clicks.toLocaleString()}
                  <DeltaBadge value={k.clicksGrowth} />
                </td>
                <td className="px-4 py-3 text-right">
                  {k.thisWeek.impressions.toLocaleString()}
                  <DeltaBadge value={k.impressionsGrowth} />
                </td>
                <td className="px-4 py-3 text-right">
                  {(k.thisWeek.ctr * 100).toFixed(1)}%
                </td>
                <td className="px-4 py-3 text-right">
                  {k.thisWeek.position.toFixed(1)}
                  {k.lastWeek.position > 0 && (
                    <span
                      className={`ml-1 text-xs ${
                        k.positionDelta > 0.5
                          ? 'text-green-500'
                          : k.positionDelta < -0.5
                          ? 'text-red-400'
                          : 'text-gray-300'
                      }`}
                    >
                      {k.positionDelta > 0.5 ? '▲' : k.positionDelta < -0.5 ? '▼' : '–'}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {k.clicksGrowth !== null ? (
                    <span
                      className={`text-xs font-medium ${
                        k.clicksGrowth > 0 ? 'text-green-600' : 'text-red-500'
                      }`}
                    >
                      {k.clicksGrowth > 0 ? '+' : ''}{Math.round(k.clicksGrowth)}%
                    </span>
                  ) : (
                    <span className="text-gray-300 text-xs">—</span>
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
