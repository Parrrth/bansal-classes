// lib/cms/blockTypes.ts
// Single source of truth for all CMS block schemas.
// The editor, renderer, and validator all import from here.
// Never add raw HTML blocks — keep blocks schema-driven for safety.

export type CmsBlockType =
  | 'hero'
  | 'cta'
  | 'features_grid'
  | 'testimonials'
  | 'faq_accordion'
  | 'stats_strip'
  | 'announcement_strip'
  | 'contact_info'
  | 'image_text_split'
  | 'rich_text'

// ── Per-block data shapes ────────────────────────────────────────────

export interface HeroBlockData {
  heading: string
  subheading?: string
  cta_primary_text?: string
  cta_primary_href?: string
  cta_secondary_text?: string
  cta_secondary_href?: string
  background_image_url?: string
  overlay_opacity?: number  // 0–1
}

export interface CtaBlockData {
  heading: string
  body?: string
  button_text: string
  button_href: string
  variant?: 'primary' | 'secondary' | 'outline'
}

export interface FeatureItem {
  icon?: string       // emoji or icon name
  title: string
  description: string
}
export interface FeaturesGridBlockData {
  heading?: string
  subheading?: string
  items: FeatureItem[]
  columns?: 2 | 3 | 4
}

export interface TestimonialItem {
  name: string
  role?: string
  avatar_url?: string
  quote: string
  rating?: 1 | 2 | 3 | 4 | 5
}
export interface TestimonialsBlockData {
  heading?: string
  items: TestimonialItem[]
}

export interface FaqItem {
  question: string
  answer: string
}
export interface FaqAccordionBlockData {
  heading?: string
  items: FaqItem[]
}

export interface StatItem {
  value: string   // e.g. "5000+"
  label: string   // e.g. "Students Enrolled"
  icon?: string
}
export interface StatsStripBlockData {
  items: StatItem[]
  background?: 'primary' | 'white' | 'gray'
}

export interface AnnouncementStripBlockData {
  message: string
  severity?: 'info' | 'warning' | 'critical'
  link_text?: string
  link_href?: string
  dismissible?: boolean
}

export interface ContactInfoBlockData {
  heading?: string
  address?: string
  phone?: string
  email?: string
  map_embed_url?: string
  show_social?: boolean
}

export interface ImageTextSplitBlockData {
  heading: string
  body: string
  image_url: string
  image_alt?: string
  image_position?: 'left' | 'right'
  cta_text?: string
  cta_href?: string
}

export interface RichTextBlockData {
  html: string   // sanitized HTML from TipTap
}

// ── Union discriminated block type ────────────────────────────────

export type CmsBlock =
  | { id: string; type: 'hero';               visible: boolean; data: HeroBlockData }
  | { id: string; type: 'cta';                visible: boolean; data: CtaBlockData }
  | { id: string; type: 'features_grid';      visible: boolean; data: FeaturesGridBlockData }
  | { id: string; type: 'testimonials';       visible: boolean; data: TestimonialsBlockData }
  | { id: string; type: 'faq_accordion';      visible: boolean; data: FaqAccordionBlockData }
  | { id: string; type: 'stats_strip';        visible: boolean; data: StatsStripBlockData }
  | { id: string; type: 'announcement_strip'; visible: boolean; data: AnnouncementStripBlockData }
  | { id: string; type: 'contact_info';       visible: boolean; data: ContactInfoBlockData }
  | { id: string; type: 'image_text_split';   visible: boolean; data: ImageTextSplitBlockData }
  | { id: string; type: 'rich_text';          visible: boolean; data: RichTextBlockData }

// Ordered list for the block picker in the editor UI
export const BLOCK_TYPE_META: Record<CmsBlockType, { label: string; icon: string; description: string }> = {
  hero:               { label: 'Hero Banner',       icon: '🏔️', description: 'Full-width headline with optional CTA buttons' },
  cta:                { label: 'Call to Action',    icon: '📣', description: 'Centered heading with a prominent button' },
  features_grid:      { label: 'Features Grid',     icon: '📊', description: 'Grid of icons, titles, and descriptions' },
  testimonials:       { label: 'Testimonials',      icon: '💬', description: 'Student / parent quotes with ratings' },
  faq_accordion:      { label: 'FAQ Accordion',     icon: '❓', description: 'Collapsible Q&A pairs' },
  stats_strip:        { label: 'Stats Strip',       icon: '📈', description: 'Horizontal band of key numbers' },
  announcement_strip: { label: 'Notice Strip',      icon: '📢', description: 'Highlighted notice bar with severity levels' },
  contact_info:       { label: 'Contact Info',      icon: '📍', description: 'Address, phone, email, and optional map' },
  image_text_split:   { label: 'Image + Text',      icon: '🖼️', description: 'Side-by-side image and rich text' },
  rich_text:          { label: 'Rich Text',         icon: '📝', description: 'Free-form text with headings, lists, and links' },
}
