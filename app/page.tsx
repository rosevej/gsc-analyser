'use client'

import { useSession, signIn, signOut } from 'next-auth/react'
import { useState, useCallback } from 'react'
import { PropertySelector } from '@/components/PropertySelector'
import { Dashboard } from '@/components/Dashboard'

export default function Home() {
  const { data: session, status } = useSession()
  const [selectedSite, setSelectedSite] = useState<string | null>(null)

  const handleSelectSite = useCallback((url: string) => {
    setSelectedSite(url)
  }, [])

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
      </div>
    )
  }

  if (!session) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-6 px-4">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">GSC Analyzer</h1>
          <p className="text-gray-500 text-lg">
            Week-over-week Google Search Console insights & rising star keywords
          </p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 w-full max-w-sm text-center">
          <div className="mb-6">
            <svg className="w-16 h-16 mx-auto text-blue-500" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold mb-1">Connect your account</h2>
          <p className="text-gray-500 text-sm mb-6">
            Sign in with Google to access your Search Console properties
          </p>
          <button
            onClick={async () => {
              // Clear stale OAuth state/PKCE cookies before starting a fresh sign-in
              await fetch('/api/auth/clear-state').catch(() => {})
              signIn('google')
            }}
            className="w-full flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-lg transition-colors"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">GSC Analyzer</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-500">{session.user?.email}</span>
          <button
            onClick={() => signOut()}
            className="text-sm text-gray-500 hover:text-gray-700 underline"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {!selectedSite ? (
          <PropertySelector onSelect={handleSelectSite} />
        ) : (
          <Dashboard siteUrl={selectedSite} onChangeSite={() => setSelectedSite(null)} />
        )}
      </main>
    </div>
  )
}
