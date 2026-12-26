// components/admin/ReceiptModal.tsx
'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { receiptHtml, type FullReceipt } from '@/lib/receipt'
import CloseOnEscape from '@/components/ui/CloseOnEscape'

/** Preview and print a receipt. The preview is the exact page that gets printed. */
export default function ReceiptModal({ installmentId, onClose }: { installmentId: string; onClose: () => void }) {
  const [receipt, setReceipt] = useState<FullReceipt | null>(null)
  const [error, setError]     = useState('')
  const frameRef = useRef<HTMLIFrameElement>(null)
  const html = useMemo(() => receipt && receiptHtml(receipt), [receipt])

  useEffect(() => {
    let cancelled = false
    fetch(`/api/receipts/${installmentId}`)
      .then(async res => {
        const json = await res.json()
        if (!res.ok) throw new Error(json.error ?? 'Could not load the receipt.')
        if (!cancelled) setReceipt(json)
      })
      .catch(e => { if (!cancelled) setError(e.message) })
    return () => { cancelled = true }
  }, [installmentId])

  // After printing or clicking the preview, key presses go to the iframe's own document
  function closeOnFrameEscape() {
    frameRef.current?.contentDocument?.addEventListener('keydown', e => { if (e.key === 'Escape') onClose() })
  }

  function print() {
    // Prints only the receipt document, never the dashboard behind it
    const frame = frameRef.current?.contentWindow
    if (!frame) return
    frame.focus()
    frame.print()
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <CloseOnEscape onClose={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Fee receipt"
        className="bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-full flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-700">Fee Receipt</h2>
          <div className="flex gap-2">
            <button onClick={print} disabled={!html}
              className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-lg hover:bg-blue-100 disabled:opacity-50 transition">
              Print / Save PDF
            </button>
            <button onClick={onClose}
              className="text-xs text-gray-500 hover:text-gray-700 px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50">
              Close
            </button>
          </div>
        </div>
        {error ? (
          <p className="p-8 text-sm text-center text-red-700">{error}</p>
        ) : html ? (
          <iframe ref={frameRef} title="Receipt" onLoad={closeOnFrameEscape} srcDoc={html} sandbox="allow-same-origin allow-modals"
            className="w-full h-[70vh] border-0" />
        ) : (
          <p className="p-8 text-sm text-center text-gray-500">Loading receipt…</p>
        )}
      </div>
    </div>
  )
}
