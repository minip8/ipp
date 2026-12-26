import {
  AI_PROVIDERS,
  type AiKeyStatus,
  type AiProvider,
  type AnswerFeedback,
  ChangeProblemRequest,
  ClientEvent,
  type ConnectedEditor,
  CreateAttemptRequest,
  CreatePadRequest,
  CreateRunRequest,
  DeleteAccountRequest,
  DiscussionReplyRequest,
  type DiscussionTurn,
  DRILL_HISTORY_LIMIT,
  type DrillHistory,
  type DrillRun,
  drillScore,
  ExtendPadRequest,
  effectiveModel,
  type HostView,
  type InviteInfo,
  isExtendable,
  isFullMix,
  JoinGuestRequest,
  LANGUAGE_LABELS,
  type Language,
  type LocalRunDay,
  type LocalRunDetail,
  LSP_CLOSE,
  MarkKind,
  type Marks,
  type Message,
  type Pad,
  type PadDetail,
  type PadSummary,
  type ProblemProgress,
  type Progress,
  QuizAttempt,
  type QuizAttemptSummary,
  QuizHistoryPage,
  QuizHistoryQuery,
  type QuizRoadmapTopic,
  QuizSearchQuery,
  type QuizTopicStats,
  RecordDrillRunRequest,
  type RecordDrillRunResponse,
  ReviewRequest,
  RoomClockRequest,
  type Run,
  SendFeedbackRequest,
  ServerEvent,
  SetTrackRequest,
  type SignInMethod,
  SubmitAnswerRequest,
  sourceHash,
  type Track,
  topicInTrack,
  UpdateHostNotesRequest,
  UpdateMarkRequest,
  UpdatePadRequest,
} from '@ipp/contracts';
import type { Page, WebSocketRoute } from '@playwright/test';
import {
  ACTIVE_PAD_ID,
  aiKeyStatus,
  aiModelList,
  DEFAULT_MODELS,
  DISCUSSION_FOLLOW_UP,
  ENDED_PAD_ID,
  GUEST,
  HOST_VIEWS,
  iso,
  makeAttempt,
  makeMessage,
  makePadDetail,
  makePlayback,
  makeReview,
  makeRoomDetail,
  PAD_SUMMARIES,
  PROBLEM_DETAILS,
  PROBLEM_PROGRESS,
  PROBLEMS,
  PROGRESS,
  QUIZ_FEEDBACK,
  QUIZ_HISTORY,
  QUIZ_QUESTIONS,
  QUIZ_TOPICS,
  REPORT_PENDING,
  REPORT_READY,
  REPORT_ROOM,
  RUNS,
  TWO_SUM,
  USER,
  uuid,
} from './fixtures';
import { DRILL_RUNS, drillBests } from './fixtures-drill';
import { publicOf, ROOM_BANK } from './fixtures-quant-room';
import { QUANT_FOLLOW_UP, QUANT_QUESTIONS, QUANT_TOPIC } from './fixtures-quiz-quant';
import { QUIZ_ROADMAP } from './fixtures-quiz-roadmap';
import { MockAiUsage } from './mock-ai-usage';
import { MockAssessments } from './mock-assessments';
import { MockInterviews } from './mock-interviews';
import { MockMinigames } from './mock-minigames';
import { MockQuantRooms } from './mock-quant-room';
import { MockQuantRounds } from './mock-quant-round';
import { MockQuizBank } from './mock-quiz-bank';

type RunScript = (id: string, mode: Run['mode']) => Run;

const withTimeLeft = (a: QuizAttempt): QuizAttempt => ({
  ...a,
  timeLeftMs:
    a.timeLimitSec === null || a.status === 'finished'
      ? null
      : Math.max(0, Date.parse(a.startedAt) + a.timeLimitSec * 1000 - Date.now()),
});

export class MockBackend {
  signedIn = true;
  me: { id: string; name: string; email: string; image?: string | null; guest?: boolean } = USER;
  track: Track | null = 'software';
  trackSaves: Track[] = [];
  hostNotes = new Map<string, string>();
  hostNotesVersion = new Map<string, number>();
  reviews: (string | undefined)[] = [];
  githubAuth = true;
  googleAuth = true;
  passwordReset = true;
  signInMethods: SignInMethod[] = ['password'];
  aiKey: AiKeyStatus = aiKeyStatus('active');
  savedKeys: string[] = [];
  savedProviders: (AiProvider | undefined)[] = [];
  modelsFail = false;
  modelListCalls = 0;
  aiUsage = new MockAiUsage();
  pads = new Map<string, PadDetail>();
  attempts = new Map<string, QuizAttempt>();
  runs = new Map<string, Run>();
  nextRun: RunScript | null = null;
  runDelayMs = 600;
  failures: { match: RegExp; status: number; body: unknown; times: number }[] = [];
  replyText =
    'Good instinct. A hash map from value to index gives you O(n) time. What would you store as the key, and when would you check for the complement?';
  sockets: WebSocketRoute[] = [];
  /** Chat reaches the server and is lost there: no echo, nothing stored. */
  deaf = false;
  /** The events socket cannot be opened. */
  failSockets = false;
  languageServer: ((ws: WebSocketRoute) => void) | null = null;
  received: ClientEvent[] = [];
  requests: { method: string; path: string; body: unknown }[] = [];
  report = REPORT_READY;
  summaries: PadSummary[] = structuredClone(PAD_SUMMARIES);
  deleted: string[] = [];
  quizHistory: QuizAttemptSummary[] = structuredClone(QUIZ_HISTORY);
  quizHistoryPage = 30;
  deletedAttempts: string[] = [];
  cleared = { quiz: 0, drill: 0 };
  localRuns: LocalRunDetail[] = [];
  editors: ConnectedEditor[] = [];
  /** The one code that can be answered; null once it was. */
  editorCode: string | null = null;
  editorDecisions: boolean[] = [];
  problemProgress: ProblemProgress = structuredClone(PROBLEM_PROGRESS);
  progress: Progress = structuredClone(PROGRESS);
  marks: Record<MarkKind, Marks> = {
    problem: { marks: [], notesHidden: [] },
    question: { marks: [], notesHidden: false },
  };
  quizMode: 'practice' | 'exam' = 'practice';
  quizBank = new MockQuizBank();
  quizRoadmap: QuizRoadmapTopic[] = QUIZ_ROADMAP;
  quizTopics: QuizTopicStats[] = QUIZ_TOPICS;
  drillRuns: DrillRun[] = structuredClone(DRILL_RUNS);
  quant: MockQuantRounds;
  quantRooms: MockQuantRooms;
  interviews: MockInterviews;
  assessments: MockAssessments;
  minigames: MockMinigames;
  inQuantInterview(): boolean {
    return [...this.pads.values()].some(
      (d) =>
        d.pad.kind === 'room' &&
        d.pad.format === 'quant' &&
        d.pad.status === 'active' &&
        d.role !== 'owner' &&
        d.members.some((m) => m.userId === this.me.id),
    );
  }

