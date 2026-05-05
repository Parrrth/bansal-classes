// src/app/dashboard/student/notices/page.tsx
// @ts-nocheck
'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

type Announcement = {
  id: string;
  title: string;
  body: string | null;
  priority: number;
  is_pinned: boolean;
  is_marquee: boolean;
  publish_at: string;
  expires_at: string | null;
};

export default function StudentNoticesPage() {
  const [notices, setNotices] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadNotices();

    // Realtime subscription
    const channel = supabase
      .channel('announcements-student')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, () => {
        loadNotices();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const loadNotices = async () => {
    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('announcements')
      .select('*')
      .or(`target_role.eq.all,target_role.eq.student`)
      .lte('publish_at', now)
      .or(`expires_at.is.null,expires_at.gt.${now}`)
      .order('is_pinned', { ascending: false })
      .order('priority', { ascending: false })
      .order('created_at', { ascending: false });

    if (!error) setNotices(data || []);
    setLoading(false);
  };

  const marqueeNotices = notices.filter(n => n.is_marquee);
  const regularNotices = notices.filter(n => !n.is_marquee);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Notice Board</h1>

      {marqueeNotices.length > 0 && (
        <div className="mb-6 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 overflow-hidden">
          <div className="flex items-center gap-2">
            <span className="text-amber-600 font-semibold text-sm shrink-0">📢 Notice:</span>
            <div className="overflow-hidden">
              <p className="text-sm text-amber-800 animate-marquee whitespace-nowrap">
                {marqueeNotices.map(n => n.title).join('   •   ')}
              </p>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-gray-500 text-sm">Loading notices...</div>
      ) : regularNotices.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <div className="text-4xl mb-3">📋</div>
          <p className="font-medium text-gray-500">No notices right now</p>
          <p className="text-sm mt-1">Check back later for updates from your institute.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {regularNotices.map(n => (
            <div key={n.id} className={`bg-white border rounded-xl p-5 ${n.is_pinned ? 'border-teal-300 shadow-sm' : 'border-gray-200'}`}>
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    {n.is_pinned && (
                      <span className="text-xs bg-teal-100 text-teal-700 px-2 py-0.5 rounded-full font-medium">📌 Pinned</span>
                    )}
                    {n.priority >= 7 && (
                      <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-medium">Urgent</span>
                    )}
                  </div>
                  <h3 className="font-semibold text-gray-900">{n.title}</h3>
                  {n.body && <p className="text-sm text-gray-600 mt-1.5 leading-relaxed">{n.body}</p>}
                  <p className="text-xs text-gray-400 mt-2">
                    {new Date(n.publish_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    {n.expires_at && ` · Expires ${new Date(n.expires_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
