/**
 * `/ext/*` is for an editor's token and reads no cookie; everything else here is for the browser
 * session and reads no token. A token therefore opens nothing but `/ext/*`.
 */
import { createHash } from 'node:crypto';
import {
  CAPS,
  ClaimEditorTokenRequest,
  type ConnectedEditor,
  DecideEditorConnectRequest,
  type EditorConnectInfo,
  type EditorLibrary,
  EditorProblem,
  type EditorProblemResponse,
  LOCAL_RUNS_SHOWN,
  type LocalRun,
  type LocalRunDetail,
  RecordLocalRunRequest,
  Slug,
  StartEditorConnectRequest,
} from '@ipp/contracts';
import { editorTokens, localRuns, padMembers, pads, problems, problemTests } from '@ipp/db';
import { and, asc, desc, eq, getTableColumns, gt, ne } from '@ipp/db/orm';
import { Hono } from 'hono';
import type { Ctx } from '../context';
import {
  claimToken,
  decideConnect,
  editorOf,
  pendingLabel,
  startConnect,
} from '../editors/connect';
import { type C, type Env, parseBody, requireAccount } from '../http/app';
import { conflict, HttpError, notFound, rateLimited, tooLarge, unauthorized } from '../http/errors';
import { problemProgress } from '../problems/progress';
import { problemSummary } from '../views';

const UUID = /^[0-9a-f-]{36}$/i;
const INTERVIEW_GUARD_HOURS = 8;

const runView = (r: Omit<typeof localRuns.$inferSelect, 'source'>): LocalRun => ({
  id: r.id,
  problemSlug: r.problemSlug,
  mode: r.mode,
  language: r.language,
  verdict: r.verdict,
  passed: r.passed,
  total: r.total,
  timeMs: r.timeMs,
  ranAt: r.ranAt.toISOString(),
});

