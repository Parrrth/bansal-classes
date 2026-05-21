// app/not-found.tsx
// Custom 404 — reads tenant branding from DB server-side.
// Next.js picks this file up automatically for any unmatched route.
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'

export const metadata = {
  title: '404 — Page Not Found',
  robots: { index: false, follow: false },
}

async function getTenantConfig() {
  try {
    const supabase = await createClient()
    const { data } = await supabase
      .from('tenant_settings')
      .select('name, primary_color, logo_url, tagline')
      .maybeSingle()
    return data
  } catch {
    return null
  }
}

export default async function NotFound() {
  const config = await getTenantConfig()
  const name    = config?.name         ?? 'Institute'
  const color   = config?.primary_color ?? '#01696f'
  const logoUrl = config?.logo_url

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "'Inter', system-ui, sans-serif", background: '#f8fafc' }}>
        <style>{`
          @keyframes fadeInUp {
            from { opacity: 0; transform: translateY(24px); }
            to   { opacity: 1; transform: translateY(0); }
          }
          .anim { animation: fadeInUp 0.5s ease-out forwards; }
          .anim-2 { animation: fadeInUp 0.5s ease-out 0.1s both; }
          .anim-3 { animation: fadeInUp 0.5s ease-out 0.2s both; }
          .btn-primary {
            display: inline-flex; align-items: center; gap: 8px;
            padding: 12px 28px; border-radius: 12px; font-size: 14px;
            font-weight: 600; text-decoration: none; transition: opacity 0.15s, transform 0.15s;
            color: #fff;
          }
          .btn-primary:hover { opacity: 0.88; transform: translateY(-1px); }
          .btn-secondary {
            display: inline-flex; align-items: center; gap: 8px;
            padding: 12px 28px; border-radius: 12px; font-size: 14px;
            font-weight: 600; text-decoration: none; transition: background 0.15s, transform 0.15s;
            color: #374151; background: #fff; border: 1.5px solid #e5e7eb;
          }
          .btn-secondary:hover { background: #f3f4f6; transform: translateY(-1px); }
        `}</style>

        {/* Navbar */}
        <header style={{
          position: 'sticky', top: 0, zIndex: 50,
          background: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(8px)',
          borderBottom: '1px solid #f1f5f9',
          padding: '0 24px', height: '64px',
          display: 'flex', alignItems: 'center',
        }}>
          <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '10px', textDecoration: 'none' }}>
            {logoUrl ? (
              <img src={logoUrl} alt={name} style={{ height: '34px', width: 'auto', objectFit: 'contain' }} />
            ) : (
              <div style={{
                height: '34px', width: '34px', borderRadius: '8px',
                background: color, color: '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 700, fontSize: '14px',
              }}>{name.charAt(0)}</div>
            )}
            <span style={{ fontWeight: 600, fontSize: '16px', color: '#111827' }}>{name}</span>
          </Link>
        </header>

        {/* Main content */}
        <main style={{
          minHeight: 'calc(100vh - 64px)',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          padding: '40px 24px', textAlign: 'center',
        }}>
          {/* Animated 404 number */}
          <div className="anim" style={{
            fontSize: '120px', fontWeight: 900, lineHeight: 1,
            letterSpacing: '-4px',
            background: `linear-gradient(135deg, ${color}, ${color}88)`,
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            marginBottom: '8px', userSelect: 'none',
          }}>404</div>

          <div className="anim-2" style={{
            width: '64px', height: '4px', borderRadius: '9999px',
            background: `linear-gradient(90deg, ${color}, ${color}44)`,
            margin: '0 auto 28px',
          }} />

          <h1 className="anim-2" style={{
            fontSize: '26px', fontWeight: 700, color: '#111827',
            margin: '0 0 12px', lineHeight: 1.3,
          }}>Page not found</h1>

          <p className="anim-2" style={{
            fontSize: '16px', color: '#6b7280', maxWidth: '400px',
            lineHeight: 1.6, margin: '0 auto 36px',
          }}>
            The page you&apos;re looking for doesn&apos;t exist or may have been moved.
          </p>

          <div className="anim-3" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <Link href="/" className="btn-primary" style={{ background: color }}>
              ← Back to Home
            </Link>
            <Link href="/portal?tab=student" className="btn-secondary">
              Student Login
            </Link>
          </div>
        </main>
      </body>
    </html>
  )
}
