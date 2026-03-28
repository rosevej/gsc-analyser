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

type FlatRow = PageBreakdown & { keyword: string }

type Suggestion = { title: string; detail: string }

type MagicChange = {
  action: string
  target: string
  current?: string
  proposed: string
}

type MagicState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; changes: MagicChange[] }
  | { status: 'error'; message: string }

type OptimiseState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; suggestions: Suggestion[] }
  | { status: 'error'; message: string }

function rowKey(keyword: string, page: string) {
  return `${keyword}\x00${page}`
}

function magicKey(keyword: string, page: string, idx: number) {
  return `${keyword}\x00${page}\x00${idx}`
}

function shortUrl(url: string) {
  try {
    const u = new URL(url)
    const p = u.pathname === '/' ? u.hostname : u.hostname + u.pathname
    return p.length > 60 ? p.slice(0, 57) + '…' : p
  } catch {
    return url.length > 60 ? url.slice(0, 57) + '…' : url
  }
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

const ACTION_COLOURS: Record<string, string> = {
  Rewrite:     'bg-amber-100 text-amber-700',
  Add:         'bg-green-100 text-green-700',
  Remove:      'bg-red-100 text-red-700',
  Move:        'bg-blue-100 text-blue-700',
  Restructure: 'bg-purple-100 text-purple-700',
  Note:        'bg-gray-100 text-gray-600',
}

function MagicPanel({
  state,
  onDismiss,
}: {
  state: MagicState
  onDismiss: () => void
}) {
  if (state.status === 'idle') return null

  return (
    <div className="mt-3 rounded-xl border border-violet-200 bg-violet-50/60 p-4">
      {state.status === 'loading' && (
        <div className="flex items-center gap-2 text-sm text-violet-600">
          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
          </svg>
          Generating specific edits…
        </div>
      )}
      {state.status === 'error' && (
        <p className="text-sm text-red-600"><strong>Error:</strong> {state.message}</p>
      )}
      {state.status === 'done' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-violet-700 uppercase tracking-wider">Specific changes to make</p>
            <button onClick={onDismiss} className="text-violet-400 hover:text-violet-600 text-xs underline">
              Dismiss
            </button>
          </div>
          <ol className="space-y-3">
            {state.changes.map((c, i) => {
              const colour = ACTION_COLOURS[c.action] ?? 'bg-gray-100 text-gray-600'
              return (
                <li key={i} className="flex gap-3">
                  <span className="mt-0.5 flex-shrink-0 w-5 h-5 rounded-full bg-violet-200 text-violet-700 text-xs font-bold flex items-center justify-center">
                    {i + 1}
                  </span>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${colour}`}>
                        {c.action}
                      </span>
                      <span className="text-xs font-semibold text-gray-700">{c.target}</span>
                    </div>
                    {c.current && (
                      <p className="text-xs text-gray-500 bg-white border border-gray-200 rounded px-2 py-1 font-mono line-through">
                        {c.current}
                      </p>
                    )}
                    <p className="text-sm text-gray-700 bg-white border border-violet-200 rounded px-2 py-1">
                      {c.proposed}
                    </p>
                  </div>
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </div>
  )
}

function SuggestionPanel({
  state,
  keyword,
  page,
  onDismiss,
  magicStates,
  onMagic,
  onMagicDismiss,
}: {
  state: OptimiseState
  keyword: string
  page: string
  onDismiss: () => void
  magicStates: Map<string, MagicState>
  onMagic: (idx: number, title: string, detail: string) => void
  onMagicDismiss: (idx: number) => void
}) {
  if (state.status === 'idle') return null

  return (
    <tr>
      <td colSpan={9} className="px-4 pb-3 pt-0">
        <div className="ml-4 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
          {state.status === 'loading' && (
            <div className="flex items-center gap-2 text-sm text-indigo-600">
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              Fetching page & analysing…
            </div>
          )}

          {state.status === 'error' && (
            <p className="text-sm text-red-600">
              <strong>Error:</strong> {state.message}
            </p>
          )}

          {state.status === 'done' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wider">
                  Top optimisations for <em>"{keyword}"</em>
                </p>
                <button
                  onClick={onDismiss}
                  className="text-indigo-400 hover:text-indigo-600 text-xs underline"
                >
                  Dismiss
                </button>
              </div>
              <ol className="space-y-4">
                {state.suggestions.map((s, i) => {
                  const mk = magicKey(keyword, page, i)
                  const ms = magicStates.get(mk) ?? { status: 'idle' }
                  return (
                    <li key={i} className="flex gap-3">
                      <span className="mt-0.5 flex-shrink-0 w-5 h-5 rounded-full bg-indigo-200 text-indigo-700 text-xs font-bold flex items-center justify-center">
                        {i + 1}
                      </span>
                      <div className="flex-1">
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div>
                            <p className="text-sm font-semibold text-gray-800">{s.title}</p>
                            <p className="text-sm text-gray-600">{s.detail}</p>
                          </div>
                          <button
                            onClick={() => {
                              if (ms.status === 'done') {
                                onMagicDismiss(i)
                              } else {
                                onMagic(i, s.title, s.detail)
                              }
                            }}
                            disabled={ms.status === 'loading'}
                            className={`flex-shrink-0 inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border transition-colors ${
                              ms.status === 'done'
                                ? 'bg-violet-100 border-violet-300 text-violet-700 hover:bg-violet-200'
                                : ms.status === 'loading'
                                ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-wait'
                                : 'bg-white border-gray-200 text-gray-500 hover:border-violet-400 hover:text-violet-600 hover:bg-violet-50'
                            }`}
                          >
                            {ms.status === 'loading' ? (
                              <>
                                <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24" fill="none">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                                </svg>
                                Working…
                              </>
                            ) : (
                              <>🪄 {ms.status === 'done' ? 'Hide edits' : 'Do magic'}</>
                            )}
                          </button>
                        </div>
                        <MagicPanel
                          state={ms}
                          onDismiss={() => onMagicDismiss(i)}
                        />
                      </div>
                    </li>
                  )
                })}
              </ol>
            </div>
          )}
        </div>
      </td>
    </tr>
  )
}

export function ShootingStarsByPage({ entries }: { entries: ShootingStarEntry[] }) {
  const [search, setSearch] = useState('')
  const [optimiseStates, setOptimiseStates] = useState<Map<string, OptimiseState>>(new Map())
  const [magicStates, setMagicStates] = useState<Map<string, MagicState>>(new Map())

  const rows: FlatRow[] = useMemo(() => {
    const flat: FlatRow[] = []
    for (const entry of entries) {
      for (const page of entry.pages) {
        if (page.clicksDelta > 0) {
          flat.push({ keyword: entry.keyword, ...page })
        }
      }
    }
    return flat.sort((a, b) => b.clicksDelta - a.clicksDelta)
  }, [entries])

  const filtered = useMemo(() => {
    if (!search) return rows
    const q = search.toLowerCase()
    return rows.filter(
      (r) => r.keyword.toLowerCase().includes(q) || r.page.toLowerCase().includes(q)
    )
  }, [rows, search])

  const getOptState = (keyword: string, page: string): OptimiseState =>
    optimiseStates.get(rowKey(keyword, page)) ?? { status: 'idle' }

  const setOptState = (keyword: string, page: string, s: OptimiseState) =>
    setOptimiseStates(prev => new Map(prev).set(rowKey(keyword, page), s))

  const getMagicState = (keyword: string, page: string, idx: number): MagicState =>
    magicStates.get(magicKey(keyword, page, idx)) ?? { status: 'idle' }

  const setMagicStateById = (keyword: string, page: string, idx: number, s: MagicState) =>
    setMagicStates(prev => new Map(prev).set(magicKey(keyword, page, idx), s))

  const handleOptimise = async (keyword: string, page: string) => {
    const current = getOptState(keyword, page)
    if (current.status === 'done') {
      setOptState(keyword, page, { status: 'idle' })
      return
    }
    setOptState(keyword, page, { status: 'loading' })
    try {
      const res = await fetch(
        `/api/optimize?keyword=${encodeURIComponent(keyword)}&url=${encodeURIComponent(page)}`
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Unknown error')
      setOptState(keyword, page, { status: 'done', suggestions: data.suggestions })
    } catch (err) {
      setOptState(keyword, page, {
        status: 'error',
        message: err instanceof Error ? err.message : String(err),
      })
    }
  }

  const handleMagic = async (keyword: string, page: string, idx: number, title: string, detail: string) => {
    const current = getMagicState(keyword, page, idx)
    if (current.status === 'done') {
      setMagicStateById(keyword, page, idx, { status: 'idle' })
      return
    }
    setMagicStateById(keyword, page, idx, { status: 'loading' })
    try {
      const res = await fetch(
        `/api/magic?keyword=${encodeURIComponent(keyword)}&url=${encodeURIComponent(page)}&suggestion_title=${encodeURIComponent(title)}&suggestion_detail=${encodeURIComponent(detail)}`
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Unknown error')
      setMagicStateById(keyword, page, idx, { status: 'done', changes: data.changes })
    } catch (err) {
      setMagicStateById(keyword, page, idx, {
        status: 'error',
        message: err instanceof Error ? err.message : String(err),
      })
    }
  }

  if (entries.length === 0) {
    return (
      <div className="bg-gray-50 rounded-xl p-8 text-center text-gray-400">
        No shooting star keywords found this week.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <input
          type="text"
          placeholder="Filter by keyword or URL…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm w-72 focus:outline-none focus:ring-2 focus:ring-orange-400"
        />
        <span className="text-xs text-gray-400">{filtered.length} keyword–page combinations</span>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden overflow-x-auto">
        <table className="w-full text-sm min-w-[860px]">
          <thead className="bg-gray-50 text-xs text-gray-400 uppercase tracking-wider">
            <tr>
              <th className="text-left px-4 py-3">Keyword</th>
              <th className="text-left px-4 py-3">Page</th>
              <th className="text-right px-3 py-3 whitespace-nowrap">+Clicks</th>
              <th className="text-right px-3 py-3 whitespace-nowrap">This wk</th>
              <th className="text-right px-3 py-3 whitespace-nowrap">Prev wk</th>
              <th className="text-right px-3 py-3">Growth</th>
              <th className="text-right px-3 py-3">Impr.</th>
              <th className="text-right px-3 py-3">Position</th>
              <th className="px-3 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((row, i) => {
              const posImproved =
                row.thisWeekPosition > 0 &&
                row.lastWeekPosition > 0 &&
                row.thisWeekPosition < row.lastWeekPosition

              const key = rowKey(row.keyword, row.page)
              const optState = getOptState(row.keyword, row.page)
              const isActive = optState.status !== 'idle'

              // Build per-suggestion magic state map for this row
              const rowMagicStates = new Map<string, MagicState>()
              if (optState.status === 'done') {
                optState.suggestions.forEach((_, idx) => {
                  const mk = magicKey(row.keyword, row.page, idx)
                  rowMagicStates.set(mk, magicStates.get(mk) ?? { status: 'idle' })
                })
              }

              return (
                <React.Fragment key={`${key}\x00${i}`}>
                  <tr className={`transition-colors ${isActive ? 'bg-indigo-50/40' : 'hover:bg-gray-50'}`}>
                    <td className="px-4 py-3 font-medium text-gray-800 max-w-[200px]">
                      <span className="truncate block" title={row.keyword}>{row.keyword}</span>
                    </td>
                    <td className="px-4 py-3 max-w-[240px]">
                      <a
                        href={row.page}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline font-mono text-xs truncate block"
                        title={row.page}
                      >
                        {shortUrl(row.page)}
                      </a>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span className="font-semibold text-green-600">
                        +{row.clicksDelta.toLocaleString()}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-medium">
                      {row.thisWeekClicks.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right text-gray-400">
                      {row.lastWeekClicks.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <GrowthBadge value={row.clicksGrowth} />
                    </td>
                    <td className="px-3 py-3 text-right text-gray-500 text-xs">
                      {row.thisWeekImpressions.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right text-gray-500 text-xs">
                      {row.thisWeekPosition > 0 ? (
                        <span className="flex items-center justify-end gap-1">
                          {row.thisWeekPosition.toFixed(1)}
                          {row.lastWeekPosition > 0 && (
                            <span className={posImproved ? 'text-green-500' : 'text-red-400'}>
                              {posImproved ? '▲' : '▼'}
                            </span>
                          )}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => handleOptimise(row.keyword, row.page)}
                        disabled={optState.status === 'loading'}
                        title="Analyse this page with AI and get SEO recommendations"
                        className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border transition-colors ${
                          optState.status === 'done'
                            ? 'bg-indigo-100 border-indigo-300 text-indigo-700 hover:bg-indigo-200'
                            : optState.status === 'loading'
                            ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-wait'
                            : 'bg-white border-gray-200 text-gray-500 hover:border-indigo-400 hover:text-indigo-600 hover:bg-indigo-50'
                        }`}
                      >
                        {optState.status === 'loading' ? (
                          <>
                            <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24" fill="none">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                            </svg>
                            Analysing…
                          </>
                        ) : (
                          <>✨ {optState.status === 'done' ? 'Hide tips' : 'Optimise'}</>
                        )}
                      </button>
                    </td>
                  </tr>

                  {isActive && (
                    <SuggestionPanel
                      state={optState}
                      keyword={row.keyword}
                      page={row.page}
                      onDismiss={() => setOptState(row.keyword, row.page, { status: 'idle' })}
                      magicStates={rowMagicStates}
                      onMagic={(idx, title, detail) => handleMagic(row.keyword, row.page, idx, title, detail)}
                      onMagicDismiss={(idx) => setMagicStateById(row.keyword, row.page, idx, { status: 'idle' })}
                    />
                  )}
                </React.Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
