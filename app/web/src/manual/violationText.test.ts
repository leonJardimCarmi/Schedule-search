import { describe, expect, it } from 'vitest'
import { violationText } from './violationText.ts'

describe('a violation in Hebrew', () => {
  it('by its kind, and a hard rule by its name', () => {
    expect(violationText({ shift: 'S', employee: 1, kind: 'availability' })).toBe('לא זמין לכל המשמרת')
    expect(violationText({ shift: 'S', employee: 1, kind: 'role' })).toBe('אין לו את התפקיד של המשמרת')
    expect(violationText({ shift: 'S', employee: 1, kind: 'rule', rule: 'min-rest', why: '...' })).toBe(
      'מנוחה קצרה מדי בין רצפי עבודה',
    )
  })

  it('a rule this app does not know yet (a newer engine): its name', () => {
    expect(violationText({ shift: 'S', employee: 1, kind: 'rule', rule: 'max-hours' })).toBe('עובר על החוק max-hours')
  })
})
