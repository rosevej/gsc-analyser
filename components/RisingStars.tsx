'use client'

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'

type KeywordRow = {
  keyword: string
  thisWeek: { clicks: number; impressions: number; ctr: number; position: number }
  lastWeek: { clicks: number; impressions: number; ctr: number; position: number }
  clicksDelta: number
  clicksGrowth: number | null
}

export function RisingStars({
  keywords,
  showAll = false,
}: {
  keywords: KeywordRow[]
  showAll?: boolean
}) {
  if (keywords.length === 0) {
    return (
      <div className="bg-gray-50 rounded-xl p-8 text-center text-gray-400">
        No rising stars found this week. Keywords need 30%+ click growth to qualify.
      </div>
    )
  }

  const chartData = keywords.slice(0, 15).map((k) => ({
    name: k.keyword.length > 25 ? k.keyword.slice(0, 25) + '…' : k.keyword,
    growth: Math.round(k.clicksGrowth ?? 0),
    clicks: k.thisWeek.clicks,
  }))

  return (
    <div className="space-y-4">
      {/* Chart */}
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <p className="text-xs text-gray-400 mb-3">Click growth % (top {chartData.length})</p>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={chartData} layout="vertical" margin={{ left: 0, right: 40 }}>
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="name"
              width={180}
              tick={{ fontSize: 12 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              formatter={(v: number) => [`${v}%`, 'Growth']}
              cursor={{ fill: '#f1f5f9' }}
            />
            <Bar dataKey="growth" radius={[0, 4, 4, 0]} label={{ position: 'right', fontSize: 11 }}>
              {chartData.map((_, i) => (
                <Cell
                  key={i}
                  fill={i === 0 ? '#f97316' : i < 3 ? '#fb923c' : i < 7 ? '#fdba74' : '#fed7aa'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs text-gray-400 uppercase tracking-wider">
            <tr>
              <th className="text-left px-4 py-3">Keyword</th>
              <th className="text-right px-4 py-3">Clicks (this)</th>
              <th className="text-right px-4 py-3">Clicks (prev)</th>
              <th className="text-right px-4 py-3">Growth</th>
              <th className="text-right px-4 py-3">Position</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {(showAll ? keywords : keywords.slice(0, 20)).map((k) => (
              <tr key={k.keyword} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 font-medium text-gray-800 max-w-xs truncate">
                  {k.keyword}
                </td>
                <td className="px-4 py-3 text-right">{k.thisWeek.clicks.toLocaleString()}</td>
                <td className="px-4 py-3 text-right text-gray-400">
                  {k.lastWeek.clicks.toLocaleString()}
                </td>
                <td className="px-4 py-3 text-right">
                  <span className="inline-flex items-center text-xs font-semibold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">
                    +{Math.round(k.clicksGrowth ?? 0)}%
                  </span>
                </td>
                <td className="px-4 py-3 text-right text-gray-500">
                  {k.thisWeek.position.toFixed(1)}
                  {k.lastWeek.position > 0 && (
                    <span
                      className={`ml-1 text-xs ${
                        k.thisWeek.position < k.lastWeek.position
                          ? 'text-green-500'
                          : 'text-red-400'
                      }`}
                    >
                      {k.thisWeek.position < k.lastWeek.position ? '▲' : '▼'}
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
