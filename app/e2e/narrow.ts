// What sticks out of a narrow screen sideways (7.6), measured in the page:
// an element past the screen's edges (except inside a box that scrolls
// sideways, such as a table's), or a row of controls that a box cuts.
import { expect, type Page } from '@playwright/test'

export async function outside(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const scrolls = (el: Element) => ['auto', 'scroll'].includes(getComputedStyle(el).overflowX)
    const found: string[] = []
    for (const el of document.querySelectorAll('body *')) {
      const box = el.getBoundingClientRect()
      if (box.width === 0 || el.closest('.mantine-AppShell-navbar')) continue
      let parent = el.parentElement
      while (parent && !(scrolls(parent) && parent.scrollWidth > parent.clientWidth)) parent = parent.parentElement
      if (!parent && (box.left < -1 || box.right > width + 1)) {
        found.push(
          `${el.tagName} ${Math.round(box.left)}..${Math.round(box.right)} "${el.textContent?.trim().slice(0, 30)}"`,
        )
      }
    }
    for (const row of document.querySelectorAll('.mantine-SegmentedControl-root, .mantine-Tabs-list')) {
      let box = row.parentElement
      while (box && getComputedStyle(box).overflowX === 'visible') box = box.parentElement
      if (box && !scrolls(box) && !scrolls(row) && row.scrollWidth > box.clientWidth + 1) {
        found.push(`a row cut: "${row.textContent?.trim().slice(0, 30)}"`)
      }
    }
    if (document.documentElement.scrollWidth > width)
      found.push(`the page is ${document.documentElement.scrollWidth} wide`)
    return found.slice(0, 5)
  })
}

export async function expectNothingOutside(page: Page): Promise<void> {
  expect(await outside(page), `nothing sideways out of ${page.url()}`).toEqual([])
}
