import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import OpenAI from 'openai'
import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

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

function extractPageContent(html: string, url: string): string {
  const get = (re: RegExp) => (html.match(re)?.[1] ?? '').trim()

  const title = get(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const metaDesc = get(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)
    || get(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i)

  const headings = [...html.matchAll(/<h[123456][^>]*>([\s\S]*?)<\/h[123456]>/gi)]
    .map(m => m[1].replace(/<[^>]+>/g, '').trim())
    .filter(Boolean)
    .slice(0, 20)

  const body = html
    .replace(/<(script|style|nav|footer|header)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 4000)

  return [
    `URL: ${url}`,
    title      ? `Title tag: ${title}` : '',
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
  const suggestionTitle = searchParams.get('suggestion_title')
  const suggestionDetail = searchParams.get('suggestion_detail')

  if (!keyword || !url || !suggestionTitle || !suggestionDetail) {
    return NextResponse.json({ error: 'keyword, url, suggestion_title and suggestion_detail are required' }, { status: 400 })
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

  // --- 2. Ask GPT for concrete, specific changes ---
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
            content: `You are a semantic SEO content editor operating within Koray Tugberk Gubur's entity-based SEO framework. You have been given a specific optimisation recommendation for a page, and your job is to translate it into a precise, concrete editing plan.

For each change you recommend, be extremely specific:
- For rewrites: quote the CURRENT text and provide the EXACT replacement text
- For additions: specify exactly WHERE on the page to insert the content and provide the EXACT text to add
- For removals: quote the specific text or section to remove and explain why it hurts topical authority
- For restructuring: describe the exact new order or hierarchy

Produce between 3 and 6 concrete changes. Each change must be immediately actionable — a content editor should be able to implement it without further clarification.

Return ONLY a JSON object in this exact shape:
{
  "changes": [
    {
      "action": "Rewrite" | "Add" | "Remove" | "Move" | "Restructure",
      "target": "name of the specific element (e.g. 'H1 heading', 'Meta description', 'Second paragraph', 'FAQ section')",
      "current": "the exact current text or structure (omit if action is Add)",
      "proposed": "the exact replacement, addition, or detailed instruction"
    }
  ]
}`,
          },
          {
            role: 'user',
            content: `Keyword in momentum: "${keyword}"

Optimisation recommendation to implement:
Title: ${suggestionTitle}
Detail: ${suggestionDetail}

Page content:
${pageContent}`,
          },
        ],
      })

      const raw = completion.choices[0]?.message?.content ?? '{}'
      try {
        const parsed = JSON.parse(raw) as { changes: { action: string; target: string; current?: string; proposed: string }[] }
        return NextResponse.json(parsed)
      } catch {
        return NextResponse.json({
          changes: [{ action: 'Note', target: 'Analysis', proposed: raw.slice(0, 400) }],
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
