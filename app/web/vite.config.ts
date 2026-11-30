/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, searchForWorkspaceRoot } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    fs: {
      // The dev server serves files from app/ only; the built-in example and
      // the schema live in contract/, next to app/ (A1)
      allow: [searchForWorkspaceRoot(process.cwd()), '../../contract'],
    },
  },
  // Vitest (step 0.5): components run in jsdom, a browser simulated in Node
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
