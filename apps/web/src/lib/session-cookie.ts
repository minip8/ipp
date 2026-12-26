import { cookies } from 'next/headers';

/** Whether the request came with a session, valid or not: only good for what to draw first. */
export const hasSessionCookie = async () =>
  (await cookies()).getAll().some((c) => c.name.endsWith('better-auth.session_token'));
