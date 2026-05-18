import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // TypeScript build errors resolved — Phase A DB migration applied and
  // Supabase types regenerated. ignoreBuildErrors flag removed.

  // ISR: Revalidate public CMS pages every 60 seconds.
  // Next.js App Router picks this up via `export const revalidate = 60`
  // in each public route segment. This config sets the global default
  // for any segment that does not declare its own revalidate value.
  // CMS-backed pages (homepage, notices, results) get stale-while-revalidate
  // semantics — fast edge delivery + near-real-time content updates.
  experimental: {
    staleTimes: {
      dynamic: 60,
      static: 180,
    },
  },

  // Security headers for production
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
