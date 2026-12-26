import { randomUUID } from 'node:crypto';
import {
  ChangeProblemRequest,
  CloseQuantQuestionRequest,
  CreatePadRequest,
  CreateQuantPadRequest,
  cleanName,
  createHostedRound,
  createQuantRound,
  type DeletePadResponse,
  ExtendPadRequest,
  HostBankQuery,
  type HostNotes,
  type HostRoundView,
  type HostView,
  type InviteInfo,
  isExtendable,
  JoinGuestRequest,
  type Language,
  ownPick,
  type PadDetail,
  type PadFeedback,
  type Playback,
  PoseOwnQuestionRequest,
  PoseQuantQuestionRequest,
  PostQuantQuoteRequest,
  QUANT_HOSTED_HINTS_MAX,
  QUANT_HOSTED_QUESTIONS_MAX,
  QUANT_PATH_INFO,
  QUANT_QUEUE_MAX,
  type QuantHostStep,
  type QuantRefusal,
  QuantSecondOpinionRequest,
  quantPhase,
  RecordQuantFollowUpRequest,
  RecordQuantHintRequest,
  type Report,
  ReviewRequest,
  type RoomAccess,
  RoomClockRequest,
  SendFeedbackRequest,
  SetQuantVerdictRequest,
  UndoQuantHintRequest,
  UpdateHostNotesRequest,
  UpdatePadRequest,
  UpdateQuantQueueRequest,
} from '@ipp/contracts';
import {
  messages,
  padMembers,
  pads,
  padUpdates,
  problems,
  reports,
  runs,
  timelineEvents,
  user as users,
} from '@ipp/db';
import { and, arrayContains, asc, eq, type SQL, sql } from '@ipp/db/orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { overDailyLimit } from '../ai/limits';
import { padAssessmentOf } from '../assessments/service';
import type { SessionUser } from '../auth';
import type { Ctx } from '../context';
import { type C, type Env, parseBody, requireAccount, requireUser } from '../http/app';
import { badRequest, conflict, forbidden, HttpError, notFound, rateLimited } from '../http/errors';
import { padInterviewOf } from '../interviews/service';
import { insertPad, insertQuantPad, padCreateLimit } from '../pads/create';
import { padSummaries, recentPads } from '../pads/list';
import { problemsSoFar, problemsUsed } from '../pads/problems-used';
import type { PadRow } from '../pads/service';
import {
  addObserverLink,
  announceName,
  assertLanguageOffered,
  byLink,
  changeClock,
  changeLanguage,
  changeProblem,
  computeStats,
  deletePad,
  endPad,
  generateAssessment,
  joinByLink,
  leavePad,
  nextRoom,
  padForMember,
  padForParticipant,
  padMembersOf,
  publicProblem,
  removeMember,
  replaceLink,
  wrongFormat,
} from '../pads/service';
import { assembleForUser } from '../quant/assemble';
import {
  activeBankQuestion,
  assertQueueable,
  hostRoundView,
  poseOf,
  quantRoomHasRecord,
  searchBank,
} from '../quant/room';
import { applyHostStep, loadRound, postQuote, quantReport, roundView } from '../quant/round';
import { toPublicRun } from '../runs/redact';
import { eventView, messageView, padView, roleView, storedRun } from '../views';

const JoinRequest = z.object({ shareToken: z.string().min(1).max(200) });

const QUOTE_REFUSALS: Partial<Record<QuantRefusal, string>> = {
  ended: 'The round is over',
  wrong_phase: 'The round has not started yet',
  wrong_index: 'That question is no longer the current one',
  not_game: 'The current question takes no quotes',
  wrong_mode: 'This interview takes no quotes',
  bad_quote:
    'That market cannot be posted: prices on the tick, the bid below the offer, and a whole size up to the maximum',
  quote_limit: 'No quotes are left on this game',
  game_settled: 'This game has settled',
  stale: 'The round changed in the meantime; try again',
};

const quoteRefused = (reason: QuantRefusal) =>
  conflict(reason, QUOTE_REFUSALS[reason] ?? 'The quote was refused');

const HOST_REFUSALS: Partial<Record<QuantRefusal, string>> = {
  already_posed: 'That question was already asked in this interview',
  not_open: 'No question is open',
  wrong_index: 'That question is not the one open (or not one asked here)',
  hint_rung: 'That is not the next hint of this question',
  hint_limit: `At most ${QUANT_HOSTED_HINTS_MAX} hints can be recorded on one question`,
  follow_up_used: 'The follow-up was already recorded',
  not_closed: 'That question is still open, or was never asked',
  has_verdict: 'That question already has a verdict, and the interview has ended',
  question_limit: `At most ${QUANT_HOSTED_QUESTIONS_MAX} questions can be asked in one interview`,
  queue_limit: `At most ${QUANT_QUEUE_MAX} questions can be queued`,
  invalid: 'That cannot be recorded',
  stale: 'The round changed in the meantime; try again',
};

const hostRefused = (reason: QuantRefusal) =>
  reason === 'ended'
    ? conflict('pad_ended', 'This interview has ended')
    : conflict(reason, HOST_REFUSALS[reason] ?? 'The round refused that');

type ReportRow = typeof reports.$inferSelect;

