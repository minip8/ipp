/**
 * Mock of the assessment games' API (`packages/contracts/src/minigame`), kept apart from
 * mock-api.ts (which delegates here), with the API's semantics:
 *
 *   GET    /api/minigames                  the lobby's overview: games played, counts, bests
 *   GET    /api/minigames/runs?game=<id>   one game's latest runs (newest first) and bests
 *   POST   /api/minigames/runs             the body must pass the contract; the score is computed
 *                                          here from the accepted result -> { run, newBest, previousBest }
 *   DELETE /api/minigames/runs/:id         -> the history of its game that is left; 404 otherwise
 *   DELETE /api/minigames/runs?game=<id>   every run of the game -> its (empty) history
 *
 * 403 for a guest, 400 for a body the contract refuses or a missing `game`. A spec preloads runs
 * with `add` (the result goes through the game's spec, as a recorded one would) and reads what
 * the page sent from `recorded`.
 */
import {
  DIGIT_SPAN_START,
  digitSpanExpected,
  isMinigame,
  isNewMinigameBest,
  MINIGAME_HISTORY_LIMIT,
  MINIGAME_SPECS,
  MINIGAMES,
  type Minigame,
  type MinigameBest,
  type MinigameHistory,
  type MinigameOverview,
  type MinigameRun,
  minigameScore,
  RecordMinigameRunRequest,
  type RecordMinigameRunResponse,
} from '@ipp/contracts';
import { iso, uuid } from './fixtures';

const response = (status: number, code: string, message: string) =>
  new Response(JSON.stringify({ error: { code, message } }), { status });

/** A digit span run of `mode` recalling every length up to `span`, then missing twice. */
export function digitSpanResult(span: number, mode = 'forward') {
  const digits = (n: number) => '4719360285174'.slice(0, n);
  const trials = [];
  for (let n = DIGIT_SPAN_START; n <= span; n++)
    trials.push({ shown: digits(n), typed: digitSpanExpected(digits(n), mode) });
  trials.push({ shown: digits(span + 1), typed: '0' }, { shown: digits(span + 1), typed: '0' });
  return { trials };
}

export class MockMinigames {
  /** Newest first. */
  runs: MinigameRun[] = [];
  /** Every run the page recorded, as the contract parsed it, oldest first. */
  recorded: { game: Minigame; mode: string; result: unknown; elapsedMs: number }[] = [];
  /** Answer the next POST with this status instead of storing the run (then store again). */
  failNextRecord: number | null = null;

  constructor(private readonly host: { me: { guest?: boolean } }) {
    // A little digit span history, so the lobby and a game's page have something to show.
    this.add('digit-span', 'forward', digitSpanResult(7), iso(-3600 * 4), uuid(9101));
    this.add('digit-span', 'reverse', digitSpanResult(5, 'reverse'), iso(-86400), uuid(9102));
    this.add('digit-span', 'forward', digitSpanResult(6), iso(-86400 * 2), uuid(9103));
  }

  /** Store a run as if it had been recorded at `finishedAt` (newest first is kept). */
  add(
    game: Minigame,
    mode: string,
    result: unknown,
    finishedAt = iso(0),
    id = uuid(),
  ): MinigameRun {
    const parsed = RecordMinigameRunRequest.parse({ game, mode, result, elapsedMs: 60_000 });
    const run: MinigameRun = {
      id,
      game,
      mode,
      score: minigameScore(game, mode, parsed.result),
      result: parsed.result,
      elapsedMs: parsed.elapsedMs,
      finishedAt,
    };
    this.runs = [...this.runs, run].sort(
      (a, b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt),
    );
    return run;
  }

  clear() {
    this.runs = [];
  }

  /** The best per mode, in the order the game lists its modes (the earliest run on a tie). */
  bests(game: Minigame): MinigameBest[] {
    const out: MinigameBest[] = [];
    for (const mode of MINIGAME_SPECS[game].modes) {
      let best: MinigameRun | null = null;
      // Oldest first, so a later run must beat (not tie) the score to replace it.
      for (const r of [...this.runs].reverse())
        if (r.game === game && r.mode === mode.id && (!best || r.score > best.score)) best = r;
      if (best) out.push({ game, mode: mode.id, score: best.score, finishedAt: best.finishedAt });
    }
    return out;
  }

  private history(game: Minigame): MinigameHistory {
    const mine = this.runs.filter((r) => r.game === game);
    return {
      game,
      runs: mine.slice(0, MINIGAME_HISTORY_LIMIT),
      bests: this.bests(game),
      totalRuns: mine.length,
    };
  }

  handle(
    method: string,
    path: string,
    query: URLSearchParams,
    body: unknown,
  ): Response | object | undefined {
    if (path !== '/api/minigames' && !path.startsWith('/api/minigames/')) return undefined;
    if (this.host.me.guest)
      return response(403, 'account_required', 'Sign in with an account to do this');
    if (path === '/api/minigames' && method === 'GET') {
      const res: MinigameOverview = {
        games: MINIGAMES.flatMap((game) => {
          const mine = this.runs.filter((r) => r.game === game);
          const latest = mine[0];
          return latest
            ? [
                {
                  game,
                  runs: mine.length,
                  lastPlayedAt: latest.finishedAt,
                  bests: this.bests(game),
                },
              ]
            : [];
        }),
      };
      return res;
    }
    if (path === '/api/minigames/runs') {
      if (method === 'POST') {
        if (this.failNextRecord !== null) {
          const status = this.failNextRecord;
          this.failNextRecord = null;
          return response(status, 'internal', 'Something went wrong on our side.');
        }
        const parsed = RecordMinigameRunRequest.safeParse(body);
        if (!parsed.success)
          return response(
            400,
            'validation_error',
            parsed.error.issues[0]?.message ?? 'Invalid run',
          );
        const req = parsed.data;
        this.recorded.push(req);
        const previousBest = this.bests(req.game).find((b) => b.mode === req.mode)?.score ?? null;
        const run: MinigameRun = {
          id: uuid(),
          game: req.game,
          mode: req.mode,
          score: minigameScore(req.game, req.mode, req.result),
          result: req.result,
          elapsedMs: req.elapsedMs,
          finishedAt: new Date().toISOString(),
        };
        this.runs = [run, ...this.runs];
        const res: RecordMinigameRunResponse = {
          run,
          newBest: isNewMinigameBest(run.score, previousBest),
          previousBest,
        };
        return res;
      }
      const game = query.get('game');
      if (!isMinigame(game)) return response(400, 'bad_request', 'Name a game: ?game=<id>');
      if (method === 'GET') return this.history(game);
      if (method === 'DELETE') {
        this.runs = this.runs.filter((r) => r.game !== game);
        return this.history(game);
      }
    }
    const one = path.match(/^\/api\/minigames\/runs\/([0-9a-f-]{36})$/);
    if (one && method === 'DELETE') {
      const run = this.runs.find((r) => r.id === one[1]);
      if (!run) return response(404, 'not_found', 'Run not found');
      this.runs = this.runs.filter((r) => r !== run);
      return this.history(run.game);
    }
    return response(404, 'not_found', 'Not found');
  }
}
