import { z } from 'zod';
import { AiKeyState, AiModelChoice, InterviewerModel, InterviewerPause } from './ai';
import { PadAssessment } from './assessment';
import { Id, IsoDate, Language, Slug } from './common';
import { InterviewStage } from './interview-stage';
import { Difficulty, ProblemDetail } from './problem';
import { QuantGameEntry } from './quant-game';
import { HostRoundView } from './quant-room';
import { QUANT_QUEUE_MAX, QuantReport, QuantRoundDuration, QuantRoundView } from './quant-round';
import { QuantPath } from './quiz';
import { Run } from './run';

export const InterviewerSettings = z.object({
  enabled: z.boolean().default(true),
  style: z.enum(['supportive', 'neutral', 'tough']).default('neutral'),
  proactivity: z.enum(['low', 'normal', 'high']).default('normal'),
  voice: z.boolean().default(false),
  model: AiModelChoice.nullable().optional(),
});
export type InterviewerSettings = z.infer<typeof InterviewerSettings>;

export const PadRole = z.enum(['owner', 'collaborator']);
export type PadRole = z.infer<typeof PadRole>;

export const PadKind = z.enum(['practice', 'room']);
export type PadKind = z.infer<typeof PadKind>;

export const PadFormat = z.enum(['coding', 'quant']);
export type PadFormat = z.infer<typeof PadFormat>;

export const HOST_NOTES_MAX = 20_000;
export const GUEST_NAME_MAX = 60;
export const PAD_MEMBERS_MAX = 12;
export const FEEDBACK_MAX = 5000;
/** How far the clock of a room or a practice pad may be stretched. */
export const CLOCK_MAX_MIN = 600;
/** What the owner of a practice pad may add to its clock at a time. */
export const PRACTICE_EXTEND_MIN = 10;

export const Pad = z.object({
  id: Id,
  ownerId: z.string(),
  title: z.string(),
  kind: PadKind.default('practice'),
  format: PadFormat.default('coding'),
  problemSlug: Slug.nullable(),
  language: Language,
  status: z.enum(['active', 'ended']),
  /** null: no time limit (no countdown, and the AI interviewer never brings up the clock). */
  durationMin: z.int().nullable(),
  interviewer: InterviewerSettings,
  shareToken: z.string().nullable(),
  /** A room's link for observers; for the host only, once asked for. */
  observerToken: z.string().nullable().optional(),
  /** When the clock started: in a room, when the first candidate joined or the host restarted it. */
  startedAt: IsoDate,
  endedAt: IsoDate.nullable(),
  interviewId: Id.nullable().default(null),
  /** A room nobody has joined yet: `startedAt` is only when it was made. Absent in older rooms. */
  clockWaiting: z.boolean().optional(),
  /** The title was chosen by the host, rather than being the first problem's. */
  titled: z.boolean().optional(),
});
export type Pad = z.infer<typeof Pad>;

export const PadInterview = z.object({
  id: Id,
  title: z.string(),
  index: z.int().min(0),
  total: z.int().min(1),
  next: InterviewStage.nullable(),
  active: z.boolean(),
});
export type PadInterview = z.infer<typeof PadInterview>;

export const CreatePadRequest = z
  .object({
    kind: PadKind.default('practice'),
    format: PadFormat.default('coding'),
    problemSlug: Slug.optional(),
    random: z.object({ difficulty: Difficulty.optional(), tag: Slug.optional() }).optional(),
    blank: z.boolean().optional(),
    language: Language.optional(),
    /**
     * A quant room only: bank question ids to line up for the interview, in order (the host's
     * queue, host-only). Each must be an active question; none twice.
     */
    queue: z.array(Slug).max(QUANT_QUEUE_MAX).optional(),
    durationMin: z.int().min(5).max(180).nullable().default(45),
    interviewer: InterviewerSettings.default({
      enabled: true,
      style: 'neutral',
      proactivity: 'normal',
      voice: false,
    }),
    title: z.string().max(120).optional(),
    /** A room only: the ended room its creator was interviewed in, whose host is told of this one. */
    follows: Id.optional(),
  })
  .superRefine((r, ctx) => {
    if (r.format === 'coding' && r.language === undefined)
      ctx.addIssue({
        code: 'custom',
        path: ['language'],
        message: 'A coding pad needs a language',
      });
  });
export type CreatePadRequest = z.infer<typeof CreatePadRequest>;

export const CreateQuantPadRequest = z.object({
  path: QuantPath,
  durationMin: QuantRoundDuration.default(30),
  interviewer: InterviewerSettings.omit({ enabled: true }).default({
    style: 'neutral',
    proactivity: 'normal',
    voice: false,
  }),
  title: z.string().max(120).optional(),
  includeGame: z.boolean().optional(),
});
export type CreateQuantPadRequest = z.infer<typeof CreateQuantPadRequest>;

