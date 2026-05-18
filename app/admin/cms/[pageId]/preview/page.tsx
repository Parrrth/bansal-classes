'use client'
// app/admin/cms/[pageId]/preview/page.tsx
// Full-page draft preview for admins.
// Opens in a new tab from the editor.
// Shows a top banner: "Draft Preview — not live"
// Supports desktop / mobile width toggle.

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { Monitor, Smartphone, ArrowLeft, Eye, Loader2, AlertCircle } from 'lucide-react'
import type { CmsBlock } from '@/lib/cms/blockTypes'
import type { CmsPage, CmsPageVersion } from '@/lib/cms/types'
import BlockRenderer from '@/components/cms/BlockRenderer'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

type PreviewDevice = 'desktop' | 'mobile'

export default function CmsPreviewPage() {
  const { pageId } = useParams() as { pageId: string }
  const { config }  = useGlobalConfig()
  const primaryColor   = config?.primary_color   ?? '#01696f'
  const secondaryColor = config?.secondary_color ?? '#059669'
  const [page, setPage]       = useState<CmsPage | null>(null)
  const [blocks, setBlocks]   = useState<CmsBlock[]>([])
  const [version, setVersion] = useState<CmsPageVersion | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)
  const [device, setDevice]   = useState<PreviewDevice>('desktop')
  // FIX: derive window.location.origin safely after mount to avoid SSR mismatch
  const [origin, setOrigin]   = useState('')

  useEffect(() => {
    setOrigin(window.location.origin)
  }, [])

  useEffect(() => {
    fetch(`/api/admin/cms/${pageId}/preview`)
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then(d => {
        setPage(d.page)
        setVersion(d.version)
        setBlocks(d.version?.content_json ?? [])
        setLoading(false)
      })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [pageId])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="flex items-center gap-3 text-gray-500">
          <Loader2 size={24} className="animate-spin" />
          <span>Loading preview…</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="flex items-center gap-2 text-red-600 bg-white p-6 rounded-xl shadow border border-red-200">
          <AlertCircle size={18} />
          <span>Preview error: {error}</span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-200 flex flex-col">

      {/* ── Preview Banner ────────────────────────────────────────────────── */}
      <div className="sticky top-0 z-50 bg-amber-500 text-white px-4 py-2.5 flex items-center justify-between gap-4 shadow-md">
        <div className="flex items-center gap-3">
          <Eye size={16} />
          <span className="text-sm font-semibold">Draft Preview</span>
          <span className="text-xs opacity-75">— not published to the public</span>
          {version && (
            <span className="text-xs opacity-60 hidden sm:block">
              Last saved: {new Date(version.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
              {version.change_summary ? ` — ${version.change_summary}` : ''}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Device toggle */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-amber-600/40">
            <button
              onClick={() => setDevice('desktop')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition ${
                device === 'desktop' ? 'bg-white text-amber-700 shadow' : 'text-white/80 hover:text-white'
              }`}
            >
              <Monitor size={12} /> Desktop
            </button>
            <button
              onClick={() => setDevice('mobile')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition ${
                device === 'mobile' ? 'bg-white text-amber-700 shadow' : 'text-white/80 hover:text-white'
              }`}
            >
              <Smartphone size={12} /> Mobile
            </button>
          </div>

          <button
            onClick={() => window.close()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-xs font-medium transition"
          >
            <ArrowLeft size={12} /> Close Preview
          </button>
        </div>
      </div>

      {/* ── Page Frame ────────────────────────────────────────────────────── */}
      <div className="flex-1 flex justify-center py-6 px-4">
        <div
          className="bg-white rounded-2xl shadow-xl overflow-hidden transition-all duration-300"
          style={{
            width: device === 'mobile' ? '390px' : '100%',
            maxWidth: device === 'desktop' ? '1280px' : '390px',
          }}
        >
          {/* Fake browser chrome */}
          <div className="flex items-center gap-1.5 px-4 py-3 bg-gray-100 border-b border-gray-200">
            <span className="w-3 h-3 rounded-full bg-red-400" />
            <span className="w-3 h-3 rounded-full bg-yellow-400" />
            <span className="w-3 h-3 rounded-full bg-green-400" />
            <div className="ml-3 flex-1 flex items-center gap-2 px-3 py-1 bg-white rounded-md border border-gray-200">
              {/* FIX: use state-derived `origin` instead of direct window.location.origin */}
              <span className="text-xs text-gray-400 font-mono truncate">
                {origin}{page?.slug ?? '/'}
              </span>
              <span className="ml-auto text-xs px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 font-semibold flex-shrink-0">DRAFT</span>
            </div>
          </div>

          {/* Mini nav (matches real landing page) */}
          <div className="flex items-center justify-between px-6 py-3 border-b border-gray-100 bg-white">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold" style={{ backgroundColor: primaryColor }}>
                {page?.title?.charAt(0) ?? 'P'}
              </div>
              <span className="font-semibold text-gray-900 text-sm">{page?.title ?? 'Page Preview'}</span>
            </div>
            <div className="flex gap-2">
              <div className="px-3 py-1.5 bg-gray-100 rounded-lg text-xs text-gray-400">Student Login</div>
              <div className="px-3 py-1.5 rounded-lg text-xs text-white" style={{ backgroundColor: primaryColor }}>Admin Login</div>
            </div>
          </div>

          {/* Block content */}
          <BlockRenderer
            blocks={blocks}
            primaryColor="#01696f"
            secondaryColor="#059669"
            showHidden={false}
          />

          {/* Mini footer */}
          <div className="px-6 py-6 bg-gray-900 text-gray-400 text-xs text-center">
            <p>© {new Date().getFullYear()} {page?.title ?? 'Institute'} — Preview Only</p>
          </div>
        </div>
      </div>
    </div>
  )
}
