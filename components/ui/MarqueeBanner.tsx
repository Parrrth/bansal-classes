'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type MarqueeItem = { id: string; title: string; body: string | null }

export default function MarqueeBanner() {
  const [items, setItems] = useState<MarqueeItem[]>([])

  const load = async () => {
    const { data } = await supabase
      .from('announcements')
      .select('id, title, body')
      .eq('is_marquee', true)
      .or('target_role.eq.student,target_role.is.null')
      .order('created_at', { ascending: false })
      .limit(5)
    setItems((data ?? []) as MarqueeItem[])
  }

  useEffect(() => {
    load()

    const channel = supabase
      .channel('marquee-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'announcements' },
        () => load()
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [])

  if (items.length === 0) return null

  const text = items.map(i => i.title + (i.body ? ` — ${i.body}` : '')).join('     •     ')

  return (
    <div className="bg-teal-600 text-white text-sm overflow-hidden whitespace-nowrap">
      <div className="flex items-center">
        <span className="shrink-0 bg-teal-800 px-3 py-2 text-xs font-bold uppercase tracking-widest">
          Notice
        </span>
        <div className="overflow-hidden flex-1 py-2 px-4">
          <span
            className="inline-block animate-marquee"
            style={{ animation: 'marquee 30s linear infinite' }}
          >
            {text}&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;{text}
          </span>
        </div>
      </div>
      <style>{`
        @keyframes marquee {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  )
}