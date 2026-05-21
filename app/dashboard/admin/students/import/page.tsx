'use client'
// app/dashboard/admin/students/import/page.tsx
// Bulk CSV student importer
// Columns: student_code*, name*, login_email*, batch_name, class_level,
//          phone, gender, dob, address, guardian_name, guardian_phone,
//          school_name, roll_number, stream

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Papa from 'papaparse'

// ---- types ------------------------------------------------------------------
type RawRow = Record<string, string>

type ParsedRow = {
  _rowIndex:      number
  student_code:   string
  name:           string
  login_email:    string
  batch_name:     string
  class_level:    string
  phone:          string
  gender:         string
  dob:            string
  address:        string
  guardian_name:  string
  guardian_phone: string
  school_name:    string
  roll_number:    string
  stream:         string
  _errors:        string[]
  _warnings:      string[]
}

type ImportResult = {
  inserted: number
  updated:  number
  skipped:  number
  errors:   { row: number; message: string }[]
}

// ---- constants --------------------------------------------------------------
const REQUIRED = ['student_code', 'name', 'login_email'] as const
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const TEMPLATE_HEADERS = [
  'student_code', 'name', 'login_email', 'batch_name', 'class_level',
  'phone', 'gender', 'dob', 'address', 'guardian_name', 'guardian_phone',
  'school_name', 'roll_number', 'stream',
]

const TEMPLATE_SAMPLE = [
  'BC001', 'Arjun Sharma', 'arjun@example.com', '11th NEET', '11',
  '9876543210', 'M', '2007-05-14', 'Pune', 'Rajesh Sharma', '9123456789',
  'DPS Pune', 'R-01', 'Science',
]

function downloadTemplate() {
  const csv = [TEMPLATE_HEADERS.join(','), TEMPLATE_SAMPLE.join(',')].join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href     = url
  a.download = 'students_import_template.csv'
  a.click()
  URL.revokeObjectURL(url)
}

function normaliseKey(k: string) {
  return k.trim().toLowerCase().replace(/\s+/g, '_')
}

function parseRows(raw: RawRow[]): ParsedRow[] {
  const codesSeen = new Set<string>()
  return raw.map((r, i) => {
    const get = (k: string) => (r[k] ?? '').trim()
    const student_code   = get('student_code')
    const name           = get('name')
    const login_email    = get('login_email')
    const batch_name     = get('batch_name')
    const class_level    = get('class_level')
    const phone          = get('phone')
    const gender         = get('gender')
    const dob            = get('dob')
    const address        = get('address')
    const guardian_name  = get('guardian_name')
    const guardian_phone = get('guardian_phone')
    const school_name    = get('school_name')
    const roll_number    = get('roll_number')
    const stream         = get('stream')

    const errors:   string[] = []
    const warnings: string[] = []

    if (!student_code) errors.push('student_code is required')
    if (!name)         errors.push('name is required')
    if (!login_email)  errors.push('login_email is required')
    else if (!EMAIL_RE.test(login_email)) errors.push('login_email is not a valid email')

    if (student_code && codesSeen.has(student_code)) {
      errors.push(`Duplicate student_code "${student_code}" in this file`)
    }
    if (student_code) codesSeen.add(student_code)

    if (!batch_name)  warnings.push('batch_name empty — student will have no batch')
    if (!class_level) warnings.push('class_level empty')

    return {
      _rowIndex: i + 2, // 1-based + header row
      student_code, name, login_email, batch_name, class_level,
      phone, gender, dob, address, guardian_name, guardian_phone,
      school_name, roll_number, stream,
      _errors: errors, _warnings: warnings,
    }
  })
}

