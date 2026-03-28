import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { google } from 'googleapis'
import { NextRequest, NextResponse } from 'next/server'

type GSCRow = {
  keys?: string[] | null
  clicks?: number | null
  impressions?: number | null
  ctr?: number | null
  position?: number | null
}

function getDateRange(offsetDays: number, spanDays: number): { startDate: string; endDate: string } {
  const end = new Date()
  end.setDate(end.getDate() - offsetDays)
  const start = new Date(end)
  start.setDate(start.getDate() - (spanDays - 1))
  return {
    startDate: start.toISOString().split('T')[0],
    endDate: end.toISOString().split('T')[0],
  }
}

async function fetchDimension(
  searchconsole: ReturnType<typeof google.searchconsole>,
  siteUrl: string,
  startDate: string,
  endDate: string,
  dimensions: string[],
): Promise<GSCRow[]> {
  const PAGE_SIZE = 25000
  const allRows: GSCRow[] = []
  let startRow = 0

  while (true) {
    const res = await searchconsole.searchanalytics.query({
      siteUrl,
      requestBody: { startDate, endDate, dimensions, rowLimit: PAGE_SIZE, startRow, dataState: 'all' },
    })
    const rows = res.data.rows ?? []
    allRows.push(...rows)
    if (rows.length < PAGE_SIZE) break
    startRow += PAGE_SIZE
  }

  return allRows
}

type MetricRow = { clicks: number; impressions: number; ctr: number; position: number }

function toMetric(r: GSCRow): MetricRow {
  return {
    clicks: r.clicks ?? 0,
    impressions: r.impressions ?? 0,
    ctr: r.ctr ?? 0,
    position: r.position ?? 0,
  }
}

