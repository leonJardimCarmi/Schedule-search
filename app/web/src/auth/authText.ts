// The words of signing up and in (A4: the server gives codes, the site its own text)
import type { PasswordProblem, RegisterRequest } from '@schedule-search/shared'

export const MIN_PASSWORD_LENGTH = 8

/** Why a new password was refused. An employee signs in with a username, not an email. */
export function passwordProblemText(
  problem: PasswordProblem | undefined,
  signsInWith: 'email' | 'username' = 'email',
): string {
  switch (problem) {
    case 'tooShort':
      return `הסיסמה צריכה להיות באורך ${MIN_PASSWORD_LENGTH} תווים לפחות`
    case 'tooLong':
      return 'הסיסמה ארוכה מדי (עד 128 תווים)'
    case 'common':
      return 'זו סיסמה נפוצה מדי, שקל לנחש. בחר סיסמה אחרת'
    case 'likeEmail':
      return signsInWith === 'email' ? 'הסיסמה לא יכולה להיות המייל' : 'הסיסמה לא יכולה להיות שם המשתמש'
    case undefined:
      return 'הסיסמה לא מתאימה'
  }
}

/** What each field of signing up should be, when the server says it is not */
export const FIELD_TEXT: Record<keyof RegisterRequest, string> = {
  businessName: 'צריך שם לעסק',
  businessCode: 'אותיות באנגלית קטנות, ספרות ומקף, 3 עד 32 תווים',
  displayName: 'צריך שם',
  email: 'זו לא כתובת מייל',
  password: 'הסיסמה לא מתאימה',
}

/** "בעוד 14 דקות", "בעוד דקה" */
export function waitText(seconds: number | undefined): string {
  const minutes = Math.max(1, Math.ceil((seconds ?? 60) / 60))
  return minutes === 1 ? 'בעוד דקה' : `בעוד ${minutes} דקות`
}