export const UpdatePadRequest = z.object({
  language: Language.optional(),
  title: z.string().max(120).optional(),
  interviewer: InterviewerSettings.partial().optional(),
});
export type UpdatePadRequest = z.infer<typeof UpdatePadRequest>;

export const RoomClockRequest = z.discriminatedUnion('action', [
  z.object({ action: z.literal('restart') }),
  z.object({ action: z.literal('extend'), minutes: z.union([z.literal(5), z.literal(15)]) }),
]);
export type RoomClockRequest = z.infer<typeof RoomClockRequest>;

export const ExtendPadRequest = z.object({ minutes: z.literal(PRACTICE_EXTEND_MIN) });
export type ExtendPadRequest = z.infer<typeof ExtendPadRequest>;

/**
 * Whether a practice pad's owner may give themselves more time. A room has its host's clock, and a
 * quant round deals its time out to its questions. The pads of a mock assessment have one deadline
 * between them, which no single pad may move.
 */
export const isExtendable = (
  pad: Pick<Pad, 'kind' | 'format' | 'status' | 'durationMin'>,
  inAssessment: boolean,
): boolean =>
  !inAssessment &&
  pad.kind === 'practice' &&
  pad.format === 'coding' &&
  pad.status === 'active' &&
  pad.durationMin !== null &&
  pad.durationMin + PRACTICE_EXTEND_MIN <= CLOCK_MAX_MIN;

/**
 * What the host chose to tell the candidates once the interview was over. Unlike the notes and the
 * report it is written for them, and they see it from the moment it is sent. Sending again
 * replaces it.
 */
export const PadFeedback = z.object({ text: z.string(), sentAt: IsoDate });
export type PadFeedback = z.infer<typeof PadFeedback>;

export const SendFeedbackRequest = z.object({ text: z.string().trim().min(1).max(FEEDBACK_MAX) });
export type SendFeedbackRequest = z.infer<typeof SendFeedbackRequest>;

export const ChangeProblemRequest = z.object({ problemSlug: Slug.nullable() });
export type ChangeProblemRequest = z.infer<typeof ChangeProblemRequest>;

export const PadProblem = z.object({ pad: Pad, problem: ProblemDetail.nullable() });
export type PadProblem = z.infer<typeof PadProblem>;

export const PadMember = z.object({
  userId: z.string(),
  name: z.string(),
  role: PadRole,
  /** Watches and chats. Not a `PadRole`: a tab of an earlier build refuses a role it does not know. */
  observer: z.boolean().optional(),
  guest: z.boolean(),
});
export type PadMember = z.infer<typeof PadMember>;

/** What the host gets back from a change of who may be in the room: `pad` has the link to share. */
export const RoomAccess = z.object({ pad: Pad, members: z.array(PadMember) });
export type RoomAccess = z.infer<typeof RoomAccess>;

/** The room that follows an ended one with the roles swapped, for those two people alone. */
export const NextRoom = z.object({
  hostName: z.string(),
  mine: z.boolean(),
  shareToken: z.string(),
});
export type NextRoom = z.infer<typeof NextRoom>;

export const InviteInfo = z.object({
  kind: PadKind,
  format: PadFormat.default('coding'),
  title: z.string(),
  hostName: z.string(),
  status: z.enum(['active', 'ended']),
  /** Set only for a visitor who is a member already: the pad id is what the link stands for. */
  member: z.object({ padId: Id, role: PadRole }).nullable().default(null),
  /** The link is the one for observers. */
  observer: z.boolean().optional(),
});
export type InviteInfo = z.infer<typeof InviteInfo>;

export const JoinGuestRequest = z.object({
  shareToken: z.string().min(1).max(200),
  name: z.string().trim().min(1).max(GUEST_NAME_MAX),
});
export type JoinGuestRequest = z.infer<typeof JoinGuestRequest>;

/** What only a room's host may read (GET /api/pads/:id/host). Never sent to a candidate. */
export const HostView = z.object({
  problem: z
    .object({
      slug: Slug,
      interviewerNotes: z.string(),
      referenceSolutions: z.partialRecord(Language, z.string()),
    })
    .nullable(),
  notes: z.string(),
  notesVersion: z.int().min(0).default(0),
  /** The problems this room has been on so far. */
  used: z.array(Slug).default([]),
  round: HostRoundView.nullable().default(null),
});
export type HostView = z.infer<typeof HostView>;

