// Serves the built site (web/dist, from "npm run build") from the server
// itself (A13, A17), so in use there is one program at one address, and
// the site's /api requests reach the server with no proxy. In development
// Vite serves the site instead, and this is not used.
import fastifyStatic from '@fastify/static'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

export function serveWeb(app: FastifyInstance, root: string) {
  void app.register(fastifyStatic, {
    root,
    // The files under assets/ have a hash in their name (index-HcpjC2C4.js):
    // a new build makes new names, so the browser may keep them for a year.
    // index.html keeps its name, so the browser asks every time, and a new
    // build is seen at once.
    setHeaders(reply, path) {
      const hashed = /[\\/]assets[\\/]/.test(path)
      reply.header('cache-control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache')
    },
  })
}

/**
 * The site's pages (/schedules/3, /run) are not files: the browser asks for
 * them when it opens a link or is refreshed there, and gets index.html, whose
 * router shows the page (A10). Only for GET requests that want a page: not
 * /api, and not a file name (a missing /assets/x.js stays a 404).
 */
export function isPageRequest(request: FastifyRequest): boolean {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false
  const path = request.url.split('?')[0]
  if (path === '/api' || path.startsWith('/api/')) return false
  const lastPart = path.slice(path.lastIndexOf('/') + 1)
  return !lastPart.includes('.')
}

export function sendIndex(reply: FastifyReply) {
  return reply.header('cache-control', 'no-cache').sendFile('index.html')
}
