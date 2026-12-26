import { SignInRequired } from './acp-model';

const SIGNED_OUT = /not signed in|log ?in|\bauth(entication|orization)?\b|\b401\b/i;

/** An agent's error in plain words. The error itself is in the log. */
export function explain(agent: string, error: Error | null): { text: string; signIn: boolean } {
  const said = error?.message ?? '';
  if (error instanceof SignInRequired || SIGNED_OUT.test(said))
    return { text: `${agent} is not signed in.`, signIn: true };
  const text = /is not installed/.test(said)
    ? said
    : /timed out/i.test(said)
      ? `${agent} took too long to answer.`
      : /\b(limit|quota|429)\b/i.test(said)
        ? `${agent} says that a usage limit is reached.`
        : `${agent} could not answer.`;
  return { text, signIn: false };
}
