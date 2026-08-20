// app/dashboard/admin/resources/page.tsx
'use client'

import { useEffect, useRef, useState, useMemo, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()
const BUCKET = 'resources'

type Folder   = { id: string; name: string; type: 'batch'|'general'; batch_id: string|null; batch_name?: string|null }
type Batch    = { id: string; name: string }
type ResourceRow = {
  id: string; title: string; description: string|null
  file_path: string; file_type: string|null; file_size: number|null
  folder_id: string|null; folder_name?: string|null
  batch_id: string|null; uploaded_by: string|null; created_at: string
}

function fileIcon(type: string|null) {
  if (!type) return '📄'
  if (type.includes('pdf'))   return '📕'
  if (type.includes('image')) return '🖼️'
  if (type.includes('video')) return '🎬'
  if (type.includes('sheet')||type.includes('excel')||type.includes('csv')) return '📊'
  if (type.includes('word')||type.includes('doc'))  return '📝'
  if (type.includes('zip')||type.includes('rar'))   return '🗜️'
  if (type.includes('presentation')||type.includes('ppt')) return '📑'
  return '📄'
}
function fileCategory(type: string|null): 'pdf'|'image'|'video'|'doc'|'other' {
  if (!type) return 'other'
  if (type.includes('pdf'))   return 'pdf'
  if (type.includes('image')) return 'image'
  if (type.includes('video')) return 'video'
  if (type.includes('word')||type.includes('doc')||type.includes('presentation')) return 'doc'
  return 'other'
}
function fmtBytes(b: number|null) {
  if (!b) return ''
  if (b<1024) return `${b} B`
  if (b<1048576) return `${(b/1024).toFixed(1)} KB`
  return `${(b/1048576).toFixed(1)} MB`
}
function fmtDate(s:string){
  return new Date(s).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})
}

const CLS = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white transition'

