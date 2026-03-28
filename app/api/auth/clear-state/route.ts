import { NextResponse } from 'next/server'

// Clears stale NextAuth OAuth state & PKCE cookies that can block new sign-in attempts.
// Called automatically before every sign-in so users never have to clear cookies manually.
export async function GET() {
  const response = NextResponse.json({ ok: true })
  const cookieNames = [
    'next-auth.state',
    'next-auth.pkce.code_verifier',
    '__Secure-next-auth.state',
    '__Secure-next-auth.pkce.code_verifier',
    '__Host-next-auth.csrf-token',
    'next-auth.csrf-token',
  ]
  for (const name of cookieNames) {
    response.cookies.set(name, '', { maxAge: 0, path: '/' })
  }
  return response
}
