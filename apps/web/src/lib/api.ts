import {
  AccountInfo,
  type AdvanceInterviewRequest,
  AiKeyStatus,
  AiModelList,
  type AiProvider,
  AiUsageStatus,
  AnswerFeedback,
  ApiError,
  Assessment,
  AssessmentSummary,
  ClearQuizHistoryResponse,
  ConnectedEditor,
  type CreateAssessmentRequest,
  type CreateAttemptRequest,
  type CreateInterviewRequest,
  type CreatePadRequest,
  type CreateQuantPadRequest,
  type CreateRunRequest,
  type DeleteAccountRequest,
  DeleteAttemptResponse,
  DeleteInterviewResponse,
  DeleteInterviewTemplateResponse,
  DeletePadResponse,
  type DiscussionReplyRequest,
  DiscussionReplyResponse,
  DrillHistory,
  EditorConnectInfo,
  type ExtendPadRequest,
  HostBankPage,
  type HostBankQuery,
  HostNotes,
  HostRoundView,
  type HostVerdictInput,
  HostView,
  Interview,
  InterviewHistoryPage,
  type InterviewHistoryQuery,
  InterviewOverview,
  InterviewStart,
  InterviewTemplate,
  InviteInfo,
  LocalRun,
  LocalRunDay,
  LocalRunDetail,
  Mark,
  type MarkKind,
  Marks,
  type Minigame,
  MinigameHistory,
  MinigameOverview,
  Pad,
  PadDetail,
  PadFeedback,
  PadProblem,
  PadSummary,
  Playback,
  type PoseOwnQuestionRequest,
  type PostQuantQuoteRequest,
  PRACTICE_EXTEND_MIN,
  ProblemDetail,
  ProblemProgress,
  ProblemSummary,
  Progress,
  QuantRoundView,
  QuantSecondOpinion,
  type QuantSecondOpinionRequest,
  QuizBank,
  QuizBankQuestion,
  QuizHistoryPage,
  type QuizHistoryQuery,
  type QuizResponse,
  QuizRoadmapTopic,
  type QuizSearchQuery,
  QuizSearchResults,
  QuizTopicStats,
  type RecordDrillRunRequest,
  RecordDrillRunResponse,
  type RecordMinigameRunBody,
  RecordMinigameRunResponse,
  Report,
  RoomAccess,
  type RoomClockRequest,
  Run,
  type SaveInterviewTemplateRequest,
  type SendFeedbackRequest,
  type SetAiLimitsRequest,
  SetNameResponse,
  type SetTrackRequest,
  SetTrackResponse,
  SolutionReview,
  type Track,
  type UpdateHostNotesRequest,
  type UpdateInterviewTemplateRequest,
  type UpdateMarkRequest,
  type UpdatePadRequest,
  WsTicketResponse,
} from '@ipp/contracts';
import { z } from 'zod';
import { localRunDaysPath, progressPath, takeEarly } from './early';
import {
  ConfigResponse,
  JoinResponse,
  MeResponse,
  OkResponse,
  RecordedResponse,
  TimedQuizAttempt,
} from './schemas';
import { noteServerTime } from './server-clock';
import { sessionEnded } from './session';

export class ApiRequestError extends Error {
  /** When a rate limit ends, so that everything that shows the wait counts to the same moment. */
  readonly retryAt?: number;
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly retryAfter?: number,
  ) {
    super(message);
    this.name = 'ApiRequestError';
    if (retryAfter) this.retryAt = Date.now() + retryAfter * 1000;
  }
  get isRateLimited() {
    return this.status === 429;
  }
  get isUnauthorized() {
    return this.status === 401;
  }
  get isNotFound() {
    return this.status === 404;
  }
}

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'The request was not valid.',
  401: 'You need to sign in.',
  403: "You don't have access to this.",
  404: 'Not found.',
  409: 'That conflicts with the current state. Refresh and try again.',
  413: 'That is too large to send.',
  429: 'Too many requests. Wait a moment and try again.',
  500: 'Something went wrong on our side.',
  502: 'The server is not reachable right now.',
  503: 'The service is busy. Try again shortly.',
};

type Options = {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  /** Lets the request finish after the page is gone. */
  keepalive?: boolean;
  onResponse?: (res: Response) => void;
};

/** Browsers refuse a keepalive request whose body is over 64 KiB. */
const KEEPALIVE_MAX_BYTES = 60_000;

/** When a response was asked for and came. An early one was both long before the page asked. */
const times = new WeakMap<Response, readonly [sentAt: number, gotAt: number]>();

