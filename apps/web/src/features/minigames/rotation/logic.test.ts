import {
  ROTATION_GAP_MS,
  ROTATION_SHOWN_MISSES,
  type RotationCell,
  type RotationResult,
  type RotationVec,
  rotation,
  rotationAngles,
  rotationCellsText,
  rotationClockMs,
  rotationCubeKind,
  rotationFigureOk,
  rotationFold,
  rotationShapeKey,
  rotationVecKey,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  advice,
  type CubePair,
  cubeFaces,
  cubeNets,
  currentPair,
  drawnPoint,
  explain,
  type FigurePair,
  figures,
  initRun,
  isSame,
  MAX_STREAK,
  missedPair,
  oppositeMark,
  pairCount,
  placement,
  type RunState,
  resultOf,
  rotationPairs,
  runReducer,
  runScore,
  sideOf,
  summarize,
  turnWords,
} from './logic';

const tick = (s: RunState, now: number) => runReducer(s, { type: 'tick', now });
const answer = (s: RunState, same: boolean, now: number) =>
  runReducer(s, { type: 'answer', same, now });

/** A started run (its clock at 0 is `COUNTDOWN_MS`), the first pair up. */
function started(mode: string, seed: number): RunState {
  const s = tick(initRun(mode, seed, 0), COUNTDOWN_MS);
  expect(s.phase).toBe('pair');
  return s;
}

const valid = (r: RotationResult | null, mode: string, elapsedMs: number) => {
  expect(r).not.toBeNull();
  expect(rotation.result.safeParse(r).success).toBe(true);
  expect(rotation.check?.(r as RotationResult, mode, elapsedMs)).toEqual([]);
};

/** The centres of a figure's cells as drawn on one side, sorted, to compare as sets. */
function drawn(p: FigurePair, side: 'left' | 'right') {
  const pl = placement(p.cells);
  const { angle, flip } = sideOf(p, side);
  return p.cells.map(([x, y]) => drawnPoint(pl, angle, flip, [x + 0.5, y + 0.5]));
}

