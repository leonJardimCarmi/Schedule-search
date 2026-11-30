// The words for each reason a file could not be read (A4: the app chooses
// its own text; the checker in shared only says what kind of problem it is).
import { SUPPORTED_FORMAT_VERSION, type ResultProblem } from '@schedule-search/shared'

export function problemTitle(problem: ResultProblem): string {
  switch (problem.kind) {
    case 'notJson':
      return 'הקובץ הוא לא JSON תקין'
    case 'notAResult':
      return 'זה לא קובץ תוצאה של המנוע'
    case 'unsupportedVersion':
      return 'הקובץ נוצר בגרסה חדשה יותר של החוזה'
    case 'invalid':
      return 'הקובץ לא תואם לחוזה'
  }
}

export function problemDetail(problem: ResultProblem): string {
  switch (problem.kind) {
    case 'notJson':
      return 'אולי הקובץ נקטע, או שהוא לא נוצר על ידי המנוע.'
    case 'notAResult':
      return 'קובץ תוצאה נוצר עם schedule_search --json, ויש בו השדה formatVersion.'
    case 'unsupportedVersion':
      return `גרסת הקובץ היא ${String(problem.version)}, והאפליקציה מכירה רק את גרסה ${SUPPORTED_FORMAT_VERSION}. צריך לעדכן את האפליקציה.`
    case 'invalid':
      return 'אלה המקומות בקובץ שלא מתאימים לחוזה:'
  }
}
