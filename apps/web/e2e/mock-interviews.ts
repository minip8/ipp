import {
  AdvanceInterviewRequest,
  type AiKeyStatus,
  CreateInterviewRequest,
  filterHistory,
  historyPage,
  historyRows,
  INTERVIEW_TEMPLATES_MAX,
  type Interview,
  InterviewHistoryQuery,
  type InterviewSettings,
  type InterviewStage,
  type InterviewStageView,
  type InterviewTemplate,
  type PadDetail,
  type PadInterview,
  type PadSummary,
  QUANT_REPORT_DIMENSIONS,
  type QuantPick,
  quantQuestionCount,
  quantSubject,
  REPORT_DIMENSIONS,
  type Recommendation,
  type Report,
  SaveInterviewTemplateRequest,
  scoredPads,
  solvedCount,
  stageStatuses,
  type Track,
  UpdateInterviewTemplateRequest,
} from '@ipp/contracts';
import { makePadDetail, PROBLEMS, QUIZ_TOPICS, uuid } from './fixtures';
import { type BankQuestion, gamePick, ROUND_BANK } from './fixtures-quant-round';
import type { MockQuantRounds } from './mock-quant-round';
import { QUANT_ASSESSMENT } from './mock-quant-round';

export interface InterviewHost {
  pads: Map<string, PadDetail>;
  summaries: PadSummary[];
  padList(): PadSummary[];
  aiKey: AiKeyStatus;
  me: { id: string; guest?: boolean };
  quant: MockQuantRounds;
  removePad(id: string): unknown;
  endPadNow(id: string, at: Date): void;
}

type Stored = {
  id: string;
  title: string;
  track: Track;
  preset: string | null;
  ended: boolean;
  current: number;
  stages: InterviewStage[];
  padIds: (string | null)[];
  interviewer: InterviewSettings;
  startedAt: string;
  endedAt: string | null;
};

type ReportState = 'pending' | 'ready' | 'failed';

function response(status: number, code: string, message: string) {
  return new Response(JSON.stringify({ error: { code, message } }), { status });
}

const topicTitle = (slug: string) => QUIZ_TOPICS.find((t) => t.slug === slug)?.title ?? slug;

function stagePicks(topics: readonly string[], count: number): BankQuestion[] | null {
  const byTopic = topics.map((t) => Object.values(ROUND_BANK).filter((q) => q.topic === t));
  const picks: BankQuestion[] = [];
  for (let round = 0; picks.length < count; round++) {
    const before = picks.length;
    for (const list of byTopic) {
      const q = list[round];
      if (q && picks.length < count) picks.push(q);
    }
    if (picks.length === before) return null;
  }
  return picks;
}

export class MockInterviews {
  list: Stored[] = [];
  reports = new Map<string, ReportState>();
  recommendations = new Map<string, Recommendation>();
  /** A pad's five scores, in the order of its format's dimensions. */
  scores = new Map<string, number[]>();
  unavailable = new Set<number>();
  templates: InterviewTemplate[] = [];

  constructor(private host: InterviewHost) {}

  private padStatus(s: Stored, index: number): 'active' | 'ended' | undefined {
    const id = s.padIds[index];
    return id ? this.host.pads.get(id)?.pad.status : undefined;
  }

  private result(padId: string, format: 'coding' | 'quant'): InterviewStageView['result'] {
    const report = this.reports.get(padId) ?? 'ready';
    const fallback: Recommendation = format === 'coding' ? 'hire' : QUANT_ASSESSMENT.recommendation;
    return {
      report,
      recommendation: report === 'ready' ? (this.recommendations.get(padId) ?? fallback) : null,
    };
  }

  view(s: Stored): Interview {
    const statuses = stageStatuses({
      count: s.stages.length,
      current: s.current,
      ended: s.ended,
      pad: (i) => this.padStatus(s, i),
    });
    return {
      id: s.id,
      title: s.title,
      track: s.track,
      preset: s.preset,
      status: s.ended ? 'ended' : 'active',
      current: s.current,
      interviewer: s.interviewer,
      startedAt: s.startedAt,
      endedAt: s.endedAt,
      stages: s.stages.map((stage, index) => {
        const id = s.padIds[index];
        const d = id ? this.host.pads.get(id) : undefined;
        const status = statuses[index] ?? 'upcoming';
        return {
          index,
          stage,
          status,
          pad: d
            ? {
                id: d.pad.id,
                title: d.pad.title,
                problemTitle: d.problem?.title ?? null,
                problemSlug: d.problem?.slug ?? null,
                startedAt: d.pad.startedAt,
                endedAt: d.pad.endedAt,
              }
            : null,
          result: d && status === 'done' ? this.result(d.pad.id, d.pad.format) : null,
        };
      }),
    };
  }

