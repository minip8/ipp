/**
 * Mail, sent over HTTPS in the format of Resend's API (`{from, to, subject, text}` and a bearer
 * token). An error here never carries the address, the text or the link in it.
 */
import type { Config } from './config';

type Mail = NonNullable<Config['mail']>;

const TIMEOUT_MS = 10_000;

export async function sendPasswordReset(
  mail: Mail,
  webOrigin: string,
  to: string,
  token: string,
): Promise<void> {
  // The account's name is left out: whoever signed up with this address chose it.
  const text = [
    'Someone asked to reset the password of the interview++ account with this email address.',
    '',
    'To choose a new password, open this link within an hour:',
    `${webOrigin}/reset-password?token=${encodeURIComponent(token)}`,
    '',
    'If it was not you, ignore this email. Your password stays as it is.',
  ].join('\n');
  const res = await fetch(mail.apiUrl, {
    method: 'POST',
    headers: { authorization: `Bearer ${mail.apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: mail.from,
      to: [to],
      subject: 'Reset your interview++ password',
      text,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  await res.body?.cancel();
  if (!res.ok) throw new Error(`the mail service answered ${res.status}`);
}
