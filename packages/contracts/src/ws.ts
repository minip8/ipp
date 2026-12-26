/**
 * Pad event channel: one WebSocket per open pad at  <WS_URL>/ws/pads/<padId>?ticket=<ticket>
 * (ticket from POST /api/ws-ticket; single use, 30 s). JSON text frames, one event per frame.
 * The collaborative editor uses a separate Hocuspocus socket at <WS_URL>/collab.
 */
import { z } from 'zod';
import { AiKeyState, InterviewerModel, InterviewerPause } from './ai';
import { Id, Language } from './common';
import { JudgeProgress } from './judge';
import { Message, NextRoom, Pad, PadFeedback, PadMember } from './pad';
import { ProblemDetail } from './problem';
import { QuantRoundView } from './quant-round';
import { Run } from './run';

export const ServerEvent = z.discriminatedUnion('type', [
  z.object({ type: z.literal('run.created'), run: Run }),
  z.object({ type: z.literal('run.progress'), runId: Id, event: JudgeProgress.shape.event }),
  z.object({ type: z.literal('run.finished'), run: Run }),
  z.object({ type: z.literal('message.created'), message: Message }),
  z.object({ type: z.literal('message.delta'), messageId: Id, delta: z.string() }),
  /**
   * What was streamed under this id will not be posted (the turn was aborted, refused or stayed
   * silent): drop it. Never sent for a message that was created.
   */
  z.object({ type: z.literal('message.discarded'), messageId: Id }),
  z.object({ type: z.literal('interviewer.thinking'), active: z.boolean() }),
  z.object({
    type: z.literal('interviewer.status'),
    key: AiKeyState,
    model: InterviewerModel.nullable().optional(),
    /** Absent: unchanged. */
    paused: InterviewerPause.nullable().optional(),
  }),
  z.object({
    type: z.literal('pad.updated'),
    pad: Pad,
    /** Who changed the language, when that is what changed. */
    by: z.string().optional(),
  }),
  z.object({ type: z.literal('pad.problem'), pad: Pad, problem: ProblemDetail.nullable() }),
  /** Someone new, or a member whose name changed. */
  z.object({ type: z.literal('member.joined'), member: PadMember }),
  z.object({ type: z.literal('member.left'), userId: z.string() }),
  z.object({ type: z.literal('pad.feedback'), feedback: PadFeedback }),
  z.object({ type: z.literal('pad.next'), next: NextRoom }),
  z.object({ type: z.literal('round.updated'), round: QuantRoundView }),
  z.object({ type: z.literal('error'), code: z.string(), message: z.string() }),
  z.object({ type: z.literal('pong') }),
]);
export type ServerEvent = z.infer<typeof ServerEvent>;

export const ClientEvent = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('chat.send'),
    text: z.string().min(1),
    via: z.enum(['text', 'voice']).default('text'),
  }),
  z.object({
    type: z.literal('telemetry'),
    kind: z.enum(['paste', 'blur']),
    chars: z.int().optional(),
    ms: z.int().optional(),
  }),
  z.object({ type: z.literal('language'), language: Language }),
  z.object({ type: z.literal('ping') }),
]);
export type ClientEvent = z.infer<typeof ClientEvent>;

export const WsTicketRequest = z.object({ padId: Id });
export const WsTicketResponse = z.object({ ticket: z.string(), expiresInSec: z.int() });

/** What the interviewer says when its model gave no answer; the pad then offers to send again. */
export const REPLY_FAILED =
  'Sorry, I lost my train of thought there for a second (connection hiccup). Could you say that again?';
export const GAME_REPLY_FAILED = REPLY_FAILED.replace('?', ', or post your market again?');
export const isReplyFailed = (text: string): boolean =>
  text === REPLY_FAILED || text === GAME_REPLY_FAILED;
