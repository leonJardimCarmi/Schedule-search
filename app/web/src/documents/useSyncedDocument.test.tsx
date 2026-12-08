import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { DocumentsContext } from './documentsContext.ts'
import { memoryStore } from './store.ts'
import { useSyncedDocument } from './useSyncedDocument.ts'

type Note = { text: string }
const asNote = (value: unknown) => value as Note

/** The hook with a store that counts its saves, and can make them slow */
function setUp({ delay = 0, slow = false } = {}) {
  const store = memoryStore()
  store.saveDelayMs = delay
  const save = store.save
  const saves: number[] = []
  store.save = async (kind, content, version) => {
    saves.push(version)
    if (slow) await new Promise((resolve) => setTimeout(resolve, 30))
    return save(kind, content, version)
  }
  const documents = { store, problems: {}, report: () => {} }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <DocumentsContext.Provider value={documents}>{children}</DocumentsContext.Provider>
  )
  const hook = renderHook(() => useSyncedDocument<Note>('draft', asNote), { wrapper })
  return { store, saves, hook }
}

const text = (store: ReturnType<typeof memoryStore>) =>
  (store.documents.get('draft')?.content as Note | undefined)?.text

describe('useSyncedDocument', () => {
  it('quick changes are saved once: the last one', async () => {
    const { store, saves, hook } = setUp({ delay: 50 })
    await waitFor(() => expect(hook.result.current[0].status).toBe('ready'))
    act(() => {
      for (const t of ['a', 'ab', 'abc']) hook.result.current[1]({ text: t })
    })
    expect(hook.result.current[0]).toEqual({ status: 'ready', value: { text: 'abc' } })
    await waitFor(() => expect(text(store)).toBe('abc'))
    expect(saves).toEqual([0])
  })

  it('a change while a save runs is saved after it, from the version it made', async () => {
    const { store, saves, hook } = setUp({ slow: true })
    await waitFor(() => expect(hook.result.current[0].status).toBe('ready'))
    act(() => hook.result.current[1]({ text: 'first' }))
    act(() => hook.result.current[1]({ text: 'second' }))
    await waitFor(() => expect(text(store)).toBe('second'))
    expect(saves).toEqual([0, 1])
  })

  it('a change builds on the one right before it', async () => {
    const { store, hook } = setUp()
    await waitFor(() => expect(hook.result.current[0].status).toBe('ready'))
    act(() => {
      hook.result.current[1]({ text: 'a' })
      hook.result.current[1]((current) => ({ text: `${current?.text}b` }))
    })
    await waitFor(() => expect(text(store)).toBe('ab'))
  })

  it('what waits is saved when the page closes', async () => {
    const { store, hook } = setUp({ delay: 10_000 })
    await waitFor(() => expect(hook.result.current[0].status).toBe('ready'))
    act(() => hook.result.current[1]({ text: 'last words' }))
    hook.unmount()
    await waitFor(() => expect(text(store)).toBe('last words'))
  })
})
