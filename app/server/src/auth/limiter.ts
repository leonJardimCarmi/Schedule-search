// A limit on attempts (A22): after too many wrong passwords for one
// email, or from one address, more attempts wait. Without it, a password of 8
// characters could be guessed by trying many. Kept in memory: a restart
// clears it, which is fine for one server.
export interface Limit {
  /** How many failures are allowed in the window */
  max: number
  windowMs: number
}

export interface AttemptLimiter {
  /** Seconds to wait before trying again, or 0 if an attempt is allowed now */
  waitSeconds(key: string, now: number): number
  /** One more attempt that counts against the limit (a wrong password, or a new business) */
  count(key: string, now: number): void
  /** A success clears the failures, so a person who got it right is not held back */
  clear(key: string): void
}

export function createLimiter({ max, windowMs }: Limit): AttemptLimiter {
  const failures = new Map<string, number[]>()
  const recent = (key: string, now: number) => (failures.get(key) ?? []).filter((at) => at > now - windowMs)

  return {
    waitSeconds(key, now) {
      const times = recent(key, now)
      if (times.length === 0) failures.delete(key)
      else failures.set(key, times)
      if (times.length < max) return 0
      // Allowed again when the oldest failure in the window is out of it
      return Math.ceil((times[times.length - max] + windowMs - now) / 1000)
    },
    count(key, now) {
      failures.set(key, [...recent(key, now), now])
    },
    clear(key) {
      failures.delete(key)
    },
  }
}
