'use client'

import React, { useMemo, useState } from 'react'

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
  clicksGrowth: number | null
  thisWeekClicks: number
  lastWeekClicks: number
  pages: PageBreakdown[]
}

type KeywordContributor = {
  keyword: string
  thisWeekClicks: number
  lastWeekClicks: number
  clicksDelta: number
  clicksGrowth: number | null
  thisWeekPosition: number
  lastWeekPosition: number
}

type PageEntry = {
  page: string
  totalThisWeekClicks: number
  totalLastWeekClicks: number
  totalClicksDelta: number
  keywords: KeywordContributor[]
}

function shortUrl(url: string) {
  try {
    const u = new URL(url)
    const path = u.pathname === '/' ? u.hostname : u.hostname + u.pathname
    return path.length > 65 ? path.slice(0, 62) + '…' : path
  } catch {
    return url.length > 65 ? url.slice(0, 62) + '…' : url
  }
}

function DeltaBadge({ value }: { value: number }) {
  return (
    <span className="font-semibold text-green-600">
      +{value.toLocaleString()}
    </span>
  )
}

function GrowthBadge({ value }: { value: number | null }) {
  if (value === null) {
    return (
      <span className="inline-flex items-center font-semibold rounded-full text-xs px-1.5 py-0.5 bg-blue-50 text-blue-600">
        ∞
      </span>
    )
  }
  const positive = value > 0
  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full text-xs px-1.5 py-0.5 ${
        positive ? 'bg-orange-50 text-orange-600' : 'bg-red-50 text-red-600'
      }`}
    >
      {positive ? '+' : ''}{Math.round(value)}%
    </span>
  )
}

export function ShootingStarURLs({ entries }: { entries: ShootingStarEntry[] }) {
  const [expandedPages, setExpandedPages] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState('')

  // Re-group by page: for each page accumulate keywords and total deltas
  const pageEntries: PageEntry[] = useMemo(() => {
    const pageMap = new Map<string, PageEntry>()

    for (const entry of entries) {
      for (const page of entry.pages) {
        if (!pageMap.has(page.page)) {
          pageMap.set(page.page, {
            page: page.page,
            totalThisWeekClicks: 0,
            totalLastWeekClicks: 0,
            totalClicksDelta: 0,
            keywords: [],
          })
        }
        const pe = pageMap.get(page.page)!
        pe.totalThisWeekClicks += page.thisWeekClicks
        pe.totalLastWeekClicks += page.lastWeekClicks
        pe.totalClicksDelta += page.clicksDelta
        pe.keywords.push({
          keyword: entry.keyword,
          thisWeekClicks: page.thisWeekClicks,
          lastWeekClicks: page.lastWeekClicks,
          clicksDelta: page.clicksDelta,
          clicksGrowth: page.clicksGrowth,
          thisWeekPosition: page.thisWeekPosition,
          lastWeekPosition: page.lastWeekPosition,
        })
      }
    }

    return Array.from(pageMap.values())
      .filter((p) => p.totalClicksDelta > 0)               // only pages with net click gain
      .map((p) => ({
        ...p,
        keywords: p.keywords
          .filter((k) => k.clicksDelta > 0)                // only keywords adding clicks
          .sort((a, b) => b.clicksDelta - a.clicksDelta)   // top contributors first
          .slice(0, 10),                                    // top 10 keywords per page
      }))
      .sort((a, b) => b.totalClicksDelta - a.totalClicksDelta) // pages by total gain
  }, [entries])

  const filtered = useMemo(() => {
    if (!search) return pageEntries
    const q = search.toLowerCase()
    return pageEntries.filter(
      (p) =>
        p.page.toLowerCase().includes(q) ||
        p.keywords.some((k) => k.keyword.toLowerCase().includes(q))
    )
  }, [pageEntries, search])

  const toggle = (page: string) =>
    setExpandedPages((prev) => {
      const next = new Set(prev)
      next.has(page) ? next.delete(page) : next.add(page)
      return next
    })

  const expandAll = () => setExpandedPages(new Set(filtered.map((p) => p.page)))
  const collapseAll = () => setExpandedPages(new Set())

  if (pageEntries.length === 0) {
    return (
      <div className="bg-gray-50 rounded-xl p-8 text-center text-gray-400">
        No shooting star URLs found this week.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <input
          type="text"
          placeholder="Filter by URL or keyword…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm w-72 focus:outline-none focus:ring-2 focus:ring-orange-400"
        />
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-400">{filtered.length} URLs</span>
          <div className="flex gap-2 text-sm">
            <button onClick={expandAll} className="text-gray-500 hover:text-gray-700 underline">
              Expand all
            </button>
            <span className="text-gray-300">|</span>
            <button onClick={collapseAll} className="text-gray-500 hover:text-gray-700 underline">
              Collapse all
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden overflow-x-auto">
        <table className="w-full text-sm min-w-[780px]">
          <thead className="bg-gray-50 text-xs text-gray-400 uppercase tracking-wider">
            <tr>
              <th className="text-left px-4 py-3">URL / Keyword</th>
              <th className="text-right px-3 py-3 whitespace-nowrap">+Clicks</th>
              <th className="text-right px-3 py-3 whitespace-nowrap">This wk</th>
              <th className="text-right px-3 py-3 whitespace-nowrap">Prev wk</th>
              <th className="text-right px-3 py-3">Growth</th>
              <th className="text-right px-3 py-3">Position</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((pe) => {
              const expanded = expandedPages.has(pe.page)
              return (
                <React.Fragment key={pe.page}>
                  {/* Page row */}
                  <tr
                    onClick={() => toggle(pe.page)}
                    className="cursor-pointer bg-orange-50/60 hover:bg-orange-100/60 transition-colors"
                  >
                    <td className="px-4 py-3 font-medium max-w-xs">
                      <span className="flex items-center gap-2">
                        <span className="text-orange-400 text-xs w-4 inline-block text-center select-none shrink-0">
                          {expanded ? '▼' : '▶'}
                        </span>
                        <a
                          href={pe.page}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="text-blue-600 hover:underline font-mono text-xs truncate"
                          title={pe.page}
                        >
                          {shortUrl(pe.page)}
                        </a>
                        <span className="text-xs text-gray-400 font-normal shrink-0">
                          ({pe.keywords.length} keyword{pe.keywords.length !== 1 ? 's' : ''})
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-green-600">
                      +{pe.totalClicksDelta.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right font-medium">
                      {pe.totalThisWeekClicks.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right text-gray-400">
                      {pe.totalLastWeekClicks.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right text-gray-300">—</td>
                    <td className="px-3 py-3 text-right text-gray-300">—</td>
                  </tr>

                  {/* Keyword breakdown rows */}
                  {expanded && pe.keywords.map((kw) => {
                    const posImproved =
                      kw.thisWeekPosition > 0 &&
                      kw.lastWeekPosition > 0 &&
                      kw.thisWeekPosition < kw.lastWeekPosition

                    return (
                      <tr
                        key={`${pe.page}\x00${kw.keyword}`}
                        className="bg-white hover:bg-orange-50/20 transition-colors"
                      >
                        <td className="pl-10 pr-3 py-2.5 text-gray-700 max-w-xs">
                          <span className="truncate block text-xs" title={kw.keyword}>
                            {kw.keyword}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <DeltaBadge value={kw.clicksDelta} />
                        </td>
                        <td className="px-3 py-2.5 text-right text-sm font-medium">
                          {kw.thisWeekClicks.toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 text-right text-sm text-gray-400">
                          {kw.lastWeekClicks.toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <GrowthBadge value={kw.clicksGrowth} />
                        </td>
                        <td className="px-3 py-2.5 text-right text-xs text-gray-500">
                          {kw.thisWeekPosition > 0 ? (
                            <span className="flex items-center justify-end gap-1">
                              {kw.thisWeekPosition.toFixed(1)}
                              {kw.lastWeekPosition > 0 && (
                                <span className={posImproved ? 'text-green-500' : 'text-red-400'}>
                                  {posImproved ? '▲' : '▼'}
                                </span>
                              )}
                            </span>
                          ) : '—'}
                        </td>
                      </tr>
                    )
                  })}
                </React.Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
