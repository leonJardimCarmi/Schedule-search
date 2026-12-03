// Runs before every test file (Mantine's testing guide:
// https://mantine.dev/guides/vitest/).
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Remove what one test rendered, what it saved, and what it replaced, before
// the next one starts
afterEach(() => {
  cleanup()
  window.localStorage.clear()
  vi.unstubAllGlobals() // the fake server's fetch and EventSource (fakeServer.ts)
})

// jsdom has no layout engine; Mantine asks for these, so they are stubbed
const { getComputedStyle } = window
window.getComputedStyle = (element) => getComputedStyle(element)
window.HTMLElement.prototype.scrollIntoView = () => {}

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
})

class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.ResizeObserver = ResizeObserver
