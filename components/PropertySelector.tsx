'use client'

import { useEffect, useState } from 'react'

type Site = { url: string; permissionLevel: string }

export function PropertySelector({ onSelect }: { onSelect: (url: string) => void }) {
  const [sites, setSites] = useState<Site[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  useEffect(() => {
    fetch('/api/properties')
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        setSites(d.sites)
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        <span className="ml-3 text-gray-500">Loading properties...</span>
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

  if (sites.length === 0) {
    return (
      <div className="text-center py-24 text-gray-500">
        <p className="text-lg font-medium">No Search Console properties found</p>
        <p className="text-sm mt-1">Make sure this Google account has access to Search Console.</p>
      </div>
    )
  }

  const filtered = sites.filter((s) =>
    s.url?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold mb-2">Select a property</h2>
      <p className="text-gray-500 mb-4">Choose a Search Console property to analyze</p>
      <input
        type="text"
        autoFocus
        placeholder="Search properties…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full border border-gray-200 rounded-xl px-4 py-3 mb-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
      {filtered.length === 0 && (
        <p className="text-sm text-gray-400 text-center py-6">No properties match "{search}"</p>
      )}
      <div className="space-y-3">
        {filtered.map((site) => (
          <button
            key={site.url}
            onClick={() => onSelect(site.url!)}
            className="w-full text-left bg-white border border-gray-200 hover:border-blue-400 hover:shadow-sm rounded-xl p-4 transition-all group"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-gray-900 group-hover:text-blue-600 transition-colors">
                  {site.url}
                </p>
                <p className="text-xs text-gray-400 mt-0.5 capitalize">
                  {site.permissionLevel?.replace('sitePermissionLevel', '')}
                </p>
              </div>
              <svg
                className="w-5 h-5 text-gray-300 group-hover:text-blue-500 transition-colors"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