  constructor() {
    this.pads.set(ACTIVE_PAD_ID, makePadDetail());
    this.pads.set(
      ENDED_PAD_ID,
      makePadDetail({
        pad: {
          id: ENDED_PAD_ID,
          problemSlug: 'lru-cache',
          title: 'LRU Cache',
          language: 'python',
          status: 'ended',
          startedAt: iso(-86400 * 2),
          endedAt: iso(-86400 * 2 + 2520),
        },
      }),
    );
    this.quant = new MockQuantRounds(this);
    this.quantRooms = new MockQuantRooms(this);
    this.interviews = new MockInterviews(this);
    this.assessments = new MockAssessments(this);
    this.minigames = new MockMinigames(this);
  }

  endPadNow(id: string, at: Date) {
    const pad = this.pads.get(id);
    if (!pad) return;
    pad.pad = { ...pad.pad, status: 'ended', endedAt: at.toISOString() };
    this.push({ type: 'pad.updated', pad: pad.pad });
    if (pad.pad.format === 'quant') this.quant.end(id, at);
  }

  useRoomBank() {
    this.quizBank.questions = [];
    this.quizBank.quant = [];
    this.quizBank.extra = ROOM_BANK.map(publicOf);
  }

  fail(match: RegExp, status: number, body: unknown, times = 1) {
    this.failures.push({ match, status, body, times });
  }

  /** What the API would answer about a pad from now on, whether or not anyone hears of it live. */
  store(message: Message) {
    const d = this.pads.get(message.padId);
    if (d && !d.messages.some((m) => m.id === message.id))
      this.pads.set(message.padId, { ...d, messages: [...d.messages, message] });
  }

  push(event: ServerEvent) {
    const e = ServerEvent.parse(event);
    if (e.type === 'message.created') this.store(e.message);
    for (const ws of this.sockets) ws.send(JSON.stringify(e));
  }

  async streamReply(
    text: string,
    opts: { kind?: Message['kind']; intent?: Message['intent']; chunkMs?: number } = {},
  ) {
    const id = uuid();
    this.push({ type: 'interviewer.thinking', active: true });
    await sleep(350);
    const words = text.split(/(?<=\s)/);
    for (let i = 0; i < words.length; i += 3) {
      this.push({ type: 'message.delta', messageId: id, delta: words.slice(i, i + 3).join('') });
      await sleep(opts.chunkMs ?? 60);
    }
    const message = makeMessage({
      id,
      role: 'interviewer',
      kind: opts.kind ?? 'chat',
      intent: opts.intent ?? 'answer',
      text,
    });
    this.push({ type: 'message.created', message });
    this.push({ type: 'interviewer.thinking', active: false });
    return message;
  }

  async install(page: Page) {
    await page.route(/\/api\//, async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname;
      const method = req.method();
      let body: unknown = null;
      try {
        body = req.postDataJSON();
      } catch {
        body = null;
      }
      this.requests.push({ method, path, body });

      const failure = this.failures.find((f) => f.match.test(`${method} ${path}`) && f.times > 0);
      if (failure) {
        failure.times--;
        return route.fulfill({ status: failure.status, json: failure.body });
      }
      const res = await this.handle(method, path, url.searchParams, body);
      if (res === undefined)
        return route.fulfill({
          status: 404,
          json: { error: { code: 'not_found', message: `No mock for ${method} ${path}` } },
        });
      if (res instanceof Response)
        return route.fulfill({ status: res.status, json: await res.json() });
      return route.fulfill({ status: 200, json: res });
    });

    await page.routeWebSocket(/\/ws\/pads\/[0-9a-f-]+\/lsp\?/, (ws) => {
      if (this.languageServer) this.languageServer(ws);
      else void ws.close({ code: LSP_CLOSE.unavailable });
    });

