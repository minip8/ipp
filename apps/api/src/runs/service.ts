/**
 * Run pipeline, API side:
 *   POST /pads/:id/runs -> validate + caps -> rate limits -> in-flight guard -> queue depth ->
 *   insert run (queued) -> XADD judge:jobs
 *   XREADGROUP judge:results -> finish (idempotent on runId) -> timeline -> WS run.finished
 *   (redacted) -> interviewer run_finished (unredacted)
 *   SUBSCRIBE judge:progress -> WS run.progress (filtered)
 *   watchdog: no result within totalMs + grace -> internal_error
 *   POST /runs/:id/cancel -> finished without a result; the judge is not told, and what it still
 *   sends is ignored. Until then the run counts against its user (`stoppedKey`).
 */
import { randomUUID } from 'node:crypto';
import {
  CAPS,
  type CreateRunRequest,
  composeJudgedSource,
  fitsType,
  type Json,
  JUDGE_KEYS,
  JudgeJob,
  JudgeProgress,
  JudgeResult,
  type JudgeTest,
  limitsForFile,
  limitsForTests,
  type Param,
  type Run,
  type RunMode,
} from '@ipp/contracts';
import { problems, problemTests, runs, timelineEvents } from '@ipp/db';
import { and, asc, eq, isNull, lt, ne } from '@ipp/db/orm';
import { Redis } from 'ioredis';
import type { Ctx } from '../context';
import { badRequest, notFound, rateLimited, tooLarge, unavailable } from '../http/errors';
import { assertLanguageOffered } from '../pads/service';
import { isForeignKeyViolation } from '../pg';
import { storedRun } from '../views';
import { hiddenFailures, publicProgress, toInterviewerRun, toPublicRun } from './redact';

type RunRow = typeof runs.$inferSelect;
type StreamEntry = [id: string, fields: string[]];
type StreamReply = [key: string, entries: StreamEntry[]][] | null;

const MAX_CALLS_PER_CUSTOM_TEST = 100;
export const MAX_RESULT_BYTES = 16 * 1024 * 1024;
const MAX_PROGRESS_BYTES = 64 * 1024;
const JOBS_MAXLEN = 10_000;
/** Stopped runs of one user that the judge may still be busy with before they must wait. */
export const MAX_STOPPED_RUNS = 2;

export class RunService {
  private blocking: Redis | null = null;
  private subscriber: Redis | null = null;
  private stopped = false;
  private loopDone: Promise<void> = Promise.resolve();
  private watchdogTimer: NodeJS.Timeout | null = null;
  private readonly live = new Map<string, { padId: string; mode: RunMode; running: boolean }>();
  /** Stopped runs whose progress is dropped without a look at the database, with their deadline. */
  private readonly stoppedRuns = new Map<string, number>();

  constructor(private readonly ctx: Ctx) {}

  private inflightKey(userId: string) {
    return `${this.ctx.config.redisPrefix}inflight:${userId}`;
  }

  private stoppedKey(userId: string) {
    return `${this.ctx.config.redisPrefix}stopped:${userId}`;
  }

  /**
   * Stopping a run frees its user at once but not the judge, which works on to the run's own
   * limits. Without this, run and stop in turn would get round "one run at a time".
   */
  private async assertStoppedRunsCleared(userId: string): Promise<void> {
    const key = this.stoppedKey(userId);
    await this.ctx.redis.zremrangebyscore(key, '-inf', Date.now());
    if ((await this.ctx.redis.zcard(key)) >= MAX_STOPPED_RUNS)
      throw rateLimited(
        5,
        'runs_stopping',
        'The runs you stopped are still being cleared. Try again in a few seconds.',
      );
  }