export function padRoutes(ctx: Ctx) {
  const r = new Hono<Env>();
  const { db } = ctx;

  async function roomForHost(c: C): Promise<{ pad: PadRow; user: SessionUser }> {
    const user = requireAccount(c);
    const { pad, role } = await padForMember(ctx, c.req.param('id') ?? '', user.id);
    if (pad.kind !== 'room' || role !== 'owner')
      throw forbidden('Only the host of a room can do this');
    return { pad, user };
  }

  /** The pad, for its host, when it is a quant room: the round's host-only routes. */
  async function quantRoomForHost(c: C): Promise<{ pad: PadRow; user: SessionUser }> {
    const out = await roomForHost(c);
    if (out.pad.format !== 'quant')
      throw conflict('wrong_format', 'Only a quant room has questions to pose');
    return out;
  }

  async function hostRound(padId: string): Promise<HostRoundView> {
    const view = await hostRoundView(ctx, padId);
    if (!view) throw notFound('Round');
    return view;
  }

  async function hostStep(pad: PadRow, userId: string, step: QuantHostStep) {
    const out = await applyHostStep(ctx, pad.id, userId, step);
    if (!out.ok) throw hostRefused(out.reason);
    return hostRound(pad.id);
  }

  /** A question posed is a message in the chat. */
  async function poseLimit(userId: string): Promise<void> {
    const l = ctx.config.limits.chat;
    const wait = await ctx.limiter.hit([
      { key: `chat:u:${userId}:burst`, ...l.userBurst },
      { key: `chat:u:${userId}:day`, ...l.userDaily },
    ]);
    if (wait > 0) throw rateLimited(wait);
  }

  async function hostEventLimit(userId: string): Promise<void> {
    const wait = await ctx.limiter.hit([
      { key: `hostround:u:${userId}`, ...ctx.config.limits.padEvents.userBurst },
    ]);
    if (wait > 0) throw rateLimited(wait);
  }

  async function inviteLimit(c: C): Promise<void> {
    const l = ctx.config.limits.invites;
    const ip = c.get('ip');
    const wait = await ctx.limiter.hit([
      { key: `invite:ip:${ip}:burst`, ...l.ipBurst },
      { key: `invite:ip:${ip}:day`, ...l.ipDaily },
    ]);
    if (wait > 0) throw rateLimited(wait);
  }

  /** An empty name gives a room back the one it would have had. */
  async function titleOf(pad: PadRow, title: string): Promise<Pick<PadRow, 'title' | 'titled'>> {
    if (title) return { title, titled: true };
    if (pad.kind !== 'room') return { title: pad.title, titled: pad.titled };
    if (pad.format === 'quant') return { title: 'Quant interview', titled: false };
    const [problem] = pad.problemSlug
      ? await db
          .select({ title: problems.title })
          .from(problems)
          .where(eq(problems.slug, pad.problemSlug))
      : [];
    return { title: problem?.title ?? 'Interview room', titled: false };
  }

  /** Null for a stranger: the link alone must not tell them the pad's id. */
  async function membershipOf(
    padId: string,
    user: SessionUser | null,
  ): Promise<InviteInfo['member']> {
    if (!user) return null;
    const [row] = await db
      .select({ role: padMembers.role })
      .from(padMembers)
      .where(and(eq(padMembers.padId, padId), eq(padMembers.userId, user.id)));
    return row ? { padId, role: roleView(row.role).role } : null;
  }

  /** The ended room a new one follows: its creator was the candidate there, and hosts this one. */
  async function followedRoom(user: SessionUser, body: CreatePadRequest): Promise<PadRow | null> {
    if (!body.follows) return null;
    const { pad, role } = await padForMember(ctx, body.follows, user.id);
    if (body.kind !== 'room' || pad.kind !== 'room')
      throw badRequest('Only a room can follow a room', 'validation_error');
    if (role !== 'collaborator')
      throw forbidden('Only someone who was interviewed there can take the next turn');
    if (pad.status !== 'ended') throw conflict('pad_active', 'That interview has not ended yet');
    return pad;
  }

  /** Its link goes to the host of the room before, and to nobody else who was in it. */
  function announceNext(followed: PadRow | null, user: SessionUser, row: PadRow): void {
    if (!followed) return;
    const next = { hostName: user.name, shareToken: row.shareToken };
    for (const userId of [followed.ownerId, user.id])
      ctx.rooms.broadcast(
        followed.id,
        { type: 'pad.next', next: { ...next, mine: userId === user.id } },
        userId,
      );
  }

  r.post('/pads', async (c) => {
    const user = requireAccount(c);
    const body = await parseBody(c, CreatePadRequest);
    const followed = await followedRoom(user, body);
    if (body.format === 'quant') return c.json(await createQuantRoom(user, body, followed));
    if (body.queue) throw badRequest('Only a quant room has a queue', 'validation_error');
    const language: Language = body.language ?? 'python';
    if (body.blank && body.kind !== 'room')
      throw badRequest('Only an interview room can start without a problem', 'validation_error');
    if (body.blank && (body.problemSlug || body.random))
      throw badRequest('A blank room takes no problem', 'validation_error');
    await padCreateLimit(ctx, user.id);

    let problem: typeof problems.$inferSelect | undefined;
    if (body.blank) {
    } else if (body.problemSlug) {
      [problem] = await db
        .select()
        .from(problems)
        .where(and(eq(problems.slug, body.problemSlug), eq(problems.active, true)));
    } else {
      const where: SQL[] = [eq(problems.active, true)];
      if (body.random?.difficulty) where.push(eq(problems.difficulty, body.random.difficulty));
      if (body.random?.tag) where.push(arrayContains(problems.tags, [body.random.tag]));
      where.push(arrayContains(problems.languages, [language]));
      [problem] = await db
        .select()
        .from(problems)
        .where(and(...where))
        .orderBy(sql`random()`)
        .limit(1);
    }
    if (!problem && !body.blank) throw notFound('Problem');
    if (problem) assertLanguageOffered(problem, language);

    const row = await db.transaction((tx) =>
      insertPad(tx, {
        ownerId: user.id,
        title:
          body.title?.trim() || problem?.title || (body.kind === 'room' ? 'Interview room' : ''),
        titled: Boolean(body.title?.trim()),
        kind: body.kind,
        clockWaiting: body.kind === 'room',
        followsId: followed?.id ?? null,
        problemSlug: problem?.slug ?? null,
        language,
        durationMin: body.durationMin,
        interviewer:
          body.kind === 'room'
            ? { ...body.interviewer, enabled: false, voice: false }
            : body.interviewer,
      }),
    );
    announceNext(followed, user, row);
    return c.json(padView(row, user.id));
  });

  async function createQuantRoom(
    user: SessionUser,
    body: CreatePadRequest,
    followed: PadRow | null,
  ) {
    if (body.kind !== 'room')
      throw badRequest(
        'A quant pad here is a room; a practice quant round is POST /api/pads/quant',
        'validation_error',
      );
    if (body.problemSlug || body.random || body.blank)
      throw badRequest('A quant room takes no problem', 'validation_error');
    const queue = body.queue ?? [];
    await assertQueueable(ctx, queue);
    await padCreateLimit(ctx, user.id);
    const row = await db.transaction((tx) =>
      insertQuantPad(
        tx,
        {
          ownerId: user.id,
          title: body.title?.trim() || 'Quant interview',
          titled: Boolean(body.title?.trim()),
          kind: 'room',
          clockWaiting: true,
          followsId: followed?.id ?? null,
          durationMin: body.durationMin,
          interviewer: { ...body.interviewer, enabled: false, voice: false },
        },
        createHostedRound(queue),
      ),
    );
    announceNext(followed, user, row);
    return padView(row, user.id);
  }

  // A live quant round: a practice pad with no problem and no code, run by the AI interviewer
  // on the owner's key, so it cannot start without one.
  r.post('/pads/quant', async (c) => {
    const user = requireAccount(c);
    const body = await parseBody(c, CreateQuantPadRequest);
    await padCreateLimit(ctx, user.id);
    if ((await ctx.ai.keyState(user.id)) !== 'active')
      throw conflict('ai_key_missing', 'Add your AI API key first: the interviewer runs the round');
    const picks = await assembleForUser(ctx, user.id, body.path, body.durationMin, {
      includeGame: body.includeGame,
    });
    const row = await db.transaction((tx) =>
      insertQuantPad(
        tx,
        {
          ownerId: user.id,
          title: body.title?.trim() || `${QUANT_PATH_INFO[body.path].label} quant round`,
          kind: 'practice',
          durationMin: body.durationMin,
          interviewer: { ...body.interviewer, enabled: true },
        },
        createQuantRound(body.path, body.durationMin, picks),
      ),
    );
    return c.json(padView(row, user.id));
  });

  r.post('/pads/:id/round/quote', async (c) => {
    const user = requireUser(c);
    const body = await parseBody(c, PostQuantQuoteRequest);
    const { pad } = await padForParticipant(ctx, c.req.param('id'), user.id);
    if (pad.format !== 'quant')
      throw conflict('wrong_format', 'Only a quant round has a market to quote');
    if (pad.status !== 'active') throw quoteRefused('ended');
    const l = ctx.config.limits.chat;
    const wait = await ctx.limiter.hit([
      { key: `chat:u:${user.id}:burst`, ...l.userBurst },
      { key: `chat:u:${user.id}:day`, ...l.userDaily },
    ]);
    if (wait > 0) throw rateLimited(wait);
    const out = await postQuote(ctx, pad.id, user.id, body);
    if (!out.ok) throw quoteRefused(out.reason);
    ctx.ai.trigger(pad.id, {
      type: 'candidate_message',
      text: out.message.text,
      via: 'text',
      userId: user.id,
    });
    return c.json(out.view);
  });

  r.get('/pads', async (c) => {
    const user = requireAccount(c);
    const problem = c.req.query('problem');
    return c.json(
      problem === undefined
        ? await recentPads(ctx, user.id)
        : await padSummaries(ctx, user.id, { where: eq(pads.problemSlug, problem) }),
    );
  });

  r.get('/pads/invite/:token', async (c) => {
    await inviteLimit(c);
    const token = c.req.param('token');
    if (token.length > 200) throw notFound('Invite');
    const [row] = await db
      .select({ pad: pads, hostName: users.name })
      .from(pads)
      .innerJoin(users, eq(users.id, pads.ownerId))
      .where(byLink(token));
    if (!row) throw notFound('Invite');
    const info: InviteInfo = {
      kind: row.pad.kind,
      format: row.pad.format,
      title: row.pad.title,
      hostName: row.hostName,
      status: row.pad.status,
      member: await membershipOf(row.pad.id, c.get('user')),
      ...(row.pad.observerToken === token ? { observer: true } : {}),
    };
    return c.json(info);
  });

  r.post('/pads/join', async (c) => {
    const user = requireUser(c);
    await inviteLimit(c);
    const { shareToken } = await parseBody(c, JoinRequest);
    const [pad] = await db.select().from(pads).where(byLink(shareToken));
    if (!pad) throw notFound('Pad');
    if (user.guest && pad.kind !== 'room')
      throw new HttpError(403, 'account_required', 'Sign in with an account to join this pad');
    return c.json({ padId: await joinByLink(ctx, shareToken, user.id) });
  });

  // Without an account: a name is enough to enter a room. This is the only place guest users
  // are created, and only for a link that leads to an active room.
  r.post('/pads/join-guest', async (c) => {
    await inviteLimit(c);
    const body = await parseBody(c, JoinGuestRequest);
    const name = cleanName(body.name);
    if (!name) throw badRequest('Enter your name', 'validation_error');
    const [pad] = await db.select().from(pads).where(byLink(body.shareToken));
    if (pad?.kind !== 'room') throw notFound('Invite');
    const current = c.get('user');
    if (current) {
      const padId = await joinByLink(ctx, body.shareToken, current.id);
      if (current.guest && current.name !== name) {
        await db.update(users).set({ name, updatedAt: new Date() }).where(eq(users.id, current.id));
        await announceName(ctx, current.id, name);
      }
      return c.json({ padId });
    }
    if (pad.status !== 'active') throw conflict('pad_ended', 'This interview has ended');
    const l = ctx.config.limits.auth;
    const wait = await ctx.limiter.hit([
      { key: `auth:ip:${c.get('ip')}:burst`, ...l.ipBurst },
      { key: `auth:ip:${c.get('ip')}:day`, ...l.ipDaily },
    ]);
    if (wait > 0) throw rateLimited(wait);
    const res = await ctx.auth.api.signInAnonymous({
      headers: c.req.raw.headers,
      asResponse: true,
    });
    const created = (await res.json().catch(() => null)) as { user?: { id?: string } } | null;
    const guestId = created?.user?.id;
    if (!res.ok || !guestId) {
      ctx.log.error({ status: res.status }, 'creating a guest failed');
      throw new HttpError(500, 'internal', 'Could not join the interview');
    }
    await db.update(users).set({ name }).where(eq(users.id, guestId));
    try {
      await joinByLink(ctx, body.shareToken, guestId);
    } catch (err) {
      // Full, just ended, or the link was just replaced: do not leave a guest behind that belongs to no room.
      await db.delete(users).where(and(eq(users.id, guestId), eq(users.isAnonymous, true)));
      throw err;
    }
    for (const cookie of res.headers.getSetCookie())
      c.header('set-cookie', cookie, { append: true });
    return c.json({ padId: pad.id });
  });

  r.get('/pads/:id', async (c) => {
    const user = requireUser(c);
    const { pad, role } = await padForMember(ctx, c.req.param('id'), user.id);
    const [row] = pad.problemSlug
      ? await db.select().from(problems).where(eq(problems.slug, pad.problemSlug))
      : [];
    if (pad.problemSlug && !row) throw notFound('Problem');
    const roomCandidate = pad.kind === 'room' && role !== 'owner';
    const [problem, members, msgs, runRows, key, round, interview, assessment, paused, next] =
      await Promise.all([
        publicProblem(ctx, row ?? null),
        padMembersOf(ctx, pad.id),
        db
          .select()
          .from(messages)
          .where(eq(messages.padId, pad.id))
          .orderBy(asc(messages.createdAt)),
        db.select().from(runs).where(eq(runs.padId, pad.id)).orderBy(asc(runs.createdAt)),
        roomCandidate
          ? ({ key: 'missing', model: null } as const)
          : ctx.ai.padModel(pad.ownerId, pad.interviewer),
        pad.format === 'quant'
          ? roundView(ctx, pad.id, { bankIds: pad.status === 'ended' && !roomCandidate })
          : null,
        padInterviewOf(ctx, pad, user.id),
        padAssessmentOf(ctx, pad, user.id),
        pad.status === 'active' ? ctx.ai.pauseOf(pad) : null,
        nextRoom(ctx, pad, { id: user.id, role }),
      ]);
    const detail: PadDetail = {
      pad: padView(pad, user.id),
      ...roleView(role),
      problem,
      members,
      assessment,
      messages: msgs.map(messageView),
      runs: runRows.map((r) => toPublicRun(storedRun(r))),
      interviewerAvailable: key.key === 'active',
      interviewerKey: key.key,
      interviewerModel: key.model,
      interviewerPaused: paused,
      round,
      interview,
      feedback: pad.status === 'ended' && role !== 'observer' ? pad.feedback : null,
      next,
      now: new Date().toISOString(),
    };
    return c.json(detail);
  });

  r.post('/pads/:id/problem', async (c) => {
    const { pad, user } = await roomForHost(c);
    const body = await parseBody(c, ChangeProblemRequest);
    if (pad.format === 'quant') throw wrongFormat('problem');
    if (pad.status !== 'active') throw conflict('pad_ended', 'This pad has ended');
    const [next] = body.problemSlug
      ? await db
          .select()
          .from(problems)
          .where(and(eq(problems.slug, body.problemSlug), eq(problems.active, true)))
      : [];
    if (body.problemSlug && !next) throw notFound('Problem');
    if ((next?.slug ?? null) === pad.problemSlug)
      return c.json({
        pad: padView(pad, user.id),
        problem: await publicProblem(ctx, next ?? null),
      });
    const wait = await ctx.limiter.hit([
      { key: `problem:u:${user.id}`, ...ctx.config.limits.problemChange.userBurst },
    ]);
    if (wait > 0) throw rateLimited(wait);
    const changed = await changeProblem(ctx, pad, next ?? null);
    if (!changed) throw conflict('pad_changed', 'The pad changed in the meantime; try again');
    const [row] = await db.select().from(pads).where(eq(pads.id, pad.id));
    return c.json({ pad: row ? padView(row, user.id) : changed.pad, problem: changed.problem });
  });

  r.get('/pads/:id/host', async (c) => {
    const { pad } = await roomForHost(c);
    const [problem] = pad.problemSlug
      ? await db
          .select({
            slug: problems.slug,
            interviewerNotes: problems.interviewerNotes,
            referenceSolutions: problems.referenceSolutions,
          })
          .from(problems)
          .where(eq(problems.slug, pad.problemSlug))
      : [];
    const view: HostView = {
      problem: problem ?? null,
      notes: pad.hostNotes,
      notesVersion: pad.hostNotesVersion,
      used: pad.format === 'coding' ? await problemsSoFar(ctx, pad) : [],
      round: pad.format === 'quant' ? await hostRoundView(ctx, pad.id) : null,
    };
    return c.json(view);
  });

  r.get('/pads/:id/host/round/bank', async (c) => {
    const { pad, user } = await quantRoomForHost(c);
    const parsed = HostBankQuery.safeParse(c.req.query());
    if (!parsed.success) throw badRequest('Invalid search', 'validation_error');
    const wait = await ctx.limiter.hit([
      { key: `hostbank:u:${user.id}`, ...ctx.config.limits.padEvents.userBurst },
    ]);
    if (wait > 0) throw rateLimited(wait);
    const row = await loadRound(ctx, pad.id);
    if (!row) throw notFound('Round');
    return c.json(await searchBank(ctx, row.state, parsed.data));
  });

  r.put('/pads/:id/host/round/queue', async (c) => {
    const { pad, user } = await quantRoomForHost(c);
    const { questionIds, was } = await parseBody(c, UpdateQuantQueueRequest);
    if (pad.status !== 'active') throw hostRefused('ended');
    await hostEventLimit(user.id);
    await assertQueueable(ctx, questionIds);
    return c.json(await hostStep(pad, user.id, { type: 'queue', questionIds, was }));
  });

  r.post('/pads/:id/host/round/pose', async (c) => {
    const { pad, user } = await quantRoomForHost(c);
    const { questionId } = await parseBody(c, PoseQuantQuestionRequest);
    if (pad.status !== 'active') throw hostRefused('ended');
    await poseLimit(user.id);
    const entry = await activeBankQuestion(ctx, questionId);
    return c.json(await hostStep(pad, user.id, { type: 'pose', pick: poseOf(entry) }));
  });

  r.post('/pads/:id/host/round/pose-own', async (c) => {
    const { pad, user } = await quantRoomForHost(c);
    const own = await parseBody(c, PoseOwnQuestionRequest);
    if (pad.status !== 'active') throw hostRefused('ended');
    await poseLimit(user.id);
    return c.json(await hostStep(pad, user.id, { type: 'pose', pick: ownPick(randomUUID(), own) }));
  });

  r.post('/pads/:id/host/round/hint', async (c) => {
    const { pad, user } = await quantRoomForHost(c);
    const { index, rung } = await parseBody(c, RecordQuantHintRequest);
    if (pad.status !== 'active') throw hostRefused('ended');
    await hostEventLimit(user.id);
    return c.json(await hostStep(pad, user.id, { type: 'host_hint', index, rung }));
  });

  r.post('/pads/:id/host/round/hint/undo', async (c) => {
    const { pad, user } = await quantRoomForHost(c);
    const { index, given } = await parseBody(c, UndoQuantHintRequest);
    if (pad.status !== 'active') throw hostRefused('ended');
    await hostEventLimit(user.id);
    return c.json(await hostStep(pad, user.id, { type: 'host_undo_hint', index, given }));
  });

  r.post('/pads/:id/host/round/follow-up', async (c) => {
    const { pad, user } = await quantRoomForHost(c);
    const { index, asked } = await parseBody(c, RecordQuantFollowUpRequest);
    if (pad.status !== 'active') throw hostRefused('ended');
    await hostEventLimit(user.id);
    return c.json(await hostStep(pad, user.id, { type: 'host_follow_up', index, asked }));
  });

  r.post('/pads/:id/host/round/close', async (c) => {
    const { pad, user } = await quantRoomForHost(c);
    const { index, verdict } = await parseBody(c, CloseQuantQuestionRequest);
    if (pad.status !== 'active') throw hostRefused('ended');
    await hostEventLimit(user.id);
    return c.json(await hostStep(pad, user.id, { type: 'host_close', index, verdict }));
  });

  r.put('/pads/:id/host/round/verdict', async (c) => {
    const { pad, user } = await quantRoomForHost(c);
    const { index, verdict } = await parseBody(c, SetQuantVerdictRequest);
    await hostEventLimit(user.id);
    return c.json(await hostStep(pad, user.id, { type: 'host_verdict', index, verdict }));
  });

  // The AI's second opinion on a question (the open one by default): for the host only, on the
  // host's key, never broadcast or stored.
  r.post('/pads/:id/host/round/review', async (c) => {
    const { pad, user } = await quantRoomForHost(c);
    const body = await parseBody(c, QuantSecondOpinionRequest);
    const row = await loadRound(ctx, pad.id);
    if (!row) throw notFound('Round');
    const open = quantPhase(row.state) === 'asking' ? row.state.current : null;
    const index = body.index ?? open;
    if (index === null)
      throw conflict('no_question', 'No question is open: say which one to look at');
    if (!row.state.questions[index]?.posedAt)
      throw conflict('wrong_index', 'That question was not asked in this interview');
    if ((await ctx.ai.keyState(user.id)) !== 'active')
      throw conflict('ai_key_missing', 'Add your AI API key first');
    const l = ctx.config.limits.review;
    const wait = await ctx.limiter.hit([
      { key: `review:u:${user.id}:burst`, ...l.userBurst },
      { key: `review:u:${user.id}:day`, ...l.userDaily },
    ]);
    if (wait > 0) throw rateLimited(wait);
    const out = await ctx.ai.interviewer.reviewQuantRoom(pad.id, {
      index,
      ...(body.question ? { question: body.question } : {}),
    });
    if (out.ok) return c.json(out.review);
    if (out.reason === 'no_key') throw conflict('ai_key_missing', 'Add your AI API key first');
    if (out.reason === 'budget')
      throw new HttpError(429, 'ai_budget', out.message ?? 'The daily AI limit has been reached');
    throw new HttpError(502, 'review_failed', 'The AI could not look at the question just now');
  });

  r.put('/pads/:id/host/notes', async (c) => {
    const { pad } = await roomForHost(c);
    const { notes, baseVersion } = await parseBody(c, UpdateHostNotesRequest);
    const [saved] = await db
      .update(pads)
      .set({ hostNotes: notes, hostNotesVersion: sql`${pads.hostNotesVersion} + 1` })
      .where(
        and(
          eq(pads.id, pad.id),
          baseVersion === undefined ? undefined : eq(pads.hostNotesVersion, baseVersion),
        ),
      )
      .returning({ version: pads.hostNotesVersion });
    if (!saved) throw conflict('notes_changed', 'Your notes were changed on another device');
    const res: HostNotes = { notes, version: saved.version };
    return c.json(res);
  });

  async function roomAccess(padId: string, hostId: string): Promise<RoomAccess> {
    const { pad } = await padForMember(ctx, padId, hostId);
    return { pad: padView(pad, hostId), members: await padMembersOf(ctx, padId) };
  }

  r.delete('/pads/:id/host/members/:userId', async (c) => {
    const { pad, user } = await roomForHost(c);
    await hostEventLimit(user.id);
    await removeMember(ctx, pad.id, c.req.param('userId'));
    return c.json(await roomAccess(pad.id, user.id));
  });

  r.post('/pads/:id/host/clock', async (c) => {
    const { pad, user } = await roomForHost(c);
    const change = await parseBody(c, RoomClockRequest);
    await hostEventLimit(user.id);
    return c.json(padView(await changeClock(ctx, pad.id, change), user.id));
  });

  // A room has `/host/clock`. The timeline and the report say that time was added.
  r.post('/pads/:id/clock', async (c) => {
    const user = requireUser(c);
    const { pad, role } = await padForMember(ctx, c.req.param('id'), user.id);
    const { minutes } = await parseBody(c, ExtendPadRequest);
    if (role !== 'owner') throw forbidden('Only the owner can add time');
    if (pad.format === 'quant') throw wrongFormat('clock that can be extended');
    if (pad.status !== 'active') throw conflict('pad_ended', 'This interview has ended');
    if (!isExtendable(pad, pad.assessmentId !== null))
      throw conflict('clock_limit', 'This clock cannot be made any longer here');
    await hostEventLimit(user.id);
    return c.json(padView(await changeClock(ctx, pad.id, { action: 'extend', minutes }), user.id));
  });

  // The one thing a host writes for the candidates to read, so it may be broadcast.
  r.put('/pads/:id/host/feedback', async (c) => {
    const { pad, user } = await roomForHost(c);
    const { text } = await parseBody(c, SendFeedbackRequest);
    if (pad.status !== 'ended')
      throw conflict('pad_active', 'Feedback can be sent once the interview has ended');
    await hostEventLimit(user.id);
    const feedback: PadFeedback = { text, sentAt: new Date().toISOString() };
    await db.update(pads).set({ feedback }).where(eq(pads.id, pad.id));
    for (const m of await padMembersOf(ctx, pad.id))
      if (!m.observer) ctx.rooms.broadcast(pad.id, { type: 'pad.feedback', feedback }, m.userId);
    return c.json(feedback);
  });

  r.post('/pads/:id/host/invite', async (c) => {
    const { pad, user } = await roomForHost(c);
    await hostEventLimit(user.id);
    await replaceLink(ctx, pad.id);
    return c.json(await roomAccess(pad.id, user.id));
  });

  r.post('/pads/:id/host/observers', async (c) => {
    const { pad, user } = await roomForHost(c);
    await hostEventLimit(user.id);
    await addObserverLink(ctx, pad.id);
    return c.json(await roomAccess(pad.id, user.id));
  });

  // The AI's second opinion on the code as it is now: for the host only, on the host's key,
  // never broadcast or stored.
  r.post('/pads/:id/review', async (c) => {
    const { pad, user } = await roomForHost(c);
    if (pad.format === 'quant') throw wrongFormat('code to review');
    const body = await parseBody(c, ReviewRequest);
    if ((await ctx.ai.keyState(user.id)) !== 'active')
      throw conflict('ai_key_missing', 'Add your AI API key first');
    const l = ctx.config.limits.review;
    const wait = await ctx.limiter.hit([
      { key: `review:u:${user.id}:burst`, ...l.userBurst },
      { key: `review:u:${user.id}:day`, ...l.userDaily },
    ]);
    if (wait > 0) throw rateLimited(wait);
    const out = await ctx.ai.interviewer.reviewSolution(pad.id, body.question || undefined);
    if (out.ok) return c.json(out.review);
    if (out.reason === 'no_key') throw conflict('ai_key_missing', 'Add your AI API key first');
    if (out.reason === 'budget')
      throw new HttpError(429, 'ai_budget', out.message ?? 'The daily AI limit has been reached');
    throw new HttpError(502, 'review_failed', 'The AI could not review the code just now');
  });

  r.patch('/pads/:id', async (c) => {
    const user = requireUser(c);
    const body = await parseBody(c, UpdatePadRequest);
    let { pad, role } = await padForParticipant(ctx, c.req.param('id'), user.id);
    if ((body.title !== undefined || body.interviewer !== undefined) && role !== 'owner') {
      throw forbidden('Only the owner can change the title or interviewer settings');
    }
    // A name helps to find an interview again, so it may still be given after the end.
    const onlyTitle =
      body.title !== undefined && body.language === undefined && body.interviewer === undefined;
    if (pad.status !== 'active' && !onlyTitle) throw conflict('pad_ended', 'This pad has ended');
    if (body.language !== undefined && pad.format === 'quant') throw wrongFormat('language');
    if (body.interviewer?.enabled && pad.assessmentId !== null)
      throw conflict('in_assessment', 'A mock assessment has no interviewer');
    if (body.language !== undefined && body.language !== pad.language) {
      const [problem] = pad.problemSlug
        ? await db
            .select({ title: problems.title, languages: problems.languages })
            .from(problems)
            .where(eq(problems.slug, pad.problemSlug))
        : [];
      if (problem) assertLanguageOffered(problem, body.language);
    }
    if (body.title !== undefined || body.interviewer !== undefined) {
      const [row] = await db
        .update(pads)
        .set({
          ...(body.title !== undefined ? await titleOf(pad, body.title.trim()) : {}),
          ...(body.interviewer !== undefined
            ? {
                interviewer: {
                  ...pad.interviewer,
                  ...body.interviewer,
                  // The AI never joins a room's conversation (a quant room's included), and
                  // always runs a practice quant round.
                  ...(pad.kind === 'room'
                    ? { enabled: false, voice: false }
                    : pad.format === 'quant'
                      ? { enabled: true }
                      : {}),
                },
              }
            : {}),
        })
        .where(eq(pads.id, pad.id))
        .returning();
      if (row) pad = row;
      ctx.ai.invalidate(pad.id);
    }
    if (body.language !== undefined && body.language !== pad.language) {
      const wait = await ctx.limiter.hit([
        { key: `padev:u:${user.id}:${pad.id}`, ...ctx.config.limits.padEvents.userBurst },
      ]);
      if (wait > 0) throw rateLimited(wait);
      pad = (await changeLanguage(ctx, pad.id, body.language, user.id)) ?? pad;
    } else if (body.title !== undefined || body.interviewer !== undefined) {
      ctx.rooms.broadcast(pad.id, { type: 'pad.updated', pad: padView(pad, null) });
    }
    return c.json(padView(pad, user.id));
  });

  r.post('/pads/:id/end', async (c) => {
    const user = requireUser(c);
    const { pad, role } = await padForMember(ctx, c.req.param('id'), user.id);
    if (role !== 'owner') throw forbidden('Only the owner can end the pad');
    const ended = pad.status === 'active' ? await endPad(ctx, pad.id) : null;
    return c.json(padView(ended ?? pad, user.id));
  });

  r.delete('/pads/:id', async (c) => {
    const user = requireUser(c);
    const { pad, role } = await padForMember(ctx, c.req.param('id'), user.id);
    if (role === 'owner' && pad.interviewId !== null)
      throw conflict(
        'in_interview',
        'This pad is a stage of an interview: delete the interview instead',
      );
    if (role === 'owner') await deletePad(ctx, pad.id);
    else await leavePad(ctx, pad.id, user.id);
    const res: DeletePadResponse = {
      padId: pad.id,
      removed: role === 'owner' ? 'pad' : 'membership',
    };
    return c.json(res);
  });

  r.get('/pads/:id/report', async (c) => {
    const user = requireUser(c);
    const { pad, role } = await padForMember(ctx, c.req.param('id'), user.id);
    assertMayReview(pad, role);
    if (pad.status === 'active')
      throw conflict('pad_active', 'The report is available after the pad ends');
    let [row] = await db.select().from(reports).where(eq(reports.padId, pad.id));
    if (!row) {
      const stats = await computeStats(ctx, pad);
      const room = pad.kind === 'room';
      [row] = await db
        .insert(reports)
        .values({
          padId: pad.id,
          status: room ? 'ready' : 'pending',
          stats,
          assessment: null,
          ...(room ? { generatedAt: new Date() } : {}),
        })
        .onConflictDoNothing()
        .returning();
      if (!room)
        void generateAssessment(ctx, pad).catch((err) =>
          ctx.log.error({ err, padId: pad.id }, 'report generation failed'),
        );
      if (!row) [row] = await db.select().from(reports).where(eq(reports.padId, pad.id));
    }
    if (!row) throw notFound('Report');
    return c.json(await reportView(pad, row, role));
  });

  async function reportView(pad: PadRow, row: ReportRow, role: string): Promise<Report> {
    let unavailable: Report['assessmentUnavailable'] = null;
    if (!row.assessment && row.status !== 'pending') {
      if (pad.kind === 'room' && row.status !== 'failed') unavailable = 'not_requested';
      else if (pad.kind !== 'room' && !pad.interviewer.enabled) unavailable = 'interviewer_off';
      else {
        const key = await ctx.ai.keyState(pad.ownerId);
        unavailable = key === 'active' ? 'failed' : key === 'missing' ? 'no_key' : 'key_rejected';
      }
    }
    // Worked out afresh: a report stored before the problems were told apart counted them as one.
    const used =
      pad.kind === 'room' && pad.format === 'coding' ? await problemsUsed(ctx, pad) : null;
    const couldBeWritten = unavailable === 'failed' || unavailable === 'not_requested';
    return {
      padId: pad.id,
      status: row.status,
      generatedAt: row.generatedAt?.toISOString() ?? null,
      stats:
        pad.format === 'quant'
          ? { ...row.stats, runs: null, submissions: null, accepted: null }
          : used
            ? { ...row.stats, accepted: used.accepted }
            : row.stats,
      assessment: row.assessment ?? null,
      assessmentUnavailable: unavailable,
      assessmentLimit:
        couldBeWritten && role === 'owner' ? await overDailyLimit(ctx, pad.ownerId) : null,
      hostNotes: pad.kind === 'room' ? pad.hostNotes : null,
      problems: used?.problems ?? [],
      quant:
        pad.format === 'quant' && pad.status === 'ended' ? await quantReport(ctx, pad.id) : null,
    };
  }

  /** A room's report and playback are the host's: the candidate does not get to read them. */
  function assertMayReview(pad: PadRow, role: string): void {
    if (pad.kind === 'room' && role !== 'owner')
      throw forbidden('Only the host can open the report of an interview room');
  }

  r.post('/pads/:id/report/assessment', async (c) => {
    const user = requireUser(c);
    const { pad, role } = await padForMember(ctx, c.req.param('id'), user.id);
    if (role !== 'owner') throw forbidden('Only the pad owner can request the assessment');
    if (pad.status === 'active')
      throw conflict('pad_active', 'The report is available after the pad ends');
    if (pad.kind !== 'room' && !pad.interviewer.enabled)
      throw conflict('interviewer_off', 'The interviewer was off for this interview');
    const [row] = await db.select().from(reports).where(eq(reports.padId, pad.id));
    if (!row) throw notFound('Report');
    if (row.assessment || row.status === 'pending') return c.json(await reportView(pad, row, role));
    if (pad.kind === 'room' && pad.format === 'quant' && !(await quantRoomHasRecord(ctx, pad.id)))
      throw conflict(
        'nothing_to_assess',
        'Nothing to assess: no question was asked, and the candidate wrote nothing',
      );
    if ((await ctx.ai.keyState(user.id)) !== 'active')
      throw conflict('ai_key_missing', 'Add your AI API key first');
    const over = await overDailyLimit(ctx, user.id);
    if (over) throw conflict('ai_limit_reached', over);
    const wait = await ctx.limiter.hit([
      { key: `assess:u:${user.id}`, ...ctx.config.limits.assessmentRetry.userBurst },
    ]);
    if (wait > 0) throw rateLimited(wait);
    const [pending] = await db
      .update(reports)
      .set({ status: 'pending' })
      .where(and(eq(reports.padId, pad.id), sql`${reports.status} <> 'pending'`))
      .returning();
    if (pending) {
      void generateAssessment(ctx, pad).catch((err) =>
        ctx.log.error({ err, padId: pad.id }, 'report generation failed'),
      );
    }
    return c.json(await reportView(pad, pending ?? row, role));
  });

  r.get('/pads/:id/playback', async (c) => {
    const user = requireUser(c);
    const { pad, role } = await padForMember(ctx, c.req.param('id'), user.id);
    assertMayReview(pad, role);
    await ctx.collab.flushHistory(pad.id).catch(() => {});
    const [updates, events, msgs] = await Promise.all([
      db.select().from(padUpdates).where(eq(padUpdates.padId, pad.id)).orderBy(asc(padUpdates.seq)),
      db
        .select()
        .from(timelineEvents)
        .where(eq(timelineEvents.padId, pad.id))
        .orderBy(asc(timelineEvents.at)),
      db.select().from(messages).where(eq(messages.padId, pad.id)).orderBy(asc(messages.createdAt)),
    ]);
    const added = (e: (typeof events)[number]) => e.event.type === 'extended';
    const playback: Playback = {
      updates: updates.map((u) => ({
        seq: u.seq,
        at: u.at.toISOString(),
        update: Buffer.from(u.update).toString('base64'),
      })),
      events: events.filter((e) => !added(e)).map(eventView),
      extensions: events.filter(added).map(eventView),
      messages: msgs.map(messageView),
    };
    return c.json(playback);
  });

  return r;
}
