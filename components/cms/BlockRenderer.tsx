// components/cms/BlockRenderer.tsx
// Shared block-by-block renderer used by:
//   1. The inline split-screen preview inside the CMS editor
//   2. The full-page draft preview route (/admin/cms/[pageId]/preview)
//   3. (Future) public pages that read published content_json
//
// Keep this file free of editor state — it is a pure presentational renderer.

import type { CmsBlock } from '@/lib/cms/blockTypes'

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
  const toRender = showHidden ? blocks : blocks.filter(b => b.visible)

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
  const d = block.data as Record<string, unknown>

  switch (block.type) {
    // ── Hero ────────────────────────────────────────────────────────────────
    case 'hero': {
      const hasImage = Boolean(d.background_image_url)
      return (
        <section
          className="relative overflow-hidden py-20 sm:py-28"
          style={{
            background: hasImage
              ? `linear-gradient(135deg, ${primaryColor}cc 0%, ${primaryColor}88 100%)`
              : `linear-gradient(135deg, ${primaryColor}ee 0%, ${primaryColor}99 100%)`,
          }}
        >
          {hasImage && (
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{
                backgroundImage: `url(${String(d.background_image_url)})`,
                opacity: 0.25,
              }}
            />
          )}
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-white/10 pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-72 h-72 rounded-full bg-white/10 pointer-events-none" />
          <div className="relative z-10 max-w-4xl mx-auto px-6 text-center text-white">
            {d.heading && (
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-tight tracking-tight">
                {String(d.heading)}
              </h1>
            )}
            {d.subheading && (
              <p className="mt-4 text-lg sm:text-xl text-white/80 max-w-xl mx-auto">
                {String(d.subheading)}
              </p>
            )}
            {d.cta_primary_text && (
              <div className="mt-10">
                <a
                  href={String(d.cta_primary_href || '#')}
                  className="inline-flex items-center gap-2 px-8 py-3.5 bg-white font-semibold rounded-xl text-sm shadow-lg hover:shadow-xl transition"
                  style={{ color: primaryColor }}
                >
                  {String(d.cta_primary_text)} →
                </a>
              </div>
            )}
          </div>
        </section>
      )
    }

    // ── CTA ─────────────────────────────────────────────────────────────────
    case 'cta': {
      return (
        <section className="py-16 px-6" style={{ background: `${primaryColor}08` }}>
          <div className="max-w-3xl mx-auto text-center space-y-4">
            {d.heading && (
              <h2 className="text-3xl font-extrabold" style={{ color: primaryColor }}>
                {String(d.heading)}
              </h2>
            )}
            {d.body && <p className="text-gray-600 text-lg">{String(d.body)}</p>}
            {d.button_text && (
              <a
                href={String(d.button_href || '#')}
                className="inline-flex items-center gap-2 px-8 py-3 rounded-xl text-white font-semibold text-sm shadow hover:opacity-90 transition"
                style={{ background: primaryColor }}
              >
                {String(d.button_text)}
              </a>
            )}
          </div>
        </section>
      )
    }

    // ── Announcement Strip ──────────────────────────────────────────────────
    case 'announcement_strip': {
      const sevColors: Record<string, string> = {
        info: '#3b82f6',
        warning: '#d97706',
        critical: '#dc2626',
      }
      const sev = String(d.severity ?? 'info')
      const bg = sevColors[sev] ?? sevColors.info
      return (
        <div
          className="px-4 py-3 text-white text-sm text-center font-medium flex items-center justify-center gap-3"
          style={{ background: bg }}
        >
          <span>{String(d.message || '')}</span>
          {d.link_text && (
            <a
              href={String(d.link_href || '#')}
              className="underline font-semibold hover:opacity-80 transition"
            >
              {String(d.link_text)} →
            </a>
          )}
        </div>
      )
    }

    // ── Stats Strip ─────────────────────────────────────────────────────────
    case 'stats_strip': {
      const items = (d.items as Array<{ value: string; label: string; icon?: string }> | undefined) ?? []
      return (
        <section className="py-12 border-y border-gray-100 bg-white">
          <div className="max-w-5xl mx-auto px-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 text-center">
              {items.map((s, i) => (
                <div key={i}>
                  {s.icon && <div className="text-3xl mb-1">{s.icon}</div>}
                  <div className="text-3xl font-extrabold" style={{ color: primaryColor }}>{s.value}</div>
                  <div className="text-sm text-gray-500 mt-1">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )
    }

    // ── FAQ Accordion ───────────────────────────────────────────────────────
    case 'faq_accordion': {
      const items = (d.items as Array<{ question: string; answer: string }> | undefined) ?? []
      return (
        <section className="py-14 px-6 bg-white">
          <div className="max-w-3xl mx-auto">
            {d.heading && (
              <h2 className="text-3xl font-extrabold text-center mb-10" style={{ color: primaryColor }}>
                {String(d.heading)}
              </h2>
            )}
            <div className="space-y-3">
              {items.map((q, i) => (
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

    // ── Features Grid ───────────────────────────────────────────────────────
    case 'features_grid': {
      // FIX: FeatureItem uses `description` not `desc`
      const items = (d.items as Array<{ icon?: string; title: string; description: string }> | undefined) ?? []
      return (
        <section className="py-16 px-6 bg-gray-50">
          <div className="max-w-5xl mx-auto">
            {d.heading && (
              <h2 className="text-3xl font-extrabold text-center mb-10" style={{ color: primaryColor }}>
                {String(d.heading)}
              </h2>
            )}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {items.map((f, i) => (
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

    // ── Testimonials ────────────────────────────────────────────────────────
    case 'testimonials': {
      // FIX: TestimonialItem uses `avatar_url` not `avatar`
      const items = (d.items as Array<{ name: string; role?: string; quote: string; avatar_url?: string }> | undefined) ?? []
      return (
        <section className="py-16 px-6" style={{ background: `${primaryColor}08` }}>
          <div className="max-w-5xl mx-auto">
            {d.heading && (
              <h2 className="text-3xl font-extrabold text-center mb-10" style={{ color: primaryColor }}>
                {String(d.heading)}
              </h2>
            )}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {items.map((t, i) => (
                <div key={i} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                  <p className="text-sm text-gray-600 italic leading-relaxed mb-4">&ldquo;{t.quote}&rdquo;</p>
                  <div className="flex items-center gap-3">
                    {t.avatar_url ? (
                      <img src={t.avatar_url} alt={t.name} className="w-9 h-9 rounded-full object-cover" />
                    ) : (
                      <div className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-sm" style={{ background: primaryColor }}>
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

    // ── Contact Info ────────────────────────────────────────────────────────
    case 'contact_info': {
      return (
        <section className="py-14 px-6 bg-white">
          <div className="max-w-3xl mx-auto">
            {d.heading && (
              <h2 className="text-3xl font-extrabold text-center mb-8" style={{ color: primaryColor }}>
                {String(d.heading)}
              </h2>
            )}
            <div className="grid sm:grid-cols-2 gap-4">
              {d.address && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-gray-50 border border-gray-100">
                  <span className="text-xl">📍</span>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-1">Address</p>
                    <p className="text-sm text-gray-700 whitespace-pre-line">{String(d.address)}</p>
                  </div>
                </div>
              )}
              {d.phone && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-gray-50 border border-gray-100">
                  <span className="text-xl">📞</span>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-1">Phone</p>
                    <a href={`tel:${String(d.phone)}`} className="text-sm font-medium" style={{ color: primaryColor }}>{String(d.phone)}</a>
                  </div>
                </div>
              )}
              {d.email && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-gray-50 border border-gray-100">
                  <span className="text-xl">✉️</span>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-1">Email</p>
                    <a href={`mailto:${String(d.email)}`} className="text-sm font-medium" style={{ color: primaryColor }}>{String(d.email)}</a>
                  </div>
                </div>
              )}
              {d.hours && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-gray-50 border border-gray-100">
                  <span className="text-xl">🕐</span>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-1">Office Hours</p>
                    <p className="text-sm text-gray-700 whitespace-pre-line">{String(d.hours)}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )
    }

    // ── Image + Text Split ──────────────────────────────────────────────────
    case 'image_text_split': {
      const imageLeft = d.image_position !== 'right'
      return (
        <section className="py-16 px-6 bg-white">
          <div className={`max-w-5xl mx-auto flex flex-col md:flex-row gap-10 items-center ${
            imageLeft ? '' : 'md:flex-row-reverse'
          }`}>
            {d.image_url && (
              <div className="flex-shrink-0 w-full md:w-80 lg:w-96">
                <img
                  src={String(d.image_url)}
                  alt={d.heading ? String(d.heading) : 'Section image'}
                  className="w-full rounded-2xl object-cover shadow-md"
                />
              </div>
            )}
            <div className="flex-1">
              {d.heading && (
                <h2 className="text-3xl font-extrabold mb-4" style={{ color: primaryColor }}>
                  {String(d.heading)}
                </h2>
              )}
              {d.body && (
                <p className="text-gray-600 leading-relaxed whitespace-pre-line">{String(d.body)}</p>
              )}
              {d.cta_text && (
                <a
                  href={String(d.cta_href || '#')}
                  className="inline-flex items-center gap-2 mt-6 px-6 py-2.5 rounded-xl text-white text-sm font-semibold hover:opacity-90 transition"
                  style={{ background: primaryColor }}
                >
                  {String(d.cta_text)} →
                </a>
              )}
            </div>
          </div>
        </section>
      )
    }

    // ── Rich Text ───────────────────────────────────────────────────────────
    case 'rich_text': {
      return (
        <section className="py-12 px-6 bg-white">
          <div
            className="max-w-3xl mx-auto prose prose-sm sm:prose prose-gray max-w-none"
            dangerouslySetInnerHTML={{ __html: String(d.html || '') }}
          />
        </section>
      )
    }

    // ── Unknown / fallback ──────────────────────────────────────────────────
    default:
      return (
        <div className="px-6 py-4 bg-amber-50 border-y border-amber-200 text-amber-700 text-xs text-center">
          Unknown block type: <code>{block.type}</code>
        </div>
      )
  }
}
