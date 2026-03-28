import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { google } from 'googleapis'
import { NextResponse } from 'next/server'

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.accessToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const auth = new google.auth.OAuth2()
    auth.setCredentials({ access_token: session.accessToken })

    const searchconsole = google.searchconsole({ version: 'v1', auth })
    const res = await searchconsole.sites.list()

    const sites = (res.data.siteEntry ?? []).map((s) => ({
      url: s.siteUrl,
      permissionLevel: s.permissionLevel,
    }))

    return NextResponse.json({ sites })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch properties'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
