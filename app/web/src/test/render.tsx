// render() for tests: the component inside the same providers as the real
// app (right to left, our theme), so tests see what the user sees.
import { DirectionProvider, MantineProvider } from '@mantine/core'
import { render as testingLibraryRender } from '@testing-library/react'
import type { ReactNode } from 'react'
import { theme } from '../theme.ts'

export function render(ui: ReactNode) {
  return testingLibraryRender(ui, {
    wrapper: ({ children }) => (
      <DirectionProvider initialDirection="rtl">
        <MantineProvider theme={theme}>{children}</MantineProvider>
      </DirectionProvider>
    ),
  })
}
