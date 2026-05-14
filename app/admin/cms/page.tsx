'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import {
  LayoutTemplate, ExternalLink, Edit3, CheckCircle,
  Clock, Archive, Plus, Loader2, AlertCircle, Globe,
} from 'lucide-react'

interface PageRow {
  id: string
  slug: string
  title: string
  status: 'draft' | 'published' | 'archived'
  is_system_page: boolean
  sort_order: number
  updated_at: string
  seo_title: string | null
}

const STATUS_BADGE: Record<string, { label: string; classes: string }> = {
  published: { label: 'Published', classes: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
  draft:     { label: 'Draft',     classes: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
  archived:  { label: 'Archived', classes: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400' },
}

export default function CmsPagesListPage() {
  const router = useRouter()
  const { config } = useGlobalConfig()
  const [pages, setPages]   = useState<PageRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError]   = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/admin/cms/pages')
      .then(r => r.json())
      .then(d => { setPages(d.pages ?? []); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [])

  const publicBase = config?.website ?? ''

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <LayoutTemplate size={22} className="text-[var(--primary,#01696f)]" />
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Page Editor</h1>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Edit public-facing pages. Changes are draft until you hit Publish.
          </p>
        </div>
        <button
          disabled
          title="Custom pages — coming in Step 9"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium
            bg-[var(--primary,#01696f)] text-white opacity-40 cursor-not-allowed"
        >
          <Plus size={15} /> New Page
        </button>
      </div>

      {/* Content */}
      {loading && (
        <div className="flex items-center justify-center h-40 gap-3">
          <Loader2 className="animate-spin text-[var(--primary,#01696f)]" size={24} />
          <span className="text-sm text-gray-500">Loading pages…</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-400">
          <AlertCircle size={16} /> {error}
        </div>
      )}
      {!loading && !error && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/60">
                <th className="text-left px-5 py-3 font-semibold text-gray-600 dark:text-gray-400">Page</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 dark:text-gray-400 hidden md:table-cell">Slug</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 dark:text-gray-400">Status</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 dark:text-gray-400 hidden lg:table-cell">Last Updated</th>
                <th className="text-right px-5 py-3 font-semibold text-gray-600 dark:text-gray-400">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
              {pages.map(page => {
                const badge = STATUS_BADGE[page.status] ?? STATUS_BADGE.draft
                return (
                  <tr key={page.id} className="hover:bg-gray-50/60 dark:hover:bg-gray-800/30 transition-colors">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-[var(--primary,#01696f)]/10 flex items-center justify-center flex-shrink-0">
                          <Globe size={14} className="text-[var(--primary,#01696f)]" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white">{page.title}</p>
                          {page.is_system_page && (
                            <span className="text-xs text-gray-400">System page</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 hidden md:table-cell">
                      <code className="text-xs bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded text-gray-600 dark:text-gray-300">
                        {page.slug}
                      </code>
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${badge.classes}`}>
                        {page.status === 'published' && <CheckCircle size={11} />}
                        {page.status === 'draft'     && <Clock size={11} />}
                        {page.status === 'archived'  && <Archive size={11} />}
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-4 hidden lg:table-cell text-gray-500 text-xs">
                      {new Date(page.updated_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        {publicBase && (
                          <a
                            href={`${publicBase}${page.slug}`}
                            target="_blank" rel="noreferrer"
                            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
                            title="View live page"
                          >
                            <ExternalLink size={14} />
                          </a>
                        )}
                        <button
                          onClick={() => router.push(`/admin/cms/${page.id}`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                            bg-[var(--primary,#01696f)] text-white hover:opacity-90 transition"
                        >
                          <Edit3 size={12} /> Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Info strip */}
      <div className="flex items-start gap-3 p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 text-xs text-blue-700 dark:text-blue-300">
        <LayoutTemplate size={14} className="flex-shrink-0 mt-0.5" />
        <div>
          <strong>How it works:</strong> Click Edit to open the block editor. Add or rearrange content blocks,
          hit Save Draft to keep working, or Publish to make it live instantly.
          Version history is always preserved — you can roll back any time.
        </div>
      </div>
    </div>
  )
}
