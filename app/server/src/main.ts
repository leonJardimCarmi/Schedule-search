// Starts the server (A13). Only on this computer (127.0.0.1): nothing outside
// it can reach the server until users and permissions exist (stage 6).
import { buildApp } from './app.ts'

const port = Number(process.env.PORT ?? 3000)
const app = buildApp({ logger: true })

try {
  await app.listen({ host: '127.0.0.1', port })
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
