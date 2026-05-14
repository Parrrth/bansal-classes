// middleware.ts — Next.js edge middleware entry point (project root)
// All route protection logic lives in proxy.ts to keep this file clean.
// Next.js requires exactly this filename at project root to activate middleware.

export { proxy as middleware, config } from './proxy'