export function editorRoutes(ctx: Ctx) {
  const r = new Hono<Env>();
  const { db } = ctx;
  const limits = () => ctx.config.limits;

  async function requireEditor(c: C) {
    const editor = await editorOf(ctx, c.req.header('authorization'));
    if (!editor) throw unauthorized();
    return editor;
  }

  /** Asking for a problem's notes mid-interview: a deterrent, like `refuseDuringQuantInterview`. */
  async function refuseDuringInterviewOn(userId: string, slug: string) {
    const [row] = await db
      .select({ id: pads.id })
      .from(padMembers)
      .innerJoin(pads, eq(pads.id, padMembers.padId))
      .where(
        and(
          eq(padMembers.userId, userId),
          ne(padMembers.role, 'owner'),
          eq(pads.kind, 'room'),
          eq(pads.status, 'active'),
          eq(pads.problemSlug, slug),
          gt(pads.startedAt, new Date(Date.now() - INTERVIEW_GUARD_HOURS * 3_600_000)),
        ),
      )
      .limit(1);
    if (row)
      throw conflict(
        'in_interview',
        'You are being interviewed on this problem. It is available again when the interview ends.',
      );
  }

  r.post('/ext/connect', async (c) => {
    const { label } = await parseBody(c, StartEditorConnectRequest);
    const l = limits().editorConnect;
    const ip = c.get('ip');
    const wait = await ctx.limiter.hit([
      { key: `edc:ip:${ip}:burst`, ...l.ipBurst },
      { key: `edc:ip:${ip}:day`, ...l.ipDaily },
    ]);
    if (wait > 0) throw rateLimited(wait);
    return c.json(await startConnect(ctx, label));
  });

  r.post('/ext/connect/token', async (c) => {
    const { deviceCode } = await parseBody(c, ClaimEditorTokenRequest);
    const wait = await ctx.limiter.hit([
      { key: `edc:ip:${c.get('ip')}:poll`, ...limits().editorConnect.ipPoll },
    ]);
    if (wait > 0) throw rateLimited(wait);
    c.header('Cache-Control', 'no-store');
    return c.json(await claimToken(ctx, deviceCode));
  });

  r.delete('/ext/session', async (c) => {
    const { tokenId } = await requireEditor(c);
    await db.delete(editorTokens).where(eq(editorTokens.id, tokenId));
    return c.json({ ok: true });
  });

  async function readLimit(userId: string) {
    const l = limits().editorReads;
    const wait = await ctx.limiter.hit([
      { key: `edr:u:${userId}:burst`, ...l.userBurst },
      { key: `edr:u:${userId}:day`, ...l.userDaily },
    ]);
    if (wait > 0) throw rateLimited(wait);
  }

  r.get('/ext/library', async (c) => {
    const { userId } = await requireEditor(c);
    await readLimit(userId);
    const [rows, progress] = await Promise.all([
      db.select().from(problems).where(eq(problems.active, true)).orderBy(asc(problems.title)),
      problemProgress(ctx, userId),
    ]);
    const out: EditorLibrary = { problems: rows.map(problemSummary), progress };
    return c.json(out);
  });

  r.get('/ext/problems/:slug', async (c) => {
    const { userId } = await requireEditor(c);
    await readLimit(userId);
    const slug = c.req.param('slug');
    if (!Slug.safeParse(slug).success) throw notFound('Problem');
    const [row] = await db
      .select()
      .from(problems)
      .where(and(eq(problems.slug, slug), eq(problems.active, true)));
    if (!row) throw notFound('Problem');
    await refuseDuringInterviewOn(userId, slug);
    const tests = await db
      .select({ data: problemTests.data })
      .from(problemTests)
      .where(eq(problemTests.problemSlug, slug))
      .orderBy(asc(problemTests.idx));
    // Parsing drops every column the contract does not name, the reference solutions above all.
    const problem = EditorProblem.parse({
      ...row,
      source: row.source ?? undefined,
      tests: tests.map((t) => t.data),
    });
    // Not an ETag: the proxy that compresses the answer rewrites those.
    const version = createHash('sha256').update(JSON.stringify(problem)).digest('hex').slice(0, 32);
    const out: EditorProblemResponse = {
      version,
      problem: c.req.query('have') === version ? null : problem,
    };
    return c.json(out);
  });

  r.post('/ext/runs', async (c) => {
    const { userId } = await requireEditor(c);
    const body = await parseBody(c, RecordLocalRunRequest);
    if (Buffer.byteLength(body.source, 'utf8') > CAPS.sourceBytes)
      throw tooLarge(`Source exceeds ${CAPS.sourceBytes} bytes`);
    const l = limits().editorRuns;
    const wait = await ctx.limiter.hit([
      { key: `edw:u:${userId}:burst`, ...l.userBurst },
      { key: `edw:u:${userId}:day`, ...l.userDaily },
    ]);
    if (wait > 0) throw rateLimited(wait);
    // A problem retired since the run still counts.
    const [known] = await db
      .select({ slug: problems.slug })
      .from(problems)
      .where(eq(problems.slug, body.problemSlug));
    if (!known) throw new HttpError(404, 'unknown_problem', 'Problem not found');
    const now = new Date();
    const ranAt = new Date(body.ranAt);
    await db
      .insert(localRuns)
      // The editor's clock may be ahead.
      .values({ ...body, userId, ranAt: ranAt > now ? now : ranAt })
      .onConflictDoNothing();
    return c.json({ ok: true });
  });

  async function connectLimit(userId: string) {
    const wait = await ctx.limiter.hit([
      { key: `edc:u:${userId}`, ...limits().editorConnect.userBurst },
    ]);
    if (wait > 0) throw rateLimited(wait);
  }
  const noSuchCode = () =>
    new HttpError(404, 'unknown_code', 'This code has expired or was already used');

  r.get('/editors/connect/:code', async (c) => {
    const user = requireAccount(c);
    await connectLimit(user.id);
    const userCode = c.req.param('code');
    const label = await pendingLabel(ctx, userCode);
    if (label === null) throw noSuchCode();
    const out: EditorConnectInfo = { userCode, label };
    return c.json(out);
  });

  r.post('/editors/connect/:code', async (c) => {
    const user = requireAccount(c);
    const { approve } = await parseBody(c, DecideEditorConnectRequest);
    await connectLimit(user.id);
    if (!(await decideConnect(ctx, c.req.param('code'), user.id, approve))) throw noSuchCode();
    return c.json({ ok: true });
  });

  async function editorsOf(userId: string): Promise<ConnectedEditor[]> {
    const rows = await db
      .select()
      .from(editorTokens)
      .where(eq(editorTokens.userId, userId))
      .orderBy(desc(editorTokens.lastUsedAt));
    return rows.map((t) => ({
      id: t.id,
      label: t.label,
      createdAt: t.createdAt.toISOString(),
      lastUsedAt: t.lastUsedAt.toISOString(),
    }));
  }

  r.get('/editors', async (c) => c.json(await editorsOf(requireAccount(c).id)));

  r.delete('/editors/:id', async (c) => {
    const user = requireAccount(c);
    const id = c.req.param('id');
    if (!UUID.test(id)) throw notFound('Editor');
    await db
      .delete(editorTokens)
      .where(and(eq(editorTokens.id, id), eq(editorTokens.userId, user.id)));
    return c.json(await editorsOf(user.id));
  });

  async function runsOn(userId: string, slug: string): Promise<LocalRun[]> {
    const { source: _, ...columns } = getTableColumns(localRuns);
    const rows = await db
      .select(columns)
      .from(localRuns)
      .where(and(eq(localRuns.userId, userId), eq(localRuns.problemSlug, slug)))
      .orderBy(desc(localRuns.ranAt))
      .limit(LOCAL_RUNS_SHOWN);
    return rows.map(runView);
  }

  r.get('/problems/:slug/local-runs', async (c) => {
    const user = requireAccount(c);
    return c.json(await runsOn(user.id, c.req.param('slug')));
  });

  const ownRun = (c: C, userId: string) => {
    const id = c.req.param('id') ?? '';
    if (!UUID.test(id)) throw notFound('Run');
    return and(eq(localRuns.id, id), eq(localRuns.userId, userId));
  };

  r.get('/local-runs/:id', async (c) => {
    const user = requireAccount(c);
    const [row] = await db.select().from(localRuns).where(ownRun(c, user.id));
    if (!row) throw notFound('Run');
    const out: LocalRunDetail = { ...runView(row), source: row.source };
    return c.json(out);
  });

  r.delete('/local-runs/:id', async (c) => {
    const user = requireAccount(c);
    const wait = await ctx.limiter.hit([
      { key: `histdel:u:${user.id}`, ...limits().historyDeletes.userBurst },
    ]);
    if (wait > 0) throw rateLimited(wait);
    const [row] = await db
      .delete(localRuns)
      .where(ownRun(c, user.id))
      .returning({ slug: localRuns.problemSlug });
    if (!row) throw notFound('Run');
    return c.json(await runsOn(user.id, row.slug));
  });

  return r;
}
