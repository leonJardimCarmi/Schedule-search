// The business code an employee typed last, so their phone remembers it
// (A22): they type only a username and a password after the first time. Not
// under "schedule-search:", which is cleared as old work (6.4c), and not a
// secret: the code is the business's, the same for all its employees.
const KEY = 'schedule-search-login:business-code'

export function rememberedBusinessCode(): string {
  try {
    return window.localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function rememberBusinessCode(code: string): void {
  try {
    window.localStorage.setItem(KEY, code.trim().toLowerCase())
  } catch {
    // Not remembered: typed again next time
  }
}
