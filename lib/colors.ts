// lib/colors.ts
function luminance(hex: string): number | null {
  const m = hex.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (!m) return null
  const full = m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1]
  const [r, g, b] = [0, 2, 4].map(i => {
    const v = parseInt(full.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast from 1 (identical) to 21. Returns 1 when either is not a hex colour. */
export function contrast(a: string, b: string): number {
  const x = luminance(a), y = luminance(b)
  if (x === null || y === null) return 1
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

/** Black or white, whichever is easier to read on the given background. */
export function textOn(background: string): string {
  return contrast(background, '#ffffff') >= 3 ? '#ffffff' : '#111827'
}

export const DEFAULT_TEXT = '#111827'

/**
 * Text and background colours that are safe to use. Cards stay white, so text must be
 * readable on white, and the page background must be readable behind that text.
 */
export function pageColors(config: { text_color?: string | null; background_color?: string | null } | null | undefined) {
  const text = config?.text_color?.trim() || null
  const usableText = text && contrast(text, '#ffffff') >= 4.5 ? text : null
  const background = config?.background_color?.trim() || null
  const usableBackground = background && contrast(background, usableText ?? DEFAULT_TEXT) >= 4.5 ? background : null
  return { text: usableText, background: usableBackground }
}

/** Highlight colour, falling back when none is set or it would vanish on white. */
export function accentColor(config: { accent_color?: string | null } | null | undefined, fallback: string): string {
  const accent = config?.accent_color?.trim()
  return accent && contrast(accent, '#ffffff') >= 1.5 ? accent : fallback
}
