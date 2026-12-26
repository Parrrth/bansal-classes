'use client'

import { useEffect, useRef } from 'react'

// Open modals, oldest first. Escape closes only the newest one.
const openModals: symbol[] = []

/** Render inside an open modal: pressing Escape then calls onClose. */
export default function CloseOnEscape({ onClose }: { onClose: () => void }) {
  const latest = useRef(onClose)
  useEffect(() => { latest.current = onClose })

  useEffect(() => {
    const id = Symbol('modal')
    openModals.push(id)
    const handler = (e: KeyboardEvent) => {
      // isComposing: Escape is cancelling an input-method suggestion, not the modal
      if (e.key !== 'Escape' || e.isComposing || e.defaultPrevented) return
      if (openModals[openModals.length - 1] !== id) return
      e.preventDefault() // so a modal underneath does not also handle this press
      latest.current()
    }
    window.addEventListener('keydown', handler)
    return () => {
      window.removeEventListener('keydown', handler)
      openModals.splice(openModals.indexOf(id), 1)
    }
  }, [])

  return null
}