function aggregateRows(rows: GSCRow[]) {
  const totalClicks = rows.reduce((s, r) => s + (r.clicks ?? 0), 0)
  const totalImpressions = rows.reduce((s, r) => s + (r.impressions ?? 0), 0)
  const ctr = totalImpressions > 0 ? totalClicks / totalImpressions : 0
  const weightedPositionSum = rows.reduce((s, r) => s + (r.position ?? 0) * (r.impressions ?? 0), 0)
  const avgPosition = totalImpressions > 0 ? weightedPositionSum / totalImpressions : 0
  return { clicks: totalClicks, impressions: totalImpressions, ctr, avgPosition }
}

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.accessToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const siteUrl = searchParams.get('siteUrl')
  if (!siteUrl) {
    return NextResponse.json({ error: 'siteUrl is required' }, { status: 400 })
  }

  try {
    const auth = new google.auth.OAuth2()
    auth.setCredentials({ access_token: session.accessToken })
    const sc = google.searchconsole({ version: 'v1', auth })

    const thisWeek = getDateRange(3, 7)
    const lastWeek = getDateRange(10, 7)
    const extended = getDateRange(10, 28) // for new-keyword classification

    // Fetch query-only + query+page in parallel for both weeks
    const [thisQueryRows, lastQueryRows, extendedQueryRows, thisQPRows, lastQPRows] =
      await Promise.all([
        fetchDimension(sc, siteUrl, thisWeek.startDate, thisWeek.endDate, ['query']),
        fetchDimension(sc, siteUrl, lastWeek.startDate, lastWeek.endDate, ['query']),
        fetchDimension(sc, siteUrl, extended.startDate, extended.endDate, ['query']),
        fetchDimension(sc, siteUrl, thisWeek.startDate, thisWeek.endDate, ['query', 'page']),
        fetchDimension(sc, siteUrl, lastWeek.startDate, lastWeek.endDate, ['query', 'page']),
      ])

    // ── keyword-level maps ──────────────────────────────────────────────────
    const thisKwMap = new Map<string, MetricRow>()
    const lastKwMap = new Map<string, MetricRow>()
    const extendedSeen = new Set<string>()

    for (const r of thisQueryRows) if (r.keys?.[0]) thisKwMap.set(r.keys[0], toMetric(r))
    for (const r of lastQueryRows) if (r.keys?.[0]) lastKwMap.set(r.keys[0], toMetric(r))
    for (const r of extendedQueryRows) if (r.keys?.[0]) extendedSeen.add(r.keys[0])

    // ── query+page maps  key = "query\x00page" ──────────────────────────────
    // Also build keyword → Set<page> for fast lookup
    const thisQPMap = new Map<string, MetricRow>()   // `kw\x00page` → metrics
    const lastQPMap = new Map<string, MetricRow>()
    const thisKwPages = new Map<string, Set<string>>() // keyword → pages seen this week
    const lastKwPages = new Map<string, Set<string>>()

    for (const r of thisQPRows) {
      const kw = r.keys?.[0]; const page = r.keys?.[1]
      if (!kw || !page) continue
      thisQPMap.set(`${kw}\x00${page}`, toMetric(r))
      if (!thisKwPages.has(kw)) thisKwPages.set(kw, new Set())
      thisKwPages.get(kw)!.add(page)
    }
    for (const r of lastQPRows) {
      const kw = r.keys?.[0]; const page = r.keys?.[1]
      if (!kw || !page) continue
      lastQPMap.set(`${kw}\x00${page}`, toMetric(r))
      if (!lastKwPages.has(kw)) lastKwPages.set(kw, new Set())
      lastKwPages.get(kw)!.add(page)
    }

    // ── keyword stats ───────────────────────────────────────────────────────
    type KeywordData = {
      keyword: string
      thisWeek: MetricRow
      lastWeek: MetricRow
      clicksDelta: number
      clicksGrowth: number | null
      impressionsDelta: number
      impressionsGrowth: number | null
      positionDelta: number
      isNew: boolean
    }

    const allKeywords = new Set([...thisKwMap.keys(), ...lastKwMap.keys()])
    const keywords: KeywordData[] = []

    for (const kw of allKeywords) {
      const tw = thisKwMap.get(kw) ?? { clicks: 0, impressions: 0, ctr: 0, position: 0 }
      const lw = lastKwMap.get(kw) ?? { clicks: 0, impressions: 0, ctr: 0, position: 0 }
      keywords.push({
        keyword: kw,
        thisWeek: tw,
        lastWeek: lw,
        clicksDelta: tw.clicks - lw.clicks,
        clicksGrowth: lw.clicks > 0 ? ((tw.clicks - lw.clicks) / lw.clicks) * 100 : null,
        impressionsDelta: tw.impressions - lw.impressions,
        impressionsGrowth: lw.impressions > 0 ? ((tw.impressions - lw.impressions) / lw.impressions) * 100 : null,
        positionDelta: lw.position - tw.position,
        isNew: !extendedSeen.has(kw),
      })
    }

    const risingStars = keywords
      .filter((k) => k.thisWeek.clicks > 0 && !k.isNew && k.clicksGrowth !== null && k.clicksGrowth > 30)
      .sort((a, b) => (b.clicksGrowth ?? 0) - (a.clicksGrowth ?? 0))
      .slice(0, 20)

    // Shooting stars = every keyword that gained clicks vs last week,
    // including those coming from 0 clicks or 0 impressions.
    // Sorted by absolute click gain (most additional clicks first).
    const shootingStarsSource = keywords
      .filter((k) => k.clicksDelta > 0)
      .sort((a, b) => b.clicksDelta - a.clicksDelta)
      .slice(0, 50)

    // ── shooting stars: rising keywords with their page-level breakdown ──────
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

    const shootingStarsByPage: ShootingStarEntry[] = shootingStarsSource.map((star) => {
      const kw = star.keyword
      // Union of pages seen this week or last week for this keyword
      const allPages = new Set([
        ...(thisKwPages.get(kw) ?? []),
        ...(lastKwPages.get(kw) ?? []),
      ])

      const pages: PageBreakdown[] = []
      for (const page of allPages) {
        const tw = thisQPMap.get(`${kw}\x00${page}`) ?? { clicks: 0, impressions: 0, ctr: 0, position: 0 }
        const lw = lastQPMap.get(`${kw}\x00${page}`) ?? { clicks: 0, impressions: 0, ctr: 0, position: 0 }
        pages.push({
          page,
          thisWeekClicks: tw.clicks,
          lastWeekClicks: lw.clicks,
          clicksDelta: tw.clicks - lw.clicks,
          clicksGrowth: lw.clicks > 0 ? ((tw.clicks - lw.clicks) / lw.clicks) * 100 : null,
          thisWeekImpressions: tw.impressions,
          lastWeekImpressions: lw.impressions,
          thisWeekPosition: tw.position,
          lastWeekPosition: lw.position,
        })
      }

      // Sort pages by this week's clicks desc, so biggest contributor is first
      pages.sort((a, b) => b.thisWeekClicks - a.thisWeekClicks)

      return {
        keyword: kw,
        clicksGrowth: star.clicksGrowth, // may be null when lastWeek.clicks === 0
        thisWeekClicks: star.thisWeek.clicks,
        lastWeekClicks: star.lastWeek.clicks,
        pages,
      }
    })

    const newKeywords = keywords
      .filter((k) => k.isNew && k.thisWeek.clicks > 0)
      .sort((a, b) => b.thisWeek.clicks - a.thisWeek.clicks)
      .slice(0, 10)

    const topKeywords = [...keywords]
      .filter((k) => k.thisWeek.clicks > 0)
      .sort((a, b) => b.thisWeek.clicks - a.thisWeek.clicks)
      .slice(0, 50)

    const totals = {
      thisWeek: aggregateRows(thisQueryRows),
      lastWeek: aggregateRows(lastQueryRows),
      dateRanges: { thisWeek, lastWeek },
      note: 'Totals exclude anonymous queries (GSC API limitation with query dimension)',
    }

    return NextResponse.json({ totals, topKeywords, risingStars, newKeywords, shootingStarsByPage })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch analytics'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
