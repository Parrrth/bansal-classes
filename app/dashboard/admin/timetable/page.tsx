// app/dashboard/admin/timetable/page.tsx
'use client'

import { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { workingDays } from '@/lib/workingDays'

const supabase = createClient()

const DAY_SHORT: Record<string,string> = {
  Monday:'Mon',Tuesday:'Tue',Wednesday:'Wed',Thursday:'Thu',
  Friday:'Fri',Saturday:'Sat',Sunday:'Sun',
}

type Batch   = { id: string; name: string }
type Subject = { id: string; name: string }
type Slot    = {
  id: string; batch_id: string; day_of_week: string
  start_time: string; end_time: string; subject: string
  faculty_name: string|null; room: string|null; notes: string|null; is_active: boolean
}
// slotId is null for a day that has no saved period yet
type CellEdit = { slotId: string|null; day: string; start: string; end: string; subject: string; faculty_name: string; room: string }

const PALETTE = [
  {bg:'bg-blue-100',   text:'text-blue-800',   border:'border-blue-200',   dot:'bg-blue-500'},
  {bg:'bg-violet-100', text:'text-violet-800', border:'border-violet-200', dot:'bg-violet-500'},
  {bg:'bg-emerald-100',text:'text-emerald-800',border:'border-emerald-200',dot:'bg-emerald-500'},
  {bg:'bg-amber-100',  text:'text-amber-800',  border:'border-amber-200',  dot:'bg-amber-500'},
  {bg:'bg-rose-100',   text:'text-rose-800',   border:'border-rose-200',   dot:'bg-rose-500'},
  {bg:'bg-cyan-100',   text:'text-cyan-800',   border:'border-cyan-200',   dot:'bg-cyan-500'},
  {bg:'bg-orange-100', text:'text-orange-800', border:'border-orange-200', dot:'bg-orange-500'},
  {bg:'bg-pink-100',   text:'text-pink-800',   border:'border-pink-200',   dot:'bg-pink-500'},
]
function sColor(subject: string) {
  let h = 0; for (let i=0;i<subject.length;i++) h=(h*31+subject.charCodeAt(i))&0xffff
  return PALETTE[h%PALETTE.length]
}
const fmt = (t:string) => t.slice(0,5)

function todayName() {
  return ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date().getDay()]
}
function isLive(s:Slot) {
  const now=new Date(), nm=now.getHours()*60+now.getMinutes()
  const [sh,sm]=s.start_time.split(':').map(Number)
  const [eh,em]=s.end_time.split(':').map(Number)
  return nm>=sh*60+sm && nm<eh*60+em
}
// Check if adding this time block would conflict with any existing slot on ANY day
function wouldConflictAny(slots:Slot[], start:string, end:string) {
  return slots.some(s =>
    s.start_time.slice(0,5) < end &&
    start < s.end_time.slice(0,5)
  )
}

const INPUT = 'w-full px-2.5 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white transition'

