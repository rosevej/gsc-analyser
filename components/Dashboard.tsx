'use client'

import { useEffect, useState } from 'react'
import { MetricCard } from './MetricCard'
import { RisingStars } from './RisingStars'
import { KeywordsTable } from './KeywordsTable'
import { ShootingStarsByPage } from './ShootingStarsByPage'
import { ShootingStarURLs } from './ShootingStarURLs'

type WeekMetrics = {
  clicks: number
  impressions: number
  ctr: number
  avgPosition: number
}

type DateRanges = {
  thisWeek: { startDate: string; endDate: string }
  lastWeek: { startDate: string; endDate: string }
}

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

type PageBreakdown = {
  page: string
  thisWeekClicks: number
  lastWeekClicks: number
  clicksDelta: number
  clicksGrowth: number | null
  thisWeekImpressions: number
  lastWeekImpressions: number
  thisWeekPosition: number
  lastWeekPosition: number
}

type ShootingStarEntry = {
  keyword: string
  clicksGrowth: number | null   // null = last week had 0 clicks
  thisWeekClicks: number
  lastWeekClicks: number
  pages: PageBreakdown[]
}

type AnalyticsData = {
  totals: { thisWeek: WeekMetrics; lastWeek: WeekMetrics; dateRanges: DateRanges; note: string }
  topKeywords: KeywordRow[]
  risingStars: KeywordRow[]
  newKeywords: KeywordRow[]
  shootingStarsByPage: ShootingStarEntry[]
}

export function Dashboard({
  siteUrl,
  onChangeSite,
}: {
  siteUrl: string
  onChangeSite: () => void
}) {
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'overview' | 'shooting' | 'shootingurls' | 'rising' | 'new' | 'all'>('overview')

  useEffect(() => {
    setLoading(true)
    setError(null)
    fetch(`/api/analytics?siteUrl=${encodeURIComponent(siteUrl)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        setData(d)
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [siteUrl])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        <span className="ml-3 text-gray-500">Fetching Search Console data…</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-red-700">
        <strong>Error:</strong> {error}
      </div>
    )
  }

  if (!data) return null

  const { totals, topKeywords, risingStars, newKeywords, shootingStarsByPage } = data
  const { thisWeek, lastWeek } = totals

  const pctChange = (curr: number, prev: number) =>
    prev > 0 ? ((curr - prev) / prev) * 100 : null

  const tabs = [
    { id: 'overview',     label: 'Overview' },
    { id: 'shooting',     label: `🌠 Keywords in Momentum` },
    { id: 'shootingurls', label: `🌠 URLs in Momentum` },
    { id: 'rising',       label: `Rising Stars (${risingStars.length})` },
    { id: 'new',          label: `New Keywords (${newKeywords.length})` },
    { id: 'all',          label: `All Keywords (${topKeywords.length})` },
  ] as const

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <button
              onClick={onChangeSite}
              className="text-sm text-blue-600 hover:underline flex items-center gap-1"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Properties
            </button>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 break-all">{siteUrl}</h2>
          <p className="text-sm text-gray-400 mt-0.5">
            This week: {totals.dateRanges.thisWeek.startDate} → {totals.dateRanges.thisWeek.endDate}
            &nbsp;&nbsp;|&nbsp;&nbsp;
            Last week: {totals.dateRanges.lastWeek.startDate} → {totals.dateRanges.lastWeek.endDate}
          </p>
        </div>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Clicks"
          value={thisWeek.clicks}
          prev={lastWeek.clicks}
          change={pctChange(thisWeek.clicks, lastWeek.clicks)}
          format="number"
        />
        <MetricCard
          label="Impressions"
          value={thisWeek.impressions}
          prev={lastWeek.impressions}
          change={pctChange(thisWeek.impressions, lastWeek.impressions)}
          format="number"
        />
        <MetricCard
          label="Avg CTR"
          value={thisWeek.ctr * 100}
          prev={lastWeek.ctr * 100}
          change={pctChange(thisWeek.ctr, lastWeek.ctr)}
          format="percent"
        />
        <MetricCard
          label="Avg Position"
          value={thisWeek.avgPosition}
          prev={lastWeek.avgPosition}
          change={pctChange(thisWeek.avgPosition, lastWeek.avgPosition)}
          format="position"
          invertChange
        />
      </div>
      <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
        ⚠️ Clicks &amp; impressions are from named queries only. Anonymous/low-volume queries are excluded by the GSC API, so these totals will be slightly lower than the GSC dashboard.
      </p>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-1 flex-wrap">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 text-sm font-medium rounded-t-lg border-b-2 transition-colors ${
                activeTab === tab.id
                  ? tab.id === 'shooting'
                    ? 'border-orange-500 text-orange-600'
                    : 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab content */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-semibold mb-1 flex items-center gap-2">
              <span>🌠</span> Shooting Stars by Page
            </h3>
            <p className="text-sm text-gray-500 mb-4">
              Keywords gaining the most clicks this week, with the pages driving them
            </p>
            <ShootingStarsByPage entries={shootingStarsByPage.slice(0, 10)} />
          </div>
          <div>
            <h3 className="text-lg font-semibold mb-3">Top Keywords This Week</h3>
            <KeywordsTable keywords={topKeywords.slice(0, 20)} />
          </div>
        </div>
      )}

      {activeTab === 'shooting' && (
        <div>
          <p className="text-sm text-gray-500 mb-4">
            All keywords that gained clicks this week vs last week — including those coming from 0 clicks or 0 impressions. Sorted by absolute click gain. Click a keyword to expand its pages.
          </p>
          <ShootingStarsByPage entries={shootingStarsByPage} />
        </div>
      )}

      {activeTab === 'shootingurls' && (
        <div>
          <p className="text-sm text-gray-500 mb-4">
            URLs ranked by total click gain this week. Expand any row to see the top 10 keywords driving that page's growth.
          </p>
          <ShootingStarURLs entries={shootingStarsByPage} />
        </div>
      )}

      {activeTab === 'rising' && (
        <div>
          <p className="text-sm text-gray-500 mb-4">
            Keywords with 30%+ click growth (min 1 click this week, not new)
          </p>
          <RisingStars keywords={risingStars} showAll />
        </div>
      )}

      {activeTab === 'new' && (
        <div>
          <p className="text-sm text-gray-500 mb-4">
            Keywords with clicks this week that had zero impressions in the prior 28 days
          </p>
          <KeywordsTable keywords={newKeywords} showNew />
        </div>
      )}

      {activeTab === 'all' && (
        <div>
          <p className="text-sm text-gray-500 mb-4">
            Top 50 keywords by clicks this week
          </p>
          <KeywordsTable keywords={topKeywords} />
        </div>
      )}
    </div>
  )
}
