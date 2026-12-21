import {
  ROTATION_GAP_MS,
  type RotationResult,
  rotation,
  rotationAngles,
  rotationCellsText,
  rotationClockMs,
  rotationCubeKind,
  rotationFigureOk,
  rotationShapeKey,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  type CubePair,
  currentPair,
  drawnPoint,
  type FigurePair,
  initRun,
  isSame,
  MAX_STREAK,
  placement,
  type RunState,
  resultOf,
  rotationPairs,
  runReducer,
  sideOf,
} from './logic';

const tick = (s: RunState, now: number) => runReducer(s, { type: 'tick', now });
const answer = (s: RunState, same: boolean, now: number) =>
  runReducer(s, { type: 'answer', same, now });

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
  it('are sound: a figure the contract allows, drawn turned or mirrored as their answer says, never twice', () => {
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
          if (i % 6 === 0) {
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
        if (Math.abs(first60 - 30) > 15) bad(`${at}: ${first60} of 60 same`);
      }
      if (Math.abs(yes / total - 0.5) > 0.02) bad(`${mode}: ${yes} of ${total} same`);
      if (Math.abs(repeats / pairsOfTwo - 0.5) > 0.03)
        bad(`${mode}: ${repeats} of ${pairsOfTwo} repeat the last answer`);
      if (angles.size !== rotationAngles(mode).length) bad(`${mode}: turns ${[...angles]}`);
      if (mode === 'free' && bases.size !== 12) bad(`free: tilts ${[...bases]}`);
    }
    expect(problems).toEqual([]);
  });
});

describe('cube nets', () => {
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
});

describe('the run', () => {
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
});
