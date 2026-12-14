import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { DirectionProvider, MantineProvider } from '@mantine/core'
import '@mantine/core/styles.css'
import { theme } from './theme.ts'
import App from './App.tsx'
import { registerServiceWorker } from './pwa/registerServiceWorker.ts'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Hebrew, right to left (A4). index.html sets dir="rtl" as well. */}
    <DirectionProvider initialDirection="rtl">
      <MantineProvider theme={theme}>
        <App />
      </MantineProvider>
    </DirectionProvider>
  </StrictMode>,
)

registerServiceWorker()