export default function AdminResourcesPage() {
  const [batches,   setBatches]   = useState<Batch[]>([])
  const [folders,   setFolders]   = useState<Folder[]>([])
  const [resources, setResources] = useState<ResourceRow[]>([])
  const [loading,   setLoading]   = useState(true)
  const [toast,     setToast]     = useState<{msg:string;ok:boolean}|null>(null)

  const [showUpload,   setShowUpload]   = useState(false)
  const [uploading,    setUploading]    = useState(false)
  const [uploadStage, setUploadStage]   = useState<'idle'|'uploading'|'done'>('idle')
  const [dragOver,    setDragOver]      = useState(false)
  const [upForm, setUpForm] = useState({ title:'', description:'', folder_id:'', file: null as File|null })
  const fileRef = useRef<HTMLInputElement>(null)

  const [showFolderMgr,  setShowFolderMgr]  = useState(false)
  const [newFolderName,  setNewFolderName]  = useState('')
  const [newFolderType,  setNewFolderType]  = useState<'general'|'batch'>('general')
  const [newFolderBatch, setNewFolderBatch] = useState('')
  const [savingFolder,   setSavingFolder]   = useState(false)
  const [renamingFolder, setRenamingFolder] = useState<string|null>(null)
  const [renameVal,      setRenameVal]      = useState('')
  const [deletingFolder, setDeletingFolder] = useState<string|null>(null)

  const [selFolder,  setSelFolder]  = useState<string>('all')
  const [search,     setSearch]     = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')

  const [selected,    setSelected]    = useState<Set<string>>(new Set())
  const [deleting,    setDeleting]    = useState<string|null>(null)
  const [bulkDel,     setBulkDel]     = useState(false)
  const [renaming,    setRenaming]    = useState<string|null>(null)
  const [renameTitle, setRenameTitle] = useState('')

  const loadAll = useCallback(async () => {
    setLoading(true)
    const [{ data: bData }, { data: fData }, { data: rData }] = await Promise.all([
      supabase.from('batches').select('id,name').eq('is_active',true).order('name'),
      supabase.from('resource_folders').select('id,name,type,batch_id,batches(name)').order('name'),
      supabase.from('resources')
        .select('id,title,description,file_path,file_type,file_size,folder_id,batch_id,uploaded_by,created_at,resource_folders(name)')
        .order('created_at',{ascending:false}),
    ])
    setBatches(bData ?? [])
    setFolders((fData??[]).map((f:any)=>({...f, batch_name: f.batches?.name??null})))
    setResources((rData??[]).map((r:any)=>({...r, folder_name: r.resource_folders?.name??null})))
    setLoading(false)
  }, [])

  useEffect(()=>{ loadAll() },[loadAll])

  function toast_(msg:string, ok=true){ setToast({msg,ok}); setTimeout(()=>setToast(null),4000) }

  /* ─── Folder CRUD ─── */
  async function createFolder() {
    if (!newFolderName.trim()) return
    setSavingFolder(true)
    const res = await fetch('/api/admin/resources/folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newFolderName.trim(), type: newFolderType, batch_id: newFolderType==='batch'?newFolderBatch||null:null }),
    })
    const json = await res.json()
    if (!res.ok) toast_(json.error, false)
    else { toast_('✅ Folder created'); setNewFolderName(''); setNewFolderBatch('') }
    setSavingFolder(false)
    await loadAll()
  }
  async function renameFolder(id:string) {
    if (!renameVal.trim()) return
    const res = await fetch('/api/admin/resources/folders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, name: renameVal.trim() }),
    })
    const json = await res.json()
    if (!res.ok) toast_(json.error, false)
    else toast_('✅ Renamed')
    setRenamingFolder(null)
    await loadAll()
  }
  async function deleteFolder(id:string, name:string) {
    const count = resources.filter(r=>r.folder_id===id).length
    if (!confirm(count>0
      ? `Delete folder "${name}"? ${count} file(s) will become unfiled.`
      : `Delete folder "${name}"?`)) return
    setDeletingFolder(id)
    const res = await fetch('/api/admin/resources/folders', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    const json = await res.json()
    if (!res.ok) toast_(json.error, false)
    else toast_('🗑 Folder deleted')
    setDeletingFolder(null)
    await loadAll()
  }

  /* ─── Upload ─── */
  function pickFile(f: File) {
    setUpForm(p=>({...p, file:f, title: p.title||f.name.replace(/\.[^.]+$/,'')}))
  }

  function cancelUpload() {
    setShowUpload(false)
    setUploadStage('idle')
    setUpForm({ title:'', description:'', folder_id:'', file: null })
    if (fileRef.current) fileRef.current.value = ''
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault()
    if (!upForm.file)         { toast_('Please select a file.', false); return }
    if (!upForm.title.trim()) { toast_('Title is required.', false); return }
    if (!upForm.folder_id)    { toast_('Please choose a folder.', false); return }

    setUploading(true)
    setUploadStage('uploading')

    const folder   = folders.find(f=>f.id===upForm.folder_id)
    const formData = new FormData()
    formData.append('file',        upForm.file)
    formData.append('title',       upForm.title.trim())
    formData.append('description', upForm.description.trim())
    formData.append('folder_id',   upForm.folder_id)
    // Only send batch_id if it actually exists — never send empty string
    if (folder?.batch_id) formData.append('batch_id', folder.batch_id)

    const res  = await fetch('/api/admin/resources/upload', { method: 'POST', body: formData })
    const json = await res.json()

    if (!res.ok) {
      toast_(`Upload failed: ${json.error}`, false)
      setUploadStage('idle')
    } else {
      setUploadStage('done')
      toast_(`✅ "${upForm.title}" uploaded`)
      setUpForm({title:'',description:'',folder_id:'',file:null})
      if (fileRef.current) fileRef.current.value=''
      await loadAll()
      setTimeout(()=>{ setShowUpload(false); setUploadStage('idle') }, 800)
    }
    setUploading(false)
  }

  /* ─── Delete ─── */
  async function handleDelete(r: ResourceRow) {
    if (!confirm(`Delete "${r.title}"? This is permanent.`)) return
    setDeleting(r.id)
    const res  = await fetch('/api/admin/resources/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: [r.id], file_paths: [r.file_path] }),
    })
    const json = await res.json()
    if (!res.ok) toast_(json.error, false)
    else { toast_('🗑 Deleted'); setResources(p=>p.filter(x=>x.id!==r.id)) }
    setDeleting(null)
  }

  async function handleBulkDelete() {
    if (!confirm(`Delete ${selected.size} file(s)? This is permanent.`)) return
    setBulkDel(true)
    const toDelete = resources.filter(r=>selected.has(r.id))
    const res  = await fetch('/api/admin/resources/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: toDelete.map(r=>r.id), file_paths: toDelete.map(r=>r.file_path) }),
    })
    const json = await res.json()
    if (!res.ok) toast_(json.error, false)
    else { toast_(`🗑 ${selected.size} file(s) deleted`); setSelected(new Set()) }
    setBulkDel(false)
    await loadAll()
  }

  async function handleRename(id:string) {
    if (!renameTitle.trim()) return
    const res  = await fetch('/api/admin/resources/rename', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, title: renameTitle.trim() }),
    })
    const json = await res.json()
    if (!res.ok) toast_(json.error, false)
    else { toast_('✅ Renamed'); setResources(p=>p.map(r=>r.id===id?{...r,title:renameTitle.trim()}:r)) }
    setRenaming(null)
  }

  async function handleDownload(r: ResourceRow) {
    // Use service-role signed URL via API to ensure it works regardless of storage RLS
    const { data } = await supabase.storage.from(BUCKET).createSignedUrl(r.file_path, 120)
    if (data?.signedUrl) window.open(data.signedUrl,'_blank')
    else toast_('Could not generate download link', false)
  }

  /* ─── Derived ─── */
  const stats = useMemo(()=>{
    const totalSize = resources.reduce((a,r)=>a+(r.file_size??0),0)
    return { files: resources.length, folders: folders.length, size: fmtBytes(totalSize)||'0 B' }
  },[resources,folders])

  const filtered = useMemo(()=>{
    const q = search.trim().toLowerCase()
    return resources.filter(r=>{
      const mFolder = selFolder==='all'
        || (selFolder==='__general__' && folders.find(f=>f.id===r.folder_id)?.type==='general')
        || r.folder_id===selFolder
      const mType   = typeFilter==='all' || fileCategory(r.file_type)===typeFilter
      const mSearch = !q || r.title.toLowerCase().includes(q)
        || (r.description??'').toLowerCase().includes(q)
        || (r.folder_name??'').toLowerCase().includes(q)
      return mFolder && mType && mSearch
    })
  },[resources, selFolder, typeFilter, search, folders])

  function toggleSelect(id:string){
    setSelected(p=>{ const n=new Set(p); if (n.has(id)) { n.delete(id) } else { n.add(id) }; return n })
  }

  /* ════════════════════ RENDER ════════════════════ */
  return (
    <div className="space-y-5 max-w-7xl">

      {toast && (
        <div className={`fixed top-5 right-5 z-50 px-5 py-3 rounded-xl shadow-lg text-sm font-semibold ${
          toast.ok ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
        }`}>{toast.msg}</div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Resources</h1>
          <p className="text-sm text-gray-500 mt-0.5">Upload study material · Manage folders · Control batch access</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={()=>{setShowFolderMgr(v=>!v);setShowUpload(false)}}
            className="px-3 py-2 border border-gray-300 bg-white text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition">
            📁 Manage Folders
          </button>
          <button onClick={()=>{setShowUpload(v=>!v);setShowFolderMgr(false)}}
            className="px-4 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition">
            {showUpload ? '✕ Cancel' : '+ Upload File'}
          </button>
        </div>
      </div>

      {/* Stats */}
      {!loading && (
        <div className="grid grid-cols-3 gap-3">
          <StatCard icon="📂" label="Folders"     value={String(stats.folders)} />
          <StatCard icon="📄" label="Total Files" value={String(stats.files)} />
          <StatCard icon="💾" label="Total Size"  value={stats.size} />
        </div>
      )}

      {/* Folder Manager */}
      {showFolderMgr && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="bg-gray-900 px-5 py-3 flex items-center justify-between">
            <p className="text-white font-bold text-sm">📁 Folder Manager</p>
            <button onClick={()=>setShowFolderMgr(false)} className="text-gray-400 hover:text-white text-xl">✕</button>
          </div>
          <div className="px-5 py-4 border-b border-gray-100 bg-gray-50">
            <p className="text-xs font-semibold text-gray-500 mb-3">CREATE NEW FOLDER</p>
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Folder Name</label>
                <input value={newFolderName} onChange={e=>setNewFolderName(e.target.value)}
                  placeholder="e.g. JEE Advanced Notes" className={CLS+' w-52'}
                  onKeyDown={e=>e.key==='Enter'&&createFolder()}/>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Type</label>
                <select value={newFolderType} onChange={e=>setNewFolderType(e.target.value as any)} className={CLS+' w-44'}>
                  <option value="general">📌 General (all students)</option>
                  <option value="batch">🎓 Batch-specific</option>
                </select>
              </div>
              {newFolderType==='batch' && (
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Batch</label>
                  <select value={newFolderBatch} onChange={e=>setNewFolderBatch(e.target.value)} className={CLS+' w-48'}>
                    <option value="">-- select batch --</option>
                    {batches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
              )}
              <button onClick={createFolder} disabled={savingFolder||!newFolderName.trim()}
                className="px-4 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-60 transition">
                {savingFolder?'Creating…':'+ Create'}
              </button>
            </div>
          </div>
          <div className="divide-y divide-gray-50 max-h-80 overflow-y-auto">
            {folders.length===0 ? (
              <p className="px-5 py-6 text-sm text-gray-400 text-center">No folders yet. Create one above.</p>
            ) : folders.map(f=>(
              <div key={f.id} className="flex items-center gap-3 px-5 py-3 hover:bg-gray-50 transition">
                <span className="text-lg">{f.type==='general'?'📌':'🎓'}</span>
                {renamingFolder===f.id ? (
                  <div className="flex items-center gap-2 flex-1">
                    <input value={renameVal} onChange={e=>setRenameVal(e.target.value)}
                      className={CLS+' max-w-xs'} autoFocus
                      onKeyDown={e=>{ if(e.key==='Enter')renameFolder(f.id); if(e.key==='Escape')setRenamingFolder(null) }}/>
                    <button onClick={()=>renameFolder(f.id)} className="px-3 py-1.5 bg-blue-700 text-white text-xs font-semibold rounded-lg">Save</button>
                    <button onClick={()=>setRenamingFolder(null)} className="px-3 py-1.5 bg-gray-100 text-gray-600 text-xs rounded-lg">Cancel</button>
                  </div>
                ) : (
                  <div className="flex-1">
                    <span className="text-sm font-medium text-gray-800">{f.name}</span>
                    {f.batch_name && <span className="ml-2 text-xs text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded">{f.batch_name}</span>}
                    {f.type==='general' && <span className="ml-2 text-xs text-green-600 bg-green-50 px-1.5 py-0.5 rounded">All Students</span>}
                    <span className="ml-2 text-xs text-gray-400">{resources.filter(r=>r.folder_id===f.id).length} file(s)</span>
                  </div>
                )}
                {renamingFolder!==f.id && (
                  <div className="flex gap-2 flex-shrink-0">
                    <button onClick={()=>{setRenamingFolder(f.id);setRenameVal(f.name)}} className="text-xs text-blue-600 hover:underline">Rename</button>
                    <button onClick={()=>deleteFolder(f.id,f.name)} disabled={deletingFolder===f.id}
                      className="text-xs text-red-500 hover:underline disabled:opacity-50">
                      {deletingFolder===f.id?'…':'Delete'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Upload Panel */}
      {showUpload && (
        <div className="bg-white border border-blue-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-gray-900">↑ Upload File</h2>
            <button onClick={cancelUpload} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
          </div>
          <form onSubmit={handleUpload} className="space-y-4">
            {/* Drag-drop zone */}
            <div
              onDragOver={e=>{e.preventDefault();setDragOver(true)}}
              onDragLeave={()=>setDragOver(false)}
              onDrop={e=>{ e.preventDefault(); setDragOver(false); const f=e.dataTransfer.files[0]; if(f) pickFile(f) }}
              onClick={()=>!uploading&&fileRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center transition ${
                uploading ? 'cursor-not-allowed opacity-60' :
                dragOver ? 'border-blue-500 bg-blue-50 cursor-pointer' :
                upForm.file ? 'border-green-400 bg-green-50 cursor-pointer' :
                'border-gray-300 hover:border-blue-400 hover:bg-gray-50 cursor-pointer'
              }`}>
              <input type="file" ref={fileRef} className="hidden"
                onChange={e=>{ const f=e.target.files?.[0]; if(f) pickFile(f) }}/>
              {upForm.file ? (
                <div>
                  <p className="text-2xl mb-1">{fileIcon(upForm.file.type)}</p>
                  <p className="text-sm font-semibold text-green-700">{upForm.file.name}</p>
                  <p className="text-xs text-gray-400 mt-1">{fmtBytes(upForm.file.size)} · Click to change</p>
                </div>
              ) : (
                <div>
                  <p className="text-3xl mb-2">📎</p>
                  <p className="text-sm text-gray-500 font-medium">Drag & drop a file here</p>
                  <p className="text-xs text-gray-400 mt-1">or click to browse</p>
                </div>
              )}
            </div>

            {uploadStage !== 'idle' && (
              <div className="space-y-1.5">
                <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                  {uploadStage === 'uploading' ? (
                    <div className="h-2 rounded-full bg-blue-600"
                         style={{width:'40%', animation:'indeterminate 1.4s ease-in-out infinite'}}/>
                  ) : (
                    <div className="h-2 rounded-full bg-emerald-500 w-full transition-all duration-300"/>
                  )}
                </div>
                <p className="text-xs text-center text-gray-500">
                  {uploadStage === 'uploading' ? 'Uploading… please wait' : '✅ Upload complete!'}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Title *</label>
                <input type="text" value={upForm.title}
                  onChange={e=>setUpForm(p=>({...p,title:e.target.value}))}
                  placeholder="e.g. Chapter 3 – Kinematics" className={CLS}/>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Folder *</label>
                <select value={upForm.folder_id}
                  onChange={e=>setUpForm(p=>({...p,folder_id:e.target.value}))} className={CLS}>
                  <option value="">-- select folder --</option>
                  {folders.map(f=>(
                    <option key={f.id} value={f.id}>
                      {f.type==='general'?'📌':f.batch_name?`🎓 ${f.batch_name} ·`:''} {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-gray-500 mb-1">
                  Description <span className="font-normal text-gray-400">(optional)</span>
                </label>
                <input type="text" value={upForm.description}
                  onChange={e=>setUpForm(p=>({...p,description:e.target.value}))}
                  placeholder="Brief note about this file" className={CLS}/>
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={uploading}
                className="px-6 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-60 transition flex items-center gap-2">
                {uploading ? <><Spin/> Uploading…</> : '↑ Upload'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main layout */}
      <div className="flex gap-5">
        <aside className="hidden sm:block w-56 flex-shrink-0">
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden sticky top-4">
            <p className="px-4 py-3 text-[10px] font-bold text-gray-400 uppercase tracking-widest border-b border-gray-100">Folders</p>
            <nav className="py-1.5 max-h-[65vh] overflow-y-auto">
              <FolderBtn label="📂 All Files" count={resources.length} active={selFolder==='all'} onClick={()=>setSelFolder('all')}/>
              <FolderBtn label="📌 General" count={resources.filter(r=>folders.find(f=>f.id===r.folder_id)?.type==='general').length}
                active={selFolder==='__general__'} onClick={()=>setSelFolder('__general__')}/>
              {folders.filter(f=>f.type==='batch').length>0 && (
                <p className="px-4 pt-3 pb-1 text-[9px] font-bold text-gray-400 uppercase tracking-widest">Batch Folders</p>
              )}
              {folders.filter(f=>f.type==='batch').map(f=>(
                <FolderBtn key={f.id} label={`🎓 ${f.name}`} sublabel={f.batch_name??undefined}
                  count={resources.filter(r=>r.folder_id===f.id).length}
                  active={selFolder===f.id} onClick={()=>setSelFolder(f.id)}/>
              ))}
              {/* Unfiled files section */}
              {resources.filter(r=>!r.folder_id).length>0 && (
                <FolderBtn label="🗂 Unfiled" count={resources.filter(r=>!r.folder_id).length}
                  active={selFolder==='__unfiled__'} onClick={()=>setSelFolder('__unfiled__')}/>
              )}
            </nav>
          </div>
        </aside>

        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <input type="text" placeholder="🔍 Search files…" value={search} onChange={e=>setSearch(e.target.value)}
              className="flex-1 min-w-0 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"/>
            {(['all','pdf','image','video','doc','other'] as const).map(t=>(
              <button key={t} onClick={()=>setTypeFilter(t)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition border ${
                  typeFilter===t?'bg-blue-700 text-white border-blue-700':'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}>
                {{all:'All',pdf:'PDF',image:'Image',video:'Video',doc:'Doc',other:'Other'}[t]}
              </button>
            ))}
            <select value={selFolder} onChange={e=>setSelFolder(e.target.value)}
              className="sm:hidden px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white w-full">
              <option value="all">All Files</option>
              <option value="__general__">📌 General</option>
              {folders.filter(f=>f.type==='batch').map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
              {resources.filter(r=>!r.folder_id).length>0 && <option value="__unfiled__">🗂 Unfiled</option>}
            </select>
          </div>

          {selected.size>0 && (
            <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
              <span className="text-sm font-semibold text-red-700">{selected.size} selected</span>
              <button onClick={handleBulkDelete} disabled={bulkDel}
                className="px-3 py-1.5 bg-red-600 text-white text-xs font-semibold rounded-lg hover:bg-red-700 disabled:opacity-60 transition">
                {bulkDel?'Deleting…':'🗑 Delete Selected'}
              </button>
              <button onClick={()=>setSelected(new Set())} className="text-xs text-gray-500 hover:underline">Clear</button>
            </div>
          )}

          {loading ? (
            <div className="space-y-2">{[...Array(5)].map((_,i)=>(
              <div key={i} className="h-16 bg-white border border-gray-100 rounded-xl animate-pulse"/>
            ))}</div>
          ) : filtered.length===0 ? (
            <div className="bg-white border border-gray-200 rounded-xl py-16 flex flex-col items-center text-gray-400">
              <p className="text-4xl mb-3">📂</p>
              <p className="text-sm font-medium text-gray-500">No files found</p>
              <p className="text-xs mt-1">Try a different folder or search term</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 px-1 pb-1">
                <input type="checkbox"
                  checked={selected.size===filtered.length&&filtered.length>0}
                  onChange={e=>setSelected(e.target.checked?new Set(filtered.map(r=>r.id)):new Set())}
                  className="rounded border-gray-300 text-blue-600"/>
                <span className="text-xs text-gray-400">{filtered.length} file{filtered.length!==1?'s':''}</span>
              </div>
              {filtered.map(r=>(
                <div key={r.id} className={`bg-white border rounded-xl px-4 py-3 flex items-center gap-3 hover:border-gray-300 transition ${
                  selected.has(r.id)?'border-blue-300 bg-blue-50/30':'border-gray-200'
                }`}>
                  <input type="checkbox" checked={selected.has(r.id)} onChange={()=>toggleSelect(r.id)}
                    className="rounded border-gray-300 text-blue-600 flex-shrink-0"/>
                  <span className="text-2xl flex-shrink-0">{fileIcon(r.file_type)}</span>
                  <div className="flex-1 min-w-0">
                    {renaming===r.id ? (
                      <div className="flex items-center gap-2">
                        <input value={renameTitle} onChange={e=>setRenameTitle(e.target.value)}
                          className="flex-1 px-2 py-1 border border-blue-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                          autoFocus onKeyDown={e=>{if(e.key==='Enter')handleRename(r.id);if(e.key==='Escape')setRenaming(null)}}/>
                        <button onClick={()=>handleRename(r.id)} className="text-xs text-blue-700 font-semibold hover:underline">Save</button>
                        <button onClick={()=>setRenaming(null)} className="text-xs text-gray-500 hover:underline">Cancel</button>
                      </div>
                    ) : (
                      <p className="text-sm font-medium text-gray-900 truncate">{r.title}</p>
                    )}
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      {r.folder_name && (
                        <span className="text-[10px] text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded font-medium">
                          {folders.find(f=>f.id===r.folder_id)?.type==='general'?'📌':'🎓'} {r.folder_name}
                        </span>
                      )}
                      {!r.folder_name && <span className="text-[10px] text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">Unfiled</span>}
                      {r.file_size && <span className="text-[10px] text-gray-400">{fmtBytes(r.file_size)}</span>}
                      <span className="text-[10px] text-gray-400">{fmtDate(r.created_at)}</span>
                      {r.description && <span className="text-[10px] text-gray-500 truncate max-w-xs">{r.description}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button onClick={()=>handleDownload(r)} title="Download" className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition">↓</button>
                    <button onClick={()=>{setRenaming(r.id);setRenameTitle(r.title)}} title="Rename" className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 transition">✏️</button>
                    <button onClick={()=>handleDelete(r)} disabled={deleting===r.id} title="Delete"
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition disabled:opacity-40">
                      {deleting===r.id?'…':'🗑'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes indeterminate {
          0%   { transform: translateX(-100%); width: 40%; }
          50%  { width: 60%; }
          100% { transform: translateX(280%); width: 40%; }
        }
      `}</style>
    </div>
  )
}

function FolderBtn({label,sublabel,count,active,onClick}:{label:string;sublabel?:string;count:number;active:boolean;onClick:()=>void}){
  return (
    <button onClick={onClick} className={`w-full text-left flex items-center justify-between px-4 py-2.5 text-sm transition ${
      active?'bg-blue-50 text-blue-700 font-semibold':'text-gray-600 hover:bg-gray-50'
    }`}>
      <div className="min-w-0">
        <span className="truncate block">{label}</span>
        {sublabel && <span className="text-[10px] text-gray-400 block">{sublabel}</span>}
      </div>
      <span className="text-xs text-gray-400 ml-2 flex-shrink-0">{count}</span>
    </button>
  )
}
function StatCard({icon,label,value}:{icon:string;label:string;value:string}){
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-3">
      <span className="text-xl">{icon}</span>
      <div><p className="text-lg font-bold text-gray-900">{value}</p><p className="text-xs text-gray-500">{label}</p></div>
    </div>
  )
}
function Spin(){
  return <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/></svg>
}