  async create(args: {
    userId: string;
    chargeUserId?: string;
    ip: string;
    padId: string;
    problemSlug: string | null;
    body: CreateRunRequest;
  }): Promise<Run> {
    const { ctx } = this;
    const { body, userId, padId } = args;
    if (Buffer.byteLength(body.source, 'utf8') > CAPS.sourceBytes) {
      throw tooLarge(`Source exceeds ${CAPS.sourceBytes} bytes`);
    }
    if (Buffer.byteLength(body.stdin, 'utf8') > CAPS.stdinBytes)
      throw tooLarge(`stdin exceeds ${CAPS.stdinBytes} bytes`);
    if (body.customTests.length > CAPS.customTests)
      throw badRequest(`At most ${CAPS.customTests} custom tests`);

    const [found] = args.problemSlug
      ? await ctx.db.select().from(problems).where(eq(problems.slug, args.problemSlug))
      : [];
    if (args.problemSlug && !found) throw badRequest('Problem not found');
    if (!found && body.mode !== 'file')
      throw badRequest('This room has no problem, so there are no tests to run', 'no_problem');
    if (found && body.mode !== 'file') assertLanguageOffered(found, body.language);
    // Judged modes always have a problem (checked above); `file` runs never read it.
    const problem = found as NonNullable<typeof found>;

    let tests: JudgeTest[] = [];
    let hiddenIds: string[] = [];
    if (body.mode === 'samples' || body.mode === 'submit') {
      const rows = await ctx.db
        .select()
        .from(problemTests)
        .where(eq(problemTests.problemSlug, problem.slug))
        .orderBy(asc(problemTests.idx));
      const chosen = body.mode === 'samples' ? rows.filter((r) => !r.hidden) : rows;
      tests = chosen.map((r) => ({
        id: r.data.id,
        ctorArgs: r.data.ctorArgs,
        calls: r.data.calls,
        expected: r.data.expected,
      }));
      hiddenIds = chosen.filter((r) => r.hidden).map((r) => r.data.id);
    } else if (body.mode === 'custom') {
      if (body.customTests.length === 0) throw badRequest('Custom runs need at least one test');
      const sig = problem.signature;
      const methods = new Map(sig.methods.map((m) => [m.name, m]));
      const invalid = (message: string) => badRequest(message, 'invalid_custom_test');
      tests = body.customTests.map((t, i) => {
        const where = `customTests.${i}`;
        if (t.ctorArgs.length !== sig.ctorParams.length) {
          throw invalid(`${where}: constructor takes ${sig.ctorParams.length} arguments`);
        }
        const assertFits = (params: Param[], args: Json[]) => {
          const bad = params.find((p, k) => !fitsType(p.type, args[k] as Json));
          if (bad) throw invalid(`${where}: ${bad.name} has the wrong type`);
        };
        assertFits(sig.ctorParams, t.ctorArgs);
        if (t.calls.length > MAX_CALLS_PER_CUSTOM_TEST) throw invalid(`${where}: too many calls`);
        if (sig.kind === 'function' && t.calls.length !== 1)
          throw invalid(`${where}: function problems take exactly one call per test`);
        if (t.expected && t.expected.length !== t.calls.length)
          throw invalid(`${where}: give an expected result for every call, or for none`);
        t.calls.forEach((call, k) => {
          const method = methods.get(call.method);
          if (!method) throw invalid(`${where}: unknown method "${call.method}"`);
          if (call.args.length !== method.params.length)
            throw invalid(`${where}: ${call.method} takes ${method.params.length} arguments`);
          assertFits(method.params, call.args);
          if (t.expected && !fitsType(method.returns, t.expected[k] as Json))
            throw invalid(`${where}: the expected result of ${call.method} has the wrong type`);
        });
        return {
          id: `custom-${i + 1}`,
          ctorArgs: t.ctorArgs,
          calls: t.calls,
          expected: t.expected ?? null,
        };
      });
    }
    const limits =
      body.mode === 'file'
        ? limitsForFile(body.language)
        : limitsForTests(body.language, problem.limits);

    const inflightKey = this.inflightKey(userId);
    if (await ctx.redis.exists(inflightKey)) {
      throw rateLimited(2, 'run_in_flight', 'Wait for your current run to finish');
    }
    await this.assertStoppedRunsCleared(userId);
    const l = ctx.config.limits.runs;
    const charged = args.chargeUserId ?? userId;
    const wait = await ctx.limiter.hit([
      { key: `runs:u:${charged}:burst`, ...l.userBurst },
      { key: `runs:u:${charged}:day`, ...l.userDaily },
      { key: `runs:ip:${args.ip}:burst`, ...l.ipBurst },
      { key: `runs:ip:${args.ip}:day`, ...l.ipDaily },
    ]);
    if (wait > 0) throw rateLimited(wait);
    if ((await this.queueDepth()) >= ctx.config.queueMaxDepth) {
      throw unavailable('queue_full', 'The judge is busy; try again shortly');
    }

    const runId = randomUUID();
    const ttlMs = limits.totalMs + ctx.config.timing.runGraceMs + 5000;
    const acquired = await ctx.redis.set(inflightKey, runId, 'PX', ttlMs, 'NX');
    if (acquired !== 'OK')
      throw rateLimited(2, 'run_in_flight', 'Wait for your current run to finish');
    try {
      // Again under the lock: a run may have been stopped since.
      await this.assertStoppedRunsCleared(userId);
    } catch (err) {
      await this.releaseInflight(userId, runId);
      throw err;
    }

    const now = new Date();
    const source =
      body.mode === 'file'
        ? body.source
        : composeJudgedSource(body.language, body.source, problem.harness[body.language]);
    const job: JudgeJob = JudgeJob.parse({
      v: 1,
      runId,
      language: body.language,
      source,
      mode: body.mode === 'file' ? 'file' : 'tests',
      stdin: body.mode === 'file' ? body.stdin : '',
      signature: body.mode === 'file' ? null : problem.signature,
      tests,
      limits,
      enqueuedAt: now.toISOString(),
    });

    try {
      const [row] = await ctx.db
        .insert(runs)
        .values({
          id: runId,
          padId,
          userId,
          problemSlug: args.problemSlug,
          mode: body.mode,
          language: body.language,
          source: body.source,
          status: 'queued',
          hiddenIds,
          testCount: tests.length,
          deadlineAt: new Date(now.getTime() + limits.totalMs + ctx.config.timing.runGraceMs),
          createdAt: now,
        })
        .returning();
      if (!row) throw new Error('run insert failed');
      this.live.set(runId, { padId, mode: body.mode, running: false });
      try {
        await ctx.redis.xadd(
          JUDGE_KEYS.jobsStream,
          'MAXLEN',
          '~',
          JOBS_MAXLEN,
          '*',
          'payload',
          JSON.stringify(job),
        );
      } catch (err) {
        ctx.log.error({ err, runId }, 'enqueue failed');
        await this.finish(this.syntheticFailure(runId, 'The judge queue is unavailable.'));
        throw unavailable('queue_unavailable', 'The judge queue is unavailable');
      }
      const run = toPublicRun(storedRun(row));
      ctx.rooms.broadcast(padId, { type: 'run.created', run });
      ctx.log.info(
        { runId, padId, mode: body.mode, language: body.language, tests: tests.length },
        'run queued',
      );
      return run;
    } catch (err) {
      await this.releaseInflight(userId, runId);
      if (isForeignKeyViolation(err)) throw notFound('Pad');
      throw err;
    }
  }

