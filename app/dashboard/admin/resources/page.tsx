// src/app/dashboard/admin/resources/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

type ResourceRow = {
  id: string;
  title: string;
  subject: string | null;
  class_level: number | null;
  type: string | null;
  file_path: string;
  created_at: string;
  url?: string;
};

export default function AdminResourcesPage() {
  const [resources, setResources] = useState<ResourceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [classLevel, setClassLevel] = useState<number | ''>('');
  const [type, setType] = useState('NOTES');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  async function loadResources() {
    setLoading(true);
    setError(null);

    try {
      const { data, error: resError } = await supabase
        .from('resources')
        .select('*')
        .order('created_at', { ascending: false });

      if (resError) {
        setError(resError.message);
        return;
      }

      const rows = (data ?? []) as ResourceRow[];

      // add public URLs
      const withUrls = rows.map((r) => {
        const { data } = supabase.storage
          .from('resources')
          .getPublicUrl(r.file_path); // public bucket → direct URL[web:12][web:15][web:116]

        return {
          ...r,
          url: data.publicUrl,
        };
      });

      setResources(withUrls);
    } catch (err: any) {
      setError(err.message ?? 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadResources();
  }, []);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !title.trim()) return;

    setSaving(true);
    setError(null);

    try {
      const safeTitle = title.trim().replace(/\s+/g, '-').toLowerCase();
      const path = [
        classLevel ? `class-${classLevel}` : 'class-unknown',
        type || 'OTHER',
        `${Date.now()}-${safeTitle}-${file.name}`,
      ].join('/');

      // 1) upload file
      const { error: uploadError } = await supabase.storage
        .from('resources')
        .upload(path, file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) {
        setError(uploadError.message);
        setSaving(false);
        return;
      }

      // 2) save metadata
      const { error: insertError } = await supabase.from('resources').insert({
        title: title.trim(),
        subject: subject || null,
        class_level: classLevel || null,
        type: type || null,
        file_path: path,
      });

      if (insertError) {
        setError(insertError.message);
        setSaving(false);
        return;
      }

      setTitle('');
      setSubject('');
      setClassLevel('');
      setType('NOTES');
      setFile(null);

      await loadResources();
    } catch (err: any) {
      setError(err.message ?? 'Unknown error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h2 className="text-2xl font-bold mb-4">Resources (Notes & DPPs)</h2>

      <form
        onSubmit={handleUpload}
        className="mb-8 grid gap-4 max-w-4xl md:grid-cols-3"
      >
        <div className="space-y-1 md:col-span-3">
          <label className="block text-sm" htmlFor="title">
            Title
          </label>
          <input
            id="title"
            className="w-full rounded-md px-3 py-2 bg-neutral-900 border border-white/10 focus:outline-none focus:ring-2 focus:ring-teal-500"
            placeholder="Chapter 1 – Motion (DPP)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1">
          <label className="block text-sm" htmlFor="subject">
            Subject
          </label>
          <input
            id="subject"
            className="w-full rounded-md px-3 py-2 bg-neutral-900 border border-white/10 focus:outline-none focus:ring-2 focus:ring-teal-500"
            placeholder="Physics"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <label className="block text-sm" htmlFor="class-level">
            Class (5–12)
          </label>
          <input
            id="class-level"
            type="number"
            min={5}
            max={12}
            className="w-full rounded-md px-3 py-2 bg-neutral-900 border border-white/10 focus:outline-none focus:ring-2 focus:ring-teal-500"
            value={classLevel}
            onChange={(e) => setClassLevel(e.target.value ? Number(e.target.value) : '')}
          />
        </div>

        <div className="space-y-1">
          <label className="block text-sm" htmlFor="type">
            Type
          </label>
          <select
            id="type"
            className="w-full rounded-md px-3 py-2 bg-neutral-900 border border-white/10 focus:outline-none focus:ring-2 focus:ring-teal-500"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="NOTES">NOTES</option>
            <option value="DPP">DPP</option>
            <option value="TEST">TEST</option>
            <option value="OTHER">OTHER</option>
          </select>
        </div>

        <div className="space-y-1 md:col-span-3">
          <label className="block text-sm" htmlFor="file">
            File (PDF)
          </label>
          <input
            id="file"
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileChange}
            className="block text-sm"
          />
          <p className="text-xs text-white/60">
            Uploaded to Supabase Storage in the &quot;resources&quot; bucket.
          </p>
        </div>

        {error && (
          <p className="text-sm text-red-400 md:col-span-3">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving || !file}
          className="mt-2 rounded-md bg-teal-500 hover:bg-teal-400 text-black font-semibold px-4 py-2 text-sm disabled:opacity-60 md:col-span-3 w-fit"
        >
          {saving ? 'Uploading...' : 'Upload resource'}
        </button>
      </form>

      {loading ? (
        <p>Loading resources...</p>
      ) : resources.length === 0 ? (
        <p>No resources uploaded yet.</p>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-white/10 text-left">
              <th className="py-2 pr-4">Title</th>
              <th className="py-2 pr-4">Subject</th>
              <th className="py-2 pr-4">Class</th>
              <th className="py-2 pr-4">Type</th>
              <th className="py-2 pr-4">Uploaded</th>
              <th className="py-2 pr-4">Link</th>
            </tr>
          </thead>
          <tbody>
            {resources.map((r) => (
              <tr key={r.id} className="border-b border-white/5">
                <td className="py-2 pr-4">{r.title}</td>
                <td className="py-2 pr-4">{r.subject ?? '—'}</td>
                <td className="py-2 pr-4">{r.class_level ?? '—'}</td>
                <td className="py-2 pr-4">{r.type ?? '—'}</td>
                <td className="py-2 pr-4">
                  {new Date(r.created_at).toLocaleDateString()}
                </td>
                <td className="py-2 pr-4">
                  {r.url ? (
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-teal-400 hover:underline"
                    >
                      Open
                    </a>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
