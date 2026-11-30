import { DirectionProvider, MantineProvider } from '@mantine/core'
import type { ReactNode } from 'react'
import { theme } from '../theme.ts'

/** The providers of the real app (main.tsx): right to left, our theme. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <DirectionProvider initialDirection="rtl">
      <MantineProvider theme={theme}>{children}</MantineProvider>
    </DirectionProvider>
  )
}