const turnAbout = ([x, y]: [number, number], deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  const [dx, dy] = [x - 50, y - 50];
  return [50 + dx * Math.cos(a) - dy * Math.sin(a), 50 + dx * Math.sin(a) + dy * Math.cos(a)];
};
const asSet = (pts: [number, number][]) =>
  pts
    .map(([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`)
    .map((k) => k.replace(/-0\.0000/g, '0.0000'))
    .sort()
    .join(' ');

/**
 * Judged from the drawing alone: the turns about the middle that take the left figure onto the
 * right one, and those that take it there flipped left to right on the screen first. Turns of
 * 30° steps are all a 30° grid can give, so trying those settles it.
 */
function judge(p: FigurePair) {
  const left = drawn(p, 'left');
  const right = asSet(drawn(p, 'right'));
  const flipped = left.map(([x, y]): [number, number] => [100 - x, y]);
  const turned: number[] = [];
  const mirrored: number[] = [];
  for (let deg = 0; deg < 360; deg += 30) {
    if (asSet(left.map((q) => turnAbout(q, deg))) === right) turned.push(deg);
    if (asSet(flipped.map((q) => turnAbout(q, deg))) === right) mirrored.push(deg);
  }
  return { turned, mirrored };
}

describe('figure pairs', () => {
  it('are a function of the seed and mode', () => {
    expect(rotationPairs(7, 'free')).toEqual(rotationPairs(7, 'free'));
    expect(rotationPairs(7, 'free')).not.toEqual(rotationPairs(8, 'free'));
    expect(rotationPairs(7, 'quarter')).toHaveLength(pairCount('quarter'));
  });

  it('are sound: a figure the contract allows, drawn turned or mirrored as their answer says, never twice', () => {
    // Plain comparisons in the loops, one assertion at the end.
    const problems: string[] = [];
    const bad = (what: string) => {
      if (problems.length < 10) problems.push(what);
    };
    for (const mode of ['quarter', 'free']) {
      let yes = 0;
      let total = 0;
      let repeats = 0;
      let pairsOfTwo = 0;
      const angles = new Set<number>();
      const bases = new Set<number>();
      for (let seed = 1; seed <= 30; seed++) {
        const pairs = rotationPairs(seed * 7919, mode);
        const at = `${mode} seed ${seed}`;
        const keys = new Set<string>();
        let streak = 0;
        let first60 = 0;
        pairs.forEach((p, i) => {
          if (p.type !== 'figure') {
            bad(`${at} pair ${i}: a cube`);
            return;
          }
          if (
            !rotationFigureOk(p.cells) ||
            rotationCellsText(p.cells) !== p.cells.map(([x, y]) => `${x}${y}`).join('')
          )
            bad(`${at} pair ${i}: figure ${rotationCellsText(p.cells)}`);
          if (!rotationAngles(mode).includes(p.angle)) bad(`${at} pair ${i}: turn ${p.angle}`);
          if (mode === 'quarter' ? p.base !== 0 : p.base % 30 !== 0 || p.base >= 360)
            bad(`${at} pair ${i}: tilt ${p.base}`);
          // Every sixth pair is judged from its drawing, the slow part.
          if (i % 6 === 0) {
            // Exactly one turn, of the pair's angle, and only the way its answer says.
            const { turned, mirrored } = judge(p);
            const found = `${turned}|${mirrored}`;
            if (found !== (isSame(p) ? `${p.angle}|` : `|${p.angle}`))
              bad(`${at} pair ${i}: ${p.kind} ${p.angle} drawn as ${found}`);
          }
          const key = `${rotationCellsText(p.cells)}/${p.base}/${p.angle}/${p.kind}`;
          if (keys.has(key)) bad(`${at} pair ${i}: twice`);
          keys.add(key);
          const prev = pairs[i - 1];
          if (prev?.type === 'figure' && rotationShapeKey(prev.cells) === rotationShapeKey(p.cells))
            bad(`${at} pair ${i}: the same figure as the last`);
          if (prev) {
            pairsOfTwo++;
            if (isSame(prev) === isSame(p)) repeats++;
          }
          streak = prev && isSame(prev) === isSame(p) ? streak + 1 : 1;
          if (streak > MAX_STREAK) bad(`${at} pair ${i}: ${streak} alike in a row`);
          if (isSame(p)) yes++;
          if (i < 60 && isSame(p)) first60++;
          total++;
          angles.add(p.angle);
          bases.add(p.base);
        });
        // The first 60, more than most runs reach: both answers well represented.
        if (Math.abs(first60 - 30) > 15) bad(`${at}: ${first60} of 60 same`);
      }
      if (Math.abs(yes / total - 0.5) > 0.02) bad(`${mode}: ${yes} of ${total} same`);
      // The next answer is as likely to repeat the last as not.
      if (Math.abs(repeats / pairsOfTwo - 0.5) > 0.03)
        bad(`${mode}: ${repeats} of ${pairsOfTwo} repeat the last answer`);
      if (angles.size !== rotationAngles(mode).length) bad(`${mode}: turns ${[...angles]}`);
      if (mode === 'free' && bases.size !== 12) bad(`free: tilts ${[...bases]}`);
    }
    expect(problems).toEqual([]);
  });

  it('are drawn evenly from every figure the contract allows, in all its turns and flips', () => {
    const all = figures();
    const texts = new Set(all.map((f) => rotationCellsText(f.cells)));
    expect(all.every((f) => rotationFigureOk(f.cells))).toBe(true);
    // Closed under turns and flips: each shape is there eight times, once per image.
    const perShape = new Map<string, number>();
    for (const f of all) perShape.set(f.shape, (perShape.get(f.shape) ?? 0) + 1);
    expect([...perShape.values()].every((n) => n === 8)).toBe(true);
    expect(texts.size).toBe(all.length);
    expect(perShape.size).toBeGreaterThan(50);
  });

  it('are drawn the same size on both sides, inside the box', () => {
    const p = rotationPairs(3, 'free')[0] as FigurePair;
    for (const side of ['left', 'right'] as const)
      for (const [x, y] of drawn(p, side)) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(100);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(100);
      }
  });
});

const dot = (a: RotationVec, b: RotationVec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

describe('cube nets', () => {
  it('are the 11 nets of a cube, in every turn and flip', () => {
    const nets = cubeNets();
    expect(new Set(nets.map(rotationShapeKey)).size).toBe(11);
    expect(new Set(nets.map(rotationCellsText)).size).toBe(nets.length);
  });

  it('fold as a cube does: neighbours in the net meet, faces two apart in a line are opposite', () => {
    const problems: string[] = [];
    for (const net of cubeNets()) {
      const n = rotationFold(net) as RotationVec[];
      const at = new Map(net.map(([x, y], i) => [`${x},${y}`, i]));
      net.forEach(([x, y], i) => {
        for (const [dx, dy] of [
          [1, 0],
          [0, 1],
        ] as const) {
          const j = at.get(`${x + dx},${y + dy}`);
          if (j !== undefined && dot(n[i] as RotationVec, n[j] as RotationVec) !== 0)
            problems.push(`${rotationCellsText(net)}: neighbours ${i} ${j} do not meet`);
          const k = at.get(`${x + 2 * dx},${y + 2 * dy}`);
          if (
            j !== undefined &&
            k !== undefined &&
            dot(n[i] as RotationVec, n[k] as RotationVec) !== -1
          )
            problems.push(`${rotationCellsText(net)}: ${i} and ${k} are not opposite`);
        }
      });
    }
    expect(problems).toEqual([]);
  });

  it('make mirror cubes from a mirror net', () => {
    // Every corner of every net, as the drawing shows it: in the mirror net (marks kept on
    // their mirrored cells) it is possible exactly when its left and right faces trade places.
    const problems: string[] = [];
    for (const net of cubeNets()) {
      const mirrored = net.map(([x, y]): RotationCell => [-x, y]);
      for (let l = 0; l < 6; l++)
        for (let r = 0; r < 6; r++)
          for (let t = 0; t < 6; t++) {
            if (new Set([l, r, t]).size < 3) continue;
            const kind = rotationCubeKind(net, [l, r, t]);
            const swapped = rotationCubeKind(mirrored, [r, l, t]);
            if (kind !== swapped) problems.push(`${rotationCellsText(net)} ${l}${r}${t}`);
          }
    }
    expect(problems).toEqual([]);
  });

  it('show every corner in the drawing the right way round', () => {
    // The face centres on screen go left, right, top anticlockwise (y grows downwards), as the
    // corner of normals x, y, z does seen from outside.
    const centre = (m: string): [number, number] => {
      const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = (m.match(/-?[\d.]+/g) ?? []).map(Number);
      return [a * 0.5 + c * 0.5 + e, b * 0.5 + d * 0.5 + f];
    };
    const [L, R, T] = cubeFaces(40).map((f) => centre(f.matrix)) as [
      [number, number],
      [number, number],
      [number, number],
    ];
    const area = (R[0] - L[0]) * (T[1] - L[1]) - (R[1] - L[1]) * (T[0] - L[0]);
    expect(area).toBeLessThan(0);
    expect(L[0]).toBeLessThan(50);
    expect(R[0]).toBeGreaterThan(50);
    expect(T[1]).toBeLessThan(50);
  });

  it('pairs are sound: the drawn cube is what their answer says, never twice', () => {
    const problems: string[] = [];
    const kinds = { same: 0, reversed: 0, opposite: 0 };
    let total = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const pairs = rotationPairs(seed * 104729, 'cubes');
      const keys = new Set<string>();
      pairs.forEach((p, i) => {
        if (p.type !== 'cube') {
          problems.push(`seed ${seed} pair ${i}: a figure`);
          return;
        }
        const kind = rotationCubeKind(p.net, p.view);
        if (kind !== p.kind) problems.push(`seed ${seed} pair ${i}: ${p.kind} is ${kind}`);
        if (
          new Set(p.net.map(([x, y]) => `${x},${y}`)).size !== 6 ||
          p.net.some(([x, y]) => x > 4 || y > 4)
        )
          problems.push(`seed ${seed} pair ${i}: net ${rotationCellsText(p.net)}`);
        const key = `${p.net.join(';')}/${p.view.join('')}`;
        if (keys.has(key)) problems.push(`seed ${seed} pair ${i}: twice`);
        keys.add(key);
        kinds[p.kind]++;
        total++;
      });
    }
    expect(problems.slice(0, 10)).toEqual([]);
    expect(Math.abs(kinds.same / total - 0.5)).toBeLessThan(0.02);
    expect(Math.abs(kinds.reversed / total - 0.25)).toBeLessThan(0.02);
    expect(Math.abs(kinds.opposite / total - 0.25)).toBeLessThan(0.02);
  });

  it('name the opposite faces of an impossible cube', () => {
    const p = rotationPairs(5, 'cubes').find((x) => x.kind === 'opposite') as CubePair;
    const text = explain(p);
    expect(text).toMatch(/^It cannot: the .+ and the .+ are on opposite faces\.$/);
    const shown = p.view.filter((m) => p.view.includes(oppositeMark(p.net, m)));
    expect(shown).toHaveLength(2);
  });
});

describe('the run', () => {
  it('counts down, then shows the first pair at the end of the countdown', () => {
    let s = initRun('quarter', 5, 0);
    expect([s.phase, s.frame, s.secondsLeft]).toEqual(['countdown', 3, 90]);
    s = tick(s, 1500);
    expect(s.frame).toBe(2);
    expect(tick(s, 1600)).toBe(s);
    expect(answer(s, true, 1700).trials).toEqual([]);
    s = tick(s, COUNTDOWN_MS + 50);
    expect([s.phase, s.phaseAt, s.index]).toEqual(['pair', COUNTDOWN_MS, 0]);
    expect(currentPair(s)).toBe(s.pairs[0]);
    expect(tick(s, COUNTDOWN_MS + 60)).toBe(s);
  });

  it('marks answers, ignores them too soon or in the blank, and keeps the first misses whole', () => {
    const mode = 'free';
    let s = started(mode, 11);
    let now = COUNTDOWN_MS;
    // Too soon to have looked: ignored.
    expect(answer(s, true, now + 150).trials).toHaveLength(0);
    const p0 = s.pairs[0] as FigurePair;
    now += 1234.6;
    s = answer(s, isSame(p0), now);
    expect(s.trials).toEqual([{ kind: p0.kind, angle: p0.angle, outcome: 'right', ms: 1234 }]);
    expect([s.phase, runScore(s)]).toEqual(['blank', 1]);
    // In the blank: ignored, and the next pair comes at its own time.
    expect(answer(s, true, now + 100)).toEqual(s);
    expect(tick(s, now + ROTATION_GAP_MS - 1).phase).toBe('blank');
    s = tick(s, now + ROTATION_GAP_MS + 40);
    expect([s.phase, s.index, s.phaseAt]).toEqual(['pair', 1, now + ROTATION_GAP_MS]);
    now += ROTATION_GAP_MS;
    // Every answer wrong from here: the first misses carry their pair, the rest do not.
    for (let i = 1; i <= ROTATION_SHOWN_MISSES + 2; i++) {
      const p = s.pairs[i] as FigurePair;
      now += 600;
      s = answer(s, !isSame(p), now);
      now += ROTATION_GAP_MS;
      s = tick(s, now);
    }
    const misses = s.trials.filter((t) => t.outcome === 'wrong');
    expect(misses).toHaveLength(ROTATION_SHOWN_MISSES + 2);
    expect(misses.filter((t) => t.figure)).toHaveLength(ROTATION_SHOWN_MISSES);
    expect(missedPair(misses[0] as never)).toEqual(s.pairs[1]);
    expect(runScore(s)).toBe(1 - (ROTATION_SHOWN_MISSES + 2));
    s = runReducer(s, { type: 'stop' });
    expect(s.phase).toBe('over');
    valid(resultOf(s), mode, now);
  });

  it('runs to the clock: the pair up at the end is not recorded', () => {
    const mode = 'cubes';
    let s = started(mode, 21);
    let now = COUNTDOWN_MS;
    const end = COUNTDOWN_MS + rotationClockMs(mode);
    while (now + 4000 < end) {
      const p = currentPair(s) as CubePair;
      now += 3700;
      s = answer(s, isSame(p), now);
      now += ROTATION_GAP_MS;
      s = tick(s, now);
    }
    const answered = s.trials.length;
    expect(s.phase).toBe('pair');
    s = tick(s, end - 1);
    expect([s.phase, s.secondsLeft]).toEqual(['pair', 1]);
    s = tick(s, end + 500);
    expect([s.phase, s.secondsLeft, s.trials.length]).toEqual(['over', 0, answered]);
    expect(answer(s, true, end + 600)).toBe(s);
    valid(resultOf(s), mode, end);
    expect(rotation.score(resultOf(s) as RotationResult, mode)).toBe(answered);
  });

  it('pressing one key scores about nothing', () => {
    let total = 0;
    let pairs = 0;
    for (let seed = 1; seed <= 40; seed++) {
      let s = started('quarter', seed);
      let now = COUNTDOWN_MS;
      while (s.phase !== 'over') {
        now += 200;
        s = answer(s, true, now);
        now += ROTATION_GAP_MS;
        s = tick(s, now);
      }
      total += runScore(s);
      pairs += s.trials.length;
      valid(resultOf(s), 'quarter', now);
    }
    // 40 runs of 200 pairs: a fair coin's sum strays about ±90.
    expect(pairs).toBe(40 * 200);
    expect(Math.abs(total)).toBeLessThan(300);
  });

  it('reports nothing when stopped before an answer', () => {
    const s = runReducer(started('quarter', 3), { type: 'stop' });
    expect(resultOf(s)).toBeNull();
    expect(tick(s, 999_999)).toBe(s);
  });
});

describe('the review', () => {
  it('tallies by turn and kind, rebuilds the misses and advises on what went wrong', () => {
    const mode = 'free';
    const pairs = rotationPairs(9, mode) as FigurePair[];
    let s = started(mode, 9);
    let now = COUNTDOWN_MS;
    // Right on every same pair, slower the bigger the turn; Same on every mirror pair too.
    for (let i = 0; i < 40; i++) {
      const p = pairs[i] as FigurePair;
      now += 400 + 10 * Math.min(p.angle, 360 - p.angle);
      s = answer(s, true, now);
      now += ROTATION_GAP_MS;
      s = tick(s, now);
    }
    const r = resultOf(s) as RotationResult;
    valid(r, mode, now);
    const sum = summarize(r, mode);
    expect(sum.all.total).toBe(40);
    expect(sum.yes.right).toBe(sum.yes.total);
    expect(sum.no.right).toBe(0);
    expect(sum.saidSame).toBe(1);
    expect(sum.turns.map((x) => x.turn)).toEqual([30, 60, 90, 120, 150, 180]);
    expect(sum.turns.reduce((a, x) => a + x.tally.total, 0)).toBe(40);
    expect(sum.misses).toHaveLength(Math.min(ROTATION_SHOWN_MISSES, sum.wrong));
    expect(sum.misses[0]?.pair.kind).toBe('mirror');
    const tips = advice(sum, mode).join(' ');
    expect(tips).toMatch(/You answered Same 100% of the time/);
    expect(tips).toMatch(/a bigger turn takes longer/);
    expect(tips).toMatch(/go round both the same way/);
  });

  it('words a turn the short way round', () => {
    expect([30, 90, 180, 270, 330].map(turnWords)).toEqual([
      '30° clockwise',
      '90° clockwise',
      'half a turn',
      '90° anticlockwise',
      '30° anticlockwise',
    ]);
    const p = rotationPairs(2, 'quarter').find((x) => x.kind === 'mirror') as FigurePair;
    expect(explain(p)).toMatch(/^Mirror image: flipped left to right, then turned /);
    expect(rotationVecKey([0, 0, 1])).toBe('0,0,1');
  });
});