    await page.routeWebSocket(/\/ws\/pads\/[0-9a-f-]+\?/, (ws) => {
      if (this.failSockets) return void ws.close({ code: 1011 });
      this.sockets.push(ws);
      const socketPad = /\/ws\/pads\/([0-9a-f-]{36})/.exec(ws.url())?.[1] ?? '';
      this.quant.connected(ws, socketPad);
      this.quantRooms.connected(ws, socketPad);
      ws.onMessage((raw) => {
        const parsed = ClientEvent.safeParse(JSON.parse(String(raw)));
        if (!parsed.success) {
          ws.send(JSON.stringify({ type: 'error', code: 'bad_event', message: 'invalid event' }));
          return;
        }
        const ev = parsed.data;
        this.received.push(ev);
        if (this.deaf && ev.type === 'chat.send') return;
        if (ev.type === 'ping') ws.send(JSON.stringify({ type: 'pong' }));
        const quantPad = this.pads.get(socketPad)?.pad.format === 'quant';
        const quantRoom = quantPad && this.pads.get(socketPad)?.pad.kind === 'room';
        if (quantRoom && ev.type === 'chat.send') {
          this.quantRooms.chat(this, socketPad, ev.text, ev.via);
          return;
        }
        if (quantPad && ev.type === 'language') {
          ws.send(
            JSON.stringify({
              type: 'error',
              code: 'wrong_format',
              message: 'A quant pad has no code',
            }),
          );
          return;
        }
        if (quantPad && ev.type === 'chat.send') {
          const d = this.pads.get(socketPad);
          this.quant.chat(
            socketPad,
            ev.text,
            ev.via,
            Boolean(d && this.detail(d).interviewerKey === 'active'),
          );
          return;
        }
        if (ev.type === 'chat.send') {
          const padId = /\/ws\/pads\/([0-9a-f-]{36})/.exec(ws.url())?.[1] ?? '';
          const d = this.pads.get(padId);
          if (d?.pad.kind === 'room') {
            this.push({
              type: 'message.created',
              message: makeMessage({
                padId,
                role: d.role === 'owner' ? 'interviewer' : 'candidate',
                userId: this.me.id,
                text: ev.text,
                createdAt: new Date().toISOString(),
              }),
            });
            return;
          }
          this.push({
            type: 'message.created',
            message: makeMessage({
              padId,
              role: 'candidate',
              userId: this.me.id,
              text: ev.text,
              createdAt: new Date().toISOString(),
            }),
          });
          if (d && this.detail(d).interviewerKey === 'active')
            void this.streamReply(this.replyText);
        }
      });
      ws.onClose(() => {
        this.sockets = this.sockets.filter((s) => s !== ws);
      });
    });
  }

  detail(d: PadDetail): PadDetail {
    const now = new Date().toISOString();
    if (d.role !== 'owner') return { ...d, now, interview: null, assessment: null };
    const provider = this.aiKey.state === 'active' ? this.aiKey.provider : null;
    return {
      ...d,
      now,
      runs: [
        ...d.runs,
        ...[...this.runs.values()].filter(
          (r) => r.padId === d.pad.id && !d.runs.some((x) => x.id === r.id),
        ),
      ],
      interview: this.interviews.padInterview(d.pad.id),
      assessment: this.assessments.padAssessment(d.pad.id),
      interviewerKey: this.aiKey.state,
      interviewerAvailable: this.aiKey.state === 'active',
      interviewerModel: provider
        ? effectiveModel(d.pad.interviewer.model, provider, DEFAULT_MODELS[provider])
        : null,
    };
  }

  roomAssessed = false;

  private padByToken(token: string): PadDetail | undefined {
    return [...this.pads.values()].find(
      (p) =>
        p.pad.shareToken === token ||
        p.pad.observerToken === token ||
        this.tokens.get(token) === p.pad.id,
    );
  }

  tokens = new Map<string, string>();

  private joinRoom(pad: PadDetail) {
    if (pad.members.some((x) => x.userId === this.me.id)) return;
    const member = {
      userId: this.me.id,
      name: this.me.name,
      role: 'collaborator' as const,
      guest: this.me.guest === true,
    };
    pad.members = [...pad.members, member];
    this.push({ type: 'member.joined', member });
    if (pad.pad.clockWaiting) {
      pad.pad = { ...pad.pad, clockWaiting: false, startedAt: new Date().toISOString() };
      this.push({ type: 'pad.updated', pad: { ...pad.pad, shareToken: null } });
    }
    if (pad.pad.format === 'quant') this.quantRooms.joined(this, pad.pad.id, member);
  }

  private aiPad(
    pad: Pick<Pad, 'problemSlug' | 'title' | 'language' | 'durationMin' | 'interviewer'>,
  ): Pad {
    const id = uuid();
    const detail = makePadDetail({
      pad: { ...pad, id, startedAt: new Date().toISOString() },
      messages: [],
    });
    this.pads.set(id, detail);
    return detail.pad;
  }

  /** One day per problem: the tests that look at the grouping are the API's. */
  private localRunDays(): LocalRunDay[] {
    return this.localRuns.map((r) => {
      const { mode, language, verdict, passed, total } = r;
      const problem = PROBLEMS.find((p) => p.slug === r.problemSlug);
      return {
        problemSlug: r.problemSlug,
        problemTitle: problem?.title ?? r.problemSlug,
        difficulty: problem?.difficulty ?? null,
        day: r.ranAt.slice(0, 10),
        lastRanAt: r.ranAt,
        best: { mode, language, verdict, passed, total },
      };
    });
  }

  padList(): PadSummary[] {
    return this.summaries.map((s) => {
      const d = this.pads.get(s.id);
      return d && (s.interviewId || d.pad.status === 'ended')
        ? { ...s, status: d.pad.status, endedAt: d.pad.endedAt }
        : s;
    });
  }

  notesOf(id: string) {
    return {
      notes: this.hostNotes.get(id) ?? '',
      notesVersion: this.hostNotesVersion.get(id) ?? 0,
    };
  }

  /** The host's notes, saved from this page or (without a base version) from another device. */
  saveNotes(id: string, body: unknown) {
    const { notes, baseVersion } = UpdateHostNotesRequest.parse(body);
    const version = this.notesOf(id).notesVersion;
    if (baseVersion !== undefined && baseVersion !== version)
      return this.status(409, 'notes_changed', 'Your notes were changed on another device');
    this.hostNotes.set(id, notes);
    this.hostNotesVersion.set(id, version + 1);
    return { notes, version: version + 1 };
  }

  private newLink(pad: PadDetail) {
    pad.pad = { ...pad.pad, shareToken: `room_new${++this.links}` };
    return { pad: pad.pad, members: pad.members };
  }
  private links = 0;

  removePad(id: string): PadSummary['role'] | null {
    const summary = this.summaries.find((p) => p.id === id);
    const detail = this.pads.get(id);
    if (!summary && !detail) return null;
    this.summaries = this.summaries.filter((p) => p.id !== id);
    this.pads.delete(id);
    this.deleted.push(id);
    for (const ws of this.sockets)
      if (ws.url().includes(id)) void ws.close({ code: 4404, reason: 'pad-deleted' });
    return summary?.role ?? detail?.role ?? 'owner';
  }

  setKey(next: AiKeyStatus) {
    this.aiKey = next;
    this.push({ type: 'interviewer.status', key: next.state });
  }

  pauseInterviewer(paused: PadDetail['interviewerPaused']) {
    for (const [id, d] of this.pads) this.pads.set(id, { ...d, interviewerPaused: paused });
    this.push({ type: 'interviewer.status', key: this.aiKey.state, paused });
  }

  private status(status: number, code: string, message: string, retryAfter?: number) {
    return new Response(
      JSON.stringify({ error: { code, message, ...(retryAfter ? { retryAfter } : {}) } }),
      { status },
    );
  }

  private languageRefusal(slug: string, language: Language) {
    const p = PROBLEMS.find((x) => x.slug === slug);
    if (!p || p.languages.includes(language)) return null;
    return this.status(
      400,
      'language_unavailable',
      `${p.title} can only be solved in ${p.languages.map((l) => LANGUAGE_LABELS[l]).join(', ')}, not ${LANGUAGE_LABELS[language]}`,
    );
  }

  private async handle(
    method: string,
    path: string,
    q: URLSearchParams,
    body: unknown,
  ): Promise<unknown> {
    const m = (re: RegExp) => path.match(re);
    if (path === '/api/auth/sign-in/email' && method === 'POST') {
      const b = body as { email: string; password: string };
      if (b.password !== 'correct-horse')
        return new Response(
          JSON.stringify({
            code: 'INVALID_EMAIL_OR_PASSWORD',
            message: 'Invalid email or password',
          }),
          { status: 401 },
        );
      this.signedIn = true;
      return { token: 'tok', user: USER };
    }
    if (path === '/api/auth/sign-up/email' && method === 'POST') {
      this.signedIn = true;
      return { token: 'tok', user: USER };
    }
    if (path === '/api/auth/request-password-reset' && method === 'POST') return { ok: true };
    if (path === '/api/auth/reset-password' && method === 'POST') {
      if ((body as { token: string }).token !== 'good-token')
        return new Response(JSON.stringify({ code: 'INVALID_TOKEN', message: 'Invalid token' }), {
          status: 400,
        });
      this.signedIn = false;
      return { status: true };
    }
    if (path === '/api/auth/sign-out') {
      this.signedIn = false;
      return { success: true };
    }
    if (path === '/api/config')
      return {
        githubAuth: this.githubAuth,
        googleAuth: this.googleAuth,
        passwordReset: this.passwordReset,
        ai: { requiresUserKey: true, model: 'claude-opus-5-5', keyTtlHours: 24 },
      };
    let inv = m(/^\/api\/pads\/invite\/([^/]+)$/);
    if (inv) {
      const pad = this.padByToken(decodeURIComponent(inv[1] ?? ''));
      if (!pad) return this.status(404, 'not_found', 'Invite not found');
      const info: InviteInfo = {
        kind: pad.pad.kind,
        format: pad.pad.format,
        title: pad.pad.title,
        hostName: pad.members.find((x) => x.role === 'owner')?.name ?? 'Someone',
        status: pad.pad.status,
        member:
          this.signedIn && pad.members.some((x) => x.userId === this.me.id)
            ? { padId: pad.pad.id, role: pad.role }
            : null,
      };
      return info;
    }
    if (path === '/api/pads/join-guest' && method === 'POST') {
      const req = JoinGuestRequest.parse(body);
      const pad = this.padByToken(req.shareToken);
      if (pad?.pad.kind !== 'room') return this.status(404, 'not_found', 'Invite not found');
      if (pad.pad.status !== 'active')
        return this.status(409, 'pad_ended', 'This interview has ended');
      if (!this.signedIn) {
        this.signedIn = true;
        this.me = { ...GUEST, name: req.name, image: null, guest: true };
      } else if (this.me.guest) this.me = { ...this.me, name: req.name };
      this.joinRoom(pad);
      return { padId: pad.pad.id };
    }
    inv = null;
    if (!this.signedIn) return this.status(401, 'unauthorized', 'Sign in to continue.');
    if (path === '/api/me')
      return { user: { ...this.me, track: this.me.guest ? null : this.track } };
    if (path === '/api/account') return { methods: this.signInMethods };
    if (path === '/api/account/name' && method === 'PUT') {
      this.me = { ...this.me, name: (body as { name: string }).name };
      return { name: this.me.name };
    }
    if (path === '/api/account/delete' && method === 'POST') {
      const req = DeleteAccountRequest.parse(body);
      if (this.signInMethods.includes('password') && req.password !== 'correct-horse')
        return this.status(403, 'wrong_password', 'That is not your password.');
      this.signedIn = false;
      return { ok: true };
    }
    if (path === '/api/auth/revoke-other-sessions') return { status: true };
    if (path === '/api/auth/change-password') {
      if ((body as { currentPassword: string }).currentPassword !== 'correct-horse')
        return new Response(
          JSON.stringify({ code: 'INVALID_PASSWORD', message: 'Invalid password' }),
          { status: 400 },
        );
      return { token: 'tok', user: USER };
    }
    if (path === '/api/me/track' && method === 'PUT') {
      if (this.me.guest)
        return this.status(403, 'account_required', 'Sign in with an account to do this');
      this.track = SetTrackRequest.parse(body).track;
      this.trackSaves.push(this.track);
      return { track: this.track };
    }
    if (
      this.me.guest &&
      (path === '/api/pads' ||
        path.startsWith('/api/ai-key') ||
        path.startsWith('/api/progress') ||
        path.startsWith('/api/marks') ||
        path.startsWith('/api/quiz') ||
        path.startsWith('/api/drill'))
    )
      return this.status(403, 'account_required', 'Sign in with an account to do this');

    const interviews = this.interviews.handle(method, path, q, body);
    if (interviews !== undefined) return interviews;
    const assessments = this.assessments.handle(method, path, body);
    if (assessments !== undefined) return assessments;
    const minigames = this.minigames.handle(method, path, q, body);
    if (minigames !== undefined) return minigames;

    if (path === '/api/ai-key') {
      if (method === 'GET') return this.aiKey;
      if (method === 'DELETE') {
        this.setKey(aiKeyStatus('missing'));
        return this.aiKey;
      }
      if (method === 'PUT') {
        const b = body as { apiKey?: unknown; provider?: AiProvider };
        const apiKey = String(b?.apiKey ?? '');
        const provider = b?.provider ?? 'anthropic';
        this.savedKeys.push(apiKey);
        this.savedProviders.push(b?.provider);
        if (apiKey.includes('revoked'))
          return this.status(
            422,
            'ai_key_rejected',
            `${AI_PROVIDERS[provider].label} did not accept this key. Check that you copied all of it and that it has not been revoked.`,
          );
        await sleep(250);
        this.setKey(aiKeyStatus('active', { last4: apiKey.slice(-4), provider }));
        return this.aiKey;
      }
    }
    const usage = this.aiUsage.handle(method, path, body, this.aiKey, !!this.me.guest);
    if (path === '/api/ai-limits' && !(usage instanceof Response)) this.pauseInterviewer(null);
    if (usage !== undefined) return usage;
    if (path === '/api/ai-key/models' && method === 'GET') {
      this.modelListCalls++;
      if (this.aiKey.state !== 'active')
        return this.status(409, 'ai_key_missing', 'Add an API key to choose a model.');
      const provider = this.aiKey.provider ?? 'anthropic';
      if (this.modelsFail) {
        const defaultModel = DEFAULT_MODELS[provider];
        return {
          provider,
          defaultModel,
          models: [{ id: defaultModel, label: defaultModel, default: true }],
          source: 'fallback',
        };
      }
      return aiModelList(provider);
    }

    if (path === '/api/problems') {
      const text = (q.get('q') ?? '').toLowerCase();
      return PROBLEMS.filter(
        (p) =>
          (!q.get('difficulty') || p.difficulty === q.get('difficulty')) &&
          (!q.get('category') || p.category === q.get('category')) &&
          (!q.get('tag') || p.tags.includes(q.get('tag') ?? '')) &&
          (!text || p.title.toLowerCase().includes(text)),
      );
    }
    if (path === '/api/progress/problems' && method === 'GET') return this.problemProgress;
    if (path === '/api/progress') return this.progress;
    if (path === '/api/marks') return this.marks[MarkKind.parse(q.get('kind'))];
    let r = m(/^\/api\/marks\/(problem|question)\/([a-z0-9-]+)$/);
    if (r && method === 'PUT') {
      const all = this.marks[MarkKind.parse(r[1])];
      const id = String(r[2]);
      const was = all.marks.find((x) => x.id === id) ?? { id, starred: false, note: '' };
      const mark = { ...was, ...UpdateMarkRequest.parse(body) };
      all.marks = [
        ...all.marks.filter((x) => x.id !== id),
        ...(mark.starred || mark.note ? [mark] : []),
      ];
      return mark;
    }
    r = m(/^\/api\/problems\/([a-z0-9-]+)\/local-runs$/);
    if (r) return this.localRuns.filter((x) => x.problemSlug === r?.[1]);
    if (path === '/api/local-runs/days') return this.localRunDays();
    r = m(/^\/api\/local-runs\/([0-9a-f-]+)\/continue$/);
    if (r && method === 'POST') {
      const run = this.localRuns.find((x) => x.id === r?.[1]);
      if (!run) return this.status(404, 'not_found', 'Run not found');
      return this.aiPad({
        problemSlug: run.problemSlug,
        title: PROBLEMS.find((p) => p.slug === run.problemSlug)?.title ?? run.problemSlug,
        language: run.language,
        durationMin: null,
        interviewer: { enabled: false, style: 'neutral', proactivity: 'normal', voice: false },
      });
    }
    r = m(/^\/api\/local-runs\/([0-9a-f-]+)$/);
    if (r) {
      const run = this.localRuns.find((x) => x.id === r?.[1]);
      if (!run) return this.status(404, 'not_found', 'Run not found');
      if (method === 'GET') return run;
      this.localRuns = this.localRuns.filter((x) => x !== run);
      return this.localRuns.filter((x) => x.problemSlug === run.problemSlug);
    }
    r = m(/^\/api\/editors(?:\/([0-9a-f-]+))?$/);
    if (r) {
      if (method === 'DELETE') this.editors = this.editors.filter((x) => x.id !== r?.[1]);
      return this.editors;
    }
    r = m(/^\/api\/editors\/connect\/([A-Z0-9-]+)$/);
    if (r) {
      if (r[1] !== this.editorCode)
        return this.status(404, 'unknown_code', 'This code has expired or was already used');
      if (method === 'GET') return { userCode: r[1], label: 'Visual Studio Code (WSL)' };
      this.editorCode = null;
      this.editorDecisions.push((body as { approve: boolean }).approve);
      return { ok: true };
    }
    r = m(/^\/api\/problems\/([a-z0-9-]+)$/);
    if (r) {
      const slug = r[1] ?? '';
      const d = PROBLEM_DETAILS[slug];
      if (d) return d;
      const s = PROBLEMS.find((p) => p.slug === slug);
      if (!s) return this.status(404, 'not_found', 'Problem not found.');
      return { ...TWO_SUM, ...s };
    }

    if (path === '/api/pads' && method === 'POST') {
      const parsed = CreatePadRequest.safeParse(body);
      if (!parsed.success)
        return this.status(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid');
      const req = parsed.data;
      if (req.format === 'quant') return this.quantRooms.create(this, req);
      if (req.queue) return this.status(400, 'validation_error', 'Only a quant room has a queue');
      if (req.kind === 'room') {
        const id = uuid();
        const slug = req.blank ? null : (req.problemSlug ?? 'two-sum');
        const detail = makeRoomDetail({
          pad: {
            id,
            problemSlug: slug,
            title: PROBLEMS.find((p) => p.slug === slug)?.title ?? 'Interview room',
            language: req.language ?? 'python',
            durationMin: req.durationMin,
            shareToken: `room_${id.slice(0, 8)}`,
            startedAt: new Date().toISOString(),
            clockWaiting: true,
            ...(req.title ? { title: req.title, titled: true } : {}),
          },
        });
        this.pads.set(id, detail);
        return detail.pad;
      }
      const slug =
        req.problemSlug ??
        PROBLEMS.find(
          (p) =>
            (!req.random?.difficulty || p.difficulty === req.random.difficulty) &&
            (!req.random?.tag || p.tags.includes(req.random.tag)) &&
            p.languages.includes(req.language ?? 'python'),
        )?.slug ??
        'two-sum';
      const refusal = this.languageRefusal(slug, req.language ?? 'python');
      if (refusal) return refusal;
      return this.aiPad({
        problemSlug: slug,
        title: req.title ?? PROBLEMS.find((p) => p.slug === slug)?.title ?? 'Two Sum',
        language: req.language ?? 'python',
        durationMin: req.durationMin,
        interviewer: req.interviewer,
      });
    }
    if (path === '/api/pads/quant' && method === 'POST') return this.quant.create(body);
    if (path === '/api/pads' && method === 'GET') {
      const problem = q.get('problem');
      return this.padList().filter((p) => problem === null || p.problemSlug === problem);
    }
    if (path === '/api/pads/join' && method === 'POST') {
      const token = (body as { shareToken?: string })?.shareToken ?? '';
      const room = this.padByToken(token);
      if (room?.pad.kind === 'room') {
        this.joinRoom(room);
        return { padId: room.pad.id };
      }
      return { padId: ACTIVE_PAD_ID };
    }

    r = m(/^\/api\/pads\/([0-9a-f-]{36})(\/.*)?$/);
    if (r) {
      const id = r[1] ?? '';
      const rest = r[2] ?? '';
      const pad = this.pads.get(id);
      if (rest === '' && method === 'DELETE') {
        if (pad?.role === 'owner' && this.interviews.isStagePad(id))
          return this.status(
            409,
            'in_interview',
            'This pad is a stage of an interview: delete the interview instead.',
          );
        const role = this.removePad(id);
        if (!role)
          return this.status(404, 'not_found', 'This pad does not exist or you are not a member.');
        return { padId: id, removed: role === 'owner' ? 'pad' : 'membership' };
      }
      if (!pad)
        return this.status(404, 'not_found', 'This pad does not exist or you are not a member.');
      if (rest === '' && method === 'GET') return this.detail(pad);
      if (pad.pad.kind === 'room' && pad.pad.format === 'quant') {
        const out = await this.quantRooms.handle(this, pad, rest, method, q, body);
        if (out !== undefined) return out;
      } else if (rest.startsWith('/host/round/')) {
        if (this.me.guest)
          return this.status(403, 'account_required', 'Sign in with an account to do this');
        if (pad.pad.kind !== 'room' || pad.role !== 'owner')
          return this.status(403, 'forbidden', 'Only the host of a room can do this');
        return this.status(409, 'wrong_format', 'Only a quant room has questions to pose');
      }
      const quant = pad.pad.format === 'quant';
      if (rest === '' && method === 'PATCH') {
        const upd = UpdatePadRequest.parse(body);
        if (quant && upd.language)
          return this.status(409, 'wrong_format', 'A quant pad has no language');
        if (quant && upd.interviewer) upd.interviewer = { ...upd.interviewer, enabled: true };
        const refusal =
          upd.language &&
          pad.pad.problemSlug &&
          this.languageRefusal(pad.pad.problemSlug, upd.language);
        if (refusal) return refusal;
        const next: Pad = {
          ...pad.pad,
          ...upd,
          ...(upd.title ? { titled: true } : {}),
          interviewer: { ...pad.pad.interviewer, ...upd.interviewer },
        };
        pad.pad = next;
        this.push({ type: 'pad.updated', pad: next });
        return next;
      }
      if (rest === '/end' && method === 'POST') {
        const at = new Date();
        this.endPadNow(id, at);
        this.interviews.padEnded(id, at);
        return pad.pad;
      }
      if (quant && rest === '/report') {
        const report = this.quant.report(id);
        return report instanceof Response ? report : this.interviews.adjustReport(id, report);
      }
      if (quant && rest === '/playback') return this.quant.playback(id) ?? undefined;
      if (quant && rest === '/runs' && method === 'POST')
        return this.status(409, 'wrong_format', 'A quant pad has no code to run');
      if (rest === '/round/quote' && method === 'POST')
        return quant
          ? this.quant.quote(id, body, this.detail(pad).interviewerKey === 'active')
          : this.status(409, 'wrong_format', 'Only a quant round has markets');
      if (rest === '/clock' && method === 'POST') {
        const { minutes } = ExtendPadRequest.parse(body);
        if (!isExtendable(pad.pad, Boolean(pad.assessment)))
          return this.status(409, 'clock_limit', 'This clock cannot be made any longer here');
        pad.pad = { ...pad.pad, durationMin: (pad.pad.durationMin ?? 0) + minutes };
        this.push({ type: 'pad.updated', pad: { ...pad.pad, shareToken: null } });
        return pad.pad;
      }
      const room = pad.pad.kind === 'room';
      const hostOnly = () => this.status(403, 'forbidden', 'Only the host of a room can do this');
      if (rest.startsWith('/host') || rest === '/review' || rest === '/problem') {
        if (!room || pad.role !== 'owner') return hostOnly();
        if (rest === '/host') {
          const view: HostView = {
            problem: pad.pad.problemSlug ? (HOST_VIEWS[pad.pad.problemSlug] ?? null) : null,
            ...this.notesOf(id),
            used: ['two-sum'],
            round: null,
          };
          return view;
        }
        if (rest === '/host/notes' && method === 'PUT') {
          return this.saveNotes(id, body);
        }
        if (rest === '/host/clock' && method === 'POST') {
          const change = RoomClockRequest.parse(body);
          const { durationMin } = pad.pad;
          pad.pad =
            change.action === 'restart'
              ? { ...pad.pad, startedAt: new Date().toISOString(), clockWaiting: false }
              : { ...pad.pad, durationMin: durationMin && durationMin + change.minutes };
          this.push({ type: 'pad.updated', pad: { ...pad.pad, shareToken: null } });
          return pad.pad;
        }
        if (rest === '/host/feedback' && method === 'PUT') {
          const { text } = SendFeedbackRequest.parse(body);
          pad.feedback = { text, sentAt: new Date().toISOString() };
          this.push({ type: 'pad.feedback', feedback: pad.feedback });
          return pad.feedback;
        }
        if (rest === '/host/invite' && method === 'POST') return this.newLink(pad);
        if (rest === '/host/observers' && method === 'POST') {
          pad.pad = { ...pad.pad, observerToken: pad.pad.observerToken ?? 'room_watch' };
          return { pad: pad.pad, members: pad.members };
        }
        const removed = /^\/host\/members\/(.+)$/.exec(rest)?.[1];
        if (removed && method === 'DELETE') {
          const userId = decodeURIComponent(removed);
          pad.members = pad.members.filter((x) => x.userId !== userId);
          this.push({ type: 'member.left', userId });
          return this.newLink(pad);
        }
        if (rest === '/review' && method === 'POST') {
          const { question } = ReviewRequest.parse(body);
          if (this.aiKey.state !== 'active')
            return this.status(409, 'ai_key_missing', 'Add your AI API key first');
          this.reviews.push(question);
          await sleep(300);
          return makeReview(question);
        }
        if (rest === '/problem' && method === 'POST') {
          const { problemSlug } = ChangeProblemRequest.parse(body);
          const problem = problemSlug ? (PROBLEM_DETAILS[problemSlug] ?? null) : null;
          if (problemSlug && !problem) return this.status(404, 'not_found', 'Problem not found');
          pad.pad = { ...pad.pad, problemSlug };
          pad.problem = problem;
          this.push({ type: 'pad.problem', pad: { ...pad.pad, shareToken: null }, problem });
          return { pad: pad.pad, problem };
        }
      }
      if ((rest === '/report' || rest === '/playback') && room && pad.role !== 'owner')
        return this.status(403, 'forbidden', 'Only the host can open the report');
      if (rest === '/report') {
        if (room && this.report === REPORT_READY && !this.roomAssessed)
          return {
            ...REPORT_ROOM,
            padId: id,
            hostNotes: this.hostNotes.get(id) ?? REPORT_ROOM.hostNotes,
          };
        return this.interviews.adjustReport(id, {
          ...this.report,
          padId: id,
          ...(room ? { hostNotes: this.hostNotes.get(id) ?? '' } : {}),
        });
      }
      if (rest === '/report/assessment' && method === 'POST') {
        if (this.aiKey.state !== 'active')
          return this.status(409, 'ai_key_missing', 'Add your AI API key first');
        this.roomAssessed = true;
        this.report = REPORT_PENDING;
        setTimeout(() => {
          this.report = REPORT_READY;
        }, 1500);
        return { ...this.report, padId: id };
      }
      if (rest === '/playback') return makePlayback();
      if (rest === '/runs' && method === 'POST') {
        const req = CreateRunRequest.parse(body);
        const runId = uuid();
        if (!pad.pad.problemSlug && req.mode !== 'file')
          return this.status(400, 'no_problem', 'This room has no problem, so there are no tests');
        const queued = {
          ...RUNS.queued(req.mode, runId),
          padId: id,
          language: req.language,
          problemSlug: pad.pad.problemSlug,
          ...(req.mode === 'submit' ? { sourceHash: sourceHash(req.source) } : {}),
        };
        this.runs.set(runId, queued);
        const script = this.nextRun ?? defaultScript(req.mode);
        this.nextRun = null;
        setTimeout(() => void this.playRun(runId, req.mode, script, req.language), 50);
        return new Response(JSON.stringify(queued), { status: 201 });
      }
    }
    r = m(/^\/api\/runs\/([0-9a-f-]{36})\/cancel$/);
    if (r) {
      const run = this.runs.get(r[1] ?? '');
      if (!run) return this.status(404, 'not_found', 'Run not found.');
      if (run.status === 'finished') return run;
      const stopped: Run = {
        ...run,
        status: 'finished',
        cancelled: true,
        finishedAt: new Date().toISOString(),
      };
      this.runs.set(run.id, stopped);
      this.push({ type: 'run.finished', run: stopped });
      return stopped;
    }
    r = m(/^\/api\/runs\/([0-9a-f-]{36})$/);
    if (r) return this.runs.get(r[1] ?? '') ?? this.status(404, 'not_found', 'Run not found.');
    if (path === '/api/ws-ticket')
      return { ticket: `t_${Math.random().toString(36).slice(2)}`, expiresInSec: 30 };

    const drillHistory = (): DrillHistory => ({
      runs: this.drillRuns.slice(0, DRILL_HISTORY_LIMIT),
      bests: drillBests(this.drillRuns),
      totalRuns: this.drillRuns.length,
    });
    if (path === '/api/drill/runs' && method === 'GET') return drillHistory();
    if (path === '/api/drill/runs' && method === 'DELETE') {
      this.drillRuns = [];
      this.cleared.drill++;
      return drillHistory();
    }
    r = m(/^\/api\/drill\/runs\/([0-9a-f-]{36})$/);
    if (r && method === 'DELETE') {
      const id = r[1] ?? '';
      if (!this.drillRuns.some((x) => x.id === id))
        return this.status(404, 'not_found', 'Run not found');
      this.drillRuns = this.drillRuns.filter((x) => x.id !== id);
      return drillHistory();
    }
    if (path === '/api/drill/runs' && method === 'POST') {
      const parsed = RecordDrillRunRequest.safeParse(body);
      if (!parsed.success)
        return this.status(400, 'invalid_body', parsed.error.issues[0]?.message ?? 'Invalid run');
      const req = parsed.data;
      if (req.delivery && req.delivery.userId !== this.me.id)
        return this.status(403, 'other_account', 'This run belongs to another account');
      const sum = (k: 'correct' | 'wrong' | 'skipped') =>
        req.byCategory.reduce((n, c) => n + c[k], 0);
      const correct = sum('correct');
      const wrong = sum('wrong');
      const run: DrillRun = {
        id: uuid(),
        config: req.config,
        byCategory: req.byCategory,
        correct,
        wrong,
        skipped: sum('skipped'),
        score: drillScore({ correct, wrong }),
        elapsedMs: req.elapsedMs,
        finishedAt: new Date().toISOString(),
      };
      const prior = drillBests(this.drillRuns).find(
        (b) => b.durationSec === req.config.durationSec && b.level === req.config.level,
      );
      const newBest = isFullMix(req.config) && (!prior || run.score > prior.score);
      this.drillRuns = [run, ...this.drillRuns];
      const res: RecordDrillRunResponse = { run, newBest };
      return new Response(JSON.stringify(res), { status: 201 });
    }

    if (
      this.inQuantInterview() &&
      (/^\/api\/quiz\/questions\/[^/]+(\/answers)?$/.test(path) ||
        (/^\/api\/quiz\/attempts\/[0-9a-f-]{36}$/.test(path) && method === 'GET') ||
        /^\/api\/quiz\/attempts\/[0-9a-f-]{36}\/(answers|discussion|finish)$/.test(path))
    )
      return this.status(
        409,
        'in_quant_interview',
        'You are a candidate in a quant interview that is still going: answers and explanations are unavailable until it ends.',
      );
    if (path === '/api/quiz/topics') return this.quizTopics;
    if (path === '/api/quiz/roadmap') return this.quizRoadmap;
    if (path === '/api/quiz/search')
      return this.quizBank.search(QuizSearchQuery.parse(Object.fromEntries(q)), this.quizTopics);
    const bank = this.quizBank.handle(
      method,
      path,
      body,
      this.aiKey.state === 'active',
      this.quizTopics,
    );
    if (bank !== undefined) return bank;
    if (path === '/api/quiz/history' && method === 'GET') {
      const { track, topic, status, cursor } = QuizHistoryQuery.parse(Object.fromEntries(q));
      const inTrack = this.quizHistory.filter((a) =>
        this.quizTopics.some((t) => a.topics.includes(t.slug) && topicInTrack(t, track)),
      );
      const matching = inTrack.filter(
        (a) => (!topic || a.topics.includes(topic)) && (!status || a.status === status),
      );
      const from = Number(cursor ?? 0);
      const to = from + this.quizHistoryPage;
      return QuizHistoryPage.parse({
        items: matching.slice(from, to),
        nextCursor: matching.length > to ? String(to) : null,
        matching: matching.length,
        inTrack: inTrack.length,
        all: this.quizHistory.length,
      });
    }
    if (path === '/api/quiz/history' && method === 'DELETE') {
      const res = { attempts: this.quizHistory.length, bankAnswers: this.quizBank.answers.size };
      this.deletedAttempts.push(...this.quizHistory.map((a) => a.id));
      this.quizHistory = [];
      this.attempts.clear();
      this.quizBank.answers.clear();
      this.cleared.quiz++;
      return res;
    }
    if (path === '/api/quiz/attempts' && method === 'POST') {
      const req = CreateAttemptRequest.parse(body);
      if ('retryOf' in req) {
        const from = this.attempts.get(req.retryOf);
        if (!from) return this.status(404, 'not_found', 'Attempt not found');
        const right = new Set(from.feedback.filter((f) => f.correct).map((f) => f.questionId));
        const questions = from.questions.filter((q) => q.type !== 'short' && !right.has(q.id));
        const topics = [...new Set(questions.map((q) => q.topic))];
        const a = makeAttempt({ id: uuid(), mode: 'practice', topics, questions });
        this.attempts.set(a.id, a);
        return a;
      }
      if ('review' in req) {
        const { review } = req;
        const topics = this.quizTopics.filter((t) => topicInTrack(t, review) && t.due);
        if (topics.length === 0)
          return this.status(409, 'nothing_due', 'Nothing is due for review');
        const a = makeAttempt({
          id: uuid(),
          topics: topics.map((t) => t.slug),
          questions: QUIZ_QUESTIONS.slice(0, 2) as unknown as QuizAttempt['questions'],
        });
        this.attempts.set(a.id, a);
        return a;
      }
      const onTopics = new Set(
        this.quizRoadmap
          .filter((t) => req.topics.includes(t.slug))
          .flatMap((t) => t.nodes.map((x) => x.id)),
      );
      if (req.nodes?.some((id) => !onTopics.has(id)))
        return this.status(400, 'unknown_node', 'Unknown roadmap node for these topics');
      const isQuant = (slug: string) =>
        slug === QUANT_TOPIC || this.quizTopics.some((t) => t.slug === slug && t.track === 'quant');
      const pool = [
        ...(req.topics.some((t) => !isQuant(t)) ? QUIZ_QUESTIONS : []),
        ...(req.topics.some(isQuant) ? QUANT_QUESTIONS : []),
      ];
      const questions = pool.filter(
        (q) =>
          (q.type === 'short') === (req.mode === 'discussion') && q.type === (req.type ?? q.type),
      ) as unknown as QuizAttempt['questions'];
      const a = makeAttempt({
        id: uuid(),
        mode: req.mode,
        topics: req.topics,
        questions,
        startedAt: new Date().toISOString(),
        timeLimitSec: req.minutesPerQuestion
          ? req.minutesPerQuestion * 60 * questions.length
          : null,
      });
      this.attempts.set(a.id, a);
      return withTimeLeft(a);
    }
    r = m(/^\/api\/quiz\/attempts\/([0-9a-f-]{36})(\/.*)?$/);
    if (r) {
      const id = r[1] ?? '';
      if (this.deletedAttempts.includes(id))
        return this.status(404, 'not_found', 'Attempt not found');
      if ((r[2] ?? '') === '' && method === 'DELETE') {
        this.deletedAttempts.push(id);
        this.attempts.delete(id);
        this.quizHistory = this.quizHistory.filter((x) => x.id !== id);
        return { attemptId: id };
      }
      let a = this.attempts.get(id);
      if (!a) {
        a = makeAttempt({ id, mode: this.quizMode });
        this.attempts.set(id, a);
      }
      const rest = r[2] ?? '';
      if (rest === '' && method === 'GET') return withTimeLeft(a);
      if (rest === '/answers' && method === 'POST') {
        const req = SubmitAnswerRequest.parse(body);
        if (a.status === 'finished')
          return this.status(409, 'attempt_finished', 'This attempt is finished');
        a.responses[req.questionId] = req.response;
        const fb = QUIZ_FEEDBACK[req.questionId]?.(req.response);
        if (!fb) return this.status(400, 'bad_question', 'Unknown question.');
        if (a.mode === 'exam') return { recorded: true };
        let feedback: AnswerFeedback = fb;
        if (req.response.type === 'short' && this.aiKey.state !== 'active') {
          feedback =
            req.response.selfGrade === undefined
              ? {
                  ...fb,
                  gradedBy: 'self',
                  feedback: null,
                  needsSelfGrade: true,
                  score: 0,
                  correct: false,
                }
              : {
                  ...fb,
                  gradedBy: 'self',
                  feedback: null,
                  needsSelfGrade: false,
                  score: req.response.selfGrade,
                  correct: req.response.selfGrade >= 0.5,
                };
        }
        a.feedback = [...a.feedback.filter((f) => f.questionId !== req.questionId), feedback];
        return feedback;
      }
      if (rest === '/discussion' && method === 'POST') {
        const req = DiscussionReplyRequest.parse(body);
        if (this.aiKey.state !== 'active')
          return this.status(409, 'ai_key_missing', 'Add your AI API key first');
        const turns: DiscussionTurn[] = [
          ...(a.discussion[req.questionId] ?? []),
          { role: 'candidate', text: req.text },
        ];
        const said = turns.filter((t) => t.role === 'candidate');
        const closed = said.length >= 2;
        const topic = a.questions.find((qq) => qq.id === req.questionId)?.topic;
        if (!closed)
          turns.push({
            role: 'interviewer',
            text: topic === QUANT_TOPIC ? QUANT_FOLLOW_UP : DISCUSSION_FOLLOW_UP,
          });
        a.discussion = { ...a.discussion, [req.questionId]: turns };
        if (!closed) return { turns, feedback: null };
        const response = { type: 'short' as const, text: said.map((t) => t.text).join('\n\n') };
        const feedback = QUIZ_FEEDBACK[req.questionId]?.(response);
        if (!feedback) return this.status(400, 'bad_question', 'Unknown question.');
        a.responses[req.questionId] = response;
        a.feedback = [...a.feedback, feedback];
        return { turns, feedback };
      }
      if (rest === '/finish' && method === 'POST') {
        const feedback = a.questions.map((qq) => {
          const resp = a.responses[qq.id];
          const existing = a.feedback.find((f) => f.questionId === qq.id);
          if (existing) return existing;
          const fn = QUIZ_FEEDBACK[qq.id];
          if (!fn) throw new Error('no feedback');
          return resp
            ? fn(resp)
            : { ...fn({ type: 'short', text: '' }), score: 0, correct: false, feedback: null };
        });
        const score = feedback.reduce((s, f) => s + f.score, 0) / feedback.length;
        const next = QuizAttempt.parse({
          ...a,
          status: 'finished',
          feedback,
          score,
          finishedAt: new Date().toISOString(),
        });
        this.attempts.set(id, next);
        return next;
      }
    }
    return undefined;
  }

  private async playRun(
    runId: string,
    mode: Run['mode'],
    script: RunScript,
    language: Run['language'],
  ) {
    const queued = this.runs.get(runId);
    if (!queued) return;
    this.push({ type: 'run.created', run: queued });
    await sleep(120);
    this.push({ type: 'run.progress', runId, event: { type: 'started' } });
    if (language !== 'python') {
      this.push({ type: 'run.progress', runId, event: { type: 'compiling' } });
      await sleep(this.runDelayMs / 2);
    }
    const final = {
      ...script(runId, mode),
      mode,
      padId: queued.padId,
      language,
      sourceHash: queued.sourceHash,
    };
    if (mode === 'file' && final.file?.stdout) {
      for (const line of final.file.stdout.split(/(?<=\n)/)) {
        this.push({
          type: 'run.progress',
          runId,
          event: { type: 'output', stream: 'stdout', chunk: line },
        });
        await sleep(80);
      }
    } else if (final.compile?.ok !== false) {
      const total = final.total || 1;
      for (let done = 0; done <= total; done += Math.max(1, Math.floor(total / 4))) {
        this.push({ type: 'run.progress', runId, event: { type: 'running', done, total } });
        await sleep(this.runDelayMs / 6);
      }
    }
    await sleep(this.runDelayMs / 2);
    if (this.runs.get(runId)?.cancelled) return;
    this.runs.set(runId, final);
    this.push({ type: 'run.finished', run: final });
  }
}

function defaultScript(mode: Run['mode']): RunScript {
  switch (mode) {
    case 'file':
      return (id) => RUNS.fileOk(id);
    case 'samples':
      return (id) => RUNS.samplesAccepted(id);
    case 'custom':
      return (id) => RUNS.customRan(id);
    case 'submit':
      return (id) => RUNS.submitAccepted(id);
  }
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export { RUNS };
