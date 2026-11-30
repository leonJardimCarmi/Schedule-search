// The names in the table's cells, the console's rule (D44): the first name;
// if two employees share it, also the first letter of the last name
// ("Tom H.", "Tom S."); if that is shared too, the full name. A display
// choice, so it is the app's and not in the contract (CONTRACT.md).
import type { Employee } from '@schedule-search/shared'

const firstWord = (name: string) => name.split(' ')[0]

function withInitial(name: string): string {
  const space = name.lastIndexOf(' ')
  if (space === -1 || space === name.length - 1) return name
  // [...text][0] is the first character, not the first byte or UTF-16 unit:
  // a Hebrew letter or an emoji stays whole
  return `${firstWord(name)} ${[...name.slice(space + 1)][0]}.`
}

/** Employee id → the name to show in a cell. */
export function shortNames(employees: Employee[]): Map<number, string> {
  const countOf = (shorten: (name: string) => string, value: string) =>
    employees.filter((e) => shorten(e.name) === value).length

  const names = new Map<number, string>()
  for (const { id, name: fullName } of employees) {
    let name = firstWord(fullName)
    if (countOf(firstWord, name) > 1) name = withInitial(fullName)
    if (countOf(withInitial, name) > 1) name = fullName
    names.set(id, name)
  }
  return names
}
