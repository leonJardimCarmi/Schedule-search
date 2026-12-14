// The words of the run page (A4: the app chooses its own text; the server
// gives codes).
import type { ProgressEvent, RunFailure, Score } from '@schedule-search/shared'
import type { ApiRequestError } from './api.ts'

/** Why a request to the server did not succeed */
export function apiErrorText(error: ApiRequestError): string {
  switch (error.body?.error) {
    case undefined:
      return 'אין חיבור לשרת. האם הוא רץ? (npm run dev:server)'
    case 'invalidProblem':
      return 'קובץ הבעיה לא תואם לחוזה (problem.schema.json). אלה המקומות:'
    case 'invalidRequest':
      return 'הבקשה לשרת לא תקינה. אולי מגבלת הזמן לא בטווח (עד שעה).'
    case 'invalidSchedule':
      return 'הסידור לא תואם לחוזה (schedule.schema.json). אלה המקומות:'
    case 'tooManyChecks':
      return 'יותר מדי בדיקות בבת אחת. רגע, ונסה שוב.'
    case 'runInProgress':
      return 'חיפוש אחר כבר רץ. אפשר לעצור אותו, או לחכות שייגמר.'
    case 'noEngine':
      return 'לשרת אין מנוע. צריך לבנות את המנוע ב־Visual Studio, או להגדיר ENGINE_PATH.'
    case 'engineDidNotStart':
      return 'המנוע נמצא, אבל לא הצליח לעלות. הפרטים ב־log של השרת.'
    case 'engineFailed':
      return failureText(error.body.failure)
    case 'noRun':
      return 'עוד לא התחיל חיפוש.'
    case 'notRunning':
      return 'החיפוש כבר הסתיים.'
    case 'stillRunning':
      return 'החיפוש עוד רץ.'
    case 'notSignedIn':
      return 'החיבור לחשבון הסתיים. צריך להיכנס שוב.'
    case 'wrongSignIn':
      return 'המייל או הסיסמה שגויים.'
    case 'notAllowed':
      return 'אין לך הרשאה לפעולה הזו.'
    case 'badOrigin':
      return 'הבקשה לא הגיעה מהאתר עצמו, ולכן נדחתה.'
    case 'invalidField':
    case 'weakPassword':
    case 'emailTaken':
    case 'businessCodeTaken':
      return 'אחד השדות לא מתאים.'
    case 'tooManyAttempts':
      return 'יותר מדי ניסיונות. רגע, ונסה שוב.'
    case 'invalidDocument':
      return 'השרת לא שמר את השינוי, כי הוא לא תקין.'
    case 'noDocument':
      return 'עוד לא נשמר כלום.'
    case 'noRound':
      return 'אין סבב פתוח של הגשת זמינות.'
    case 'roundOpen':
      return 'כבר יש סבב פתוח. צריך לסגור אותו קודם.'
    case 'roundClosed':
      return 'ההגשה נסגרה: המנהל סגר אותה, או שעבר התאריך האחרון.'
    case 'noReset':
      return 'הקישור לא תקף: כבר השתמשו בו, עברה שעה, או שנשלח קישור חדש יותר.'
    case 'noInvite':
      return 'ההזמנה לא תקפה: כבר השתמשו בה, עברו 7 ימים, או שהיא בוטלה.'
    case 'notMember':
      return 'האדם הזה כבר לא בעסק.'
    case 'usernameTaken':
      return 'כבר יש בעסק חשבון עם שם המשתמש הזה.'
    case 'employeeHasAccount':
      return 'לעובד הזה כבר יש כניסה.'
    case 'alreadyMember':
      return 'מי שיש לו את המייל הזה כבר בעסק.'
    case 'versionConflict':
      return 'מישהו אחר שמר שינוי בינתיים.'
    case 'notFound':
    case 'serverError':
      return 'משהו השתבש בשרת. הפרטים ב־log שלו.'
  }
}

function failureText(failure: RunFailure | undefined): string {
  switch (failure?.reason) {
    case 'noOutput':
      return 'המנוע הסתיים בלי תוצאה.'
    case 'notJson':
      return 'המנוע כתב משהו שהוא לא JSON.'
    case 'invalidResult':
      return 'המנוע כתב תוצאה שלא תואמת לחוזה.'
    case 'timeout':
      return 'הבדיקה לא הסתיימה בזמן, והופסקה.'
    case undefined:
      return 'המנוע הסתיים בלי תוצאה.'
  }
}

/** "1,234,567" */
export function formatNodes(nodes: number): string {
  return nodes.toLocaleString('en-US')
}

/** Milliseconds as seconds: 2501.5 -> "2.5" */
export function formatSeconds(ms: number): string {
  return (ms / 1000).toFixed(1)
}

/** The best score so far: from the last new best schedule, or the last tick */
export function bestSoFar(events: ProgressEvent[]): Score | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]
    if (event.event === 'improved' && event.place === 0) return event.score
    if (event.event === 'tick' && event.best) return event.best
  }
  return null
}

/** How the search ended, from its "done" event */
export function doneText(done: Extract<ProgressEvent, { event: 'done' }>): string {
  if (done.complete) return 'נבדקו כל האפשרויות: אין סידור טוב יותר'
  switch (done.stopped) {
    case 'time':
      return 'נעצר במגבלת הזמן: ייתכן שיש סידור טוב יותר'
    case 'request':
      return 'נעצר לבקשתך: ייתכן שיש סידור טוב יותר'
    case 'nodes':
      return 'נעצר במגבלת הצמתים: ייתכן שיש סידור טוב יותר'
    case undefined:
      return 'החיפוש הסתיים'
  }
}