export const UpdateHostNotesRequest = z.object({
  notes: z.string().max(HOST_NOTES_MAX),
  /**
   * The version this text was written on: 409 `notes_changed` when the notes have moved on since.
   * Without it (a tab from before versions) the text replaces whatever is there.
   */
  baseVersion: z.int().min(0).optional(),
});
export type UpdateHostNotesRequest = z.infer<typeof UpdateHostNotesRequest>;

export const HostNotes = z.object({ notes: z.string(), version: z.int().min(0).default(0) });
export type HostNotes = z.infer<typeof HostNotes>;

export const ReviewRequest = z.object({
  question: z.string().trim().max(1000).optional(),
});
export type ReviewRequest = z.infer<typeof ReviewRequest>;

export const SolutionReview = z.object({
  /**
   *  correct     solves the problem as written
   *  incorrect   has a bug or fails on some input
   *  incomplete  not finished yet
   *  unclear     not enough to judge (e.g. a blank room with no stated task)
   */
  verdict: z.enum(['correct', 'incorrect', 'incomplete', 'unclear']),
  summary: z.string(),
  issues: z.array(z.string()),
  complexity: z.string().nullable(),
  followUps: z.array(z.string()),
  answer: z.string().nullable(),
  language: Language,
  model: z.string(),
  createdAt: IsoDate,
});
export type SolutionReview = z.infer<typeof SolutionReview>;

export const MessageIntent = z.enum([
  'greeting',
  'clarify',
  'nudge',
  'hint',
  'probe',
  'feedback',
  'time_check',
  'wrap_up',
  'answer',
  'question',
]);
export type MessageIntent = z.infer<typeof MessageIntent>;

export const Message = z.object({
  id: Id,
  padId: Id,
  role: z.enum(['interviewer', 'candidate']),
  kind: z.enum(['chat', 'proactive']),
  intent: MessageIntent.nullable(),
  text: z.string(),
  via: z.enum(['text', 'voice']),
  userId: z.string().nullable(),
  /** Written by an observer of the room; `role` is then `interviewer`. */
  observer: z.boolean().optional(),
  createdAt: IsoDate,
});
export type Message = z.infer<typeof Message>;

export const TimelineEvent = z.object({
  id: Id,
  padId: Id,
  at: IsoDate,
  event: z.discriminatedUnion('type', [
    z.object({
      type: z.literal('run'),
      runId: Id,
      mode: z.string(),
      verdict: z.string().nullable(),
      passed: z.int(),
      total: z.int(),
    }),
    z.object({ type: z.literal('language'), language: Language }),
    z.object({ type: z.literal('paste'), chars: z.int() }),
    z.object({ type: z.literal('blur'), ms: z.int() }),
    z.object({ type: z.literal('joined'), userId: z.string() }),
    z.object({
      type: z.literal('problem'),
      problemSlug: Slug.nullable(),
      title: z.string(),
      /** The problem left behind; absent on events from before it was recorded. */
      from: Slug.nullable().optional(),
    }),
    z.object({
      type: z.literal('question'),
      index: z.int().min(0),
      total: z.int().min(1).nullable(),
    }),
    z.object({ type: z.literal('game'), index: z.int().min(0), entry: QuantGameEntry }),
    /** Time added to the clock, which was then `durationMin` long. Sent as `Playback.extensions`. */
    z.object({ type: z.literal('extended'), minutes: z.int(), durationMin: z.int() }),
    z.object({ type: z.literal('ended') }),
  ]),
});
export type TimelineEvent = z.infer<typeof TimelineEvent>;

export const REPORT_DIMENSIONS = [
  'problem_solving',
  'coding',
  'communication',
  'testing',
  'complexity_analysis',
] as const;

export const QUANT_REPORT_DIMENSIONS = [
  'structuring',
  'correctness',
  'communication',
  'speed',
  'independence',
] as const;

export const ReportDimension = z.enum([
  ...REPORT_DIMENSIONS,
  'structuring',
  'correctness',
  'speed',
  'independence',
]);
export type ReportDimension = z.infer<typeof ReportDimension>;

export const ReportAssessment = z.object({
  recommendation: z.enum(['strong_hire', 'hire', 'lean_hire', 'lean_no_hire', 'no_hire']),
  summary: z.string(),
  scores: z.array(
    z.object({
      dimension: ReportDimension,
      score: z.int().min(1).max(4),
      evidence: z.string(),
    }),
  ),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
});
export type ReportAssessment = z.infer<typeof ReportAssessment>;