  async forget(unfinished: { id: string; userId: string }[]): Promise<void> {
    for (const r of unfinished) {
      this.live.delete(r.id);
      await this.releaseInflight(r.userId, r.id);
    }
  }

  async queueDepth(): Promise<number> {
    const { redis } = this.ctx;
    try {
      const groups = (await redis.call('XINFO', 'GROUPS', JUDGE_KEYS.jobsStream)) as unknown[][];
      for (const g of groups) {
        const info: Record<string, unknown> = {};
        for (let i = 0; i + 1 < g.length; i += 2) info[String(g[i])] = g[i + 1];
        if (info.name !== JUDGE_KEYS.jobsGroup) continue;
        const pending = Number(info.pending ?? 0);
        const lag = info.lag;
        if (lag === null || lag === undefined)
          return pending + (await redis.xlen(JUDGE_KEYS.jobsStream));
        return pending + Number(lag);
      }
      return await redis.xlen(JUDGE_KEYS.jobsStream);
    } catch {
      return 0; // stream does not exist yet
    }
  }

  private async releaseInflight(userId: string, runId: string): Promise<void> {
    await this.ctx.redis.eval(
      "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end",
      1,
      this.inflightKey(userId),
      runId,
    );
  }

  syntheticFailure(runId: string, message: string): JudgeResult {
    return {
      v: 1,
      runId,
      verdict: 'internal_error',
      compile: null,
      file: null,
      tests: [],
      message,
      timing: { queueMs: 0, totalMs: 0 },
      sandbox: { runtime: 'none', image: 'none' },
    };
  }

  /** Whoever comes first, a result or a stop, finishes the run; null for whoever comes second. */
  private async settle(runId: string, result: JudgeResult | null): Promise<RunRow | null> {
    const [row] = await this.ctx.db
      .update(runs)
      .set({
        status: 'finished',
        verdict: result?.verdict ?? null,
        result,
        finishedAt: new Date(),
      })
      .where(and(eq(runs.id, runId), ne(runs.status, 'finished')))
      .returning();
    if (row) this.live.delete(row.id);
    return row ?? null;
  }

