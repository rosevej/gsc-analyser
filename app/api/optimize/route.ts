import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import OpenAI from 'openai'
import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

// Read API key directly from .env.local as a reliable fallback
function getOpenAIKey(): string {
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY
  try {
    const envFile = fs.readFileSync(path.join(process.cwd(), '.env.local'), 'utf-8')
    const match = envFile.match(/^OPENAI_API_KEY=(.+)$/m)
    return match?.[1]?.trim() ?? ''
  } catch {
    return ''
  }
}

// Extract meaningful text from raw HTML without any extra dependencies
function extractPageContent(html: string, url: string): string {
  const get = (re: RegExp) => (html.match(re)?.[1] ?? '').trim()

  const title = get(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const metaDesc = get(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)
    || get(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i)

  const headings = [...html.matchAll(/<h[123][^>]*>([\s\S]*?)<\/h[123]>/gi)]
    .map(m => m[1].replace(/<[^>]+>/g, '').trim())
    .filter(Boolean)
    .slice(0, 15)

  // Body text: strip scripts/styles/tags, collapse whitespace, limit length
  const body = html
    .replace(/<(script|style|nav|footer|header)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 3000)

  return [
    `URL: ${url}`,
    title      ? `Title: ${title}` : '',
    metaDesc   ? `Meta description: ${metaDesc}` : '',
    headings.length ? `Headings:\n${headings.map(h => `  - ${h}`).join('\n')}` : '',
    `Body text (truncated):\n${body}`,
  ].filter(Boolean).join('\n\n')
}

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.accessToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const keyword = searchParams.get('keyword')
  const url = searchParams.get('url')

  if (!keyword || !url) {
    return NextResponse.json({ error: 'keyword and url are required' }, { status: 400 })
  }

  // --- 1. Fetch the page ---
  let pageContent: string
  try {
    const pageRes = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GSCAnalyzer/1.0)' },
      signal: AbortSignal.timeout(10_000),
    })
    if (!pageRes.ok) throw new Error(`HTTP ${pageRes.status}`)
    const html = await pageRes.text()
    pageContent = extractPageContent(html, url)
  } catch (err) {
    return NextResponse.json(
      { error: `Could not fetch page: ${err instanceof Error ? err.message : String(err)}` },
      { status: 422 }
    )
  }

  // --- 2. Ask ChatGPT for top 3 SEO actions (with retry on 429/503 overload) ---
  const apiKey = getOpenAIKey()
  if (!apiKey) return NextResponse.json({ error: 'OPENAI_API_KEY not configured' }, { status: 500 })
  const client = new OpenAI({ apiKey })

  const MAX_RETRIES = 3
  const RETRY_DELAY_MS = 2000

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const completion = await client.chat.completions.create({
        model: 'gpt-5.4',
        max_completion_tokens: 2048,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: `You are a semantic SEO expert operating within the framework of Koray Tugberk Gubur's entity-based, semantic SEO methodology. Your goal is to optimize content so that it achieves better positions in Google, attracts more featured snippets, and gets more mentions and citations in LLMs.

When given a page and a keyword in momentum, perform a deep semantic analysis of the page content by evaluating:
1. Content gaps — topics, subtopics or questions that are missing but expected by the search engine for this query space
2. Off-topic passages — sections that dilute topical authority and should be removed or relocated
3. Uncovered entities, attributes and user contexts — named entities, their properties, and the different types of users who might search this keyword
4. Uncovered perspectives — angles, viewpoints or use cases on the topic that the content ignores
5. Unmet intents or needs — informational, navigational, transactional or commercial intents the page fails to satisfy
6. Helpfulness — whether the content genuinely helps the user accomplish their goal
7. Structure and order — whether the heading hierarchy, content flow and information architecture are optimal for this query

Based on your analysis, produce exactly 5 prioritised, highly specific and actionable recommendations that will fuel further momentum for the keyword.

Return ONLY a JSON object in this exact shape:
{
  "suggestions": [
    { "title": "short action title", "detail": "2-3 sentence specific explanation referencing the actual page content" },
    { "title": "short action title", "detail": "2-3 sentence specific explanation referencing the actual page content" },
    { "title": "short action title", "detail": "2-3 sentence specific explanation referencing the actual page content" },
    { "title": "short action title", "detail": "2-3 sentence specific explanation referencing the actual page content" },
    { "title": "short action title", "detail": "2-3 sentence specific explanation referencing the actual page content" }
  ]
}`,
          },
          {
            role: 'user',
            content: `Keyword in momentum: "${keyword}"\n\n${pageContent}`,
          },
        ],
      })

      const raw = completion.choices[0]?.message?.content ?? '{}'
      try {
        const parsed = JSON.parse(raw) as { suggestions: { title: string; detail: string }[] }
        return NextResponse.json(parsed)
      } catch {
        return NextResponse.json({
          suggestions: [{ title: 'Analysis', detail: raw.slice(0, 400) }],
        })
      }
    } catch (err) {
      const status = (err as { status?: number }).status
      const isRetryable = status === 429 || status === 503
      if (isRetryable && attempt < MAX_RETRIES) {
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS * attempt))
        continue
      }
      return NextResponse.json(
        { error: `ChatGPT API error: ${err instanceof Error ? err.message : String(err)}` },
        { status: 500 }
      )
    }
  }
}
