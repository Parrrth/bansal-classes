'use client'
// Form editors for the lists shown on the landing page (Settings → Landing Page).

export type FeatureCard = { icon?: string; title: string; description?: string }
export type Testimonial = { name: string; role?: string; text: string; rating?: number }

const input = 'w-full px-3 py-2 rounded-lg border border-gray-300 text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500'
const label = 'block text-xs font-medium text-gray-600 mb-1'

function ListEditor<T>({ items, onChange, blank, addLabel, itemLabel, empty, children }: {
  items: T[]
  onChange: (items: T[]) => void
  blank: T
  addLabel: string
  itemLabel: string
  empty: string
  children: (item: T, set: (changes: Partial<T>) => void) => React.ReactNode
}) {
  const move = (from: number, to: number) => {
    const next = [...items]
    next.splice(to, 0, ...next.splice(from, 1))
    onChange(next)
  }
  const small = 'px-2 py-1 text-xs rounded-md border border-gray-200 bg-white hover:bg-gray-100 disabled:opacity-40'
  return (
    <div className="space-y-3">
      {items.length === 0 && <p className="text-sm text-gray-400">{empty}</p>}
      {items.map((item, i) => (
        <div key={i} className="border border-gray-200 rounded-xl p-4 bg-gray-50">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold text-gray-700">{itemLabel} {i + 1}</p>
            <div className="flex gap-1.5">
              <button type="button" className={small} disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move ${itemLabel} ${i + 1} up`}>↑</button>
              <button type="button" className={small} disabled={i === items.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move ${itemLabel} ${i + 1} down`}>↓</button>
              <button type="button" className={`${small} text-red-600`} onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Remove ${itemLabel} ${i + 1}`}>Remove</button>
            </div>
          </div>
          {children(item, changes => onChange(items.map((it, j) => (j === i ? { ...it, ...changes } : it))))}
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, blank])}
        className="px-4 py-2 text-sm font-medium rounded-lg border border-blue-300 text-blue-700 hover:bg-blue-50">
        + {addLabel}
      </button>
    </div>
  )
}

export function FeatureCardsEditor({ items, onChange }: { items: FeatureCard[]; onChange: (items: FeatureCard[]) => void }) {
  return (
    <ListEditor items={items} onChange={onChange} blank={{ icon: '⭐', title: '', description: '' }}
      addLabel="Add card" itemLabel="Card" empty="No cards of your own yet, so the standard cards are shown.">
      {(card, set) => (
        <div className="grid grid-cols-1 sm:grid-cols-[90px_1fr] gap-3">
          <label><span className={label}>Icon (emoji)</span>
            <input className={`${input} text-center`} maxLength={8} value={card.icon ?? ''} onChange={e => set({ icon: e.target.value })} placeholder="📚" /></label>
          <label><span className={label}>Title</span>
            <input className={input} value={card.title ?? ''} onChange={e => set({ title: e.target.value })} placeholder="Experienced teachers" /></label>
          <label className="sm:col-span-2"><span className={label}>Description</span>
            <textarea className={`${input} h-16 resize-y`} value={card.description ?? ''} onChange={e => set({ description: e.target.value })} placeholder="One or two sentences." /></label>
        </div>
      )}
    </ListEditor>
  )
}

export function TestimonialsEditor({ items, onChange }: { items: Testimonial[]; onChange: (items: Testimonial[]) => void }) {
  return (
    <ListEditor items={items} onChange={onChange} blank={{ name: '', role: '', text: '', rating: 5 }}
      addLabel="Add testimonial" itemLabel="Testimonial" empty="No testimonials yet. The section is hidden until you add one.">
      {(t, set) => (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label><span className={label}>Name</span>
            <input className={input} value={t.name ?? ''} onChange={e => set({ name: e.target.value })} placeholder="Ravi K." /></label>
          <label><span className={label}>Who they are (optional)</span>
            <input className={input} value={t.role ?? ''} onChange={e => set({ role: e.target.value })} placeholder="Class 12 student" /></label>
          <label><span className={label}>Rating</span>
            <select className={input} value={t.rating ?? 0} onChange={e => set({ rating: Number(e.target.value) || undefined })}>
              {[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{'★'.repeat(n)} ({n})</option>)}
              <option value={0}>No stars</option>
            </select></label>
          <label className="sm:col-span-3"><span className={label}>What they said</span>
            <textarea className={`${input} h-20 resize-y`} value={t.text ?? ''} onChange={e => set({ text: e.target.value })} placeholder="Great coaching!" /></label>
        </div>
      )}
    </ListEditor>
  )
}
