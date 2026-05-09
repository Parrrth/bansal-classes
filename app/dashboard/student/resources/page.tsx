// app/dashboard/student/resources/page.tsx
'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Folder = { id: string; name: string; type: 'batch'|'general'; batch_id: string|null }
type Resource = {
  id: string; title: string; description: string|null
  file_path: string; file_type: string|null; file_size: number|null
  folder_id: string|null; created_at: string
}

function fileIcon(type: string|null) {
  if (!type) return '📄'
  if (type.includes('pdf'))   return '📕'
  if (type.includes('image')) return '🖼️'
  if (type.includes('video')) return '🎬'
  if (type.includes('sheet')||type.includes('excel')) return '📊'
  if (type.includes('word')||type.includes('doc'))    return '📝'
  if (type.includes('presentation')||type.includes('ppt')) return '📑'
  if (type.includes('zip')) return '🗜️'
  return '📄'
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

export default function StudentResourcesPage() {
  const [folders,   setFolders]   = useState<Folder[]>([])
  const [resources, setResources] = useState<Resource[]>([])
  const [loading,   setLoading]   = useState(true)
  const [selFolder, setSelFolder] = useState<string>('all')
  const [search,    setSearch]    = useState('')
  const [downloading, setDownloading] = useState<string|null>(null)

  useEffect(()=>{
    async function load(){
      const { data:{ user } } = await supabase.auth.getUser()
      if (!user){ setLoading(false); return }

      const { data: studentData } = await supabase
        .from('students').select('id,batch_id').eq('auth_user_id',user.id).single()
      if (!studentData){ setLoading(false); return }

      const studentBatchId = studentData.batch_id

      // Fetch all folders: general ones + student's batch folder
      const { data: fData } = await supabase
        .from('resource_folders')
        .select('id,name,type,batch_id')
        .or(`type.eq.general${studentBatchId?`,batch_id.eq.${studentBatchId}`:''}`)
        .order('type')   // general first
        .order('name')

      const accessibleFolders = fData ?? []
      const folderIds = accessibleFolders.map(f=>f.id)

      if (folderIds.length===0){ setLoading(false); return }

      const { data: rData } = await supabase
        .from('resources')
        .select('id,title,description,file_path,file_type,file_size,folder_id,created_at')
        .in('folder_id', folderIds)
        .order('created_at',{ascending:false})

      setFolders(accessibleFolders)
      setResources(rData??[])
      setLoading(false)
    }
    load()
  },[])

  async function handleDownload(r: Resource){
    setDownloading(r.id)
    const { data, error } = await supabase.storage.from('resources').createSignedUrl(r.file_path, 120)
    if (error||!data?.signedUrl){ alert('Could not generate download link. Please try again.'); setDownloading(null); return }
    const a = document.createElement('a')
    a.href=data.signedUrl; a.download=r.title; a.target='_blank'
    document.body.appendChild(a); a.click(); document.body.removeChild(a)
    setDownloading(null)
  }

  // Split folders: general pinned on top, batch below
  const generalFolders = folders.filter(f=>f.type==='general')
  const batchFolders   = folders.filter(f=>f.type==='batch')

  const filtered = useMemo(()=>{
    const q = search.trim().toLowerCase()
    return resources.filter(r=>{
      const mFolder = selFolder==='all' || r.folder_id===selFolder
      const mSearch = !q || r.title.toLowerCase().includes(q) || (r.description??'').toLowerCase().includes(q)
      return mFolder && mSearch
    })
  },[resources, selFolder, search])

  // Group filtered resources by folder for display
  const grouped = useMemo(()=>{
    const m: Record<string, Resource[]> = {}
    for (const f of folders) m[f.id]=[]
    for (const r of filtered) {
      if (r.folder_id && m[r.folder_id]) m[r.folder_id].push(r)
    }
    return m
  },[folders, filtered])

  // Ordered folder display: general first, then batch
  const orderedFolders = [...generalFolders, ...batchFolders]

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Resources</h1>
        <p className="text-sm text-gray-500 mt-0.5">Study materials from your institute</p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_,i)=>(
            <div key={i} className="h-16 bg-white border border-gray-100 rounded-xl animate-pulse"/>
          ))}
        </div>
      ) : resources.length===0 ? (
        <div className="bg-white border border-gray-200 rounded-xl py-16 flex flex-col items-center text-gray-400">
          <span className="text-4xl mb-3">📚</span>
          <p className="text-sm font-medium text-gray-500">No resources available yet</p>
          <p className="text-xs mt-1">Your admin will upload study materials here</p>
        </div>
      ) : (
        <>
          {/* Search */}
          <input type="text" placeholder="🔍 Search resources…" value={search} onChange={e=>setSearch(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"/>

          {/* Folder tabs */}
          <div className="flex gap-2 flex-wrap">
            <TabBtn label="All" count={resources.length} active={selFolder==='all'} onClick={()=>setSelFolder('all')}/>
            {generalFolders.map(f=>(
              <TabBtn key={f.id} label={`📌 ${f.name}`}
                count={resources.filter(r=>r.folder_id===f.id).length}
                active={selFolder===f.id} onClick={()=>setSelFolder(f.id)}/>
            ))}
            {batchFolders.map(f=>(
              <TabBtn key={f.id} label={`🎓 ${f.name}`}
                count={resources.filter(r=>r.folder_id===f.id).length}
                active={selFolder===f.id} onClick={()=>setSelFolder(f.id)}/>
            ))}
          </div>

          {/* Grouped display */}
          {filtered.length===0 ? (
            <div className="bg-white border border-gray-200 rounded-xl py-10 flex flex-col items-center text-gray-400">
              <p className="text-2xl mb-2">🔍</p>
              <p className="text-sm">No results found</p>
            </div>
          ) : (
            <div className="space-y-5">
              {orderedFolders.map(folder=>{
                const items = grouped[folder.id]??[]
                if (items.length===0) return null
                return (
                  <div key={folder.id}>
                    {/* Folder header */}
                    <div className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl border-b ${
                      folder.type==='general'
                        ? 'bg-amber-50 border-amber-200'
                        : 'bg-purple-50 border-purple-200'
                    }`}>
                      <span className="text-base">{folder.type==='general'?'📌':'🎓'}</span>
                      <span className={`text-sm font-bold ${
                        folder.type==='general'?'text-amber-800':'text-purple-800'
                      }`}>{folder.name}</span>
                      <span className={`ml-auto text-xs px-2 py-0.5 rounded-full font-medium ${
                        folder.type==='general'?'bg-amber-100 text-amber-700':'bg-purple-100 text-purple-700'
                      }`}>{items.length} file{items.length!==1?'s':''}</span>
                    </div>
                    {/* Files in folder */}
                    <div className="bg-white border border-t-0 border-gray-200 rounded-b-xl divide-y divide-gray-50">
                      {items.map(r=>(
                        <div key={r.id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-gray-50 transition">
                          <span className="text-2xl flex-shrink-0">{fileIcon(r.file_type)}</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-900 truncate">{r.title}</p>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                              {r.description && <p className="text-xs text-gray-500 truncate max-w-xs">{r.description}</p>}
                              <span className="text-xs text-gray-400">{fmtDate(r.created_at)}</span>
                              {r.file_size && <span className="text-xs text-gray-400">{fmtBytes(r.file_size)}</span>}
                            </div>
                          </div>
                          <button onClick={()=>handleDownload(r)} disabled={downloading===r.id}
                            className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-50 transition disabled:opacity-50">
                            {downloading===r.id ? <Spin/> : (
                              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
                                <polyline points="7 10 12 15 17 10"/>
                                <line x1="12" y1="15" x2="12" y2="3"/>
                              </svg>
                            )}
                            Download
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function TabBtn({label,count,active,onClick}:{label:string;count:number;active:boolean;onClick:()=>void}){
  return (
    <button onClick={onClick} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition border ${
      active ? 'bg-blue-700 text-white border-blue-700' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
    }`}>
      {label}
      <span className="ml-1.5 text-xs opacity-70">({count})</span>
    </button>
  )
}
function Spin(){
  return <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/></svg>
}
