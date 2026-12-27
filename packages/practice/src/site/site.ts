/** The user's account on the website, as this machine sees it. No `vscode` here: tests run it. */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  CAPS,
  ClaimEditorTokenResponse,
  EditorAttempts,
  EditorLibrary,
  EditorProblem,
  EditorProblemResponse,
  EditorUser,
  type RecordLocalRunRequest,
  type Run,
  StartEditorConnectResponse,
} from '@ipp/contracts';
import { z } from 'zod';
import { readJson, writeJson } from '../files';
import { type BundledProblem, withoutSolutions } from '../problem';
import { SiteError, siteRequest } from './client';
import { Outbox } from './outbox';

const SECRET = 'interviewpp.account';
const Account = z.object({
  site: z.string(),
  user: EditorUser,
  /** Null once the site refused it: the user is still known, so runs keep queueing for them. */
  token: z.string().nullable(),
});
type Account = z.infer<typeof Account>;

const CachedLibrary = EditorLibrary.extend({ userId: z.string() });
const CachedProblem = z.object({ version: z.string(), problem: EditorProblem });
const Done = z.object({ ok: z.literal(true) });

export interface Secrets {
  get(key: string): PromiseLike<string | undefined>;
  store(key: string, value: string): PromiseLike<void>;
  delete(key: string): PromiseLike<void>;
}

/** As the website takes it, or null: it keeps only runs of a problem's own tests. */
export function localRun(run: Run, source: string): RecordLocalRunRequest | null {
  if (!run.problemSlug || !run.verdict || (run.mode !== 'samples' && run.mode !== 'submit'))
    return null;
  return {
    id: run.id,
    problemSlug: run.problemSlug,
    mode: run.mode,
    language: run.language,
    verdict: run.verdict,
    passed: run.passed,
    total: run.total,
    timeMs: Math.max(0, ...run.tests.map((t) => t.timeMs)),
    ranAt: run.createdAt,
    source,
  };
}

export type SyncState =
  | { state: 'signedOut' }
  | { state: 'expired'; waiting: number }
  | { state: 'waiting'; waiting: number }
  | { state: 'saved' }
  /** Nothing was waiting to be sent. */
  | { state: 'nothing' }
  | { state: 'refused'; reason: string };

export interface SiteOptions {
  origin: () => string;
  secrets: Secrets;
  storage: string;
  log: (line: string) => void;
}

const isOffline = (err: unknown) =>
  err instanceof SiteError && (err.kind === 'offline' || err.kind === 'busy');

export class Site {
  private sending: Promise<SyncState> | null = null;
  private notBefore = 0;
  /** Made while signed out, for whoever signs in while their interview is still open. */
  private unclaimed: RecordLocalRunRequest[] = [];

  constructor(private readonly o: SiteOptions) {}

  /** Read each time: another window may have signed in or out. */
  async account(): Promise<Account | null> {
    const raw = await this.o.secrets.get(SECRET);
    if (!raw) return null;
    let saved: Account | undefined;
    try {
      saved = Account.safeParse(JSON.parse(raw)).data;
    } catch {
      return null;
    }
    return saved?.site === this.o.origin() ? saved : null;
  }

  private dir(site: string): string {
    return join(
      this.o.storage,
      'site',
      createHash('sha256').update(site).digest('hex').slice(0, 16),
    );
  }
  private outbox(site: string): Outbox {
    return new Outbox(join(this.dir(site), 'outbox'));
  }

  /** Runs a request with the account's token, and forgets the token if the site refuses it. */
  private async authorised<T>(account: Account, ask: (token: string) => Promise<T>): Promise<T> {
    if (!account.token) throw new SiteError('unauthorized', 'You are signed out of interview++.');
    try {
      return await ask(account.token);
    } catch (err) {
      if (err instanceof SiteError && err.kind === 'unauthorized') {
        const now = await this.account();
        // Unless another window signed in again meanwhile.
        if (now?.token === account.token)
          await this.o.secrets.store(SECRET, JSON.stringify({ ...now, token: null }));
      }
      throw err;
    }
  }

