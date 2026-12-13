/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, searchForWorkspaceRoot } from 'vite'
import { ajvStandalone } from './ajvStandalone.ts'

// https://vite.dev/config/
export default defineConfig({
  // The contract's checks as code written ahead of time, for the CSP (A24)
  plugins: [ajvStandalone(), react()],
  server: {
    // The API is the server's (A13): in development the site and the server
    // look to the browser like one address, as they will when deployed (3.5)
    proxy: {
      // changeOrigin: false keeps the address the browser used (Host), so the
      // server sees that a request comes from its own site (Origin, A22).
      // Vite's short form, a string, changes it to the server's address.
      '/api': { target: 'http://127.0.0.1:3000', changeOrigin: false },
    },
    fs: {
      // The dev server serves files from app/ only; the built-in example and
      // the schema live in contract/, next to app/ (A1)
      allow: [searchForWorkspaceRoot(process.cwd()), '../../contract'],
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // The libraries in their own files (step 2.7): no file over Vite's
        // 500 KB, and a change to our code downloads only our small file,
        // while the browser keeps the libraries it already has. A higher
        // priority wins when a module matches two groups.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 30 },
            { name: 'mantine', test: /node_modules[\\/]@mantine[\\/]/, priority: 20 },
            { name: 'router', test: /node_modules[\\/]react-router[\\/]/, priority: 20 },
            { name: 'vendor', test: /node_modules[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
  // Vitest (step 0.5): components run in jsdom, a browser simulated in Node
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
