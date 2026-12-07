import { Badge, Text } from '@mantine/core'
import type { ScheduleIndex } from './scheduleIndex.ts'
import classes from './WeekTable.module.css'

interface Props {
  shiftIds: string[]
  index: ScheduleIndex
  names: Map<number, string>
}

/** The inside of one cell, like the console's (D42, D45): a person per line
 *  with their marks, then how many people are still missing. Every mark has
 *  a sign or a word next to its color, so it does not rely on color alone.
 *  In a schedule other than the best, "נכנס" marks who is not there in the
 *  best one (step 2.4). */
export function ShiftCell({ shiftIds, index, names }: Props) {
  if (shiftIds.length === 0) return null
  return (
    <ul className={classes.people}>
      {shiftIds.flatMap((id) => {
        const { status, staff } = index.assignment(id)
        // As the console: counted up to "wanted", also below the minimum
        const missing = index.shift(id).wanted - staff.length
        const people = staff.map((person) => (
          <li key={`${id}-${person.employee}`}>
            <Text
              span
              size="sm"
              c={person.breaksRule ? 'red.8' : person.preferred ? 'green.8' : undefined}
              fw={person.preferred || person.breaksRule ? 600 : undefined}
            >
              <bdi>{names.get(person.employee)}</bdi>
              {person.preferred && (
                <span role="img" aria-label="מעדיף" className={classes.star}>
                  ★
                </span>
              )}
              {/* Only in a hand-made schedule (5.6): the engine's breaksRule */}
              {person.breaksRule && (
                <span role="img" aria-label="עובר על חוק">
                  {' '}
                  ✗
                </span>
              )}
            </Text>
            {person.double && (
              <Badge size="xs" variant="light" color="gray" ms={4}>
                כפולה
              </Badge>
            )}
            {index.entered(id).has(person.employee) && (
              <Badge size="xs" variant="light" color="blue" ms={4}>
                נכנס
              </Badge>
            )}
          </li>
        ))
        const note =
          status === 'belowMin' ? (
            <li key={`${id}-missing`}>
              <Badge size="sm" color="red">
                {missingText(missing)} · מתחת למינימום
              </Badge>
            </li>
          ) : status === 'belowWanted' ? (
            <li key={`${id}-missing`}>
              <Badge size="sm" color="yellow" c="dark">
                {missingText(missing)}
              </Badge>
            </li>
          ) : staff.length === 0 ? (
            <li key={`${id}-empty`}>
              <Text span size="sm" c="dimmed">
                —
              </Text>
            </li>
          ) : null
        return note ? [...people, note] : people
      })}
    </ul>
  )
}

function missingText(missing: number): string {
  return missing === 1 ? 'חסר 1' : `חסרים ${missing}`
}
