/** Scrolling notice. The text is repeated so the loop has no gap; only the first copy is read aloud. */
export default function Ticker({ text, background, color }: { text: string; background: string; color: string }) {
  const copy = Array(Math.max(1, Math.ceil(120 / text.length))).fill(text)
  return (
    <div className="overflow-hidden whitespace-nowrap text-sm font-medium py-2 flex-shrink-0" style={{ background, color }}>
      <span className="sr-only">{text}</span>
      <div className="ticker inline-flex" aria-hidden="true" style={{ animationDuration: `${Math.max(20, copy.join('').length / 6)}s` }}>
        {[...copy, ...copy].map((t, i) => <span key={i} className="px-8">{t}</span>)}
      </div>
    </div>
  )
}
