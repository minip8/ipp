/** Interviews on disk, so that closing the panel or reloading VS Code does not end one. */
import { readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Message, Pad, ReportAssessment, Run } from '@ipp/contracts';
import { z } from 'zod';
import { readJson, writeJson } from './files';
import type { BundledProblem } from './problem';

/** Of interviews, and as many again of problems solved without one. */
const KEEP = 20;
const ID = /^[0-9a-f-]{36}$/;

export const SessionState = z.object({
  v: z.literal(1),
  agent: z.enum(['claude', 'codex', 'none']),
  file: z.string(),
  savedAt: z.number(),
  pad: Pad,
  transcript: z.array(Message),
  runs: z.array(Run),
  notes: z.array(z.string()),
  assessment: ReportAssessment.nullable(),
  /** The solution when the interview ended. */
  endCode: z.string().nullable().default(null),
});
export type SessionState = z.infer<typeof SessionState>;

/** Written by this extension from a validated problem; checked only for being that problem. */
const SavedProblem = z.custom<BundledProblem>(
  (p) => typeof p === 'object' && p !== null && 'slug' in p && 'tests' in p,
);

/** The time away does not count: the interviewer would think it had waited for hours. */
export function withoutGap(s: SessionState, now = Date.now()): SessionState {
  const gap = now - s.savedAt;
  if (gap < 60_000 || s.pad.status === 'ended') return s;
  const later = (iso: string) => new Date(Date.parse(iso) + gap).toISOString();
  return {
    ...s,
    pad: { ...s.pad, startedAt: later(s.pad.startedAt) },
    transcript: s.transcript.map((m) => ({ ...m, createdAt: later(m.createdAt) })),
    runs: s.runs.map((r) => ({
      ...r,
      createdAt: later(r.createdAt),
      finishedAt: r.finishedAt && later(r.finishedAt),
    })),
  };
}

export class SavedSessions {
  constructor(private readonly dir: string) {}

  create(problem: BundledProblem, state: SessionState): void {
    writeJson(join(this.dir, state.pad.id, 'problem.json'), problem);
    this.save(state);
    this.prune();
  }

  save(state: SessionState): void {
    writeJson(join(this.dir, state.pad.id, 'state.json'), { ...state, savedAt: Date.now() });
  }

  load(id: string): { problem: BundledProblem; state: SessionState } | null {
    if (!ID.test(id)) return null;
    const state = this.state(id);
    const problem = readJson(join(this.dir, id, 'problem.json'), SavedProblem);
    return state && problem ? { state, problem } : null;
  }

  /** Newest first. */
  private ids(): string[] {
    let names: string[];
    try {
      names = readdirSync(this.dir).filter((n) => ID.test(n));
    } catch {
      return [];
    }
    const at = (id: string) =>
      statSync(join(this.dir, id, 'state.json'), { throwIfNoEntry: false })?.mtimeMs ?? 0;
    return names
      .map((id) => ({ id, at: at(id) }))
      .sort((a, b) => b.at - a.at)
      .map((x) => x.id);
  }

  private state(id: string): SessionState | null {
    return readJson(join(this.dir, id, 'state.json'), SessionState);
  }

  /** Newest first. */
  all(): SessionState[] {
    return this.ids()
      .map((id) => this.state(id))
      .filter((s) => s !== null);
  }

  unfinished(): SessionState[] {
    return this.all().filter((s) => s.pad.status === 'active');
  }

  moved(from: string, to: string, path: (p: string, from: string, to: string) => string | null) {
    for (const s of this.unfinished()) {
      const file = path(s.file, from, to);
      if (file) this.save({ ...s, file });
    }
  }

  private prune(): void {
    const kept = { solo: 0, interview: 0 };
    for (const id of this.ids())
      if (++kept[this.state(id)?.agent === 'none' ? 'solo' : 'interview'] > KEEP)
        rmSync(join(this.dir, id), { recursive: true, force: true });
  }
}