  private find(id: string) {
    return this.list.find((s) => s.id === id);
  }

  private ofPad(padId: string): { s: Stored; index: number } | null {
    for (const s of this.list) {
      const index = s.padIds.indexOf(padId);
      if (index >= 0) return { s, index };
    }
    return null;
  }

  padInterview(padId: string): PadInterview | null {
    const at = this.ofPad(padId);
    if (!at) return null;
    const { s, index } = at;
    return {
      id: s.id,
      title: s.title,
      index,
      total: s.stages.length,
      next: s.stages[Math.max(index + 1, s.current)] ?? null,
      active: !s.ended,
    };
  }

  isStagePad = (padId: string) => this.ofPad(padId) !== null;

  padEnded(padId: string, at: Date) {
    const found = this.ofPad(padId);
    if (!found || found.s.ended) return;
    if (found.index === found.s.stages.length - 1) {
      found.s.ended = true;
      found.s.endedAt = at.toISOString();
    }
  }

  adjustReport(padId: string, report: Report): Report {
    const state = this.reports.get(padId);
    if (state === 'pending')
      return { ...report, status: 'pending', generatedAt: null, assessment: null };
    if (state === 'failed') return { ...report, status: 'failed', assessment: null };
    const r = this.recommendations.get(padId);
    if (r && report.assessment)
      return { ...report, assessment: { ...report.assessment, recommendation: r } };
    return report;
  }

  setReport(index: number, state: ReportState, interviewId?: string) {
    const s = interviewId ? this.find(interviewId) : this.list[0];
    const id = s?.padIds[index];
    if (!id) throw new Error(`stage ${index} has no pad`);
    this.reports.set(id, state);
  }

  private refusal(stage: InterviewStage, index: number): Response | null {
    if (
      stage.kind === 'coding' &&
      stage.problemSlug &&
      !PROBLEMS.some((p) => p.slug === stage.problemSlug)
    )
      return response(404, 'not_found', `Stage ${index + 1}: that problem does not exist.`);
    if (
      this.unavailable.has(index) ||
      (stage.kind === 'questions' &&
        !stagePicks(stage.topics, quantQuestionCount(stage.durationMin)))
    ) {
      const topics =
        stage.kind === 'questions' ? stage.topics.map(topicTitle).join(', ') : 'the game';
      return response(
        409,
        'quant_unavailable',
        `Stage ${index + 1} cannot start: there are not enough questions on ${topics} yet. Choose more topics or a shorter stage.`,
      );
    }
    return null;
  }

  private startStage(s: Stored, index: number, startedAt: Date): string {
    const stage = s.stages[index];
    if (!stage) throw new Error(`no stage ${index}`);
    const id = uuid();
    const interviewer = { ...s.interviewer, enabled: true };
    if (stage.kind === 'coding') {
      const problem =
        PROBLEMS.find((p) => p.slug === stage.problemSlug) ??
        PROBLEMS.find(
          (p) =>
            (!stage.difficulty || p.difficulty === stage.difficulty) &&
            (!stage.category || p.category === stage.category) &&
            p.languages.includes(stage.language),
        ) ??
        PROBLEMS[0];
      const detail = makePadDetail({
        pad: {
          id,
          problemSlug: problem?.slug ?? 'two-sum',
          title: problem?.title ?? 'Two Sum',
          language: stage.language,
          durationMin: stage.durationMin,
          interviewer,
          startedAt: startedAt.toISOString(),
          interviewId: s.id,
        },
        messages: [],
      });
      this.host.pads.set(id, detail);
      this.host.summaries.unshift({
        id,
        title: detail.pad.title,
        kind: 'practice',
        format: 'coding',
        problemSlug: detail.pad.problemSlug,
        language: stage.language,
        status: 'active',
        startedAt: detail.pad.startedAt,
        endedAt: null,
        interviewId: s.id,
        problemTitle: problem?.title ?? null,
        difficulty: problem?.difficulty ?? null,
        accepted: false,
        role: 'owner',
        solo: false,
        quantPath: null,
        durationMin: stage.durationMin,
      });
    } else {
      const questions = stage.kind === 'questions';
      const picks: QuantPick[] = questions
        ? (stagePicks(stage.topics, quantQuestionCount(stage.durationMin)) ?? [])
        : [gamePick()];
      const homes = questions
        ? stage.topics.map((t) => QUIZ_TOPICS.find((x) => x.slug === t)?.track ?? 'quant')
        : ['quant' as const];
      this.host.quant.createStage({
        id,
        title: questions ? stage.topics.map(topicTitle).join(', ') : 'Market-making game',
        durationMin: stage.durationMin,
        startedAt: startedAt.toISOString(),
        interviewer,
        picks,
        subject: quantSubject(homes),
        interviewId: s.id,
      });
    }
    s.padIds[index] = id;
    s.current = index;
    return id;
  }