export const sendRequest = async (
  path: string,
  method: string,
  body?: string,
  { signal, keepalive }: Pick<Options, 'signal' | 'keepalive'> = {},
) => {
  const sentAt = Date.now();
  const res = await fetch(`/api${path}`, {
    method,
    signal,
    credentials: 'same-origin',
    headers:
      body === undefined
        ? { accept: 'application/json' }
        : { 'content-type': 'application/json', accept: 'application/json' },
    body,
    ...(keepalive && new Blob([body ?? '']).size <= KEEPALIVE_MAX_BYTES ? { keepalive: true } : {}),
  });
  times.set(res, [sentAt, Date.now()]);
  return res;
};

async function request<S extends z.ZodType>(
  path: string,
  schema: S,
  { method = 'GET', body, signal, keepalive, onResponse }: Options = {},
): Promise<z.infer<S>> {
  let res: Response;
  const sent = body === undefined ? undefined : JSON.stringify(body);
  try {
    res = await (takeEarly(method, path, sent) ??
      sendRequest(path, method, sent, { signal, keepalive }));
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new ApiRequestError(0, 'network', 'Could not reach the server. Check your connection.');
  }
  onResponse?.(res);
  const text = await res.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  if (!res.ok) {
    // `/me` is also how a visitor is told apart from a user; `useMe` judges its own 401.
    if (res.status === 401 && path !== '/me') sessionEnded();
    const parsed = ApiError.safeParse(json);
    const retryHeader = Number(res.headers.get('retry-after'));
    if (parsed.success) {
      const e = parsed.data.error;
      throw new ApiRequestError(
        res.status,
        e.code,
        e.message,
        e.retryAfter ?? (retryHeader || undefined),
      );
    }
    throw new ApiRequestError(
      res.status,
      `http_${res.status}`,
      FALLBACK_MESSAGES[res.status] ?? `Request failed (${res.status}).`,
      retryHeader || undefined,
    );
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    console.error(`Unexpected response from ${method} /api${path}`, z.prettifyError(parsed.error));
    throw new ApiRequestError(
      res.status,
      'bad_response',
      'The server sent an unexpected response.',
    );
  }
  return parsed.data;
}