  /** Puts a finished run in the timeline and tells the pad. False when the pad is gone. */
  private async announce(row: RunRow): Promise<boolean> {
    const pub = toPublicRun(storedRun(row));
    try {
      await this.ctx.db.insert(timelineEvents).values({
        padId: row.padId,
        event: {
          type: 'run',
          runId: row.id,
          mode: row.mode,
          verdict: row.verdict,
          passed: pub.passed,
          total: pub.total,
        },
      });
    } catch (err) {
      if (isForeignKeyViolation(err)) return false;
      throw err;
    }
    this.ctx.rooms.broadcast(row.padId, { type: 'run.finished', run: pub });
    return true;
  }

  /** Stops a run for its pad. Returns the run as it is now, which may be a result that came first. */
  async cancel(runId: string): Promise<Run | null> {
    const { ctx } = this;
    const row = await this.settle(runId, null);
    if (row) {
      const deadline = row.deadlineAt.getTime();
      this.stoppedRuns.set(row.id, deadline);
      const key = this.stoppedKey(row.userId);
      // Before the lock is given back, so that no run can start in between uncounted.
      await ctx.redis.multi().zadd(key, deadline, row.id).pexpireat(key, deadline).exec();
      await this.releaseInflight(row.userId, row.id);
      await this.announce(row);
      ctx.log.info({ runId: row.id, padId: row.padId }, 'run stopped');
      return toPublicRun(storedRun(row));
    }
    const [now] = await ctx.db.select().from(runs).where(eq(runs.id, runId));
    return now ? toPublicRun(storedRun(now)) : null;
  }

  /** The judge is done with a run that was stopped. */
  private async clearStopped(runId: string): Promise<void> {
    this.stoppedRuns.delete(runId);
    const [row] = await this.ctx.db
      .select({ userId: runs.userId })
      .from(runs)
      .where(and(eq(runs.id, runId), isNull(runs.result)));
    if (row) await this.ctx.redis.zrem(this.stoppedKey(row.userId), runId);
  }

  /** Idempotent on runId: the first result wins, later ones are ignored. Returns whether it applied. */
  async finish(result: JudgeResult): Promise<boolean> {
    const { ctx } = this;
    const row = await this.settle(result.runId, result);
    if (!row) {
      await this.clearStopped(result.runId);
      return false;
    }
    await this.releaseInflight(row.userId, row.id);
    if (!(await this.announce(row))) return false;
    const stored = storedRun(row);
    ctx.ai.trigger(row.padId, {
      type: 'run_finished',
      run: toInterviewerRun(stored),
      hiddenFailures: hiddenFailures(stored),
    });
    ctx.log.info({ runId: row.id, verdict: row.verdict, total: row.testCount }, 'run finished');
    return true;
  }

