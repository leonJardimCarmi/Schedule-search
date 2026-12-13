// Headers that every response carries (step 6.7), the ones the web's
// security guides ask of any site with accounts (OWASP Secure Headers).
import type { FastifyInstance } from 'fastify'

/** The built site only runs what it serves itself (A17); Mantine sets styles inline */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  // Nothing written as text runs as code: Ajv's checks of the contract's files
  // are written ahead of time in the site (web/ajvStandalone.ts, A24)
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // No other site may show these pages in a frame, to trick a click (clickjacking)
  "frame-ancestors 'none'",
].join('; ')

export function securityHeaders(app: FastifyInstance) {
  app.addHook('onSend', async (request, reply) => {
    // The browser takes a file as the type the server says, never guesses
    reply.header('x-content-type-options', 'nosniff')
    // The older form of frame-ancestors, for browsers that do not know it
    reply.header('x-frame-options', 'DENY')
    // An address with a token in it (an invitation, /join/...) is never sent to another site
    reply.header('referrer-policy', 'same-origin')
    reply.header('content-security-policy', CONTENT_SECURITY_POLICY)
    // Names, shifts and the business's work are not kept in the browser's cache
    if (request.url.startsWith('/api/')) reply.header('cache-control', 'no-store')
  })
}
