// components/cms/BlockRenderer.tsx
// Shared block-by-block renderer used by:
//   1. The inline split-screen preview inside the CMS editor
//   2. The full-page draft preview route (/admin/cms/[pageId]/preview)
//   3. Public pages that read published content_json (Step 4)
//
// Keep this file free of editor state — it is a pure presentational renderer.
//
// WHY THE OLD VERSION HAD ERRORS:
//   `const d = block.data as Record<string, unknown>` threw away the type.
//   Every `d.field` then had type `unknown`, and JSX cannot render `unknown`.
//
// FIX: After TypeScript narrows `block` to a specific union member inside
// each `case`, we assign `block.data` to the concrete typed const.
// e.g.  `const d: HeroBlockData = block.data`  — all fields are now typed
// strings/numbers/arrays, never `unknown`, so JSX renders without errors.
//
// NORMALIZE FIX (hidden → visible):
//   Seeded blocks are stored in the DB as { ..., hidden: false } with no
//   `visible` key. The editor normalises on load, but the public renderer
//   and preview receive raw DB blocks. Without normalisation every block
//   has `b.visible === undefined` (falsy) so the filter drops all of them
//   and every page renders blank. normalizeBlock() coerces the legacy
//   `hidden` field to `visible` so both conventions work transparently.
//
//   TS NOTE: CmsBlock is a discriminated union — TypeScript does not allow
//   spreading a union type directly ("Spread types may only be created from
//   object types"). We cast through `Record<string, unknown>` first, which
//   is always safe here because we are only adding the `visible` key and
//   immediately casting the result back to CmsBlock.

import type {
  CmsBlock,
  HeroBlockData,
  CtaBlockData,
  FeaturesGridBlockData,
  TestimonialsBlockData,
  FaqAccordionBlockData,
  StatsStripBlockData,
  AnnouncementStripBlockData,
  ContactInfoBlockData,
  ImageTextSplitBlockData,
  RichTextBlockData,
} from '@/lib/cms/blockTypes'

// ── Normalize a raw block from DB so it always has `visible` ─────────────────
// DB blocks may store `hidden: true/false` instead of `visible: true/false`.
// The renderer exclusively uses `visible`, so we coerce here on every render.
function normalizeBlock(raw: CmsBlock): CmsBlock {
  // Cast to a plain record so TS allows the spread (discriminated unions
  // cannot be spread directly). The cast is safe — we only inject `visible`.
  const asRecord = raw as unknown as Record<string, unknown>
  if ('visible' in asRecord) return raw
  return { ...asRecord, visible: asRecord.hidden !== true } as unknown as CmsBlock
}

interface BlockRendererProps {
  blocks: CmsBlock[]
  primaryColor?: string
  secondaryColor?: string
  /** When true, hidden blocks are still shown with a dim overlay (editor mode) */
  showHidden?: boolean
}

export default function BlockRenderer({
  blocks,
  primaryColor = '#01696f',
  secondaryColor = '#059669',
  showHidden = false,
}: BlockRendererProps) {
  // Normalise ALL blocks first so hidden→visible coercion is always applied
  const normalizedBlocks = blocks.map(normalizeBlock)
  const toRender = showHidden ? normalizedBlocks : normalizedBlocks.filter(b => b.visible)

  if (toRender.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-gray-400 text-sm gap-3">
        <span className="text-4xl">📄</span>
        <p>No visible blocks on this page.</p>
        <p className="text-xs opacity-70">Add blocks in the editor to see them here.</p>
      </div>
    )
  }

  return (
    <div className="w-full">
      {toRender.map(block => (
        <div
          key={block.id}
          className={block.visible ? '' : 'opacity-40 outline outline-2 outline-dashed outline-amber-400 rounded'}
        >
          <BlockSwitch block={block} primaryColor={primaryColor} secondaryColor={secondaryColor} />
        </div>
      ))}
    </div>
  )
}

// ─── Block Switch ──────────────────────────────────────────────────────────────

