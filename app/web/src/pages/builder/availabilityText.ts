// The words and marks of the availability tab (A4). Every mark has a word
// next to it in the legend and in each cell's name: no meaning in color alone.
import type { AvailabilityType, CellState } from '../../problem/availability.ts'

export const typeNames: Record<AvailabilityType, string> = {
  available: 'זמין',
  preferred: 'מעדיף',
  unavailable: 'לא זמין',
}

export const cellMarks: Record<CellState, string> = {
  none: '',
  available: '✓',
  preferred: '★',
  unavailable: '✗',
  hours: '◐',
}

export const cellNames: Record<CellState, string> = {
  none: 'לא ידוע',
  ...typeNames,
  hours: 'לפי שעות',
}

export const cellColors: Record<CellState, string | undefined> = {
  none: undefined,
  available: 'var(--mantine-color-green-light)',
  preferred: 'var(--mantine-color-teal-light-hover)',
  unavailable: 'var(--mantine-color-red-light)',
  hours: 'var(--mantine-color-yellow-light)',
}