// ---- component --------------------------------------------------------------
export default function ImportStudentsPage() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [dragging,  setDragging]  = useState(false)
  const [rows,      setRows]      = useState<ParsedRow[] | null>(null)
  const [importing, setImporting] = useState(false)
  const [result,    setResult]    = useState<ImportResult | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)

  const errorCount   = rows?.filter(r => r._errors.length > 0).length   ?? 0
  const warningCount = rows?.filter(r => r._warnings.length > 0).length ?? 0
  const validCount   = rows?.filter(r => r._errors.length === 0).length  ?? 0

  function handleFile(file: File) {
    setResult(null)
    setFileError(null)
    if (!file.name.endsWith('.csv')) {
      setFileError('Please upload a .csv file')
      return
    }
    Papa.parse<RawRow>(file, {
      header:           true,
      skipEmptyLines:   true,
      transformHeader:  normaliseKey,
      complete: (res) => {
        if (!res.data.length) {
          setFileError('CSV has no data rows')
          return
        }
        setRows(parseRows(res.data))
      },
      error: (err) => setFileError(err.message),
    })
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  async function handleImport() {
    if (!rows || validCount === 0) return
    setImporting(true)
    setResult(null)
    try {
      const validRows = rows.filter(r => r._errors.length === 0)
      const res  = await fetch('/api/admin/students/bulk-import', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ rows: validRows }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? 'Import failed')
      setResult(json)
    } catch (err: any) {
      setFileError(err.message)
    } finally {
      setImporting(false)
    }
  }

  function reset() {
    setRows(null)
    setResult(null)
    setFileError(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-400 mb-1">
            <Link href="/dashboard/admin/students" className="hover:text-gray-600">Students</Link>
            <span>/</span>
            <span className="text-gray-700 font-medium">Bulk Import</span>
          </div>
          <h1 className="text-xl font-bold text-gray-900">Import Students from CSV</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Upload a CSV to add or update multiple students at once.
            Existing records are matched by <code className="bg-gray-100 px-1 rounded text-xs">student_code</code>.
          </p>
        </div>
        <button
          onClick={downloadTemplate}
          className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
        >
          ⬇️ Download Template
        </button>
      </div>

      {/* Drop zone */}
      {!rows && (
        <div
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition ${
            dragging ? 'border-teal-500 bg-teal-50' : 'border-gray-300 hover:border-teal-400 hover:bg-gray-50'
          }`}
        >
          <div className="text-5xl mb-3">📥</div>
          <p className="text-base font-medium text-gray-700">Drag & drop your CSV here</p>
          <p className="text-sm text-gray-400 mt-1">or click to browse</p>
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }}
          />
        </div>
      )}

      {/* File parse error */}
      {fileError && (
        <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-700">
          <span className="text-xl">⚠️</span>
          <span>{fileError}</span>
          <button onClick={reset} className="ml-auto text-xs underline">Clear</button>
        </div>
      )}

      {/* Import result banner */}
      {result && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-4">
          <p className="text-sm font-semibold text-emerald-800 mb-1">✅ Import complete</p>
          <div className="flex flex-wrap gap-4 text-sm">
            <span className="text-emerald-700">↑ {result.inserted} inserted</span>
            <span className="text-blue-700">↺ {result.updated} updated</span>
            <span className="text-gray-500">— {result.skipped} skipped</span>
            {result.errors.length > 0 && (
              <span className="text-red-600">❌ {result.errors.length} errors</span>
            )}
          </div>
          {result.errors.length > 0 && (
            <ul className="mt-3 space-y-1">
              {result.errors.map((e, i) => (
                <li key={i} className="text-xs text-red-600">Row {e.row}: {e.message}</li>
              ))}
            </ul>
          )}
          <button onClick={reset} className="mt-3 text-xs text-emerald-700 underline">Import another file</button>
        </div>
      )}

      {/* Preview table */}
      {rows && !result && (
        <>
          {/* Summary bar */}
          <div className="flex items-center justify-between bg-white border border-gray-200 rounded-xl px-5 py-3">
            <div className="flex gap-5 text-sm">
              <span className="text-gray-600">{rows.length} rows parsed</span>
              <span className="text-emerald-700 font-medium">{validCount} valid</span>
              {errorCount   > 0 && <span className="text-red-600 font-medium">{errorCount} with errors</span>}
              {warningCount > 0 && <span className="text-amber-600">{warningCount} with warnings</span>}
            </div>
            <div className="flex gap-2">
              <button onClick={reset} className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition">
                Clear
              </button>
              <button
                onClick={handleImport}
                disabled={importing || validCount === 0}
                className="px-4 py-1.5 text-sm font-semibold text-white rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ background: '#01696f' }}
              >
                {importing ? 'Importing…' : `Import ${validCount} student${validCount !== 1 ? 's' : ''}`}
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="min-w-full text-xs">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-3 py-2.5 text-left font-semibold text-gray-500 w-10">#</th>
                  <th className="px-3 py-2.5 text-left font-semibold text-gray-500">Code</th>
                  <th className="px-3 py-2.5 text-left font-semibold text-gray-500">Name</th>
                  <th className="px-3 py-2.5 text-left font-semibold text-gray-500">Email</th>
                  <th className="px-3 py-2.5 text-left font-semibold text-gray-500">Batch</th>
                  <th className="px-3 py-2.5 text-left font-semibold text-gray-500">Class</th>
                  <th className="px-3 py-2.5 text-left font-semibold text-gray-500">Phone</th>
                  <th className="px-3 py-2.5 text-left font-semibold text-gray-500">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {rows.map(r => {
                  const hasError   = r._errors.length > 0
                  const hasWarning = r._warnings.length > 0
                  return (
                    <tr
                      key={r._rowIndex}
                      className={hasError ? 'bg-red-50' : hasWarning ? 'bg-amber-50/40' : ''}
                    >
                      <td className="px-3 py-2 text-gray-400">{r._rowIndex}</td>
                      <td className="px-3 py-2 font-mono text-gray-800">{r.student_code || <span className="text-red-400 italic">missing</span>}</td>
                      <td className="px-3 py-2 text-gray-800">{r.name || <span className="text-red-400 italic">missing</span>}</td>
                      <td className="px-3 py-2 text-gray-600">{r.login_email || <span className="text-red-400 italic">missing</span>}</td>
                      <td className="px-3 py-2 text-gray-600">{r.batch_name || <span className="text-amber-400 italic">none</span>}</td>
                      <td className="px-3 py-2 text-gray-600">{r.class_level || '—'}</td>
                      <td className="px-3 py-2 text-gray-600">{r.phone || '—'}</td>
                      <td className="px-3 py-2">
                        {hasError ? (
                          <span className="inline-flex flex-col gap-0.5">
                            {r._errors.map((e, i) => (
                              <span key={i} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-medium">
                                ❌ {e}
                              </span>
                            ))}
                          </span>
                        ) : hasWarning ? (
                          <span className="inline-flex flex-col gap-0.5">
                            {r._warnings.map((w, i) => (
                              <span key={i} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 text-[10px] font-medium">
                                ⚠️ {w}
                              </span>
                            ))}
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-medium">✓ OK</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
