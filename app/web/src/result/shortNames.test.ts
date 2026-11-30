import { describe, expect, it } from 'vitest'
import { shortNames } from './shortNames.ts'

const people = (...names: string[]) => names.map((name, i) => ({ id: i + 1, name, roles: [] }))
const namesOf = (...names: string[]) => [...shortNames(people(...names)).values()]

describe('shortNames (D44)', () => {
  it('the first name, when nobody shares it', () => {
    expect(namesOf('Michal Avrahami', 'Yoav Ben-Ami')).toEqual(['Michal', 'Yoav'])
  })

  it('the first letter of the last name, when the first name is shared', () => {
    expect(namesOf('Tom Harel', 'Tom Stern', 'Lia Kaplan')).toEqual(['Tom H.', 'Tom S.', 'Lia'])
  })

  it('the full name, when that is shared too', () => {
    expect(namesOf('Noa Levi', 'Noa Lavi', 'Noa Amar')).toEqual(['Noa Levi', 'Noa Lavi', 'Noa A.'])
  })

  it('a Hebrew initial stays a whole letter (the console cuts a byte)', () => {
    expect(namesOf('דנה כהן', 'דנה לוי')).toEqual(['דנה כ.', 'דנה ל.'])
  })

  it('a one-word name', () => {
    expect(namesOf('Madonna', 'Madonna')).toEqual(['Madonna', 'Madonna'])
  })
})
