'use client'
// Simple look-and-feel choices (Settings → Branding). Saved in the custom_css setting.
import { buildCustomCss, LANDING_SECTIONS, parseCustomCss, type Appearance } from '@/lib/appearance'

const CHOICES: { key: 'font' | 'corners' | 'textSize'; label: string; options: [string, string][] }[] = [
  { key: 'font', label: 'Font', options: [['default', 'Standard'], ['system', 'Device font'], ['serif', 'Classic (serif)'], ['rounded', 'Rounded']] },
  { key: 'corners', label: 'Corners of cards and buttons', options: [['square', 'Square'], ['default', 'Standard'], ['round', 'Extra round']] },
  { key: 'textSize', label: 'Text size', options: [['small', 'Small'], ['default', 'Standard'], ['large', 'Large']] },
]

export default function AppearanceEditor({ css, onChange }: { css: string; onChange: (css: string) => void }) {
  const { appearance, extraCss } = parseCustomCss(css)
  const set = (changes: Partial<Appearance>) => onChange(buildCustomCss({ ...appearance, ...changes }, extraCss))

  return (
    <div className="space-y-5">
      {CHOICES.map(({ key, label, options }) => (
        <fieldset key={key}>
          <legend className="text-sm font-medium text-gray-700 mb-2">{label}</legend>
          <div className="flex flex-wrap gap-2">
            {options.map(([value, text]) => (
              <button key={value} type="button" aria-pressed={appearance[key] === value}
                onClick={() => set({ [key]: value })}
                className={`px-4 py-2 rounded-lg text-sm font-medium border-2 ${
                  appearance[key] === value ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
                }`}>
                {text}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <fieldset>
        <legend className="text-sm font-medium text-gray-700 mb-2">Landing page sections to show</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {LANDING_SECTIONS.map(({ id, label }) => (
            <label key={id} className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 cursor-pointer">
              <input type="checkbox" checked={!appearance.hidden.includes(id)}
                onChange={e => set({ hidden: e.target.checked ? appearance.hidden.filter(h => h !== id) : [...appearance.hidden, id] })} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <details className="border border-gray-200 rounded-lg px-4 py-3">
        <summary className="text-sm font-medium text-gray-600 cursor-pointer">For developers: extra CSS</summary>
        <textarea aria-label="Extra CSS" className="mt-3 w-full h-32 px-3 py-2 rounded-lg border border-gray-300 font-mono text-xs"
          value={extraCss} onChange={e => onChange(buildCustomCss(appearance, e.target.value))} placeholder="/* optional */" />
      </details>
    </div>
  )
}
