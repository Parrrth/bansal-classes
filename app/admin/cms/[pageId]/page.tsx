'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import {
  Save, Globe, History, Eye, EyeOff, Plus, Trash2,
  GripVertical, ChevronDown, ChevronUp, Loader2,
  CheckCircle, AlertCircle, ArrowLeft, Monitor, Smartphone,
  ExternalLink, Clock,
} from 'lucide-react'
import type {
  CmsBlock,
  CmsBlockType,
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
import { BLOCK_TYPE_META } from '@/lib/cms/blockTypes'
import type { CmsPage, CmsPageVersion } from '@/lib/cms/types'
import CloseOnEscape from '@/components/ui/CloseOnEscape'

// ─── Normalize a raw block from DB so it always has `visible` ─────────────────
// DB blocks may store `hidden: true/false` instead of `visible: true/false`.
// The editor exclusively uses `visible`, so we coerce here on load.
function normalizeBlock(raw: Record<string, unknown>): CmsBlock {
  const hasVisible = 'visible' in raw
  const hasHidden  = 'hidden'  in raw
  let visible = true
  if (hasVisible) {
    visible = Boolean(raw.visible)
  } else if (hasHidden) {
    visible = !raw.hidden
  }
  return { ...raw, visible } as unknown as CmsBlock
}

// ─── Tiny reusable field components ───────────────────────────────────────────

function FieldLabel({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="mb-1">
      <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">{children}</label>
      {hint && <p className="text-xs text-gray-400 mt-0.5 normal-case font-normal">{hint}</p>}
    </div>
  )
}

function TextInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700
        bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-gray-100
        focus:outline-none focus:ring-2 focus:ring-[var(--primary,#01696f)]/40
        placeholder:text-gray-400 transition" />
  )
}

function TextArea({ value, onChange, placeholder, rows = 3 }: { value: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) {
  return (
    <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={rows}
      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700
        bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-gray-100
        focus:outline-none focus:ring-2 focus:ring-[var(--primary,#01696f)]/40
        placeholder:text-gray-400 resize-none transition" />
  )
}

// ─── Block field editors ───────────────────────────────────────────────────────

function HeroEditor({ data, onChange }: { data: Record<string, unknown>; onChange: (d: Record<string, unknown>) => void }) {
  const d = data as { heading?: string; subheading?: string; cta_primary_text?: string; cta_primary_href?: string; background_image_url?: string }
  return (
    <div className="space-y-3">
      <div><FieldLabel>Heading *</FieldLabel><TextInput value={d.heading ?? ''} onChange={v => onChange({ ...d, heading: v })} placeholder="e.g. Achieve Your IIT Dream With Us" /></div>
      <div><FieldLabel>Subheading</FieldLabel><TextArea value={d.subheading ?? ''} onChange={v => onChange({ ...d, subheading: v })} placeholder="Supporting text below the heading" rows={2} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><FieldLabel>CTA Button Text</FieldLabel><TextInput value={d.cta_primary_text ?? ''} onChange={v => onChange({ ...d, cta_primary_text: v })} placeholder="Student Portal" /></div>
        <div><FieldLabel>CTA Link</FieldLabel><TextInput value={d.cta_primary_href ?? ''} onChange={v => onChange({ ...d, cta_primary_href: v })} placeholder="/portal" /></div>
      </div>
      <div><FieldLabel hint="Full URL to a background image (optional)">Background Image URL</FieldLabel><TextInput value={d.background_image_url ?? ''} onChange={v => onChange({ ...d, background_image_url: v })} placeholder="https://…" /></div>
    </div>
  )
}

function CtaEditor({ data, onChange }: { data: Record<string, unknown>; onChange: (d: Record<string, unknown>) => void }) {
  const d = data as { heading?: string; body?: string; button_text?: string; button_href?: string }
  return (
    <div className="space-y-3">
      <div><FieldLabel>Heading *</FieldLabel><TextInput value={d.heading ?? ''} onChange={v => onChange({ ...d, heading: v })} placeholder="Ready to start your journey?" /></div>
      <div><FieldLabel>Body Text</FieldLabel><TextArea value={d.body ?? ''} onChange={v => onChange({ ...d, body: v })} placeholder="Optional supporting text" rows={2} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><FieldLabel>Button Text *</FieldLabel><TextInput value={d.button_text ?? ''} onChange={v => onChange({ ...d, button_text: v })} placeholder="Enquire Now" /></div>
        <div><FieldLabel>Button Link *</FieldLabel><TextInput value={d.button_href ?? ''} onChange={v => onChange({ ...d, button_href: v })} placeholder="/contact" /></div>
      </div>
    </div>
  )
}

function RichTextEditor({ data, onChange }: { data: Record<string, unknown>; onChange: (d: Record<string, unknown>) => void }) {
  const d = data as { html?: string }
  return (
    <div>
      <FieldLabel hint="Plain text or basic HTML. Avoid scripts or iframes.">Content (HTML allowed)</FieldLabel>
      <TextArea value={d.html ?? ''} onChange={v => onChange({ ...d, html: v })} placeholder="<p>Your content here…</p>" rows={6} />
    </div>
  )
}

function AnnouncementEditor({ data, onChange }: { data: Record<string, unknown>; onChange: (d: Record<string, unknown>) => void }) {
  const d = data as { message?: string; severity?: string; link_text?: string; link_href?: string; dismissible?: boolean }
  return (
    <div className="space-y-3">
      <div><FieldLabel>Message *</FieldLabel><TextArea value={d.message ?? ''} onChange={v => onChange({ ...d, message: v })} placeholder="Important notice for students…" rows={2} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <FieldLabel>Severity</FieldLabel>
          <select value={d.severity ?? 'info'} onChange={e => onChange({ ...d, severity: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary,#01696f)]/40 text-gray-900 dark:text-gray-100">
            <option value="info">Info (blue)</option>
            <option value="warning">Warning (amber)</option>
            <option value="critical">Critical (red)</option>
          </select>
        </div>
        <div>
          <FieldLabel>Dismissible?</FieldLabel>
          <label className="flex items-center gap-2 mt-2 cursor-pointer">
            <input type="checkbox" checked={d.dismissible ?? true} onChange={e => onChange({ ...d, dismissible: e.target.checked })}
              className="w-4 h-4 accent-[var(--primary,#01696f)]" />
            <span className="text-sm text-gray-700 dark:text-gray-300">Users can dismiss</span>
          </label>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><FieldLabel>Link Text</FieldLabel><TextInput value={d.link_text ?? ''} onChange={v => onChange({ ...d, link_text: v })} placeholder="Learn more" /></div>
        <div><FieldLabel>Link URL</FieldLabel><TextInput value={d.link_href ?? ''} onChange={v => onChange({ ...d, link_href: v })} placeholder="/faq" /></div>
      </div>
    </div>
  )
}

function FaqEditor({ data, onChange }: { data: Record<string, unknown>; onChange: (d: Record<string, unknown>) => void }) {
  const d = data as { heading?: string; items?: Array<{ question: string; answer: string }> }
  const items = d.items ?? []
  const updateItem = (i: number, field: 'question' | 'answer', v: string) => {
    const next = items.map((it, idx) => idx === i ? { ...it, [field]: v } : it)
    onChange({ ...d, items: next })
  }
  const addItem = () => onChange({ ...d, items: [...items, { question: '', answer: '' }] })
  const removeItem = (i: number) => onChange({ ...d, items: items.filter((_, idx) => idx !== i) })
  return (
    <div className="space-y-3">
      <div><FieldLabel>Section Heading</FieldLabel><TextInput value={d.heading ?? ''} onChange={v => onChange({ ...d, heading: v })} placeholder="Frequently Asked Questions" /></div>
      {items.map((item, i) => (
        <div key={i} className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500">Q{i + 1}</span>
            <button onClick={() => removeItem(i)} className="text-red-400 hover:text-red-600 transition p-1 rounded"><Trash2 size={13} /></button>
          </div>
          <TextInput value={item.question} onChange={v => updateItem(i, 'question', v)} placeholder="Question" />
          <TextArea value={item.answer} onChange={v => updateItem(i, 'answer', v)} placeholder="Answer" rows={2} />
        </div>
      ))}
      <button onClick={addItem} className="flex items-center gap-1.5 text-xs text-[var(--primary,#01696f)] hover:underline transition">
        <Plus size={13} /> Add FAQ item
      </button>
    </div>
  )
}

function StatsEditor({ data, onChange }: { data: Record<string, unknown>; onChange: (d: Record<string, unknown>) => void }) {
  const d = data as { items?: Array<{ value: string; label: string; icon?: string }> }
  const items = d.items ?? []
  const updateItem = (i: number, field: string, v: string) => {
    const next = items.map((it, idx) => idx === i ? { ...it, [field]: v } : it)
    onChange({ ...d, items: next })
  }
  const addItem = () => onChange({ ...d, items: [...items, { value: '', label: '' }] })
  const removeItem = (i: number) => onChange({ ...d, items: items.filter((_, idx) => idx !== i) })
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={i} className="grid grid-cols-3 gap-2 items-end">
          <div><FieldLabel>Value</FieldLabel><TextInput value={item.value} onChange={v => updateItem(i, 'value', v)} placeholder="5000+" /></div>
          <div><FieldLabel>Label</FieldLabel><TextInput value={item.label} onChange={v => updateItem(i, 'label', v)} placeholder="Students Enrolled" /></div>
          <button onClick={() => removeItem(i)} className="h-9 flex items-center justify-center text-red-400 hover:text-red-600 transition rounded-lg border border-red-200 dark:border-red-800">
            <Trash2 size={13} />
          </button>
        </div>
      ))}
      <button onClick={addItem} className="flex items-center gap-1.5 text-xs text-[var(--primary,#01696f)] hover:underline">
        <Plus size={13} /> Add stat
      </button>
    </div>
  )
}

function FeaturesGridEditor({ data, onChange }: { data: Record<string, unknown>; onChange: (d: Record<string, unknown>) => void }) {
  const d = data as { heading?: string; subheading?: string; items?: Array<{ icon?: string; title: string; description: string }> }
  const items = d.items ?? []
  const updateItem = (i: number, field: string, v: string) => {
    onChange({ ...d, items: items.map((it, idx) => idx === i ? { ...it, [field]: v } : it) })
  }
  const addItem = () => onChange({ ...d, items: [...items, { icon: '', title: '', description: '' }] })
  const removeItem = (i: number) => onChange({ ...d, items: items.filter((_, idx) => idx !== i) })
  return (
    <div className="space-y-3">
      <div><FieldLabel>Section Heading</FieldLabel><TextInput value={d.heading ?? ''} onChange={v => onChange({ ...d, heading: v })} placeholder="Why Choose Us" /></div>
      <div><FieldLabel>Subheading</FieldLabel><TextInput value={d.subheading ?? ''} onChange={v => onChange({ ...d, subheading: v })} placeholder="Optional subtitle" /></div>
      {items.map((item, i) => (
        <div key={i} className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500">Feature {i + 1}</span>
            <button onClick={() => removeItem(i)} className="text-red-400 hover:text-red-600 p-1 rounded"><Trash2 size={13} /></button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            <div><FieldLabel>Icon (emoji)</FieldLabel><TextInput value={item.icon ?? ''} onChange={v => updateItem(i, 'icon', v)} placeholder="🎯" /></div>
            <div className="col-span-3"><FieldLabel>Title *</FieldLabel><TextInput value={item.title} onChange={v => updateItem(i, 'title', v)} placeholder="Expert Faculty" /></div>
          </div>
          <div><FieldLabel>Description *</FieldLabel><TextArea value={item.description} onChange={v => updateItem(i, 'description', v)} placeholder="Brief explanation" rows={2} /></div>
        </div>
      ))}
      <button onClick={addItem} className="flex items-center gap-1.5 text-xs text-[var(--primary,#01696f)] hover:underline">
        <Plus size={13} /> Add feature
      </button>
    </div>
  )
}

function TestimonialsEditor({ data, onChange }: { data: Record<string, unknown>; onChange: (d: Record<string, unknown>) => void }) {
  const d = data as { heading?: string; items?: Array<{ name: string; role?: string; avatar_url?: string; quote: string; rating?: number }> }
  const items = d.items ?? []
  const updateItem = (i: number, field: string, v: string | number) => {
    onChange({ ...d, items: items.map((it, idx) => idx === i ? { ...it, [field]: v } : it) })
  }
  const addItem = () => onChange({ ...d, items: [...items, { name: '', role: '', quote: '', avatar_url: '' }] })
  const removeItem = (i: number) => onChange({ ...d, items: items.filter((_, idx) => idx !== i) })
  return (
    <div className="space-y-3">
      <div><FieldLabel>Section Heading</FieldLabel><TextInput value={d.heading ?? ''} onChange={v => onChange({ ...d, heading: v })} placeholder="What Our Students Say" /></div>
      {items.map((item, i) => (
        <div key={i} className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500">Testimonial {i + 1}</span>
            <button onClick={() => removeItem(i)} className="text-red-400 hover:text-red-600 p-1 rounded"><Trash2 size={13} /></button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><FieldLabel>Name *</FieldLabel><TextInput value={item.name} onChange={v => updateItem(i, 'name', v)} placeholder="Rahul Sharma" /></div>
            <div><FieldLabel>Role / Batch</FieldLabel><TextInput value={item.role ?? ''} onChange={v => updateItem(i, 'role', v)} placeholder="JEE 2024, AIR 142" /></div>
          </div>
          <div><FieldLabel>Avatar URL</FieldLabel><TextInput value={item.avatar_url ?? ''} onChange={v => updateItem(i, 'avatar_url', v)} placeholder="https://…" /></div>
          <div><FieldLabel>Quote *</FieldLabel><TextArea value={item.quote} onChange={v => updateItem(i, 'quote', v)} placeholder="The faculty here changed my approach completely…" rows={2} /></div>
          <div>
            <FieldLabel>Rating (1–5)</FieldLabel>
            <select value={item.rating ?? 5} onChange={e => updateItem(i, 'rating', Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm">
              {[5,4,3,2,1].map(r => <option key={r} value={r}>{r} ★</option>)}
            </select>
          </div>
        </div>
      ))}
      <button onClick={addItem} className="flex items-center gap-1.5 text-xs text-[var(--primary,#01696f)] hover:underline">
        <Plus size={13} /> Add testimonial
      </button>
    </div>
  )
}

function ContactInfoEditor({ data, onChange }: { data: Record<string, unknown>; onChange: (d: Record<string, unknown>) => void }) {
  const d = data as { heading?: string; address?: string; phone?: string; email?: string; map_embed_url?: string }
  return (
    <div className="space-y-3">
      <div><FieldLabel>Section Heading</FieldLabel><TextInput value={d.heading ?? ''} onChange={v => onChange({ ...d, heading: v })} placeholder="Contact Us" /></div>
      <div><FieldLabel>Address</FieldLabel><TextArea value={d.address ?? ''} onChange={v => onChange({ ...d, address: v })} placeholder="123 Main St, Jaipur, Rajasthan" rows={2} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><FieldLabel>Phone</FieldLabel><TextInput value={d.phone ?? ''} onChange={v => onChange({ ...d, phone: v })} placeholder="+91 98765 43210" /></div>
        <div><FieldLabel>Email</FieldLabel><TextInput value={d.email ?? ''} onChange={v => onChange({ ...d, email: v })} placeholder="info@institute.com" /></div>
      </div>
      <div><FieldLabel hint="Google Maps embed src URL (optional)">Map Embed URL</FieldLabel><TextInput value={d.map_embed_url ?? ''} onChange={v => onChange({ ...d, map_embed_url: v })} placeholder="https://maps.google.com/maps?…" /></div>
    </div>
  )
}

function ImageTextSplitEditor({ data, onChange }: { data: Record<string, unknown>; onChange: (d: Record<string, unknown>) => void }) {
  const d = data as { heading?: string; body?: string; image_url?: string; image_alt?: string; image_position?: string; cta_text?: string; cta_href?: string }
  return (
    <div className="space-y-3">
      <div><FieldLabel>Heading *</FieldLabel><TextInput value={d.heading ?? ''} onChange={v => onChange({ ...d, heading: v })} placeholder="About Our Institute" /></div>
      <div><FieldLabel>Body Text *</FieldLabel><TextArea value={d.body ?? ''} onChange={v => onChange({ ...d, body: v })} placeholder="Describe your institute…" rows={4} /></div>
      <div><FieldLabel>Image URL *</FieldLabel><TextInput value={d.image_url ?? ''} onChange={v => onChange({ ...d, image_url: v })} placeholder="https://…" /></div>
      <div><FieldLabel>Image Alt Text</FieldLabel><TextInput value={d.image_alt ?? ''} onChange={v => onChange({ ...d, image_alt: v })} placeholder="Students studying" /></div>
      <div>
        <FieldLabel>Image Position</FieldLabel>
        <select value={d.image_position ?? 'left'} onChange={e => onChange({ ...d, image_position: e.target.value })}
          className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm">
          <option value="left">Left</option>
          <option value="right">Right</option>
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><FieldLabel>CTA Text</FieldLabel><TextInput value={d.cta_text ?? ''} onChange={v => onChange({ ...d, cta_text: v })} placeholder="Learn More" /></div>
        <div><FieldLabel>CTA Link</FieldLabel><TextInput value={d.cta_href ?? ''} onChange={v => onChange({ ...d, cta_href: v })} placeholder="/about" /></div>
      </div>
    </div>
  )
}

function GenericEditor({ data, onChange, blockType }: { data: Record<string, unknown>; onChange: (d: Record<string, unknown>) => void; blockType: string }) {
  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500">Block type: <code>{blockType}</code>. Editing raw fields:</p>
      {Object.entries(data).map(([k, v]) => (
        <div key={k}>
          <FieldLabel>{k}</FieldLabel>
          <TextInput value={typeof v === 'string' ? v : JSON.stringify(v)}
            onChange={val => onChange({ ...data, [k]: val })} />
        </div>
      ))}
    </div>
  )
}

function BlockFieldEditor({ block, onChange }: { block: CmsBlock; onChange: (b: CmsBlock) => void }) {
  const updateData = useCallback((d: Record<string, unknown>) => onChange({ ...block, data: d } as CmsBlock), [block, onChange])
  const data = block.data as Record<string, unknown>
  switch (block.type) {
    case 'hero':               return <HeroEditor data={data} onChange={updateData} />
    case 'cta':                return <CtaEditor data={data} onChange={updateData} />
    case 'rich_text':          return <RichTextEditor data={data} onChange={updateData} />
    case 'announcement_strip': return <AnnouncementEditor data={data} onChange={updateData} />
    case 'faq_accordion':      return <FaqEditor data={data} onChange={updateData} />
    case 'stats_strip':        return <StatsEditor data={data} onChange={updateData} />
    case 'features_grid':      return <FeaturesGridEditor data={data} onChange={updateData} />
    case 'testimonials':       return <TestimonialsEditor data={data} onChange={updateData} />
    case 'contact_info':       return <ContactInfoEditor data={data} onChange={updateData} />
    case 'image_text_split':   return <ImageTextSplitEditor data={data} onChange={updateData} />
    default:                   return <GenericEditor data={data} onChange={updateData} blockType={(block as { type: string }).type} />
  }
}

function BlockCard({ block, index, total, onChange, onDelete, onMoveUp, onMoveDown }: {
  block: CmsBlock
  index: number
  total: number
  onChange: (b: CmsBlock) => void
  onDelete: () => void
  onMoveUp: () => void
  onMoveDown: () => void
}) {
  const [open, setOpen] = useState(index === 0)
  const meta = BLOCK_TYPE_META[block.type]

  return (
    <div className={`rounded-xl border transition-all duration-150 ${
      block.visible
        ? 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900'
        : 'border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 opacity-60'
    }`}>
      <div className="flex items-center gap-2 px-4 py-3 cursor-pointer select-none" onClick={() => setOpen(o => !o)}>
        <GripVertical size={14} className="text-gray-300 dark:text-gray-600 flex-shrink-0" />
        <span className="text-base">{meta.icon}</span>
        <span className="flex-1 text-sm font-semibold text-gray-800 dark:text-gray-100">{meta.label}</span>
        <span className="text-xs text-gray-400 hidden sm:block">{meta.description}</span>
        <div className="flex items-center gap-1 ml-2" onClick={e => e.stopPropagation()}>
          <button title="Move up" disabled={index === 0} onClick={onMoveUp}
            className="p-1 rounded text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 disabled:opacity-30 transition">
            <ChevronUp size={14} />
          </button>
          <button title="Move down" disabled={index === total - 1} onClick={onMoveDown}
            className="p-1 rounded text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 disabled:opacity-30 transition">
            <ChevronDown size={14} />
          </button>
          <button title={block.visible ? 'Hide block' : 'Show block'}
            onClick={() => onChange({ ...block, visible: !block.visible } as CmsBlock)}
            className={`p-1 rounded transition ${
              block.visible ? 'text-green-500 hover:text-green-700' : 'text-gray-300 hover:text-gray-500'
            }`}>
            {block.visible ? <Eye size={14} /> : <EyeOff size={14} />}
          </button>
          <button title="Delete block" onClick={onDelete}
            className="p-1 rounded text-red-400 hover:text-red-600 transition">
            <Trash2 size={14} />
          </button>
        </div>
        <ChevronDown size={14} className={`text-gray-400 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </div>
      {open && (
        <div className="px-4 pb-4 pt-1 border-t border-gray-100 dark:border-gray-800">
          <BlockFieldEditor block={block} onChange={onChange} />
        </div>
      )}
    </div>
  )
}

// ─── Inline Block Preview (split-screen panel) ────────────────────────────────
// FIX: Removed overflow-hidden from the browser-chrome wrapper so the preview
//      content can grow freely and the outer overflow-y:auto container handles scroll.
function BlockPreview({ blocks, primaryColor }: { blocks: CmsBlock[]; primaryColor: string }) {
  const visibleBlocks = blocks.filter(b => b.visible)
  if (visibleBlocks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[200px] text-gray-400 text-sm gap-2 p-8">
        <Globe size={28} className="opacity-40" />
        <p>No visible blocks yet.</p>
        <p className="text-xs opacity-70">Add blocks from the left panel to see a preview here.</p>
      </div>
    )
  }
  return (
    <div className="text-sm font-sans text-gray-800">
      {visibleBlocks.map((block: CmsBlock) => {
        switch (block.type) {

          case 'hero': {
            const d = block.data as HeroBlockData
            return (
              <div key={block.id} className="p-8 text-center space-y-3" style={{ background: `${primaryColor}15` }}>
                {d.background_image_url && (
                  <div className="text-xs text-gray-400 mb-1">📷 Background image set</div>
                )}
                <h2 className="text-2xl font-bold" style={{ color: primaryColor }}>
                  {d.heading || 'Hero Heading'}
                </h2>
                {d.subheading && <p className="text-gray-600 text-sm">{d.subheading}</p>}
                {d.cta_primary_text && (
                  <button className="px-5 py-2 rounded-lg text-white text-sm font-semibold" style={{ background: primaryColor }}>
                    {d.cta_primary_text}
                  </button>
                )}
              </div>
            )
          }

          case 'cta': {
            const d = block.data as CtaBlockData
            return (
              <div key={block.id} className="p-6 text-center space-y-2 bg-gray-50 border-y border-gray-100">
                <h3 className="font-bold text-lg">{d.heading || 'Call to Action'}</h3>
                {d.body && <p className="text-gray-600 text-xs">{d.body}</p>}
                {d.button_text && (
                  <button
                    className="px-4 py-2 rounded-lg text-white text-xs font-semibold"
                    style={{ background: primaryColor }}
                  >
                    {d.button_text}
                  </button>
                )}
              </div>
            )
          }

          case 'announcement_strip': {
            const d = block.data as AnnouncementStripBlockData
            const sevColors: Record<string, string> = {
              info: '#3b82f6',
              warning: '#d97706',
              critical: '#dc2626',
            }
            const sev = d.severity ?? 'info'
            return (
              <div
                key={block.id}
                className="px-4 py-2.5 text-white text-xs text-center font-medium"
                style={{ background: sevColors[sev] ?? sevColors.info }}
              >
                {d.message || 'Announcement message'}
                {d.link_text && <span className="ml-2 underline cursor-pointer">{d.link_text}</span>}
              </div>
            )
          }

          case 'stats_strip': {
            const d = block.data as StatsStripBlockData
            const items = d.items ?? []
            return (
              <div
                key={block.id}
                className="flex flex-wrap justify-center gap-6 py-6 bg-white border-y border-gray-100"
              >
                {items.length === 0 && (
                  <p className="text-xs text-gray-400">No stats yet — add items in the editor.</p>
                )}
                {items.map((s, i) => (
                  <div key={i} className="text-center">
                    <div className="text-xl font-extrabold" style={{ color: primaryColor }}>
                      {s.value}
                    </div>
                    <div className="text-xs text-gray-500">{s.label}</div>
                  </div>
                ))}
              </div>
            )
          }

          case 'faq_accordion': {
            const d = block.data as FaqAccordionBlockData
            const items = d.items ?? []
            return (
              <div key={block.id} className="p-5 space-y-2">
                {d.heading && (
                  <h3 className="font-bold text-base mb-3">{d.heading}</h3>
                )}
                {items.length === 0 && (
                  <p className="text-xs text-gray-400">No FAQ items yet.</p>
                )}
                {items.map((q, i) => (
                  <div key={i} className="p-3 rounded-lg bg-gray-50 border border-gray-100">
                    <p className="font-semibold text-xs text-gray-800">{q.question}</p>
                    <p className="text-xs text-gray-500 mt-1">{q.answer}</p>
                  </div>
                ))}
              </div>
            )
          }

          case 'features_grid': {
            const d = block.data as FeaturesGridBlockData
            const items = d.items ?? []
            return (
              <div key={block.id} className="p-5" style={{ background: '#f9fafb' }}>
                {d.heading && (
                  <h3
                    className="font-bold text-base mb-3 text-center"
                    style={{ color: primaryColor }}
                  >
                    {d.heading}
                  </h3>
                )}
                {items.length === 0 && (
                  <p className="text-xs text-gray-400 text-center">No features yet.</p>
                )}
                <div className="grid grid-cols-2 gap-3">
                  {items.map((f, i) => (
                    <div
                      key={i}
                      className="p-3 bg-white rounded-lg border border-gray-100 shadow-sm"
                    >
                      {f.icon && <div className="text-xl mb-1">{f.icon}</div>}
                      <p className="font-semibold text-xs text-gray-900">
                        {f.title || '(no title)'}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {f.description || '(no description)'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )
          }

          case 'testimonials': {
            const d = block.data as TestimonialsBlockData
            const items = d.items ?? []
            return (
              <div key={block.id} className="p-5" style={{ background: `${primaryColor}08` }}>
                {d.heading && (
                  <h3
                    className="font-bold text-base mb-3 text-center"
                    style={{ color: primaryColor }}
                  >
                    {d.heading}
                  </h3>
                )}
                {items.length === 0 && (
                  <p className="text-xs text-gray-400 text-center">No testimonials yet.</p>
                )}
                <div className="space-y-3">
                  {items.map((t, i) => (
                    <div
                      key={i}
                      className="p-3 bg-white rounded-lg border border-gray-100 shadow-sm"
                    >
                      <p className="text-xs text-gray-600 italic mb-2">
                        &ldquo;{t.quote || '…'}&rdquo;
                      </p>
                      <div className="flex items-center gap-2">
                        {t.avatar_url ? (
                          <img
                            src={t.avatar_url}
                            alt={t.name}
                            className="w-6 h-6 rounded-full object-cover"
                          />
                        ) : (
                          <div
                            className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold"
                            style={{ background: primaryColor }}
                          >
                            {(t.name || '?').charAt(0)}
                          </div>
                        )}
                        <span className="text-xs font-semibold text-gray-900">
                          {t.name || '(no name)'}
                        </span>
                        {t.role && (
                          <span className="text-xs text-gray-400">{t.role}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          }

          case 'contact_info': {
            const d = block.data as ContactInfoBlockData
            return (
              <div key={block.id} className="p-5 bg-white">
                {d.heading && (
                  <h3
                    className="font-bold text-base mb-3"
                    style={{ color: primaryColor }}
                  >
                    {d.heading}
                  </h3>
                )}
                <div className="space-y-1.5 text-xs text-gray-600">
                  {d.address && <p>📍 {d.address}</p>}
                  {d.phone && <p>📞 {d.phone}</p>}
                  {d.email && <p>✉️ {d.email}</p>}
                  {!d.address && !d.phone && !d.email && (
                    <p className="text-gray-400">No contact details yet.</p>
                  )}
                </div>
              </div>
            )
          }

          case 'image_text_split': {
            const d = block.data as ImageTextSplitBlockData
            const imageRight = d.image_position === 'right'
            return (
              <div key={block.id} className="p-5 bg-white">
                <div
                  className={`flex gap-4 items-start ${imageRight ? 'flex-row-reverse' : ''}`}
                >
                  {d.image_url ? (
                    <img
                      src={d.image_url}
                      alt={d.image_alt ?? ''}
                      className="w-24 h-20 object-cover rounded-lg flex-shrink-0"
                    />
                  ) : (
                    <div className="w-24 h-20 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0 text-gray-400 text-xs">
                      No image
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    {d.heading && (
                      <h3
                        className="font-bold text-sm mb-1"
                        style={{ color: primaryColor }}
                      >
                        {d.heading}
                      </h3>
                    )}
                    {d.body && (
                      <p className="text-xs text-gray-600 line-clamp-3">{d.body}</p>
                    )}
                    {d.cta_text && (
                      <button
                        className="mt-2 px-3 py-1 rounded-md text-white text-xs"
                        style={{ background: primaryColor }}
                      >
                        {d.cta_text}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          }

          case 'rich_text': {
            const d = block.data as RichTextBlockData
            return (
              <div
                key={block.id}
                className="p-5 prose prose-sm max-w-none"
                dangerouslySetInnerHTML={{
                  __html:
                    d.html ||
                    '<p class="text-gray-400 text-xs">Rich text block — add HTML content in the editor.</p>',
                }}
              />
            )
          }

          default: {
            const b = block as { id: string; type: string; data?: Record<string, unknown> }
            const dataPreview = JSON.stringify(b.data ?? {}, null, 0).slice(0, 80)
            return (
              <div
                key={b.id}
                className="px-4 py-3 bg-gray-50 border-y border-gray-100 text-xs text-gray-500"
              >
                [{b.type}] — {dataPreview}
              </div>
            )
          }
        }
      })}
    </div>
  )
}

function BlockPicker({ onAdd }: { onAdd: (type: CmsBlockType) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border-2 border-dashed
          border-[var(--primary,#01696f)]/30 text-[var(--primary,#01696f)] text-sm font-medium
          hover:border-[var(--primary,#01696f)]/60 hover:bg-[var(--primary,#01696f)]/5 transition"
      >
        <Plus size={16} /> Add Block
      </button>
      {open && (
        <div className="absolute top-full left-0 right-0 mt-2 z-20 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xl overflow-hidden">
          <div className="px-3 pt-2.5 pb-1">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Choose a block</p>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-gray-50 dark:divide-gray-800">
            {(Object.entries(BLOCK_TYPE_META) as [CmsBlockType, typeof BLOCK_TYPE_META[CmsBlockType]][]).map(([type, meta]) => (
              <button key={type} onClick={() => { onAdd(type); setOpen(false) }}
                className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-gray-800 transition">
                <span className="text-xl w-7 flex-shrink-0">{meta.icon}</span>
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{meta.label}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{meta.description}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Publish Confirm Modal ─────────────────────────────────────────────────────
// FIX: Replaced window.confirm() (blocked in iframes/Vercel preview) with a
//      proper in-page modal that always works.
function PublishConfirmModal({
  visibleCount,
  onConfirm,
  onCancel,
}: {
  visibleCount: number
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <CloseOnEscape onClose={onCancel} />
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 w-full max-w-sm p-6">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--primary,#01696f)]/10 flex items-center justify-center flex-shrink-0">
            <Globe size={20} className="text-[var(--primary,#01696f)]" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Publish page?</h3>
            <p className="text-xs text-gray-500">This will go live immediately.</p>
          </div>
        </div>
        {visibleCount === 0 && (
          <div className="mb-3 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-700 dark:text-amber-400">
            ⚠️ No visible blocks — you&apos;re publishing an empty page.
          </div>
        )}
        <p className="text-xs text-gray-600 dark:text-gray-400 mb-5">
          {visibleCount > 0
            ? `${visibleCount} visible block${visibleCount !== 1 ? 's' : ''} will be published.`
            : 'Are you sure you want to continue?'}
        </p>
        <div className="flex gap-2">
          <button
            onClick={onCancel}
            className="flex-1 px-4 py-2 rounded-xl text-sm font-medium border border-gray-200 dark:border-gray-700
              text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 px-4 py-2 rounded-xl text-sm font-semibold bg-[var(--primary,#01696f)] text-white
              hover:opacity-90 transition"
          >
            Publish now
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Main Editor Page ──────────────────────────────────────────────────────────
type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export default function CmsEditorPage() {
  const { pageId } = useParams() as { pageId: string }
  const router = useRouter()

  const [page, setPage]         = useState<CmsPage | null>(null)
  const [blocks, setBlocks]     = useState<CmsBlock[]>([])
  const [origBlocks, setOrigBlocks] = useState<string>('[]')
  // The newest saved version is a draft that visitors do not see yet
  const [hasDraft, setHasDraft] = useState(false)
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState<string | null>(null)
  const [saveState, setSaveState]   = useState<SaveState>('idle')
  const [saveMsg, setSaveMsg]   = useState<string | null>(null)
  const [showPreview, setShowPreview] = useState(true)
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop')
  const [changeSummary, setChangeSummary] = useState('')
  // FIX: In-page publish confirm state — replaces window.confirm()
  const [showPublishConfirm, setShowPublishConfirm] = useState(false)
  // FIX: Track last published version info to display in history sidebar
  const [lastPublished, setLastPublished] = useState<{ at: string; version: number } | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mounted   = useRef(true)
  // FIX: Scroll preview to bottom when blocks change so new additions are visible
  const previewScrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])

  useEffect(() => {
    fetch(`/api/admin/cms/${pageId}`, { credentials: 'include' })
      .then(r => r.json())
      .then(d => {
        if (!mounted.current) return
        setPage(d.page)
        setHasDraft(!!d.version && d.version.id !== d.page?.current_version_id)
        // FIX: Normalize blocks on load — DB blocks may use `hidden: false` instead
        //      of `visible: true`. The editor exclusively uses `visible`, so we
        //      coerce here to prevent all blocks showing as hidden in the preview.
        const rawBlocks: Record<string, unknown>[] = d.version?.content_json ?? []
        const loadedBlocks: CmsBlock[] = rawBlocks.map(normalizeBlock)
        setBlocks(loadedBlocks)
        setOrigBlocks(JSON.stringify(loadedBlocks))
        setLoading(false)
      })
      .catch(e => { if (mounted.current) { setError(e.message); setLoading(false) } })
  }, [pageId])

  const isDirty = JSON.stringify(blocks) !== origBlocks

  const addBlock = useCallback((type: CmsBlockType) => {
    const defaultData: Record<CmsBlockType, Record<string, unknown>> = {
      hero:               { heading: '', subheading: '', cta_primary_text: '', cta_primary_href: '' },
      cta:                { heading: '', body: '', button_text: '', button_href: '' },
      features_grid:      { heading: '', subheading: '', items: [] },
      testimonials:       { heading: '', items: [] },
      faq_accordion:      { heading: '', items: [] },
      stats_strip:        { items: [] },
      announcement_strip: { message: '', severity: 'info', dismissible: true },
      contact_info:       { heading: '', address: '', phone: '', email: '' },
      image_text_split:   { heading: '', body: '', image_url: '', image_position: 'left' },
      rich_text:          { html: '' },
    }
    const newBlock: CmsBlock = {
      id: `block_${Date.now()}`,
      type,
      visible: true,
      data: defaultData[type] ?? {},
    } as CmsBlock
    setBlocks(prev => [...prev, newBlock])
    // FIX: Auto-scroll preview to show newly added block
    setTimeout(() => {
      if (previewScrollRef.current) {
        previewScrollRef.current.scrollTo({ top: previewScrollRef.current.scrollHeight, behavior: 'smooth' })
      }
    }, 100)
  }, [])

  const updateBlock = useCallback((index: number, updated: CmsBlock) => {
    setBlocks(prev => prev.map((b, i) => i === index ? updated : b))
  }, [])

  const deleteBlock = useCallback((index: number) => {
    setBlocks(prev => prev.filter((_, i) => i !== index))
  }, [])

  const moveBlock = useCallback((index: number, dir: 'up' | 'down') => {
    setBlocks(prev => {
      const next = [...prev]
      const swapIdx = dir === 'up' ? index - 1 : index + 1
      if (swapIdx < 0 || swapIdx >= next.length) return prev
      ;[next[index], next[swapIdx]] = [next[swapIdx], next[index]]
      return next
    })
  }, [])

  const saveDraft = useCallback(async (): Promise<boolean> => {
    setSaveState('saving'); setSaveMsg(null)
    try {
      const res = await fetch(`/api/admin/cms/${pageId}/save`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ blocks, changeSummary: changeSummary || 'Draft saved' }),
      })
      const j = await res.json()
      if (!res.ok) throw new Error(j.error ?? `Save failed (${res.status})`)
      if (mounted.current) {
        setSaveState('saved'); setSaveMsg('Draft saved')
        setOrigBlocks(JSON.stringify(blocks))
        setHasDraft(true)
        saveTimer.current = setTimeout(() => { if (mounted.current) setSaveState('idle') }, 2500)
      }
    } catch (e) {
      if (mounted.current) { setSaveState('error'); setSaveMsg(e instanceof Error ? e.message : 'Save failed') }
      return false
    }
    return true
  }, [blocks, changeSummary, pageId])

  // Opens the page at its own address (/faq, /contact) in a new tab. Unsaved changes are saved as a
  // draft first, so the preview always matches the editor. Visitors see nothing until Publish.
  const openPreview = useCallback(async () => {
    if (!page) return
    // Opened before saving: browsers block tabs that open later than the click
    const tab = window.open('', '_blank')
    if (!tab) {
      setSaveState('error'); setSaveMsg('Your browser blocked the preview tab. Allow pop-ups for this site.')
      return
    }
    tab.opener = null
    if (isDirty && !(await saveDraft())) { tab.close(); return }
    tab.location.replace(`${window.location.origin}${page.slug}?preview=1`)
  }, [page, isDirty, saveDraft])

  // FIX: Split publish into confirm step + execute step.
  //      Removed window.confirm() — replaced with PublishConfirmModal.
  //      Added credentials:'include' so auth cookie is always sent.
  //      Updates lastPublished state and page status after success.
  const handlePublishClick = useCallback(() => {
    setShowPublishConfirm(true)
  }, [])

  const executePublish = useCallback(async () => {
    setShowPublishConfirm(false)
    setSaveState('saving'); setSaveMsg(null)
    try {
      const res = await fetch(`/api/admin/cms/${pageId}/publish`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ blocks, changeSummary: changeSummary || 'Published' }),
      })
      const j = await res.json()
      if (!res.ok) throw new Error(j.error ?? `Publish failed (${res.status})`)
      if (mounted.current) {
        const version = j.version as CmsPageVersion
        setSaveState('saved')
        setSaveMsg(`✓ Published as v${version.version_number}`)
        setOrigBlocks(JSON.stringify(blocks))
        setPage(p => p ? { ...p, status: 'published' } : p)
        setHasDraft(false)
        setLastPublished({ at: new Date().toLocaleTimeString(), version: version.version_number })
        saveTimer.current = setTimeout(() => { if (mounted.current) setSaveState('idle') }, 4000)
      }
    } catch (e) {
      if (mounted.current) {
        setSaveState('error')
        setSaveMsg(e instanceof Error ? e.message : 'Publish failed')
      }
    }
  }, [blocks, changeSummary, pageId])

  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current) }, [])

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (isDirty) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [isDirty])

  if (loading) return (
    <div className="flex items-center justify-center h-64 gap-3">
      <Loader2 size={24} className="animate-spin text-[var(--primary,#01696f)]" />
      <span className="text-sm text-gray-500">Loading editor…</span>
    </div>
  )
  if (error) return (
    <div className="m-8 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex gap-2">
      <AlertCircle size={16} className="flex-shrink-0" /> {error}
    </div>
  )

  const visibleCount = blocks.filter(b => b.visible).length

  return (
    <>
      {/* FIX: In-page publish confirm modal — replaces window.confirm() */}
      {showPublishConfirm && (
        <PublishConfirmModal
          visibleCount={visibleCount}
          onConfirm={executePublish}
          onCancel={() => setShowPublishConfirm(false)}
        />
      )}

      <div className="h-[calc(100vh-4rem)] flex flex-col bg-gray-50 dark:bg-gray-950">

        {/* ── Top Bar ───────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-5 py-3 bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800 flex-shrink-0">
          {/* Left */}
          <div className="flex items-center gap-3">
            <button onClick={() => router.push('/admin/cms')}
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition">
              <ArrowLeft size={16} />
            </button>
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">{page?.title}</p>
              <code className="text-xs text-gray-400">{page?.slug}</code>
            </div>
            {page?.status === 'published' && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 font-medium">Live</span>
            )}
            {page?.status === 'draft' && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 font-medium">Draft</span>
            )}
            {page?.status === 'published' && hasDraft && !isDirty && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 font-medium">Draft not published</span>
            )}
            {isDirty && (
              <span className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" /> Unsaved
              </span>
            )}
            {/* FIX: Show last published info inline so admin can confirm it worked */}
            {lastPublished && (
              <span className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                <Clock size={11} /> Published v{lastPublished.version} at {lastPublished.at}
              </span>
            )}
          </div>

          {/* Center: inline preview device toggle */}
          <div className="hidden md:flex items-center gap-1 p-1 rounded-lg bg-gray-100 dark:bg-gray-800">
            <button onClick={() => { setShowPreview(true); setPreviewMode('desktop') }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition ${
                showPreview && previewMode === 'desktop' ? 'bg-white dark:bg-gray-900 shadow text-gray-900 dark:text-white' : 'text-gray-500 hover:text-gray-700'
              }`}>
              <Monitor size={13} /> Desktop
            </button>
            <button onClick={() => { setShowPreview(true); setPreviewMode('mobile') }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition ${
                showPreview && previewMode === 'mobile' ? 'bg-white dark:bg-gray-900 shadow text-gray-900 dark:text-white' : 'text-gray-500 hover:text-gray-700'
              }`}>
              <Smartphone size={13} /> Mobile
            </button>
            <button onClick={() => setShowPreview(false)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition ${
                !showPreview ? 'bg-white dark:bg-gray-900 shadow text-gray-900 dark:text-white' : 'text-gray-500 hover:text-gray-700'
              }`}>
              <EyeOff size={13} /> Hide
            </button>
          </div>

          {/* Right: actions */}
          <div className="flex items-center gap-2">
            {saveState === 'saved' && <span className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400"><CheckCircle size={13} /> {saveMsg}</span>}
            {saveState === 'error' && <span className="flex items-center gap-1 text-xs text-red-600"><AlertCircle size={13} /> {saveMsg}</span>}

            <button
              onClick={openPreview}
              disabled={saveState === 'saving'}
              title="Save your changes as a draft and open the page in a new tab"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-gray-600 dark:text-gray-300
                border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition"
            >
              <ExternalLink size={13} /> Preview
            </button>

            <button onClick={() => router.push(`/admin/cms/${pageId}/history`)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-gray-600 dark:text-gray-300
                border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition">
              <History size={13} /> History
            </button>

            <button onClick={saveDraft} disabled={saveState === 'saving' || !isDirty}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-gray-700 dark:text-gray-200
                border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800
                disabled:opacity-40 disabled:cursor-not-allowed transition">
              {saveState === 'saving' ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              Save Draft
            </button>

            <button onClick={handlePublishClick} disabled={saveState === 'saving'}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold
                bg-[var(--primary,#01696f)] text-white hover:opacity-90
                disabled:opacity-40 disabled:cursor-not-allowed transition">
              {saveState === 'saving' ? <Loader2 size={13} className="animate-spin" /> : <Globe size={13} />}
              Publish
            </button>
          </div>
        </div>

        {/* ── Split pane ───────────────────────────────────────────────── */}
        <div className="flex-1 flex overflow-hidden">

          {/* Left: Block Editor */}
          <div className={`flex flex-col overflow-y-auto bg-white dark:bg-gray-900 border-r border-gray-100 dark:border-gray-800 ${
            showPreview ? 'w-[420px] min-w-[320px]' : 'w-full'
          }`}>
            <div className="p-4 space-y-3">
              <div>
                <FieldLabel hint="Optional: describe what you changed (shown in version history)">
                  Change Note
                </FieldLabel>
                <TextInput value={changeSummary} onChange={setChangeSummary} placeholder="e.g. Updated hero heading" />
              </div>

              <hr className="border-gray-100 dark:border-gray-800" />

              {blocks.length === 0 && (
                <div className="text-center py-10 text-gray-400 text-sm">
                  <Globe size={28} className="mx-auto mb-2 opacity-30" />
                  No blocks yet. Add one below to get started.
                </div>
              )}

              {blocks.map((block, i) => (
                <BlockCard
                  key={block.id}
                  block={block}
                  index={i}
                  total={blocks.length}
                  onChange={updated => updateBlock(i, updated)}
                  onDelete={() => deleteBlock(i)}
                  onMoveUp={() => moveBlock(i, 'up')}
                  onMoveDown={() => moveBlock(i, 'down')}
                />
              ))}

              <BlockPicker onAdd={addBlock} />
            </div>
          </div>

          {/* Right: Inline Live Preview */}
          {/* FIX: ref added for auto-scroll; overflow-y:auto on this container
                    so the inner content can grow freely without being clipped.
                    The browser-chrome wrapper no longer has overflow-hidden. */}
          {showPreview && (
            <div
              ref={previewScrollRef}
              className="flex-1 bg-gray-100 dark:bg-gray-800 overflow-y-auto flex flex-col items-center py-6 px-4 gap-4"
            >
              <div className="flex items-center gap-2 text-xs text-gray-500 flex-shrink-0">
                <Eye size={12} /> Live Preview
                {previewMode === 'mobile' && <span className="text-amber-600">— 390px mobile frame</span>}
                <button
                  onClick={openPreview}
                  disabled={saveState === 'saving'}
                  className="flex items-center gap-1 ml-2 text-[var(--primary,#01696f)] hover:underline transition"
                >
                  <ExternalLink size={11} /> Full page
                </button>
              </div>

              {/* FIX: Removed overflow-hidden from this wrapper — it was the root cause
                        of the preview content being clipped and not scrollable.
                        Content now grows naturally and the parent container scrolls. */}
              <div className={`bg-white rounded-xl shadow-md transition-all w-full ${
                previewMode === 'mobile' ? 'max-w-[390px]' : 'max-w-4xl'
              }`}>
                {/* Browser chrome decoration */}
                <div className="flex items-center gap-1.5 px-3 py-2 bg-gray-100 border-b border-gray-200 rounded-t-xl flex-shrink-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-green-400" />
                  <span className="ml-2 flex-1 px-3 py-0.5 rounded bg-white text-xs text-gray-400 font-mono">{page?.slug}</span>
                </div>
                {/* Preview content — grows freely, no overflow clipping */}
                <BlockPreview
                  blocks={blocks}
                  primaryColor="var(--primary, #01696f)"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