  private start(o: {
    track: Track;
    preset: string | null;
    title: string;
    stages: InterviewStage[];
    interviewer: InterviewSettings;
    startedAt: Date;
  }): Stored {
    const s: Stored = {
      id: uuid(),
      title: o.title,
      track: o.track,
      preset: o.preset,
      ended: false,
      current: 0,
      stages: o.stages,
      padIds: o.stages.map(() => null),
      interviewer: o.interviewer,
      startedAt: o.startedAt.toISOString(),
      endedAt: null,
    };
    this.list.unshift(s);
    this.startStage(s, 0, o.startedAt);
    return s;
  }

  seed(o: {
    track: Track;
    stages: InterviewStage[];
    started: number;
    startedAt: string;
    title?: string;
    preset?: string | null;
    ended?: boolean;
    activeLast?: boolean;
    accepted?: number[];
  }): Interview {
    const t0 = Date.parse(o.startedAt);
    const at = (min: number) => new Date(t0 + min * 60_000);
    const s = this.start({
      track: o.track,
      preset: o.preset ?? null,
      title: o.title ?? 'Custom interview',
      stages: o.stages,
      interviewer: { style: 'neutral', proactivity: 'normal', voice: false },
      startedAt: at(0),
    });
    for (let i = 0; i < o.started; i++) {
      if (i > 0) this.startStage(s, i, at(i * 20));
      const id = s.padIds[i] as string;
      const last = i === o.started - 1;
      if (!(last && o.activeLast)) this.host.endPadNow(id, at(i * 20 + 15));
      if (o.accepted?.includes(i)) {
        const summary = this.host.summaries.find((p) => p.id === id);
        if (summary) summary.accepted = true;
      }
    }
    if (o.ended) {
      s.ended = true;
      s.endedAt = at((o.started - 1) * 20 + 15).toISOString();
    }
    return this.view(s);
  }

  addTemplate(o: { name: string; track: Track; stages: InterviewStage[]; at?: string }) {
    const at = o.at ?? new Date(Date.now() - 86_400_000).toISOString();
    const t: InterviewTemplate = {
      id: uuid(),
      name: o.name,
      track: o.track,
      stages: o.stages,
      createdAt: at,
      updatedAt: at,
    };
    this.templates.push(t);
    return t;
  }

  private nameTaken(name: string, track: Track, except?: string) {
    const key = name.trim().toLowerCase();
    return this.templates.some(
      (t) => t.id !== except && t.track === track && t.name.trim().toLowerCase() === key,
    );
  }