  async signIn(
    label: string,
    show: (code: string, url: string) => void,
    signal: AbortSignal,
  ): Promise<EditorUser> {
    const site = this.o.origin();
    const started = await siteRequest(site, '/connect', StartEditorConnectResponse, {
      method: 'POST',
      body: { label },
    });
    if (new URL(started.url).origin !== site)
      throw new Error(`${site} wants to continue on another address. Check interviewpp.site.`);
    show(started.userCode, started.url);
    const until = Date.now() + started.expiresInSec * 1000;
    while (Date.now() < until) {
      await sleep(started.intervalSec * 1000, undefined, { signal });
      let got: ClaimEditorTokenResponse;
      try {
        got = await siteRequest(site, '/connect/token', ClaimEditorTokenResponse, {
          method: 'POST',
          body: { deviceCode: started.deviceCode },
        });
      } catch (err) {
        if (isOffline(err)) continue;
        throw err;
      }
      if (got.status === 'pending') continue;
      if (got.status === 'denied') throw new Error('You refused the connection in the browser.');
      if (got.status === 'expired') break;
      const account: Account = { site, user: got.user, token: got.token };
      await this.o.secrets.store(SECRET, JSON.stringify(account));
      this.notBefore = 0;
      this.claim(account);
      return got.user;
    }
    throw new Error('Signing in took too long. Try again.');
  }

  /** Unsent runs stay, for when the same user signs in again. */
  async signOut(): Promise<void> {
    const account = await this.account();
    await this.o.secrets.delete(SECRET);
    if (!account) return;
    rmSync(join(this.dir(account.site), 'library.json'), { force: true });
    rmSync(join(this.dir(account.site), 'problems'), { recursive: true, force: true });
    if (account.token)
      await siteRequest(account.site, '/session', Done, {
        method: 'DELETE',
        token: account.token,
      }).catch((err) => {
        // Already revoked is what was wanted.
        if (!(err instanceof SiteError && err.kind === 'unauthorized')) throw err;
      });
  }

  /** What is on this machine for the account: the list, and the problems that open without the site. */
  async known(): Promise<{ library: EditorLibrary | null; saved: Set<string> }> {
    const account = await this.account();
    if (!account) return { library: null, saved: new Set() };
    const dir = this.dir(account.site);
    const cached = readJson(join(dir, 'library.json'), CachedLibrary);
    const problems = join(dir, 'problems');
    const names = existsSync(problems) ? readdirSync(problems) : [];
    return {
      library: cached?.userId === account.user.id ? cached : null,
      saved: new Set(names.filter((n) => n.endsWith('.json')).map((n) => n.slice(0, -5))),
    };
  }

  async library(): Promise<EditorLibrary & { stale: string | null }> {
    const account = await this.account();
    if (!account) throw new SiteError('unauthorized', 'You are signed out of interview++.');
    const file = join(this.dir(account.site), 'library.json');
    try {
      const library = await this.authorised(account, (token) =>
        siteRequest(account.site, '/library', EditorLibrary, { token }),
      );
      writeJson(file, { ...library, userId: account.user.id });
      return { ...library, stale: null };
    } catch (err) {
      const cached = readJson(file, CachedLibrary);
      if (cached?.userId !== account.user.id) throw err;
      return { ...cached, stale: (err as Error).message };
    }
  }

  /** `fresh`: a saved copy is no answer when the site cannot be asked. */
  async problem(slug: string, fresh = false): Promise<BundledProblem> {
    const account = await this.account();
    if (!account) throw new SiteError('unauthorized', 'You are signed out of interview++.');
    const file = join(this.dir(account.site), 'problems', `${slug}.json`);
    const cached = readJson(file, CachedProblem);
    try {
      const got = await this.authorised(account, (token) =>
        siteRequest(
          account.site,
          `/problems/${encodeURIComponent(slug)}${cached ? `?have=${cached.version}` : ''}`,
          EditorProblemResponse,
          // With a copy at hand a slow connection is not worth waiting for.
          { token, timeoutMs: cached ? 5000 : 30_000 },
        ),
      );
      if (got.problem) {
        writeJson(file, got);
        return withoutSolutions(got.problem);
      }
      if (cached) return withoutSolutions(cached.problem);
      throw new SiteError('refused', 'The website did not send the problem.');
    } catch (err) {
      // Being interviewed on it is the one refusal a copy must not get around.
      if (!cached || fresh || (err instanceof SiteError && err.code === 'in_interview')) throw err;
      this.o.log(`Using the saved copy of ${slug}: ${(err as Error).message}`);
      return withoutSolutions(cached.problem);
    }
  }

