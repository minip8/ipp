import { describe, expect, it } from 'vitest';
import * as P from '../src/policy';

const T0 = 1_000_000_000;
const sec = (s: number) => T0 + s * 1000;

function next(s: P.PolicyState, t: number): P.Moment | null {
  for (;;) {
    const m = P.poll(s, t);
    if (m?.kind !== 'checkpoint') return m;
    P.take(s, m);
  }
}

function state(overrides: Partial<P.PolicyState> = {}): P.PolicyState {
  return {
    ...P.initialPolicyState(),
    startedAt: T0,
    durationMs: 45 * 60_000,
    greeted: true,
    lastActivityAt: T0,
    lastInterviewerMsgAt: T0,
    ...overrides,
  };
}

describe('policy: typing and stalls', () => {
  it('never offers a moment while the candidate types steadily', () => {
    const s = state();
    for (let t = 1; t <= 600; t++) {
      P.observe(s, { type: 'code_changed' }, sec(t));
      if (t % 5 === 0) expect(P.poll(s, sec(t))).toBeNull();
    }
  });

  it('offers a stall after stallMs of idleness, then escalates once, then stops', () => {
    const s = state();
    P.observe(s, { type: 'code_changed' }, sec(10));
    expect(next(s, sec(105))).toBeNull();
    const m = next(s, sec(115));
    expect(m?.kind).toBe('stall');
    P.take(s, m as P.Moment);
    P.markConsidered(s, m as P.Moment, sec(115));
    expect(next(s, sec(200))).toBeNull();
    const m2 = next(s, sec(10 + 250));
    expect(m2?.kind).toBe('stall');
    expect(m2?.data?.level).toBe(2);
    P.take(s, m2 as P.Moment);
    expect(next(s, sec(2000))).toBeNull();
  });
});

describe('policy: gaps and caps', () => {
  it('respects the minimum gap after an interviewer message', () => {
    const s = state({ lastInterviewerMsgAt: sec(0) });
    P.observe(s, { type: 'telemetry', kind: 'paste', chars: 900 }, sec(1));
    expect(next(s, sec(10))).toBeNull();
    expect(next(s, sec(21))?.kind).toBe('paste');
  });

  it('caps consecutive unanswered proactive messages per proactivity', () => {
    for (const [level, cap] of [
      ['low', 1],
      ['normal', 2],
      ['high', 3],
    ] as const) {
      const s = state({ settings: { ...P.DEFAULT_SETTINGS, proactivity: level }, unanswered: cap });
      P.observe(s, { type: 'telemetry', kind: 'paste', chars: 5000 }, sec(100));
      const m = s.pending[0] as P.Moment;
      expect(P.blocked(s, m, sec(400))).toBe('unanswered_cap');
      s.unanswered = cap - 1;
      expect(P.blocked(s, m, sec(400))).toBeNull();
    }
  });
});

describe('policy: clock', () => {
  it('fires half, ten and five minute checks once, then time up', () => {
    const s = state({ durationMs: 30 * 60_000, lastInterviewerMsgAt: null });
    const kinds: string[] = [];
    for (let t = 0; t <= 31 * 60; t += 5) {
      P.observe(
        s,
        { type: 'candidate_message', text: 'x', via: 'text', userId: 'u' },
        sec(t) - 20_000,
      );
      const m = next(s, sec(t));
      if (m) {
        kinds.push(`${m.kind}@${Math.round(t / 60)}`);
        P.take(s, m);
        P.markConsidered(s, m, sec(t));
      }
    }
    expect(kinds).toEqual(['time_check@15', 'time_check@20', 'time_check@25', 'time_up@30']);
  });

  it('after more time was given the new end is announced like the first', () => {
    const s = state({ durationMs: 30 * 60_000, lastInterviewerMsgAt: null });
    const kinds: string[] = [];
    for (let t = 24 * 60; t <= 42 * 60; t += 5) {
      if (t === 31 * 60) P.observe(s, { type: 'clock_changed', durationMin: 40 }, sec(t));
      const m = next(s, sec(t));
      if (m?.kind !== 'time_check' && m?.kind !== 'time_up') continue;
      kinds.push(`${m.kind}@${Math.round(t / 60)}`);
      P.take(s, m);
      P.markConsidered(s, m, sec(t));
    }
    expect(kinds).toEqual(['time_check@25', 'time_up@30', 'time_check@35', 'time_up@40']);
  });
});
