// lib/studentAccent.ts
/**
 * Accent colour for the student portal. New institutes start with a white
 * secondary colour, which made icons, buttons and the active menu item invisible.
 */
export function studentAccent(config: { secondary_color?: string | null } | null | undefined) {
  const color = config?.secondary_color?.trim().toLowerCase()
  return !color || ['#fff', '#ffffff', 'white'].includes(color) ? '#059669' : color
}