/* ══════════════════════════════════════════════════════════════ */
export default function TimetablePage() {
  const [batches,setBatches]   = useState<Batch[]>([])
  const [subjects,setSubjects] = useState<Subject[]>([])
  const [savedSlots,setAllSlots] = useState<Slot[]>([])
  const { config } = useGlobalConfig()
  const days     = useMemo(()=>workingDays(config?.working_days),[config?.working_days])
  // Periods on non-working days are kept, just not shown
  const allSlots = useMemo(()=>savedSlots.filter(s=>days.includes(s.day_of_week)),[savedSlots,days])
  const [loading,setLoading]   = useState(true)
  const [selBatch,setSelBatch] = useState<string|null>(null)
  const [toast,setToast]       = useState<{msg:string;type:'ok'|'err'}|null>(null)
  const [hovBatch,setHovBatch] = useState<string|null>(null)
  const hoverRef               = useRef<ReturnType<typeof setTimeout>|null>(null)

  // Add-time-period form (no day — creates every working day)
  const [showAdd,setShowAdd]   = useState(false)
  const [addStart,setAddStart] = useState('09:00')
  const [addEnd,setAddEnd]     = useState('10:00')
  const [saving,setSaving]     = useState(false)

  // Inline cell edit
  const [cellEdit,setCellEdit]     = useState<CellEdit|null>(null)
  const [cellSaving,setCellSaving] = useState(false)
  const [delRow,setDelRow]         = useState<string|null>(null) // "start|end" key being deleted

  useEffect(()=>{ const t=setInterval(()=>{},60_000); return ()=>clearInterval(t) },[])

  const loadAll = useCallback(async()=>{
    setLoading(true)
    const res = await fetch('/api/admin/get-all-timetables')
    if(res.ok){const {batches:b,slots:s}=await res.json();setBatches(b);setAllSlots(s)}
    setLoading(false)
  },[])

  useEffect(()=>{ loadAll() },[loadAll])

  useEffect(()=>{
    supabase.from('subjects').select('id,name').order('name').then(({data})=>setSubjects(data??[]))
  },[])

  function toast_(msg:string,type:'ok'|'err'='ok'){
    setToast({msg,type}); setTimeout(()=>setToast(null),3500)
  }

  const slotsByBatch = useMemo(()=>{
    const m:Record<string,Slot[]>={}
    batches.forEach(b=>{m[b.id]=[]})
    allSlots.forEach(s=>{(m[s.batch_id]=m[s.batch_id]??[]).push(s)})
    return m
  },[batches,allSlots])

  const today      = todayName()
  const selSlots   = selBatch ? (slotsByBatch[selBatch]??[]) : []
  const selBatchName = batches.find(b=>b.id===selBatch)?.name??''

  // ── Add time period: create one slot per working day, all blank ──
  async function handleAddPeriod(){
    if(!selBatch) return
    if(addStart>=addEnd){toast_('End time must be after start time','err');return}
    // Conflict check — does this time overlap anything already in this batch?
    if(wouldConflictAny(selSlots, addStart, addEnd)){
      toast_('⚠️ This time overlaps an existing period. Please choose a different time.','err'); return
    }
    setSaving(true)
    const results = await Promise.all(
      days.map(day =>
        fetch('/api/admin/manage-timetable',{
          method:'POST', headers:{'Content-Type':'application/json'}, credentials:'include',
          body:JSON.stringify({action:'create',slot:{
            batch_id:selBatch, day_of_week:day,
            start_time:addStart, end_time:addEnd,
            subject:'', faculty_name:null, room:null, notes:null, is_active:true,
          }}),
        })
      )
    )
    const anyFailed = results.some(r=>!r.ok)
    if(anyFailed){toast_('Something went wrong adding some days','err')}
    else{toast_('✅ Time period added for all working days — click any cell to fill subject, teacher, room')}
    setShowAdd(false)
    await loadAll()
    setSaving(false)
  }

  // ── Delete entire time-period row: delete ALL slots with same start+end in this batch ──
  async function handleDeleteRow(start:string, end:string){
    if(!confirm(`Delete the ${start}–${end} period for all days?`)) return
    const rowKey = `${start}|${end}`
    setDelRow(rowKey)
    // Includes hidden days, so the period does not come back when a day is switched on again
    const slotsToDelete = savedSlots.filter(s=>s.batch_id===selBatch).filter(s=>fmt(s.start_time)===start&&fmt(s.end_time)===end)
    await Promise.all(
      slotsToDelete.map(s=>
        fetch('/api/admin/manage-timetable',{
          method:'POST', headers:{'Content-Type':'application/json'}, credentials:'include',
          body:JSON.stringify({action:'delete',slotId:s.id}),
        })
      )
    )
    await loadAll()
    setDelRow(null)
    toast_('🗑 Time period removed for all days')
  }

  // ── Open inline cell edit ──
  function openCellEdit(s:Slot|undefined, day:string, start:string, end:string){
    setCellEdit({
      slotId:s?.id??null, day, start, end,
      subject: s?.subject??'',
      faculty_name: s?.faculty_name??'',
      room: s?.room??'',
    })
    // Scroll edit panel into view
    setTimeout(()=>document.getElementById('cell-edit-panel')?.scrollIntoView({behavior:'smooth',block:'nearest'}),50)
  }

  // ── Save inline cell edit — subject CAN be blank ──
  async function saveCellEdit(){
    if(!cellEdit) return
    setCellSaving(true)
    const res = await fetch('/api/admin/manage-timetable',{
      method:'POST', headers:{'Content-Type':'application/json'}, credentials:'include',
      body:JSON.stringify({action:cellEdit.slotId?'update':'create',slotId:cellEdit.slotId,slot:{
        ...(cellEdit.slotId?{}:{batch_id:selBatch,day_of_week:cellEdit.day,start_time:cellEdit.start,end_time:cellEdit.end,is_active:true}),
        subject: cellEdit.subject.trim(),         // blank is fine — shows as empty cell
        faculty_name: cellEdit.faculty_name.trim()||null,
        room: cellEdit.room.trim()||null,
      }}),
    })
    if(!res.ok){const r=await res.json();toast_(r.error??'Failed','err');setCellSaving(false);return}
    toast_('✅ Updated')
    setCellEdit(null)
    await loadAll()
    setCellSaving(false)
  }

  /* ══════════════════════════ RENDER ══════════════════════════ */
  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #print-area, #print-area * { visibility: visible !important; }
          #print-area { position: fixed; top: 0; left: 0; width: 100%; }
          .no-print { display: none !important; }
        }
      `}</style>

      <div className="space-y-6 max-w-full">

        {/* Toast */}
        {toast && (
          <div className={`fixed top-5 right-5 z-50 px-5 py-3 rounded-xl shadow-lg text-sm font-semibold ${
            toast.type==='ok' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
          }`}>{toast.msg}</div>
        )}

        {/* ── Header ── */}
        <div className="flex items-center justify-between flex-wrap gap-3 no-print">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Timetable Manager</h1>
            <p className="text-sm text-gray-500 mt-0.5">All active batches · Today's schedule · Click any cell to edit</p>
          </div>
          {selBatch && (
            <div className="flex gap-2 flex-wrap">
              <button onClick={()=>window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 bg-white text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition">
                🖨 Print
              </button>
              <button onClick={()=>{setSelBatch(null);setShowAdd(false);setCellEdit(null)}}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 bg-white text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition">
                ← All Batches
              </button>
              <button onClick={()=>{setShowAdd(v=>!v);setCellEdit(null)}}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition">
                {showAdd ? '✕ Cancel' : '+ Add Time Period'}
              </button>
            </div>
          )}
        </div>

        {/* ── Stats bar (overview only) ── */}
        {!loading && !selBatch && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 no-print">
            <Stat icon="📚" label="Active Batches" value={batches.length} />
            <Stat icon="🗓" label="Total Weekly Periods" value={allSlots.length} />
            <Stat icon="📅" label={`${DAY_SHORT[today]||'Today'} Classes`}
              value={batches.filter(b=>(slotsByBatch[b.id]??[]).some(s=>s.day_of_week===today&&s.subject)).length} hi />
            <Stat icon="🔴" label="Live Right Now"
              value={allSlots.filter(s=>s.day_of_week===today&&s.subject&&isLive(s)).length}
              hi={allSlots.filter(s=>s.day_of_week===today&&s.subject&&isLive(s)).length>0} />
          </div>
        )}

        {/* ══════════ OVERVIEW — All Batch Cards ══════════ */}
        {!selBatch && (
          loading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(6)].map((_,i)=><div key={i} className="h-48 bg-gray-100 rounded-2xl animate-pulse"/>)}
            </div>
          ) : batches.length===0 ? (
            <div className="text-center py-20 bg-white rounded-2xl border border-gray-200">
              <p className="text-4xl mb-3">📭</p>
              <p className="text-gray-500 font-medium">No active batches found</p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {batches.map(batch=>{
                const bSlots  = slotsByBatch[batch.id]??[]
                const todayS  = bSlots.filter(s=>s.day_of_week===today&&s.subject).sort((a,b)=>a.start_time.localeCompare(b.start_time))
                const liveNow = todayS.filter(isLive)
                const noTT    = bSlots.length===0
                const hasTBD  = bSlots.some(s=>!s.subject)
                const isHov   = hovBatch===batch.id
                return (
                  <div key={batch.id} className="relative group"
                    onMouseEnter={()=>{ if(hoverRef.current) clearTimeout(hoverRef.current); hoverRef.current=setTimeout(()=>setHovBatch(batch.id),320) }}
                    onMouseLeave={()=>{ if(hoverRef.current) clearTimeout(hoverRef.current); setHovBatch(null) }}
                  >
                    <div onClick={()=>setSelBatch(batch.id)}
                      className={`bg-white border rounded-2xl p-5 cursor-pointer hover:shadow-md transition-all duration-200 space-y-3 ${
                        noTT ? 'border-amber-300' : 'border-gray-200 hover:border-blue-400'
                      }`}>
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-bold text-gray-900 text-base">{batch.name}</h3>
                          <p className="text-xs text-gray-400 mt-0.5">{bSlots.length} weekly period{bSlots.length!==1?'s':''}</p>
                        </div>
                        <div className="flex gap-1.5 flex-wrap justify-end">
                          {liveNow.length>0 && <Badge color="green" pulse>🟢 LIVE</Badge>}
                          {todayS.length>0&&liveNow.length===0 && <Badge color="blue">📅 Today</Badge>}
                          {noTT && <Badge color="amber">⚠️ No Timetable</Badge>}
                          {!noTT&&hasTBD && <Badge color="orange">📝 Incomplete</Badge>}
                        </div>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Today — {today}</p>
                        {todayS.length===0
                          ? <p className="text-xs text-gray-300 italic">No classes today</p>
                          : <div className="space-y-1">
                              {todayS.slice(0,4).map(s=>{
                                const c=sColor(s.subject); const live=isLive(s)
                                return (
                                  <div key={s.id} className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${
                                    live?'bg-green-50 border-green-200':`${c.bg} ${c.border}`
                                  }`}>
                                    <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${live?'bg-green-500 animate-pulse':c.dot}`}/>
                                    <span className={`font-semibold ${live?'text-green-800':c.text}`}>{s.subject}</span>
                                    <span className="text-gray-400 ml-auto font-mono text-[10px]">{fmt(s.start_time)}–{fmt(s.end_time)}</span>
                                  </div>
                                )
                              })}
                              {todayS.length>4&&<p className="text-[10px] text-gray-400 pl-1">+{todayS.length-4} more</p>}
                            </div>
                        }
                      </div>
                      {noTT && (
                        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                          ⚠️ Timetable not set up yet — click to add
                        </p>
                      )}
                      <div className="pt-1 border-t border-gray-100 flex items-center justify-between">
                        <span className="text-xs text-gray-400">Hover for full week · Click to manage</span>
                        <span className="text-xs text-blue-600 font-medium group-hover:underline">Open →</span>
                      </div>
                    </div>

                    {/* Hover popup */}
                    {isHov && bSlots.length>0 && (
                      <div className="absolute left-0 top-full mt-2 z-40 bg-white border border-gray-200 rounded-2xl shadow-2xl overflow-hidden" style={{minWidth:700}}>
                        <div className="bg-gray-900 px-5 py-3 flex items-center justify-between">
                          <p className="text-white font-bold text-sm">{batch.name} — Weekly Timetable</p>
                          <p className="text-gray-400 text-xs">{bSlots.length} periods</p>
                        </div>
                        <div className="overflow-x-auto">
                          <WeekGrid days={days} slots={bSlots} today={today} readonly />
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )
        )}

        {/* ══════════ EDIT VIEW — Selected Batch ══════════ */}
        {selBatch && (
          <div className="space-y-4">

            {/* Add Time Period panel — no Day picker, just start + end */}
            {showAdd && (
              <div className="bg-white border border-blue-200 rounded-2xl p-5 shadow-sm no-print">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-sm font-bold text-gray-900">➕ Add Time Period</h2>
                    <p className="text-xs text-gray-400 mt-0.5">Creates an empty row for every working day. Fill each cell individually.</p>
                  </div>
                  <button onClick={()=>setShowAdd(false)} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
                </div>
                <div className="flex flex-wrap gap-3 items-end">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1">Start Time</label>
                    <input type="time" value={addStart} onChange={e=>setAddStart(e.target.value)} className={INPUT+' w-36'}/>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1">End Time</label>
                    <input type="time" value={addEnd} onChange={e=>setAddEnd(e.target.value)} className={INPUT+' w-36'}/>
                  </div>
                  <button onClick={handleAddPeriod} disabled={saving}
                    className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-60 transition">
                    {saving ? 'Adding…' : 'Add for All Days'}
                  </button>
                </div>
              </div>
            )}

            {/* Incomplete warning */}
            {selSlots.some(s=>!s.subject) && (
              <div className="flex items-center gap-3 bg-orange-50 border border-orange-200 rounded-xl px-4 py-3 no-print">
                <span>📝</span>
                <p className="text-sm text-orange-800 font-medium">Some cells have no subject — click any cell to fill it in. Leave blank if no class that day.</p>
              </div>
            )}

            {/* Inline cell edit panel */}
            {cellEdit && (
              <div className="bg-white border border-blue-300 rounded-2xl p-5 shadow-md no-print" id="cell-edit-panel">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-bold text-gray-900">✏️ Edit Cell</h2>
                  <button onClick={()=>setCellEdit(null)} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1">Subject <span className="font-normal text-gray-400">(leave blank = no class)</span></label>
                    <input
                      list="subject-list"
                      value={cellEdit.subject}
                      onChange={e=>setCellEdit(p=>p?{...p,subject:e.target.value}:null)}
                      placeholder="Type, pick, or leave blank…"
                      className={INPUT}
                      autoFocus
                    />
                    <datalist id="subject-list">
                      {subjects.map(s=><option key={s.id} value={s.name}/>)}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1">Teacher / Faculty</label>
                    <input type="text" value={cellEdit.faculty_name}
                      onChange={e=>setCellEdit(p=>p?{...p,faculty_name:e.target.value}:null)}
                      placeholder="Optional" className={INPUT}/>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1">Room No.</label>
                    <input type="text" value={cellEdit.room}
                      onChange={e=>setCellEdit(p=>p?{...p,room:e.target.value}:null)}
                      placeholder="e.g. R-12" className={INPUT}/>
                  </div>
                </div>
                <div className="flex gap-3 mt-4">
                  <button onClick={saveCellEdit} disabled={cellSaving}
                    className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-60 transition">
                    {cellSaving?'Saving…':'Update'}
                  </button>
                  <button onClick={()=>setCellEdit(null)}
                    className="px-4 py-2 text-sm text-gray-500 bg-gray-100 rounded-lg hover:bg-gray-200">Cancel</button>
                </div>
              </div>
            )}

            {/* MAIN TABLE */}
            <div id="print-area" className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="bg-gray-900 px-5 py-4 flex items-center justify-between no-print">
                <div>
                  <p className="text-white font-bold text-base">{selBatchName}</p>
                  <p className="text-gray-400 text-xs mt-0.5">Weekly Timetable · {selSlots.length} total periods · Click any cell to edit</p>
                </div>
                <button onClick={()=>{setShowAdd(v=>!v);setCellEdit(null)}}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition">
                  + Add Time Period
                </button>
              </div>

              <div className="hidden print:block px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-bold text-gray-900">{selBatchName} — Weekly Timetable</h2>
              </div>

              {selSlots.length===0 ? (
                <div className="text-center py-16 text-gray-400">
                  <p className="text-3xl mb-2">📋</p>
                  <p className="text-sm font-medium">No time periods yet</p>
                  <p className="text-xs mt-1">Click "+ Add Time Period" to get started</p>
                </div>
              ) : (
                <WeekGrid
                  days={days}
                  slots={selSlots}
                  today={today}
                  editingId={cellEdit?.slotId??null}
                  onCellClick={openCellEdit}
                  onDeleteRow={handleDeleteRow}
                  delRow={delRow}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </>
  )
}

/* ══════════════════════════════════════════════════════════════
   WeekGrid
   ══════════════════════════════════════════════════════════════ */
function WeekGrid({
  days, slots, today, readonly=false,
  editingId=null, onCellClick, onDeleteRow, delRow,
}:{
  days:string[]; slots:Slot[]; today:string; readonly?:boolean
  editingId?:string|null
  onCellClick?:(s:Slot|undefined,day:string,start:string,end:string)=>void
  onDeleteRow?:(start:string,end:string)=>void
  delRow?:string|null
}) {
  const timeBlocks = useMemo(()=>{
    const set=new Set<string>()
    slots.forEach(s=>set.add(`${fmt(s.start_time)}|${fmt(s.end_time)}`))
    return [...set].sort()
  },[slots])

  if(timeBlocks.length===0){
    return <div className="text-center py-12 text-gray-400 text-sm">No time periods yet.</div>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs border-collapse min-w-[640px]">
        <thead>
          <tr>
            <th className="border border-gray-200 bg-gray-50 px-3 py-2.5 text-left text-gray-500 font-semibold w-24">Time</th>
            {days.map(d=>(
              <th key={d} className={`border border-gray-200 px-3 py-2.5 text-center font-semibold ${
                d===today ? 'bg-blue-600 text-white' : 'bg-gray-50 text-gray-600'
              }`}>
                <div>{DAY_SHORT[d]}</div>
                {d===today&&<div className="text-[9px] font-normal opacity-80">Today</div>}
              </th>
            ))}
            {!readonly&&<th className="border border-gray-200 bg-gray-50 px-2 py-2.5 text-gray-400 font-semibold w-12 no-print">Del</th>}
          </tr>
        </thead>
        <tbody>
          {timeBlocks.map(tb=>{
            const [start,end]=tb.split('|')
            const isDeleting = delRow===tb
            return (
              <tr key={tb} className={`transition ${isDeleting?'opacity-40':''} hover:bg-gray-50/40`}>
                {/* Time label */}
                <td className="border border-gray-200 px-3 py-2 font-mono text-gray-600 whitespace-nowrap bg-gray-50 align-middle">
                  <div className="font-semibold text-[11px]">{start}</div>
                  <div className="text-gray-400 text-[10px]">{end}</div>
                </td>
                {days.map(day=>{
                  const s = slots.find(sl=>sl.day_of_week===day&&fmt(sl.start_time)===start&&fmt(sl.end_time)===end)
                  const isToday  = day===today
                  const live     = !!(s&&isToday&&isLive(s)&&s.subject)
                  const editing  = !!(s&&editingId===s.id)
                  const empty    = !s||!s.subject
                  const c        = s&&s.subject ? sColor(s.subject) : null
                  return (
                    <td key={day}
                      onClick={()=>{ if(!readonly) onCellClick?.(s,day,start,end) }}
                      title={!readonly ? 'Click to edit' : ''}
                      className={`border border-gray-200 px-2 py-1.5 align-middle ${
                        isToday?'bg-blue-50/30':''
                      } ${
                        !readonly?'cursor-pointer hover:bg-blue-50/50':''
                      }`}
                    >
                      {!s ? (
                        /* No slot yet, e.g. a day that was switched on after this period was added */
                        <div className="text-center text-gray-200 select-none text-base">—</div>
                      ) : empty ? (
                        /* Slot exists but no subject = blank / no class */
                        <div className={`rounded-lg px-2 py-2 border border-dashed text-center ${
                          editing ? 'ring-2 ring-blue-400 border-blue-300 bg-blue-50' : 'border-gray-200 bg-gray-50'
                        }`}>
                          <span className="text-gray-300 text-[10px] italic">
                            {editing?'editing…':'no class'}
                          </span>
                          {!readonly&&<div className="text-[9px] text-blue-300 mt-0.5 no-print">click to add</div>}
                        </div>
                      ) : (
                        /* Slot with subject */
                        <div className={`rounded-lg px-2 py-1.5 border transition-all ${
                          editing ? 'ring-2 ring-blue-400 bg-blue-50 border-blue-300' :
                          live    ? 'bg-green-100 border-green-300' :
                          `${c!.bg} ${c!.border}`
                        }`}>
                          <div className={`font-semibold truncate text-[11px] ${
                            live?'text-green-800':c!.text
                          }`}>
                            {live&&<span className="mr-0.5">🟢</span>}
                            {s.subject}
                          </div>
                          {s.faculty_name&&<div className="text-gray-500 truncate text-[10px]">{s.faculty_name}</div>}
                          {s.room&&<div className="text-gray-400 text-[10px]">{s.room}</div>}
                          {!readonly&&<div className="text-[9px] text-blue-400 mt-0.5 no-print">{editing?'editing…':'click to edit'}</div>}
                        </div>
                      )}
                    </td>
                  )
                })}
                {/* Delete entire row */}
                {!readonly&&(
                  <td className="border border-gray-200 px-2 py-1.5 text-center align-middle no-print">
                    <button
                      onClick={()=>onDeleteRow?.(start,end)}
                      disabled={isDeleting}
                      title={`Delete ${start}–${end} for all days`}
                      className="text-red-400 hover:text-red-600 disabled:opacity-40 transition text-base">
                      {isDeleting?'…':'🗑'}
                    </button>
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/* ── Badge ── */
function Badge({color,children,pulse}:{color:string;children:React.ReactNode;pulse?:boolean}){
  const map:Record<string,string>={
    green: 'bg-green-100 text-green-700 border-green-200',
    blue:  'bg-blue-50 text-blue-700 border-blue-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    orange:'bg-orange-50 text-orange-700 border-orange-200',
    red:   'bg-red-50 text-red-600 border-red-200',
  }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-semibold rounded-full border ${map[color]??map.blue} ${pulse?'animate-pulse':''}`}>
      {children}
    </span>
  )
}

/* ── Mini stat ── */
function Stat({icon,label,value,hi}:{icon:string;label:string;value:number;hi?:boolean|number}){
  const on = !!hi && value>0
  return (
    <div className={`rounded-xl border p-4 flex items-center gap-3 ${on?'bg-blue-50 border-blue-200':'bg-white border-gray-200'}`}>
      <span className="text-xl">{icon}</span>
      <div>
        <p className={`text-xl font-bold tabular-nums ${on?'text-blue-700':'text-gray-900'}`}>{value}</p>
        <p className="text-xs text-gray-500">{label}</p>
      </div>
    </div>
  )
}
