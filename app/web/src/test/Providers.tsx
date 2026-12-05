import { DirectionProvider, MantineProvider } from '@mantine/core'
import type { ReactNode } from 'react'
import { theme } from '../theme.ts'

/** The providers of the real app (main.tsx): right to left, our theme.
 *  env="test" (Mantine's testing guide) turns off animations and portals,
 *  so a dropdown is there at once, inside the page, in the tests. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <DirectionProvider initialDirection="rtl">
      <MantineProvider theme={theme} env="test">
        {children}
      </MantineProvider>
    </DirectionProvider>
  )
}