function BlockSwitch({
  block,
  primaryColor,
  secondaryColor,
}: {
  block: CmsBlock
  primaryColor: string
  secondaryColor: string
}) {
  switch (block.type) {

    // ── Hero ─────────────────────────────────────────────────────────────────
    case 'hero': {
      // After this case, TS knows block.data is HeroBlockData
      const d: HeroBlockData = block.data
      return (
        <section
          className="relative overflow-hidden py-20 sm:py-28"
          style={{
            background: d.background_image_url
              ? `linear-gradient(135deg, ${primaryColor}cc 0%, ${primaryColor}88 100%)`
              : `linear-gradient(135deg, ${primaryColor}ee 0%, ${primaryColor}99 100%)`,
          }}
        >
          {d.background_image_url && (
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{
                backgroundImage: `url(${d.background_image_url})`,
                opacity: d.overlay_opacity ?? 0.25,
              }}
            />
          )}
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-white/10 pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-72 h-72 rounded-full bg-white/10 pointer-events-none" />
          <div className="relative z-10 max-w-4xl mx-auto px-6 text-center text-white">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-tight tracking-tight">
              {d.heading}
            </h1>
            {d.subheading && (
              <p className="mt-4 text-lg sm:text-xl text-white/80 max-w-xl mx-auto">
                {d.subheading}
              </p>
            )}
            <div className="mt-10 flex flex-wrap justify-center gap-4">
              {d.cta_primary_text && (
                <a
                  href={d.cta_primary_href ?? '#'}
                  className="inline-flex items-center gap-2 px-8 py-3.5 bg-white font-semibold rounded-xl text-sm shadow-lg hover:shadow-xl transition"
                  style={{ color: primaryColor }}
                >
                  {d.cta_primary_text} →
                </a>
              )}
              {d.cta_secondary_text && (
                <a
                  href={d.cta_secondary_href ?? '#'}
                  className="inline-flex items-center gap-2 px-8 py-3.5 bg-white/10 border border-white/40 text-white font-semibold rounded-xl text-sm hover:bg-white/20 transition"
                >
                  {d.cta_secondary_text}
                </a>
              )}
            </div>
          </div>
        </section>
      )
    }

    // ── CTA ───────────────────────────────────────────────────────────────────
    case 'cta': {
      const d: CtaBlockData = block.data
      return (
        <section className="py-16 px-6" style={{ background: `${primaryColor}08` }}>
          <div className="max-w-3xl mx-auto text-center space-y-4">
            <h2 className="text-3xl font-extrabold" style={{ color: primaryColor }}>
              {d.heading}
            </h2>
            {d.body && <p className="text-gray-600 text-lg">{d.body}</p>}
            <a
              href={d.button_href}
              className="inline-flex items-center gap-2 px-8 py-3 rounded-xl text-white font-semibold text-sm shadow hover:opacity-90 transition"
              style={{ background: primaryColor }}
            >
              {d.button_text}
            </a>
          </div>
        </section>
      )
    }

    // ── Features Grid ────────────────────────────────────────────────────────
    case 'features_grid': {
      const d: FeaturesGridBlockData = block.data
      const cols = d.columns ?? 3
      const gridClass =
        cols === 2 ? 'grid sm:grid-cols-2 gap-6'
        : cols === 4 ? 'grid sm:grid-cols-2 lg:grid-cols-4 gap-6'
        : 'grid sm:grid-cols-2 lg:grid-cols-3 gap-6'
      return (
        <section className="py-16 px-6 bg-gray-50">
          <div className="max-w-5xl mx-auto">
            {d.heading && (
              <h2 className="text-3xl font-extrabold text-center mb-3" style={{ color: primaryColor }}>
                {d.heading}
              </h2>
            )}
            {d.subheading && (
              <p className="text-center text-gray-500 mb-10">{d.subheading}</p>
            )}
            <div className={gridClass}>
              {d.items.map((f, i) => (
                <div key={i} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition">
                  {f.icon && <div className="text-3xl mb-3">{f.icon}</div>}
                  <h3 className="font-bold text-gray-900 mb-1">{f.title}</h3>
                  <p className="text-sm text-gray-500">{f.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )
    }

    // ── Testimonials ─────────────────────────────────────────────────────────
    case 'testimonials': {
      const d: TestimonialsBlockData = block.data
      return (
        <section className="py-16 px-6" style={{ background: `${primaryColor}08` }}>
          <div className="max-w-5xl mx-auto">
            {d.heading && (
              <h2 className="text-3xl font-extrabold text-center mb-10" style={{ color: primaryColor }}>
                {d.heading}
              </h2>
            )}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {d.items.map((t, i) => (
                <div key={i} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                  {t.rating && (
                    <div className="flex gap-0.5 mb-3">
                      {Array.from({ length: t.rating }).map((_, s) => (
                        <span key={s} className="text-amber-400 text-sm">★</span>
                      ))}
                    </div>
                  )}
                  <p className="text-sm text-gray-600 italic leading-relaxed mb-4">&ldquo;{t.quote}&rdquo;</p>
                  <div className="flex items-center gap-3">
                    {t.avatar_url ? (
                      <img src={t.avatar_url} alt={t.name} className="w-9 h-9 rounded-full object-cover" />
                    ) : (
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-sm"
                        style={{ background: primaryColor }}
                      >
                        {t.name.charAt(0)}
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{t.name}</p>
                      {t.role && <p className="text-xs text-gray-400">{t.role}</p>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )
    }

    // ── FAQ Accordion ────────────────────────────────────────────────────────
    case 'faq_accordion': {
      const d: FaqAccordionBlockData = block.data
      return (
        <section className="py-14 px-6 bg-white">
          <div className="max-w-3xl mx-auto">
            {d.heading && (
              <h2 className="text-3xl font-extrabold text-center mb-10" style={{ color: primaryColor }}>
                {d.heading}
              </h2>
            )}
            <div className="space-y-3">
              {d.items.map((q, i) => (
                <details key={i} className="group rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                  <summary className="flex items-center justify-between px-5 py-4 cursor-pointer font-semibold text-gray-900 list-none">
                    <span>{q.question}</span>
                    <span
                      className="ml-4 flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-white text-xs font-bold transition-transform group-open:rotate-45"
                      style={{ background: primaryColor }}
                    >+</span>
                  </summary>
                  <div className="px-5 pb-5 pt-1 text-gray-600 text-sm leading-relaxed">{q.answer}</div>
                </details>
              ))}
            </div>
          </div>
        </section>
      )
    }

    // ── Stats Strip ───────────────────────────────────────────────────────────
    case 'stats_strip': {
      const d: StatsStripBlockData = block.data
      const bg =
        d.background === 'primary' ? primaryColor
        : d.background === 'gray'  ? '#f9fafb'
        : '#ffffff'
      const textColor = d.background === 'primary' ? '#ffffff' : undefined
      return (
        <section className="py-12 border-y border-gray-100" style={{ background: bg }}>
          <div className="max-w-5xl mx-auto px-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 text-center">
              {d.items.map((s, i) => (
                <div key={i}>
                  {s.icon && <div className="text-3xl mb-1">{s.icon}</div>}
                  <div className="text-3xl font-extrabold" style={{ color: textColor ?? primaryColor }}>{s.value}</div>
                  <div className="text-sm mt-1" style={{ color: textColor ? 'rgba(255,255,255,0.8)' : '#6b7280' }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )
    }

    // ── Announcement Strip ────────────────────────────────────────────────────
    case 'announcement_strip': {
      const d: AnnouncementStripBlockData = block.data
      const sevColors: Record<string, string> = {
        info: '#3b82f6',
        warning: '#d97706',
        critical: '#dc2626',
      }
      const bg = sevColors[d.severity ?? 'info'] ?? sevColors.info
      return (
        <div
          className="px-4 py-3 text-white text-sm text-center font-medium flex items-center justify-center gap-3"
          style={{ background: bg }}
        >
          <span>{d.message}</span>
          {d.link_text && (
            <a
              href={d.link_href ?? '#'}
              className="underline font-semibold hover:opacity-80 transition"
            >
              {d.link_text} →
            </a>
          )}
        </div>
      )
    }

    // ── Contact Info ──────────────────────────────────────────────────────────
    case 'contact_info': {
      const d: ContactInfoBlockData = block.data
      return (
        <section className="py-14 px-6 bg-white">
          <div className="max-w-3xl mx-auto">
            {d.heading && (
              <h2 className="text-3xl font-extrabold text-center mb-8" style={{ color: primaryColor }}>
                {d.heading}
              </h2>
            )}
            <div className="grid sm:grid-cols-2 gap-4">
              {d.address && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-gray-50 border border-gray-100">
                  <span className="text-xl">📍</span>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-1">Address</p>
                    <p className="text-sm text-gray-700 whitespace-pre-line">{d.address}</p>
                  </div>
                </div>
              )}
              {d.phone && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-gray-50 border border-gray-100">
                  <span className="text-xl">📞</span>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-1">Phone</p>
                    <a href={`tel:${d.phone}`} className="text-sm font-medium" style={{ color: primaryColor }}>{d.phone}</a>
                  </div>
                </div>
              )}
              {d.email && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-gray-50 border border-gray-100">
                  <span className="text-xl">✉️</span>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-1">Email</p>
                    <a href={`mailto:${d.email}`} className="text-sm font-medium" style={{ color: primaryColor }}>{d.email}</a>
                  </div>
                </div>
              )}
              {d.map_embed_url && (
                <div className="sm:col-span-2 rounded-xl overflow-hidden border border-gray-100 h-48">
                  <iframe
                    src={d.map_embed_url}
                    className="w-full h-full"
                    loading="lazy"
                    title="Location map"
                  />
                </div>
              )}
            </div>
          </div>
        </section>
      )
    }

    // ── Image + Text Split ────────────────────────────────────────────────────
    case 'image_text_split': {
      const d: ImageTextSplitBlockData = block.data
      const imageLeft = d.image_position !== 'right'
      return (
        <section className="py-16 px-6 bg-white">
          <div className={`max-w-5xl mx-auto flex flex-col md:flex-row gap-10 items-center ${imageLeft ? '' : 'md:flex-row-reverse'}`}>
            <div className="flex-shrink-0 w-full md:w-80 lg:w-96">
              <img
                src={d.image_url}
                alt={d.image_alt ?? d.heading}
                className="w-full rounded-2xl object-cover shadow-md"
              />
            </div>
            <div className="flex-1">
              <h2 className="text-3xl font-extrabold mb-4" style={{ color: primaryColor }}>
                {d.heading}
              </h2>
              <p className="text-gray-600 leading-relaxed whitespace-pre-line">{d.body}</p>
              {d.cta_text && (
                <a
                  href={d.cta_href ?? '#'}
                  className="inline-flex items-center gap-2 mt-6 px-6 py-2.5 rounded-xl text-white text-sm font-semibold hover:opacity-90 transition"
                  style={{ background: primaryColor }}
                >
                  {d.cta_text} →
                </a>
              )}
            </div>
          </div>
        </section>
      )
    }

    // ── Rich Text ─────────────────────────────────────────────────────────────
    case 'rich_text': {
      const d: RichTextBlockData = block.data
      return (
        <section className="py-12 px-6 bg-white">
          <div
            className="max-w-3xl mx-auto prose prose-sm sm:prose prose-gray max-w-none"
            dangerouslySetInnerHTML={{ __html: d.html }}
          />
        </section>
      )
    }

    // ── Unknown / future block type ───────────────────────────────────────────
    // TS narrows `block` to `never` here. The `_exhaustiveCheck` variable
    // gives a compile-time guarantee that all union members are handled.
    // Casting through `any` is safe here — it only runs for blocks that
    // arrive from the DB with a type not yet in the enum (forward-compat).
    default: {
      const _exhaustiveCheck: never = block
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const unknownType = (_exhaustiveCheck as any).type as string
      return (
        <div className="px-6 py-4 bg-amber-50 border-y border-amber-200 text-amber-700 text-xs text-center">
          Unknown block type: <code>{unknownType}</code>
        </div>
      )
    }
  }
}
