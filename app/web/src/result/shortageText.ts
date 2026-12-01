// Why a shift can never reach its minimum, in Hebrew (A4), from the
// contract's numbers (CONTRACT.md, shortages; D25). The same facts as the
// console's "Shifts that cannot be fully staffed" lines (Printer.cpp).
import type { Shortage } from '@schedule-search/shared'

/** "2 זמינים", "זמין אחד" */
function availableText(count: number): string {
  return count === 1 ? 'זמין אחד' : `${count} זמינים`
}

/** "צריך 3, אפשר לשבץ 2" */
export function shortageNeeds({ needed, candidates }: Shortage): string {
  return `צריך ${needed}, אפשר לשבץ ${candidates}`
}

/** The reason in words; role is the shift's role, for "missingRole" */
export function shortageReason(shortage: Shortage, role: string | undefined): string {
  const { reason, available, candidates } = shortage
  switch (reason) {
    case 'nobodyAvailable':
      return 'אף אחד לא זמין בשעות האלה'
    case 'missingRole': {
      const withRole = candidates === 0 ? 'אף אחד מהם לא' : `רק ${candidates} מהם`
      return `${availableText(available)}, אבל ${withRole} בתפקיד ${role ?? ''}`
    }
    case 'tooFewAvailable':
      return available === 1 ? 'רק אחד זמין' : `רק ${available} זמינים`
  }
}
