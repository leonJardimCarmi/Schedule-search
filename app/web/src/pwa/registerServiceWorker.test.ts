import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerServiceWorker } from './registerServiceWorker.ts'

const container = (register: () => Promise<unknown>) =>
  ({ register: vi.fn(register) }) as unknown as ServiceWorkerContainer

describe('registerServiceWorker', () => {
  afterEach(() => vi.restoreAllMocks())

  it('in the built site, registers /sw.js once the page has loaded', () => {
    const sw = container(async () => ({}))
    registerServiceWorker(true, sw)
    expect(sw.register).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('load'))
    expect(sw.register).toHaveBeenCalledWith('/sw.js')
  })

  it('in development, does not: Vite serves the files as they change', () => {
    const sw = container(async () => ({}))
    registerServiceWorker(false, sw)
    window.dispatchEvent(new Event('load'))
    expect(sw.register).not.toHaveBeenCalled()
  })

  it('a browser without service workers, or one that refuses, runs the site as before', () => {
    expect(() => registerServiceWorker(true, undefined)).not.toThrow()
    // A refusal is caught, so it is no error on the page
    const caught = vi.fn()
    const refusing = { register: vi.fn(() => ({ catch: caught })) } as unknown as ServiceWorkerContainer
    registerServiceWorker(true, refusing)
    window.dispatchEvent(new Event('load'))
    expect(caught).toHaveBeenCalled()
  })
})
