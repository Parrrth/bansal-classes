// lib/appearance.ts
// Turns the simple choices in Settings → Branding into CSS. Both are stored in
// tenant_settings.custom_css: a generated block first, then any hand-written CSS.
export type Appearance = {
  font: 'default' | 'system' | 'serif' | 'rounded'
  corners: 'square' | 'default' | 'round'
  textSize: 'small' | 'default' | 'large'
  hidden: string[]
}

export const DEFAULT_APPEARANCE: Appearance = { font: 'default', corners: 'default', textSize: 'default', hidden: [] }

/** Landing page sections that can be hidden. Matches data-section in app/_landing.tsx. */
export const LANDING_SECTIONS = [
  { id: 'mock',         label: 'Sample dashboard picture' },
  { id: 'about',        label: 'About us' },
  { id: 'stats',        label: 'Highlights strip' },
  { id: 'features',     label: 'Feature cards' },
  { id: 'how',          label: '"Up and running in minutes" steps' },
  { id: 'testimonials', label: 'Testimonials' },
  { id: 'demo',         label: 'Request / book a demo' },
]

const FONTS = {
  system: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  rounded: 'ui-rounded, "Nunito", "Arial Rounded MT Bold", system-ui, sans-serif',
}
const RADII = {
  square: { md: '2px', lg: '2px', xl: '3px', '2xl': '4px', '3xl': '6px' },
  round: { md: '0.625rem', lg: '0.875rem', xl: '1.25rem', '2xl': '1.75rem', '3xl': '2.25rem' },
}
const SIZES = { small: '15px', large: '17.5px' }
const BLOCK = /^\/\*appearance (.*?)\*\/[\s\S]*?\/\*end appearance\*\/\n?/

export function parseCustomCss(css: string | null | undefined): { appearance: Appearance; extraCss: string } {
  const match = css?.match(BLOCK)
  if (!match) return { appearance: DEFAULT_APPEARANCE, extraCss: css ?? '' }
  let appearance = DEFAULT_APPEARANCE
  try { appearance = { ...DEFAULT_APPEARANCE, ...JSON.parse(match[1]) } } catch { /* damaged block: use defaults */ }
  return { appearance, extraCss: css!.slice(match[0].length) }
}

export function buildCustomCss(a: Appearance, extraCss: string): string {
  const rules: string[] = []
  if (a.font !== 'default') rules.push(`body { font-family: ${FONTS[a.font]} !important; }`)
  if (a.corners !== 'default')
    rules.push(`:root { ${Object.entries(RADII[a.corners]).map(([k, v]) => `--radius-${k}: ${v};`).join(' ')} }`)
  if (a.textSize !== 'default') rules.push(`html { font-size: ${SIZES[a.textSize]}; }`)
  if (a.hidden.length > 0) rules.push(`${a.hidden.map(id => `[data-section="${id}"]`).join(', ')} { display: none !important; }`)
  if (rules.length === 0) return extraCss
  return `/*appearance ${JSON.stringify(a)}*/\n${rules.join('\n')}\n/*end appearance*/\n${extraCss}`
}
