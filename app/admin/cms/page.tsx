'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import {
  LayoutTemplate, ExternalLink, Edit3, CheckCircle,
  Clock, Archive, Plus, Loader2, AlertCircle, Globe,
  FileText, Search, X, Sparkles, Trash2,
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

const STATUS_META: Record<string, { label: string; badge: string; dot: string; icon: React.ElementType }> = {
  published: {
    label: 'Live',
    badge: 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200',
    dot: 'bg-emerald-500 animate-pulse',
    icon: CheckCircle,
  },
  draft: {
    label: 'Draft',
    badge: 'bg-amber-100 text-amber-700 ring-1 ring-amber-200',
    dot: 'bg-amber-400',
    icon: Clock,
  },
  archived: {
    label: 'Archived',
    badge: 'bg-gray-100 text-gray-500 ring-1 ring-gray-200',
    dot: 'bg-gray-300',
    icon: Archive,
  },
}

const PAGE_ICONS: Record<string, string> = {
  '/': '🏠',
  '/about': '👥',
  '/contact': '📞',
  '/faq': '❓',
  '/results': '🏆',
  '/courses': '📚',
}

export default function CmsPagesListPage() {
  const router = useRouter()
  const { config } = useGlobalConfig()
  const [pages, setPages]     = useState<PageRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)
  const [query, setQuery]     = useState('')
  const [showNew, setShowNew] = useState(false)
  const [deletingId, setDeletingId]   = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  async function deletePage(page: PageRow) {
    const live = page.status === 'published' ? ' It is live now and will disappear from the website.' : ''
    if (!window.confirm(`Delete "${page.title}" and its version history?${live} This cannot be undone.`)) return
    setDeletingId(page.id)
    setDeleteError(null)
    try {
      const res  = await fetch(`/api/admin/cms/${page.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed to delete page')
      setPages(prev => prev.filter(p => p.id !== page.id))
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'Failed to delete page')
    } finally {
      setDeletingId(null)
    }
  }

  useEffect(() => {
    fetch('/api/admin/cms/pages')
      .then(async r => {
        const d = await r.json()
        if (!r.ok) throw new Error(d.error ?? 'Failed to load pages')
        setPages(d.pages ?? [])
        setLoading(false)
      })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [])

  const filtered = query
    ? pages.filter(p =>
        p.title.toLowerCase().includes(query.toLowerCase()) ||
        p.slug.toLowerCase().includes(query.toLowerCase()))
    : pages

  const publicBase = config?.website ?? ''
  const primaryColor = config?.primary_color ?? '#01696f'

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div
              className="h-8 w-8 rounded-xl flex items-center justify-center"
              style={{ background: `${primaryColor}18` }}
            >
              <LayoutTemplate size={16} style={{ color: primaryColor }} />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Page Editor</h1>
          </div>
          <p className="text-sm text-gray-500">
            Edit public-facing pages. Draft changes don&apos;t go live until you click Publish.
          </p>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold
            text-white shadow-sm hover:opacity-90 active:scale-95 transition flex-shrink-0"
          style={{ background: primaryColor }}
        >
          <Plus size={15} strokeWidth={2.5} /> New Page
        </button>
      </div>

      {/* Search */}
      {pages.length > 3 && (
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search pages…"
            className="w-full pl-9 pr-9 py-2.5 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:border-transparent transition"
            style={{ '--tw-ring-color': primaryColor } as React.CSSProperties}
          />
          {query && (
            <button onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
              <X size={13} />
            </button>
          )}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-32 bg-gray-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {/* Empty state (no pages at all) */}
      {!loading && !error && pages.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
          <div
            className="h-16 w-16 rounded-3xl flex items-center justify-center"
            style={{ background: `${primaryColor}14` }}
          >
            <LayoutTemplate size={28} style={{ color: primaryColor }} strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-base font-bold text-gray-800">No pages yet</p>
            <p className="text-sm text-gray-400 mt-1 max-w-xs">
              Create your first page — About Us, FAQ, Results, or any custom page you need.
            </p>
          </div>
          <button
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ background: primaryColor }}
          >
            <Plus size={15} /> Create first page
          </button>
        </div>
      )}

      {/* Empty search result */}
      {!loading && !error && pages.length > 0 && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12 gap-3 text-center">
          <Search size={24} className="text-gray-300" strokeWidth={1.5} />
          <p className="text-sm font-semibold text-gray-500">No pages match &quot;{query}&quot;</p>
          <button onClick={() => setQuery('')} className="text-xs text-gray-400 hover:text-gray-600 underline">
            Clear search
          </button>
        </div>
      )}

      {deleteError && (
        <p role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{deleteError}</p>
      )}

      {/* Card grid */}
      {!loading && !error && filtered.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filtered.map(page => {
            const meta  = STATUS_META[page.status] ?? STATUS_META.draft
            const StatusIcon = meta.icon
            const pageEmoji = PAGE_ICONS[page.slug] ?? '📄'
            const lastUpdated = new Date(page.updated_at).toLocaleDateString('en-IN', {
              day: 'numeric', month: 'short', year: 'numeric',
            })
            return (
              <div
                key={page.id}
                className="group bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-md
                  hover:border-gray-200 transition-all flex flex-col gap-4"
              >
                {/* Card top row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="h-10 w-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                      style={{ background: `${primaryColor}12` }}
                    >
                      {pageEmoji}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900 truncate leading-tight">{page.title}</p>
                      <code className="text-xs text-gray-400 font-mono">{page.slug}</code>
                    </div>
                  </div>
                  {/* Status badge */}
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold flex-shrink-0 ${meta.badge}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                    {meta.label}
                  </span>
                </div>

                {/* SEO title chip */}
                {page.seo_title && (
                  <div className="flex items-center gap-1.5 text-xs text-gray-400 bg-gray-50 rounded-lg px-3 py-1.5">
                    <Sparkles size={11} className="flex-shrink-0" />
                    <span className="truncate">{page.seo_title}</span>
                  </div>
                )}

                {/* Bottom row */}
                <div className="flex items-center justify-between mt-auto pt-1">
                  <span className="text-xs text-gray-400">Updated {lastUpdated}</span>
                  <div className="flex items-center gap-2">
                    {publicBase && page.status === 'published' && (
                      <a
                        href={`${publicBase}${page.slug}`}
                        target="_blank" rel="noreferrer"
                        className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition"
                        title="View live page"
                        onClick={e => e.stopPropagation()}
                      >
                        <ExternalLink size={13} />
                      </a>
                    )}
                    {!page.is_system_page && (
                      <button
                        onClick={() => deletePage(page)}
                        disabled={deletingId === page.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold
                          text-red-700 border border-red-200 hover:bg-red-50 disabled:opacity-50 transition"
                      >
                        <Trash2 size={11} strokeWidth={2.5} /> {deletingId === page.id ? 'Deleting…' : 'Delete'}
                      </button>
                    )}
                    <button
                      onClick={() => router.push(`/admin/cms/${page.id}`)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold
                        text-white hover:opacity-90 active:scale-95 transition"
                      style={{ background: primaryColor }}
                    >
                      <Edit3 size={11} strokeWidth={2.5} /> Edit
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Info strip */}
      <div
        className="flex items-start gap-3 p-4 rounded-xl border text-xs"
        style={{ background: `${primaryColor}08`, borderColor: `${primaryColor}20`, color: primaryColor }}
      >
        <LayoutTemplate size={14} className="flex-shrink-0 mt-0.5" />
        <div>
          <strong>How it works:</strong> Click <strong>Edit</strong> to open the block editor.
          Add or rearrange blocks, hit <strong>Save Draft</strong> to keep working,
          or <strong>Publish</strong> to go live instantly.
          Version history is always preserved — roll back any time.
        </div>
      </div>

      {/* New Page modal stub */}
      {showNew && (
        <NewPageModal
          primaryColor={primaryColor}
          onClose={() => setShowNew(false)}
          onCreated={page => { setPages(p => [...p, page]); setShowNew(false); router.push(`/admin/cms/${page.id}`) }}
        />
      )}
    </div>
  )
}

/* ─── New Page Modal ──────────────────────────────────────────────────── */
function NewPageModal({
  primaryColor, onClose, onCreated,
}: {
  primaryColor: string
  onClose: () => void
  onCreated: (page: PageRow) => void
}) {
  const [title, setTitle]   = useState('')
  const [slug, setSlug]     = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr]       = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { inputRef.current?.focus() }, [])

  // auto-slug from title
  const handleTitle = (v: string) => {
    setTitle(v)
    setSlug('/' + v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))
  }

  const handleCreate = async () => {
    if (!title.trim()) { setErr('Page title is required.'); return }
    if (!slug.startsWith('/')) { setErr('Slug must start with /'); return }
    setSaving(true); setErr(null)
    const res  = await fetch('/api/admin/cms/pages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: title.trim(), slug }),
    })
    const data = await res.json()
    if (!res.ok) { setErr(data.error ?? 'Failed to create page'); setSaving(false); return }
    onCreated(data.page)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="h-1" style={{ background: primaryColor }} />
        <div className="px-6 pt-5 pb-2 flex items-center justify-between">
          <h2 className="text-base font-bold text-gray-900">New Page</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition">
            <X size={18} />
          </button>
        </div>
        <div className="px-6 pb-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Page Title</label>
            <input
              ref={inputRef}
              value={title}
              onChange={e => handleTitle(e.target.value)}
              placeholder="e.g. About Us"
              className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 transition"
              style={{ '--tw-ring-color': primaryColor } as React.CSSProperties}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">URL Slug</label>
            <input
              value={slug}
              onChange={e => setSlug(e.target.value)}
              placeholder="/about-us"
              className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl font-mono focus:outline-none focus:ring-2 transition"
              style={{ '--tw-ring-color': primaryColor } as React.CSSProperties}
            />
            <p className="text-xs text-gray-400 mt-1">Your page will be live at this URL path.</p>
          </div>
          {err && (
            <p className="text-xs text-red-600 flex items-center gap-1.5">
              <AlertCircle size={12} /> {err}
            </p>
          )}
          <div className="flex gap-3 pt-2">
            <button onClick={onClose}
              className="flex-1 py-2.5 text-sm font-medium border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50 transition">
              Cancel
            </button>
            <button
              onClick={handleCreate}
              disabled={saving || !title.trim()}
              className="flex-1 py-2.5 text-sm font-semibold rounded-xl text-white transition hover:opacity-90 disabled:opacity-50"
              style={{ background: primaryColor }}
            >
              {saving ? 'Creating…' : 'Create Page'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
