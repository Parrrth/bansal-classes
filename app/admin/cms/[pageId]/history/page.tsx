'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, RotateCcw, Eye, CheckCircle, Clock, Loader2, AlertCircle } from 'lucide-react'

interface Version {
  id: string
  version_number: number
  change_summary: string | null
  is_published_snapshot: boolean
  created_at: string
  created_by_admin_id: string | null
}

export default function VersionHistoryPage() {
  const { pageId } = useParams() as { pageId: string }
  const router = useRouter()

  const [versions, setVersions] = useState<Version[]>([])
  const [slug, setSlug]         = useState<string | null>(null)
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState<string | null>(null)
  const [rollingBack, setRollingBack] = useState<string | null>(null)
  const [rollbackMsg, setRollbackMsg] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/admin/cms/${pageId}?versions=true`)
      .then(r => r.json())
      .then(d => { setVersions(d.versions ?? []); setSlug(d.page?.slug ?? null); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [pageId])

  const handleRollback = async (versionId: string, versionNumber: number) => {
    if (!window.confirm(`Restore v${versionNumber}? This will publish the old content immediately as a new version.`)) return
    setRollingBack(versionId)
    setRollbackMsg(null)
    try {
      const res = await fetch(`/api/admin/cms/${pageId}/rollback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetVersionId: versionId }),
      })
      if (!res.ok) { const j = await res.json(); throw new Error(j.error) }
      setRollbackMsg(`Rolled back to v${versionNumber} and published.`)
      // Reload version list
      fetch(`/api/admin/cms/${pageId}?versions=true`)
        .then(r => r.json())
        .then(d => setVersions(d.versions ?? []))
    } catch (e) {
      setRollbackMsg(`Error: ${e instanceof Error ? e.message : 'Rollback failed'}`)
    } finally {
      setRollingBack(null)
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => router.back()}
          className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition">
          <ArrowLeft size={16} />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Version History</h1>
          <p className="text-xs text-gray-500 mt-0.5">Restore any previous version as a new published snapshot.</p>
        </div>
      </div>

      {rollbackMsg && (
        <div className={`flex items-center gap-2 p-3 rounded-xl text-sm border ${
          rollbackMsg.startsWith('Error')
            ? 'bg-red-50 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-900 dark:text-red-400'
            : 'bg-green-50 border-green-200 text-green-700 dark:bg-green-900/20 dark:border-green-900 dark:text-green-400'
        }`}>
          {rollbackMsg.startsWith('Error') ? <AlertCircle size={15} /> : <CheckCircle size={15} />}
          {rollbackMsg}
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-3 py-12 justify-center">
          <Loader2 size={22} className="animate-spin text-[var(--primary,#01696f)]" />
          <span className="text-sm text-gray-500">Loading history…</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          <AlertCircle size={15} /> {error}
        </div>
      )}

      {!loading && !error && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden">
          {versions.length === 0 && (
            <div className="py-12 text-center text-sm text-gray-400">No versions found.</div>
          )}
          <div className="divide-y divide-gray-50 dark:divide-gray-800">
            {versions.map((v, i) => (
              <div key={v.id} className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50 dark:hover:bg-gray-800/40 transition">
                {/* Version number badge */}
                <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                  v.is_published_snapshot
                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                    : 'bg-gray-100 text-gray-500 dark:bg-gray-800'
                }`}>
                  v{v.version_number}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900 dark:text-white truncate">
                      {v.change_summary ?? 'No summary'}
                    </span>
                    {v.is_published_snapshot && (
                      <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 font-medium flex-shrink-0">
                        <CheckCircle size={10} /> Published snapshot
                      </span>
                    )}
                    {i === 0 && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--primary,#01696f)]/10 text-[var(--primary,#01696f)] font-medium flex-shrink-0">Current</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 mt-0.5 text-xs text-gray-400">
                    <Clock size={11} />
                    {new Date(v.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <a
                    href={`${slug}?preview=${v.id}`}
                    target="_blank" rel="noreferrer"
                    title={`Preview v${v.version_number}`}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
                  >
                    <Eye size={14} />
                  </a>
                  {i !== 0 && (
                    <button
                      onClick={() => handleRollback(v.id, v.version_number)}
                      disabled={rollingBack === v.id}
                      title={`Restore v${v.version_number}`}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                        border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800
                        text-gray-700 dark:text-gray-300 disabled:opacity-50 transition"
                    >
                      {rollingBack === v.id ? <Loader2 size={12} className="animate-spin" /> : <RotateCcw size={12} />}
                      Restore
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
