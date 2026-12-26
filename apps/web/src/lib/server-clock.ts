/**
 * The server's clock as far as this browser can tell. Every deadline shown (a question's, a round's,
 * a pad's) was set by the server, and a device's own clock can be minutes off.
 */
let offsetMs = 0;

/** `now` was stamped by the server while a request was under way between `sentAt` and `gotAt`. */
export function noteServerTime(now: string | undefined, sentAt: number, gotAt: number): void {
  const at = now === undefined ? Number.NaN : Date.parse(now);
  if (Number.isFinite(at)) offsetMs = at - (sentAt + gotAt) / 2;
}

export const serverNow = () => Date.now() + offsetMs;