const qs = (params: Record<string, string | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const api = {
  me: () => request('/me', MeResponse),
  setTrack: (track: Track) =>
    request('/me/track', SetTrackResponse, {
      method: 'PUT',
      body: { track } satisfies SetTrackRequest,
    }),
  /** The signed-in user's own AI provider API key: status only, never the key. */
  aiKey: () => request('/ai-key', AiKeyStatus),
  saveAiKey: (provider: AiProvider, apiKey: string) =>
    request('/ai-key', AiKeyStatus, { method: 'PUT', body: { provider, apiKey } }),
  aiModels: () => request('/ai-key/models', AiModelList),
  deleteAiKey: () => request('/ai-key', AiKeyStatus, { method: 'DELETE' }),
  aiUsage: () => request('/ai-usage', AiUsageStatus),
  saveAiLimits: (limits: SetAiLimitsRequest) =>
    request('/ai-limits', AiUsageStatus, { method: 'PUT', body: limits }),
  resetAiLimits: () => request('/ai-limits', AiUsageStatus, { method: 'DELETE' }),
  config: () => request('/config', ConfigResponse),
  account: () => request('/account', AccountInfo),
  setName: (name: string) =>
    request('/account/name', SetNameResponse, { method: 'PUT', body: { name } }),
  deleteAccount: (body: DeleteAccountRequest) =>
    request('/account/delete', OkResponse, { method: 'POST', body }),
  problems: (f: { difficulty?: string; tag?: string; q?: string } = {}) =>
    request(`/problems${qs(f)}`, z.array(ProblemSummary)),
  problem: (slug: string) => request(`/problems/${encodeURIComponent(slug)}`, ProblemDetail),
  progress: () => request(progressPath(), Progress),
  problemProgress: () => request('/progress/problems', ProblemProgress),
  marks: (kind: MarkKind) => request(`/marks${qs({ kind })}`, Marks),
  updateMark: (kind: MarkKind, id: string, body: UpdateMarkRequest) =>
    request(`/marks/${kind}/${encodeURIComponent(id)}`, Mark, {
      method: 'PUT',
      body,
      keepalive: true,
    }),
  localRuns: (slug: string) =>
    request(`/problems/${encodeURIComponent(slug)}/local-runs`, z.array(LocalRun)),
  localRun: (id: string) => request(`/local-runs/${id}`, LocalRunDetail),
  localRunDays: () => request(localRunDaysPath(), z.array(LocalRunDay)),
  /** A solo pad with the run's code in it. */
  continueLocalRun: (id: string) => request(`/local-runs/${id}/continue`, Pad, { method: 'POST' }),
  deleteLocalRun: (id: string) =>
    request(`/local-runs/${id}`, z.array(LocalRun), { method: 'DELETE' }),
  editors: () => request('/editors', z.array(ConnectedEditor)),
  disconnectEditor: (id: string) =>
    request(`/editors/${id}`, z.array(ConnectedEditor), { method: 'DELETE' }),
  editorConnect: (code: string) =>
    request(`/editors/connect/${encodeURIComponent(code)}`, EditorConnectInfo),
  decideEditorConnect: (code: string, approve: boolean) =>
    request(`/editors/connect/${encodeURIComponent(code)}`, OkResponse, {
      method: 'POST',
      body: { approve },
    }),
  createPad: (body: z.input<typeof CreatePadRequest>) =>
    request('/pads', Pad, { method: 'POST', body }),
  createQuantPad: (body: z.input<typeof CreateQuantPadRequest>) =>
    request('/pads/quant', Pad, { method: 'POST', body }),
  /** Every pad under way, and the newest finished ones (`PADS_LIST_MAX`). */
  pads: () => request('/pads', z.array(PadSummary)),
  /** All of them, however old. */
  padsOnProblem: (slug: string) => request(`/pads${qs({ problem: slug })}`, z.array(PadSummary)),
  pad: async (id: string) => {
    let at: readonly [number, number] | undefined;
    const detail = await request(`/pads/${id}`, PadDetail, {
      onResponse: (res) => {
        at = times.get(res);
      },
    });
    if (at) noteServerTime(detail.now, ...at);
    return detail;
  },
  updatePad: (id: string, body: UpdatePadRequest) =>
    request(`/pads/${id}`, Pad, { method: 'PATCH', body }),
  endPad: (id: string) => request(`/pads/${id}/end`, Pad, { method: 'POST' }),
  deletePad: (id: string) => request(`/pads/${id}`, DeletePadResponse, { method: 'DELETE' }),
  joinPad: (shareToken: string) =>
    request('/pads/join', JoinResponse, { method: 'POST', body: { shareToken } }),
  invite: (shareToken: string) =>
    request(`/pads/invite/${encodeURIComponent(shareToken)}`, InviteInfo),
  joinAsGuest: (shareToken: string, name: string) =>
    request('/pads/join-guest', JoinResponse, { method: 'POST', body: { shareToken, name } }),
  changeProblem: (id: string, problemSlug: string | null) =>
    request(`/pads/${id}/problem`, PadProblem, { method: 'POST', body: { problemSlug } }),
  hostView: (id: string) => request(`/pads/${id}/host`, HostView),
  saveHostNotes: (id: string, notes: string, baseVersion: number) =>
    request(`/pads/${id}/host/notes`, HostNotes, {
      method: 'PUT',
      body: { notes, baseVersion } satisfies UpdateHostNotesRequest,
      keepalive: true,
    }),
  removeMember: (id: string, userId: string) =>
    request(`/pads/${id}/host/members/${encodeURIComponent(userId)}`, RoomAccess, {
      method: 'DELETE',
    }),
  changeClock: (id: string, body: RoomClockRequest) =>
    request(`/pads/${id}/host/clock`, Pad, { method: 'POST', body }),
  extendPad: (id: string) =>
    request(`/pads/${id}/clock`, Pad, {
      method: 'POST',
      body: { minutes: PRACTICE_EXTEND_MIN } satisfies ExtendPadRequest,
    }),
  sendFeedback: (id: string, text: string) =>
    request(`/pads/${id}/host/feedback`, PadFeedback, {
      method: 'PUT',
      body: { text } satisfies SendFeedbackRequest,
    }),
  replaceInvite: (id: string) => request(`/pads/${id}/host/invite`, RoomAccess, { method: 'POST' }),
  observerLink: (id: string) =>
    request(`/pads/${id}/host/observers`, RoomAccess, { method: 'POST' }),
  reviewSolution: (id: string, question?: string) =>
    request(`/pads/${id}/review`, SolutionReview, {
      method: 'POST',
      body: question ? { question } : {},
    }),
  hostBank: (id: string, query: Partial<HostBankQuery>) =>
    request(
      `/pads/${id}/host/round/bank${qs(
        Object.fromEntries(
          Object.entries(query).map(([k, v]) => [k, v === undefined ? undefined : String(v)]),
        ),
      )}`,
      HostBankPage,
    ),
  setQueue: (id: string, questionIds: string[], was?: string[]) =>
    request(`/pads/${id}/host/round/queue`, HostRoundView, {
      method: 'PUT',
      body: { questionIds, was },
    }),
  poseQuestion: (id: string, questionId: string) =>
    request(`/pads/${id}/host/round/pose`, HostRoundView, {
      method: 'POST',
      body: { questionId },
    }),
  poseOwnQuestion: (id: string, own: PoseOwnQuestionRequest) =>
    request(`/pads/${id}/host/round/pose-own`, HostRoundView, { method: 'POST', body: own }),
  recordHint: (id: string, index: number, rung: number) =>
    request(`/pads/${id}/host/round/hint`, HostRoundView, {
      method: 'POST',
      body: { index, rung },
    }),
  undoHint: (id: string, index: number, given: number) =>
    request(`/pads/${id}/host/round/hint/undo`, HostRoundView, {
      method: 'POST',
      body: { index, given },
    }),
  recordFollowUp: (id: string, index: number, asked: boolean) =>
    request(`/pads/${id}/host/round/follow-up`, HostRoundView, {
      method: 'POST',
      body: { index, asked },
    }),
  closeQuestion: (id: string, index: number, verdict: HostVerdictInput | null) =>
    request(`/pads/${id}/host/round/close`, HostRoundView, {
      method: 'POST',
      body: { index, verdict },
    }),
  setVerdict: (id: string, index: number, verdict: HostVerdictInput) =>
    request(`/pads/${id}/host/round/verdict`, HostRoundView, {
      method: 'PUT',
      body: { index, verdict },
    }),
  quantSecondOpinion: (id: string, body: QuantSecondOpinionRequest) =>
    request(`/pads/${id}/host/round/review`, QuantSecondOpinion, { method: 'POST', body }),
  postQuote: (id: string, body: PostQuantQuoteRequest) =>
    request(`/pads/${id}/round/quote`, QuantRoundView, { method: 'POST', body }),
  interviewOverview: (track: Track) =>
    request(`/interviews/overview${qs({ track })}`, InterviewOverview),
  interviewHistory: (query: InterviewHistoryQuery) =>
    request(`/interviews/history${qs(query)}`, InterviewHistoryPage),
  interview: (id: string) => request(`/interviews/${id}`, Interview),
  createInterview: (body: z.input<typeof CreateInterviewRequest>) =>
    request('/interviews', InterviewStart, { method: 'POST', body }),
  advanceInterview: (id: string, body: AdvanceInterviewRequest) =>
    request(`/interviews/${id}/next`, InterviewStart, { method: 'POST', body }),
  endInterview: (id: string) => request(`/interviews/${id}/end`, Interview, { method: 'POST' }),
  deleteInterview: (id: string) =>
    request(`/interviews/${id}`, DeleteInterviewResponse, { method: 'DELETE' }),
  assessments: () => request('/assessments', z.array(AssessmentSummary)),
  assessment: (id: string) => request(`/assessments/${encodeURIComponent(id)}`, Assessment),
  createAssessment: (body: CreateAssessmentRequest) =>
    request('/assessments', Assessment, { method: 'POST', body }),
  endAssessment: (id: string) =>
    request(`/assessments/${encodeURIComponent(id)}/end`, Assessment, { method: 'POST' }),
  interviewTemplates: () => request('/interview-templates', z.array(InterviewTemplate)),
  saveInterviewTemplate: (body: SaveInterviewTemplateRequest) =>
    request('/interview-templates', InterviewTemplate, { method: 'POST', body }),
  updateInterviewTemplate: (id: string, body: UpdateInterviewTemplateRequest) =>
    request(`/interview-templates/${encodeURIComponent(id)}`, InterviewTemplate, {
      method: 'PUT',
      body,
    }),
  deleteInterviewTemplate: (id: string) =>
    request(`/interview-templates/${encodeURIComponent(id)}`, DeleteInterviewTemplateResponse, {
      method: 'DELETE',
    }),
  report: (id: string) => request(`/pads/${id}/report`, Report),
  requestAssessment: (id: string) =>
    request(`/pads/${id}/report/assessment`, Report, { method: 'POST' }),
  playback: (id: string) => request(`/pads/${id}/playback`, Playback),
  createRun: (padId: string, body: CreateRunRequest) =>
    request(`/pads/${padId}/runs`, Run, { method: 'POST', body }),
  run: (id: string) => request(`/runs/${id}`, Run),
  cancelRun: (id: string) => request(`/runs/${id}/cancel`, Run, { method: 'POST' }),
  wsTicket: (padId: string) =>
    request('/ws-ticket', WsTicketResponse, { method: 'POST', body: { padId } }),
  quizTopics: () => request('/quiz/topics', z.array(QuizTopicStats)),
  quizRoadmap: () => request('/quiz/roadmap', z.array(QuizRoadmapTopic)),
  createAttempt: (body: CreateAttemptRequest) =>
    request('/quiz/attempts', TimedQuizAttempt, { method: 'POST', body }),
  quizHistory: (q: QuizHistoryQuery) => request(`/quiz/history${qs(q)}`, QuizHistoryPage),
  attempt: (id: string) => request(`/quiz/attempts/${id}`, TimedQuizAttempt),
  deleteAttempt: (id: string) =>
    request(`/quiz/attempts/${id}`, DeleteAttemptResponse, { method: 'DELETE' }),
  clearQuizHistory: () => request('/quiz/history', ClearQuizHistoryResponse, { method: 'DELETE' }),
  submitAnswer: (id: string, body: { questionId: string; response: QuizResponse }) =>
    request(`/quiz/attempts/${id}/answers`, z.union([AnswerFeedback, RecordedResponse]), {
      method: 'POST',
      body,
    }),
  discussionReply: (id: string, body: DiscussionReplyRequest) =>
    request(`/quiz/attempts/${id}/discussion`, DiscussionReplyResponse, { method: 'POST', body }),
  finishAttempt: (id: string) =>
    request(`/quiz/attempts/${id}/finish`, TimedQuizAttempt, { method: 'POST' }),
  quizSearch: (q: QuizSearchQuery) => request(`/quiz/search${qs(q)}`, QuizSearchResults),
  quizBank: (topic: string) =>
    request(`/quiz/topics/${encodeURIComponent(topic)}/questions`, QuizBank),
  quizBankQuestion: (id: string) =>
    request(`/quiz/questions/${encodeURIComponent(id)}`, QuizBankQuestion),
  answerQuestion: (id: string, response: QuizResponse) =>
    request(`/quiz/questions/${encodeURIComponent(id)}/answers`, AnswerFeedback, {
      method: 'POST',
      body: { response },
    }),
  drillRuns: () => request('/drill/runs', DrillHistory),
  recordDrillRun: (body: RecordDrillRunRequest) =>
    request('/drill/runs', RecordDrillRunResponse, { method: 'POST', body }),
  deleteDrillRun: (id: string) => request(`/drill/runs/${id}`, DrillHistory, { method: 'DELETE' }),
  clearDrillHistory: () => request('/drill/runs', DrillHistory, { method: 'DELETE' }),
  minigames: () => request('/minigames', MinigameOverview),
  minigameRuns: (game: Minigame) => request(`/minigames/runs?game=${game}`, MinigameHistory),
  recordMinigameRun: (body: RecordMinigameRunBody) =>
    request('/minigames/runs', RecordMinigameRunResponse, { method: 'POST', body }),
  deleteMinigameRun: (id: string) =>
    request(`/minigames/runs/${id}`, MinigameHistory, { method: 'DELETE' }),
  clearMinigameHistory: (game: Minigame) =>
    request(`/minigames/runs?game=${game}`, MinigameHistory, { method: 'DELETE' }),
};

/** With its full stop, so that another sentence can follow. */
export const sentence = (s: string) => (/[.!?…]$/.test(s.trimEnd()) ? s : `${s}.`);

export function errorMessage(err: unknown): string {
  if (err instanceof ApiRequestError) {
    if (err.isRateLimited && err.retryAfter)
      return `${sentence(err.message)} You can try again in ${formatRetry(err.retryAfter)}.`;
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return 'Something went wrong.';
}

export function formatRetry(sec: number): string {
  const s = Math.max(1, Math.ceil(sec));
  if (s < 60) return `${s}s`;
  const m = Math.ceil(s / 60);
  return m < 60 ? `${m} min` : `${Math.ceil(m / 60)} h`;
}

/** A button that waits out a rate limit. */
export const retryLabel = (wait: number) => `Try again in ${formatRetry(wait)}`;
