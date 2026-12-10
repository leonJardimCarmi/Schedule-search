// The code an employee gets (6.6), as the manager gives it to them
import type { EmployeeCode } from '@schedule-search/shared'

/** "482917" as "482-917": easier to read out and type */
export const codeText = (code: string) => `${code.slice(0, 3)}-${code.slice(3)}`

/** What to send the employee: everything they need for the first sign-in */
export function codeMessage(businessCode: string, username: string, { code, expiresAt }: EmployeeCode): string {
  const until = new Date(expiresAt).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })
  return [
    `כניסה לסידור המשמרות: ${window.location.origin}/activate`,
    `קוד העסק: ${businessCode}`,
    `שם משתמש: ${username}`,
    `קוד: ${codeText(code)} (בתוקף עד ${until})`,
  ].join('\n')
}