  private handleTemplates(
    method: string,
    path: string,
    body: unknown,
  ): Response | object | undefined {
    if (this.host.me.guest)
      return response(403, 'account_required', 'Sign in with an account to do this');
    const taken = () =>
      response(409, 'template_name_taken', 'You already have a saved interview of that name');
    if (path === '/api/interview-templates' && method === 'GET')
      return [...this.templates].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
      );
    if (path === '/api/interview-templates' && method === 'POST') {
      const parsed = SaveInterviewTemplateRequest.safeParse(body);
      if (!parsed.success)
        return response(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid');
      const req = parsed.data;
      if (this.templates.length >= INTERVIEW_TEMPLATES_MAX)
        return response(409, 'template_limit', 'You have saved as many interviews as you can');
      if (this.nameTaken(req.name, req.track)) return taken();
      const t = this.addTemplate({ ...req, at: new Date().toISOString() });
      return new Response(JSON.stringify(t), { status: 201 });
    }
    const m = path.match(/^\/api\/interview-templates\/([^/]+)$/);
    if (!m) return undefined;
    const t = this.templates.find((x) => x.id === m[1]);
    if (!t) return response(404, 'not_found', 'Saved interview not found');
    if (method === 'PUT') {
      const parsed = UpdateInterviewTemplateRequest.safeParse(body);
      if (!parsed.success)
        return response(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid');
      const { name, stages } = parsed.data;
      if (name !== undefined && this.nameTaken(name, t.track, t.id)) return taken();
      if (name !== undefined) t.name = name;
      if (stages !== undefined) t.stages = stages;
      t.updatedAt = new Date().toISOString();
      return t;
    }
    if (method === 'DELETE') {
      this.templates = this.templates.filter((x) => x !== t);
      return { templateId: t.id };
    }
    return undefined;
  }

  private rows(track: Track) {
    const pads = this.host.padList();
    const ended = new Map(pads.map((p) => [p.id, p]));
    return {
      pads,
      ...historyRows(
        track,
        this.list.map((s) => this.view(s)),
        pads,
        (id) => {
          const p = ended.get(id);
          return p?.status === 'ended' ? this.result(id, p.format) : null;
        },
      ),
    };
  }

  private handleLists(path: string, q: URLSearchParams): Response | object | undefined {
    const parsed = InterviewHistoryQuery.safeParse(Object.fromEntries(q));
    if (!parsed.success) return response(400, 'bad_request', 'Invalid query');
    const { track, cursor, ...filters } = parsed.data;
    const { active, ended, pads } = this.rows(track);
    if (path === '/api/interviews/overview')
      return { active, finished: ended.length, solved: solvedCount(ended, pads) };
    const matching = filterHistory(ended, filters);
    return {
      ...historyPage(matching, cursor),
      total: matching.length,
      scores: cursor
        ? null
        : scoredPads(ended).map((x) => ({
            ...x,
            scores: (this.scores.get(x.padId) ?? [3, 3, 2, 3, 3]).map((score, i) => ({
              dimension: (x.format === 'coding' ? REPORT_DIMENSIONS : QUANT_REPORT_DIMENSIONS)[i],
              score,
            })),
          })),
    };
  }

  handle(
    method: string,
    path: string,
    q: URLSearchParams,
    body: unknown,
  ): Response | object | undefined {
    if (path === '/api/interview-templates' || path.startsWith('/api/interview-templates/'))
      return this.handleTemplates(method, path, body);
    if (!path.startsWith('/api/interviews')) return undefined;
    if (this.host.me.guest)
      return response(403, 'account_required', 'Sign in with an account to do this');
    if (path === '/api/interviews/overview' || path === '/api/interviews/history')
      return this.handleLists(path, q);
    if (path === '/api/interviews' && method === 'GET') return this.list.map((s) => this.view(s));
    if (path === '/api/interviews' && method === 'POST') {
      const parsed = CreateInterviewRequest.safeParse(body);
      if (!parsed.success)
        return response(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid');
      const req = parsed.data;
      if (this.host.aiKey.state !== 'active')
        return response(
          409,
          'ai_key_missing',
          'Every stage runs on your own AI API key. Add one first.',
        );
      for (const [i, stage] of req.stages.entries())
        if (stage.kind === 'coding' && stage.problemSlug) {
          const refused = this.refusal(stage, i);
          if (refused) return refused;
        }
      const first = req.stages[0] as InterviewStage;
      const refused = this.refusal(first, 0);
      if (refused) return refused;
      const s = this.start({
        track: req.track,
        preset: req.preset,
        title: req.title || 'Custom interview',
        stages: req.stages,
        interviewer: req.interviewer,
        startedAt: new Date(),
      });
      return new Response(JSON.stringify({ interview: this.view(s), padId: s.padIds[0] }), {
        status: 201,
      });
    }
    const m = path.match(/^\/api\/interviews\/([0-9a-f-]{36})(\/next|\/end)?$/);
    if (!m) return undefined;
    const s = this.find(m[1] ?? '');
    if (!s) return response(404, 'not_found', 'Interview not found');
    const rest = m[2] ?? '';
    if (rest === '' && method === 'GET') return this.view(s);
    if (rest === '' && method === 'DELETE') {
      for (const id of s.padIds) if (id) this.host.removePad(id);
      this.list = this.list.filter((x) => x !== s);
      return { interviewId: s.id };
    }
    const activePad = () => {
      const i = s.padIds.findIndex((id, i) => id && this.padStatus(s, i) === 'active');
      return i >= 0 ? (s.padIds[i] ?? null) : null;
    };
    if (rest === '/end' && method === 'POST') {
      if (!s.ended) {
        const now = new Date();
        const id = activePad();
        if (id) this.host.endPadNow(id, now);
        s.ended = true;
        s.endedAt = now.toISOString();
      }
      return this.view(s);
    }
    if (rest === '/next' && method === 'POST') {
      const parsed = AdvanceInterviewRequest.safeParse(body);
      if (!parsed.success)
        return response(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid');
      const { from, to: nextIndex = from + 1 } = parsed.data;
      if (s.ended || from < s.current) return { interview: this.view(s), padId: activePad() };
      if (from > s.current) return response(409, 'wrong_stage', 'That stage has not started yet');
      const next = s.stages[nextIndex];
      if (next && this.host.aiKey.state !== 'active')
        return response(409, 'ai_key_missing', 'Add your AI API key first.');
      const now = new Date();
      const id = s.padIds[from];
      if (id && this.padStatus(s, from) === 'active') this.host.endPadNow(id, now);
      if (!next) {
        s.ended = true;
        s.endedAt = now.toISOString();
        return { interview: this.view(s), padId: null };
      }
      const refused = this.refusal(next, nextIndex);
      if (refused) return refused;
      const padId = this.startStage(s, nextIndex, now);
      return { interview: this.view(s), padId };
    }
    return undefined;
  }
}