export const Report = z.object({
  padId: Id,
  status: z.enum(['pending', 'ready', 'failed']),
  generatedAt: IsoDate.nullable(),
  stats: z.object({
    durationSec: z.int(),
    runs: z.int().nullable(),
    submissions: z.int().nullable(),
    accepted: z.boolean().nullable(),
    candidateMessages: z.int(),
    interviewerMessages: z.int(),
    /** The length first set, and what was added to it on the way. Absent in older reports. */
    plannedMin: z.int().nullable().optional(),
    addedMin: z.int().optional(),
  }),
  assessment: ReportAssessment.nullable(),
  assessmentUnavailable: z
    .enum(['interviewer_off', 'no_key', 'key_rejected', 'failed', 'not_requested'])
    .nullable(),
  /**
   * `aiLimitReason` while a daily cap of the owner's keeps a missing assessment from being
   * written; for the owner only. Not a value of `assessmentUnavailable`: a tab of an earlier
   * build refuses a report with a value it does not know.
   */
  assessmentLimit: z.string().nullable().default(null),
  hostNotes: z.string().nullable().default(null),
  /**
   * Every problem of a hosted room that used more than one, in the order they came up; otherwise
   * empty. `stats.accepted` is about the pad's last problem alone, the run counts about all.
   */
  problems: z.array(z.object({ slug: Slug, title: z.string(), solved: z.boolean() })).default([]),
  quant: QuantReport.nullable().default(null),
});
export type Report = z.infer<typeof Report>;

export const PadDetail = z.object({
  pad: Pad,
  role: PadRole,
  problem: ProblemDetail.nullable(),
  members: z.array(PadMember).default([]),
  messages: z.array(Message),
  runs: z.array(Run),
  assessment: PadAssessment.nullable().default(null),
  interviewerAvailable: z.boolean(),
  /** The pad owner's key state; collaborators see this, never anything about the key itself. */
  interviewerKey: AiKeyState,
  interviewerModel: InterviewerModel.nullable().default(null),
  interviewerPaused: InterviewerPause.nullable().default(null),
  round: QuantRoundView.nullable().default(null),
  interview: PadInterview.nullable().default(null),
  feedback: PadFeedback.nullable().default(null),
  /** The viewer is an observer of the room. */
  observer: z.boolean().optional(),
  next: NextRoom.nullable().default(null),
  /** The server's time as it answered, to judge the clocks above by. */
  now: IsoDate.optional(),
});
export type PadDetail = z.infer<typeof PadDetail>;

/**
 * Solving a problem alone: a coding pad no interviewer, AI or human, ever took part in. Turning
 * the AI off part way leaves an interview an interview, hence `interviewerSpoke` (there is a
 * message of role `interviewer`) next to the setting.
 */
export const isSolo = (
  pad: Pick<Pad, 'kind' | 'format' | 'interviewId' | 'interviewer'>,
  interviewerSpoke: boolean,
): boolean =>
  pad.kind === 'practice' &&
  pad.format === 'coding' &&
  pad.interviewId === null &&
  !pad.interviewer.enabled &&
  !interviewerSpoke;

export const PadSummary = Pad.pick({
  id: true,
  title: true,
  kind: true,
  format: true,
  problemSlug: true,
  language: true,
  status: true,
  startedAt: true,
  endedAt: true,
  interviewId: true,
  titled: true,
}).extend({
  problemTitle: z.string().nullable(),
  difficulty: Difficulty.nullable(),
  accepted: z.boolean(),
  role: PadRole,
  observer: z.boolean().optional(),
  /** See `isSolo`. */
  solo: z.boolean().default(false),
  quantPath: QuantPath.nullable().default(null),
  durationMin: z.int().nullable().default(null),
  /** A room's other members, by name. */
  people: z.array(z.string()).optional(),
});
export type PadSummary = z.infer<typeof PadSummary>;

export const DeletePadResponse = z.object({ padId: Id, removed: z.enum(['pad', 'membership']) });
export type DeletePadResponse = z.infer<typeof DeletePadResponse>;

export const Playback = z.object({
  updates: z.array(
    z.object({ seq: z.int(), at: IsoDate, update: z.string().describe('base64 Yjs update') }),
  ),
  events: z.array(TimelineEvent),
  /** Apart from `events`: a tab from before would refuse the whole playback over a type it lacks. */
  extensions: z.array(TimelineEvent).default([]),
  messages: z.array(Message),
});
export type Playback = z.infer<typeof Playback>;

export const YDOC = {
  name: (padId: string) => `pad:${padId}`,
  code: (language: Language) => `code:${language}`,
  notes: 'notes',
  drawing: 'drawing',
  stash: 'stash',
  stashKey: (problemSlug: string | null, language: Language) => `${problemSlug ?? ''}:${language}`,
} as const;