  async start(): Promise<void> {
    const { ctx } = this;
    const opts = { maxRetriesPerRequest: null, lazyConnect: false } as const;
    for (const [stream, group] of [
      [JUDGE_KEYS.resultsStream, JUDGE_KEYS.resultsGroup],
      [JUDGE_KEYS.jobsStream, JUDGE_KEYS.jobsGroup],
    ] as const) {
      await ctx.redis.xgroup('CREATE', stream, group, '0', 'MKSTREAM').catch((err: Error) => {
        if (!String(err.message).includes('BUSYGROUP')) throw err;
      });
    }
    this.blocking = new Redis(ctx.config.redisUrl, opts);
    this.subscriber = new Redis(ctx.config.redisUrl, opts);
    this.blocking.on('error', (err) => ctx.log.warn({ err }, 'redis (results) error'));
    this.subscriber.on('error', (err) => ctx.log.warn({ err }, 'redis (progress) error'));
    await this.subscriber.subscribe(JUDGE_KEYS.progressChannel);
    let chain = Promise.resolve();
    this.subscriber.on('message', (_channel, message) => {
      chain = chain.then(() =>
        this.onProgress(message).catch((err) => ctx.log.warn({ err }, 'progress handling failed')),
      );
    });
    this.loopDone = this.consumeResults();
    this.watchdogTimer = setInterval(() => {
      void this.watchdog().catch((err) => ctx.log.error({ err }, 'watchdog failed'));
    }, ctx.config.timing.watchdogMs);
    this.watchdogTimer.unref();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.watchdogTimer) clearInterval(this.watchdogTimer);
    this.blocking?.disconnect();
    this.subscriber?.disconnect();
    await this.loopDone;
  }

  private async consumeResults(): Promise<void> {
    const { ctx } = this;
    const blocking = this.blocking;
    if (!blocking) return;
    const { resultsStream: stream, resultsGroup: group } = JUDGE_KEYS;
    let backlog = true; // first re-read entries delivered to us but never acknowledged
    while (!this.stopped) {
      try {
        const args = backlog
          ? ['GROUP', group, ctx.config.consumerName, 'COUNT', 50, 'STREAMS', stream, '0']
          : [
              'GROUP',
              group,
              ctx.config.consumerName,
              'COUNT',
              50,
              'BLOCK',
              2000,
              'STREAMS',
              stream,
              '>',
            ];
        const reply = (await blocking.call('XREADGROUP', ...args)) as StreamReply;
        const entries = reply?.[0]?.[1] ?? [];
        if (backlog && entries.length === 0) backlog = false;
        for (const [id, fields] of entries) await this.handleResultEntry(id, fields);
      } catch (err) {
        if (this.stopped) break;
        ctx.log.warn({ err }, 'results consumer error; retrying');
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }

  private async handleResultEntry(id: string, fields: string[] | null): Promise<void> {
    const { ctx } = this;
    const { resultsStream: stream, resultsGroup: group } = JUDGE_KEYS;
    if (fields) {
      const i = fields.indexOf('payload');
      const raw = i >= 0 ? fields[i + 1] : undefined;
      let parsed: ReturnType<typeof JudgeResult.safeParse> | null = null;
      try {
        parsed =
          raw && raw.length <= MAX_RESULT_BYTES ? JudgeResult.safeParse(JSON.parse(raw)) : null;
      } catch {
        parsed = null;
      }
      if (parsed?.success) {
        await this.finish(parsed.data);
      } else {
        // Poison message: acknowledge so it does not block the stream. The watchdog fails the run.
        ctx.log.error({ entryId: id }, 'invalid judge result dropped');
      }
    }
    await ctx.redis.xack(stream, group, id);
    await ctx.redis.xdel(stream, id);
  }

  private async onProgress(message: string): Promise<void> {
    let parsed: JudgeProgress;
    if (message.length > MAX_PROGRESS_BYTES) return;
    try {
      const r = JudgeProgress.safeParse(JSON.parse(message));
      if (!r.success) return;
      parsed = r.data;
    } catch {
      return;
    }
    if (this.stoppedRuns.has(parsed.runId)) return;
    let info = this.live.get(parsed.runId);
    if (!info) {
      const [row] = await this.ctx.db
        .select({ padId: runs.padId, mode: runs.mode, status: runs.status })
        .from(runs)
        .where(eq(runs.id, parsed.runId));
      if (!row || row.status === 'finished') return;
      info = { padId: row.padId, mode: row.mode, running: row.status === 'running' };
      this.live.set(parsed.runId, info);
    }
    if (!info.running) {
      info.running = true;
      await this.ctx.db
        .update(runs)
        .set({ status: 'running' })
        .where(and(eq(runs.id, parsed.runId), eq(runs.status, 'queued')));
    }
    const event = publicProgress(info.mode, parsed.event);
    if (event)
      this.ctx.rooms.broadcast(info.padId, { type: 'run.progress', runId: parsed.runId, event });
  }

  /** Fails runs whose result never arrived, and reclaims results stranded on dead consumers. */
  async watchdog(): Promise<void> {
    const { ctx } = this;
    for (const [id, deadline] of this.stoppedRuns)
      if (deadline < Date.now()) this.stoppedRuns.delete(id);
    const overdue = await ctx.db
      .select({ id: runs.id })
      .from(runs)
      .where(and(ne(runs.status, 'finished'), lt(runs.deadlineAt, new Date())))
      .limit(50);
    for (const r of overdue) {
      ctx.log.warn({ runId: r.id }, 'run timed out waiting for the judge');
      await this.finish(
        this.syntheticFailure(r.id, 'The judge did not return a result in time. Please try again.'),
      );
    }
    try {
      const { resultsStream: stream, resultsGroup: group } = JUDGE_KEYS;
      const reply = (await ctx.redis.call(
        'XAUTOCLAIM',
        stream,
        group,
        ctx.config.consumerName,
        60_000,
        '0-0',
        'COUNT',
        50,
      )) as [string, [string, string[] | null][], ...unknown[]];
      for (const [id, fields] of reply?.[1] ?? []) await this.handleResultEntry(id, fields);
    } catch (err) {
      ctx.log.warn({ err }, 'xautoclaim failed');
    }
  }
}