  /** The user's code on the website. It is only an offer, so without an answer there is none. */
  async attempts(slug: string): Promise<EditorAttempts['attempts']> {
    try {
      const account = await this.account();
      if (!account?.token) return [];
      const { attempts } = await this.authorised(account, (token) =>
        siteRequest(
          account.site,
          `/problems/${encodeURIComponent(slug)}/attempts`,
          EditorAttempts,
          { token, timeoutMs: 4000 },
        ),
      );
      return attempts;
    } catch (err) {
      this.o.log(`No website attempt at ${slug}: ${(err as Error).message}`);
      return [];
    }
  }

  /** Resolves to how many could not be saved. Waits when the site asks for it. */
  async saveOffline(
    slugs: string[],
    onProgress: (what: 'saved' | 'waiting') => void,
    signal: AbortSignal,
  ): Promise<{ saved: number; failed: number }> {
    const queue = [...slugs];
    let saved = 0;
    let failed = 0;
    const worker = async () => {
      for (let slug = queue.shift(); slug && !signal.aborted; slug = queue.shift()) {
        try {
          await this.problem(slug, true);
          saved++;
          onProgress('saved');
        } catch (err) {
          if (!(err instanceof SiteError)) throw err;
          if (err.kind === 'busy') {
            queue.push(slug);
            onProgress('waiting');
            await sleep(err.retryAfterMs, undefined, { signal }).catch(() => {});
          } else if (err.kind === 'refused') failed++;
          else throw err;
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    return { saved, failed };
  }

  /** The downloaded problems. The list goes with them, so nothing is offered that is not there. */
  clearCache(): void {
    const root = join(this.o.storage, 'site');
    if (!existsSync(root)) return;
    for (const site of readdirSync(root)) {
      rmSync(join(root, site, 'problems'), { recursive: true, force: true });
      rmSync(join(root, site, 'library.json'), { force: true });
    }
  }

  async record(run: RecordLocalRunRequest): Promise<SyncState> {
    if (Buffer.byteLength(run.source) > CAPS.sourceBytes)
      return { state: 'refused', reason: 'the file is larger than 64 KB' };
    const account = await this.account();
    this.unclaimed.push(run);
    if (!account) return { state: 'signedOut' };
    this.claim(account);
    // One already on its way listed the folder before this run was in it.
    await this.sending?.catch(() => {});
    const sent = await this.send();
    // Then another window has sent it.
    return sent.state === 'nothing' ? { state: 'saved' } : sent;
  }

  private claim(account: Account): void {
    for (let run = this.unclaimed[0]; run; run = this.unclaimed[0]) {
      this.outbox(account.site).add(account.user.id, run);
      this.unclaimed.shift();
    }
  }

  /** The interview is closed, and with it the offer to save its runs by signing in. */
  forgetUnclaimed(): void {
    this.unclaimed = [];
  }

  async waiting(): Promise<number> {
    const account = await this.account();
    return account ? this.outbox(account.site).waiting(account.user.id).length : 0;
  }

  send(): Promise<SyncState> {
    this.sending ??= this.sendNow().finally(() => {
      this.sending = null;
    });
    return this.sending;
  }

  private async sendNow(): Promise<SyncState> {
    const account = await this.account();
    if (!account) return { state: 'signedOut' };
    const outbox = this.outbox(account.site);
    const count = () => outbox.waiting(account.user.id).length;
    let refused: string | null = null;
    if (count() === 0) return { state: 'nothing' };
    if (Date.now() < this.notBefore) return { state: 'waiting', waiting: count() };
    try {
      await this.authorised(account, (token) =>
        outbox.send(
          account.user.id,
          (body) => siteRequest(account.site, '/runs', Done, { method: 'POST', token, body }),
          (reason) => {
            refused = reason;
            this.o.log(`A run was not saved: ${reason}`);
          },
        ),
      );
    } catch (err) {
      this.o.log(`Runs are waiting: ${(err as Error).message}`);
      if (err instanceof SiteError) {
        if (err.kind === 'unauthorized') return { state: 'expired', waiting: count() };
        this.notBefore = Date.now() + err.retryAfterMs;
      }
      return { state: 'waiting', waiting: count() };
    }
    return refused === null ? { state: 'saved' } : { state: 'refused', reason: refused };
  }
}
