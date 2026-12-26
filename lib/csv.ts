// lib/csv.ts
type Cell = string | number | null | undefined

function cell(value: Cell) {
  if (typeof value === 'number') return String(value)
  let text = String(value ?? '')
  // Stop spreadsheets from running a name or note as a formula
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

export function toCsv(rows: Cell[][]) {
  return rows.map(r => r.map(cell).join(',')).join('\r\n')
}

export function downloadCsv(filename: string, rows: Cell[][]) {
  // The BOM makes Excel read Hindi names and ₹ correctly
  const url = URL.createObjectURL(new Blob(['\uFEFF' + toCsv(rows)], { type: 'text/csv;charset=utf-8;' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
