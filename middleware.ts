// middleware.ts — Next.js 15 root middleware entry point
// This is the ONLY file Next.js recognises as the middleware entry.
// All logic lives in proxy.ts to keep this file minimal.
import { proxy, config as proxyConfig } from './proxy'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  return proxy(request)
}

export const config = proxyConfig
