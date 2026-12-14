// Sending email (step 6.8). Any SMTP server, such as Gmail's (the user's
// choice), through nodemailer, the common library for it. Without one set up,
// an email is written in the server's log, so the whole way can be tried on
// one computer; the tests keep what was sent in memory.
import nodemailer from 'nodemailer'

export interface Email {
  to: string
  subject: string
  text: string
}

export interface Mailer {
  send(email: Email): Promise<void>
}

/** SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM; or null when SMTP_HOST is not set */
export function smtpMailerFromEnv(env: NodeJS.ProcessEnv = process.env): Mailer | null {
  if (!env.SMTP_HOST) return null
  const port = Number(env.SMTP_PORT ?? 587)
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port,
    // 465 is TLS from the first byte; 587 starts plain and must turn to TLS (STARTTLS)
    secure: port === 465,
    requireTLS: port !== 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  })
  const from = env.MAIL_FROM ?? env.SMTP_USER
  return {
    async send({ to, subject, text }) {
      await transport.sendMail({ from, to, subject, text })
    },
  }
}

/** The email in the log instead of sending it: for development, with no SMTP server */
export function logMailer(log: (message: string) => void): Mailer {
  return {
    async send({ to, subject, text }) {
      log(`email (not sent, SMTP_HOST is not set) to ${to}: ${subject}\n${text}`)
    },
  }
}

/** For the tests: what was sent, to read */
export function memoryMailer(): Mailer & { sent: Email[] } {
  const sent: Email[] = []
  return {
    sent,
    async send(email) {
      sent.push(email)
    },
  }
}
