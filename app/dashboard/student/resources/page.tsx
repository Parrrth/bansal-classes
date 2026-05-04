'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Resource = {
  id: string
  title: string
  description: string | null
  url: string | null
  category: string | null
}

type StudentRow = { batch_id: string | null }

export default function StudentResourcesPage() {
  const { user } = useGlobalConfig()
  const [resources, setResources] = useState<Resource[]>([])
  const [loading, setLoading] = useState(true)
  const [activeCategory, setActiveCategory] = useState('All')

  useEffect(() => {
    const load = async () => {
      if (!user) return

      const { data: studentData } = await supabase
        .from('students')
        .select('batch_id')
        .eq('id', user.id)
        .single()

      const student = studentData as StudentRow | null

      // Fetch resources for own batch + global (null batch_id)
      const { data } = await supabase
        .from('resources')
        .select('id, title, description, url, category')
        .eq('is_active', true)
        .or(student?.batch_id
          ? `batch_id.eq.${student.batch_id},batch_id.is.null`
          : `batch_id.is.null`
        )
        .order('category')

      setResources((data ?? []) as Resource[])
      setLoading(false)
    }
    load()
  }, [user])

  const categories = ['All', ...Array.from(new Set(resources.map(r => r.category ?? 'General')))]
  const filtered = activeCategory === 'All'
    ? resources
    : resources.filter(r => (r.category ?? 'General') === activeCategory)

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Resources</h1>

      {!loading && categories.length > 1 && (
        <div className="flex flex-wrap gap-2 mb-5">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3 py-1 rounded-full text-sm font-medium transition ${
                activeCategory === cat
                  ? 'bg-teal-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}</div>
      ) : filtered.length === 0 ? (
        <p className="text-center text-gray-400 py-10">No resources available yet.</p>
      ) : (
        <div className="space-y-3">
          {filtered.map(r => (
            <div key={r.id} className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="flex justify-between items-start gap-4">
                <div>
                  <p className="font-medium text-gray-800">{r.title}</p>
                  {r.description && <p className="text-sm text-gray-500 mt-0.5">{r.description}</p>}
                </div>
                {r.category && (
                  <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full shrink-0">{r.category}</span>
                )}
              </div>
              {r.url && (
                <a href={r.url} target="_blank" rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-sm text-teal-600 hover:text-teal-700 font-medium">
                  Open Resource →
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}