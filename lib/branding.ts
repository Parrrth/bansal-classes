// lib/branding.ts
// Institute colours as CSS variables. Used by the server for the first paint and by the
// browser when settings change. app/globals.css decides where each one shows.
import { accentColor, pageColors } from '@/lib/colors'

type BrandConfig = {
  primary_color?: string | null; secondary_color?: string | null; accent_color?: string | null
  text_color?: string | null; background_color?: string | null
}

export function brandVariables(config: BrandConfig): Record<string, string | null> {
  const { text, background } = pageColors(config)
  const primary = config.primary_color || '#01696f'
  return {
    '--primary': primary,
    '--secondary': config.secondary_color || null,
    '--accent': accentColor(config, primary),
    '--brand-text': text,
    '--brand-bg': background,
  }
}

/** Props for <html>. The data attributes switch on the optional text and background colours. */
export function brandAttributes(config: BrandConfig | null) {
  if (!config) return {}
  const vars = brandVariables(config)
  return {
    style: Object.fromEntries(Object.entries(vars).filter(([, v]) => v)) as React.CSSProperties,
    ...(vars['--brand-text'] ? { 'data-brand-text': '' } : {}),
    ...(vars['--brand-bg'] ? { 'data-brand-bg': '' } : {}),
  }
}

/** Stops saved CSS from closing its <style> tag and adding markup to the page. */
export function safeCss(css: string | null | undefined): string {
  return (css ?? '').replace(/<\//g, '<\\/')
}
