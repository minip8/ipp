import {
  type Assessment,
  type AssessmentProblem,
  CreateAssessmentRequest,
  type PadDetail,
} from '@ipp/contracts';
import { makePadDetail, PROBLEMS, uuid } from './fixtures';

interface AssessmentHost {
  pads: Map<string, PadDetail>;
  endPadNow(id: string, at: Date): void;
}

type Stored = { id: string; startedAt: string; durationMin: number; padIds: string[] };

export class MockAssessments {
  private readonly stored: Stored[] = [];

  constructor(private readonly host: AssessmentHost) {}

  private problems(a: Stored): (AssessmentProblem & { spentSec: number })[] {
    const deadline = Date.parse(a.startedAt) + a.durationMin * 60_000;
    return a.padIds.flatMap((padId, i) => {
      const d = this.host.pads.get(padId);
      if (!d?.problem) return [];
      const at = d.runs.find((r) => r.mode === 'submit' && r.verdict === 'accepted')?.createdAt;
      return {
        padId,
        slug: d.problem.slug,
        title: d.problem.title,
        difficulty: d.problem.difficulty,
        status: d.pad.status,
        outcome: at
          ? Date.parse(at) <= deadline
            ? ('solved' as const)
            : ('late' as const)
          : d.runs.length > 0
            ? ('attempted' as const)
            : ('untouched' as const),
        spentSec: d.runs.length > 0 ? 754 + i * 300 : 0,
      };
    });
  }

  private view(a: Stored): Assessment {
    const problems = this.problems(a);
    return {
      id: a.id,
      status: problems.some((p) => p.status === 'active') ? 'active' : 'ended',
      startedAt: a.startedAt,
      deadline: new Date(Date.parse(a.startedAt) + a.durationMin * 60_000).toISOString(),
      durationMin: a.durationMin,
      problems,
    };
  }

  start(padIds: string[], startedAt: Date, durationMin: number): Assessment {
    const a: Stored = { id: uuid(), startedAt: startedAt.toISOString(), durationMin, padIds };
    this.stored.unshift(a);
    return this.view(a);
  }

  create(body: unknown): Assessment {
    const req = CreateAssessmentRequest.parse(body);
    const startedAt = new Date();
    const drawn: string[] = [];
    const padIds = req.difficulties.map((d) => {
      const p = PROBLEMS.find((x) => x.difficulty === d && !drawn.includes(x.slug));
      if (!p) throw new Error(`no ${d} problem left`);
      drawn.push(p.slug);
      const id = uuid();
      const detail = makePadDetail({
        pad: {
          id,
          problemSlug: p.slug,
          title: p.title,
          language: req.language,
          durationMin: req.durationMin,
          startedAt: startedAt.toISOString(),
          interviewer: { enabled: false, style: 'neutral', proactivity: 'normal', voice: false },
        },
        messages: [],
      });
      if (detail.problem) detail.problem = { ...detail.problem, ...p };
      this.host.pads.set(id, detail);
      return id;
    });
    return this.start(padIds, startedAt, req.durationMin);
  }

  padAssessment(padId: string): PadDetail['assessment'] {
    const a = this.stored.find((x) => x.padIds.includes(padId));
    return a ? { id: a.id, problems: this.problems(a) } : null;
  }

  handle(method: string, path: string, body: unknown): unknown {
    if (path === '/api/assessments')
      return method === 'POST' ? this.create(body) : this.stored.map((a) => this.view(a));
    const m = path.match(/^\/api\/assessments\/([^/]+)(\/end)?$/);
    if (!m) return undefined;
    const a = this.stored.find((x) => x.id === m[1]);
    if (!a)
      return new Response(
        JSON.stringify({ error: { code: 'not_found', message: 'Assessment not found' } }),
        { status: 404 },
      );
    if (m[2]) for (const id of a.padIds) this.host.endPadNow(id, new Date());
    return this.view(a);
  }
}
