import { describe, expect, it } from 'vitest';
import {
  MINIGAME_GRACE_MS,
  minigameScore,
  RecordMinigameRunRequest,
  ROTATION_CLOCK_MS,
  ROTATION_GAP_MS,
  ROTATION_MIN_TRIAL_MS,
  ROTATION_SHOWN_MISSES,
  type RotationCell,
  type RotationTrial,
  rotation,
  rotationAngles,
  rotationAsymmetric,
  rotationCellsText,
  rotationCubeKind,
  rotationFigureOk,
  rotationFold,
  rotationImages,
  rotationMaxTrials,
  rotationMirror,
  rotationScore,
  rotationTurn,
  rotationVecKey,
} from '../src';

/**
 * The cross: a column of four with an arm either side of the second, written from its middle
 * (the fold starts at the first cell).
 *
 *   . A .
 *   B C D
 *   . E .
 *   . F .
 */
const CROSS: RotationCell[] = [
  [1, 1], // C
  [1, 0], // A
  [0, 1], // B
  [2, 1], // D
  [1, 2], // E
  [1, 3], // F
];
const [C, A, B, D, E, F] = [0, 1, 2, 3, 4, 5];

/** An asymmetric heptomino: an L of five with two cells off its foot. */
const FIG = '00011121312232';

const t = (
  outcome: RotationTrial['outcome'],
  extra: Partial<RotationTrial> = {},
): RotationTrial => ({
  kind: 'same',
  angle: 90,
  outcome,
  ms: 900,
  ...extra,
});
const miss = (extra: Partial<RotationTrial> = {}) =>
  t('wrong', { figure: { cells: FIG, base: 0 }, ...extra });
const problems = (trials: RotationTrial[], mode = 'quarter', elapsedMs = 93_000) =>
  rotation.check?.({ trials }, mode, elapsedMs) ?? [];
const ok = (result: unknown) => rotation.result.safeParse(result).success;

describe('figures', () => {
  it('have eight images, and the asymmetric ones eight different ones', () => {
    const fig: RotationCell[] = [
      [0, 0],
      [0, 1],
      [1, 1],
      [2, 1],
      [2, 2],
      [3, 1],
      [3, 2],
    ];
    expect(rotationCellsText(fig)).toBe(FIG);
    expect(rotationImages(fig)).toHaveLength(8);
    expect(rotationAsymmetric(fig)).toBe(true);
    expect(rotationFigureOk(fig)).toBe(true);
    // Its mirror image is none of its turns.
    const turns = rotationImages(fig).slice(0, 4);
    expect(turns).not.toContain(rotationCellsText(rotationMirror(fig)));
    // A T has a mirror symmetry, an S a half-turn symmetry: neither is ever shown.
    const t4: RotationCell[] = [
      [0, 0],
      [1, 0],
      [2, 0],
      [1, 1],
    ];
    expect(rotationAsymmetric(t4)).toBe(false);
    const s: RotationCell[] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [2, 1],
    ];
    expect(rotationAsymmetric(s)).toBe(false);
  });

  it('may be shown only at their size, joined, within the span and without symmetry', () => {
    const line: RotationCell[] = Array.from({ length: 7 }, (_, i) => [i, 0] as const);
    expect(rotationFigureOk(line)).toBe(false);
    const apart: RotationCell[] = [
      [0, 0],
      [0, 1],
      [1, 1],
      [2, 1],
      [2, 2],
      [3, 1],
      [3, 3],
    ];
    expect(rotationFigureOk(apart)).toBe(false);
    expect(rotationFigureOk([[0, 0]])).toBe(false);
  });

  it('turn by quarters in quarter, by thirties in free, never by nothing', () => {
    expect(rotationAngles('quarter')).toEqual([90, 180, 270]);
    expect(rotationAngles('free')).toHaveLength(11);
    expect(rotationAngles('free')).not.toContain(0);
    expect(rotationAngles('cubes')).toEqual([]);
    expect([30, 180, 270, 330].map(rotationTurn)).toEqual([30, 180, 90, 30]);
  });
});

describe('cube nets', () => {
  it('fold the cross with its middle towards the viewer and the column running down behind', () => {
    const n = rotationFold(CROSS);
    expect(n?.map(rotationVecKey)).toEqual([
      '0,0,1', // C, towards the viewer
      '0,1,0', // A, folded back over the top edge: up
      '-1,0,0', // B, left
      '1,0,0', // D, right
      '0,-1,0', // E, down
      '0,0,-1', // F, folded on round: the back
    ]);
  });

  it('know which drawn cubes a net makes', () => {
    // Middle on top, the face below it at the front (the drawing's left), the right arm right.
    expect(rotationCubeKind(CROSS, [E, D, C])).toBe('same');
    expect(rotationCubeKind(CROSS, [D, C, E])).toBe('same');
    expect(rotationCubeKind(CROSS, [D, E, C])).toBe('reversed');
    // The far side in place of the top: the corner turned inside out.
    expect(rotationCubeKind(CROSS, [E, D, F])).toBe('reversed');
    // A and E are opposite, so are B and D, and C and F: never seen together.
    expect(rotationCubeKind(CROSS, [A, E, C])).toBe('opposite');
    expect(rotationCubeKind(CROSS, [B, C, D])).toBe('opposite');
    expect(rotationCubeKind(CROSS, [C, A, F])).toBe('opposite');
    expect(rotationCubeKind(CROSS, [E, E, C])).toBeNull();
  });

  it('refuse what does not fold: a square of four, too few cells, cells apart', () => {
    const square: RotationCell[] = [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
    ];
    expect(rotationFold(square)).toBeNull();
    expect(rotationFold(CROSS.slice(0, 5))).toBeNull();
    expect(
      rotationFold([
        [0, 0],
        [1, 0],
        [2, 0],
        [3, 0],
        [0, 2],
        [1, 2],
      ]),
    ).toBeNull();
    // A row of five folds a face onto the first.
    expect(
      rotationFold([
        [0, 0],
        [1, 0],
        [2, 0],
        [3, 0],
        [4, 0],
        [1, 1],
      ]),
    ).toBeNull();
  });

  it('give mirror cubes for a mirror net', () => {
    const mirrored = CROSS.map(([x, y]): RotationCell => [2 - x, y]);
    expect(rotationCubeKind(CROSS, [E, D, C])).toBe('same');
    expect(rotationCubeKind(mirrored, [E, D, C])).toBe('reversed');
    expect(rotationCubeKind(mirrored, [D, E, C])).toBe('same');
  });
});

describe('the result', () => {
  it('scores right answers less wrong ones', () => {
    expect(rotationScore([])).toBe(0);
    expect(rotationScore([t('right'), t('right'), t('wrong'), t('right')])).toBe(2);
    expect(rotation.score({ trials: [t('wrong'), t('wrong')] }, 'free')).toBe(-2);
    expect(minigameScore('rotation', 'quarter', { trials: [t('right')] })).toBe(1);
  });

  it('bounds what a result may hold', () => {
    expect(ok({ trials: [t('right')] })).toBe(true);
    expect(ok({ trials: [miss()] })).toBe(true);
    expect(ok({ trials: [] })).toBe(false);
    expect(ok({ trials: [{ ...t('right'), kind: 'flipped' }] })).toBe(false);
    expect(ok({ trials: [{ ...t('right'), angle: 45 }] })).toBe(false);
    expect(ok({ trials: [{ ...t('right'), angle: 360 }] })).toBe(false);
    expect(ok({ trials: [{ ...t('right'), ms: 199 }] })).toBe(false);
    expect(ok({ trials: [{ ...t('right'), ms: 900.5 }] })).toBe(false);
    expect(ok({ trials: [{ ...t('right'), outcome: 'timeout' }] })).toBe(false);
    expect(ok({ trials: [miss({ figure: { cells: `${FIG}00`, base: 0 } })] })).toBe(false);
    expect(ok({ trials: [miss({ figure: { cells: FIG, base: 15 } })] })).toBe(false);
    expect(ok({ trials: [t('wrong', { cube: { net: '101112213141', view: '0123' } })] })).toBe(
      false,
    );
    const most = Math.floor(ROTATION_CLOCK_MS.cubes / ROTATION_MIN_TRIAL_MS);
    expect(ok({ trials: Array.from({ length: most }, () => t('right')) })).toBe(true);
    expect(ok({ trials: Array.from({ length: most + 1 }, () => t('right')) })).toBe(false);
  });

  it('accepts what a run can produce', () => {
    expect(problems([t('right'), miss({ kind: 'mirror', angle: 270 }), t('right')])).toEqual([]);
    expect(
      problems([miss({ angle: 150, figure: { cells: FIG, base: 300 } }), t('right')], 'free'),
    ).toEqual([]);
    const cross = CROSS.map(([x, y]) => `${x}${y}`).join('');
    expect(
      problems(
        [
          t('wrong', { kind: 'same', angle: 0, cube: { net: cross, view: `${E}${D}${C}` } }),
          t('wrong', { kind: 'reversed', angle: 0, cube: { net: cross, view: `${D}${E}${C}` } }),
          t('wrong', { kind: 'opposite', angle: 0, cube: { net: cross, view: `${A}${E}${C}` } }),
          t('right', { kind: 'opposite', angle: 0 }),
        ],
        'cubes',
      ),
    ).toEqual([]);
    // Only the first misses carry their pair.
    const many = [
      ...Array.from({ length: ROTATION_SHOWN_MISSES }, () => miss()),
      t('wrong'),
      t('right'),
    ];
    expect(problems(many)).toEqual([]);
    // As fast as the game allows, all through the clock.
    const fastest = Array.from({ length: rotationMaxTrials('quarter') }, () =>
      t('right', { ms: 200 }),
    );
    expect(problems(fastest, 'quarter', 93_000)).toEqual([]);
  });

  it('refuses kinds, turns and pairs the mode never has', () => {
    expect(problems([t('right', { kind: 'reversed' })])[0]).toMatch(/never has/);
    expect(problems([t('right', { angle: 30 })])[0]).toMatch(/turn of 30°/);
    expect(problems([t('right', { kind: 'mirror' })], 'cubes')[0]).toMatch(/never has/);
    expect(problems([t('right', { kind: 'same', angle: 90 })], 'cubes')[0]).toMatch(/turn/);
    expect(problems([miss({ figure: { cells: FIG, base: 30 } })])[0]).toMatch(/tilted/);
    // A miss without its pair, a pair on a right answer, a pair past the first misses.
    expect(problems([t('wrong')])[0]).toMatch(/no pair/);
    expect(problems([t('right', { figure: { cells: FIG, base: 0 } })])[0]).toMatch(/should not/);
    const tooMany = Array.from({ length: ROTATION_SHOWN_MISSES + 1 }, () => miss());
    expect(problems(tooMany)[0]).toMatch(/should not/);
    // A figure the game never draws: symmetric, or not written normalized.
    expect(problems([miss({ figure: { cells: '00102001112112', base: 0 } })])[0]).toMatch(
      /never draws/,
    );
    expect(problems([miss({ figure: { cells: '11011121223132', base: 0 } })])[0]).toMatch(
      /never draws/,
    );
  });

  it('refuses a cube named for what it is not, and a net that does not fold', () => {
    const cross = CROSS.map(([x, y]) => `${x}${y}`).join('');
    const cube = (kind: RotationTrial['kind'], net: string, view: string) =>
      t('wrong', { kind, angle: 0, cube: { net, view } });
    expect(problems([cube('same', cross, `${D}${E}${C}`)], 'cubes')[0]).toMatch(
      /named same that is reversed/,
    );
    expect(problems([cube('reversed', cross, `${A}${E}${C}`)], 'cubes')[0]).toMatch(
      /named reversed that is opposite/,
    );
    expect(problems([cube('same', '000102101112', '012')], 'cubes')[0]).toMatch(/never draws/);
    expect(problems([cube('same', cross, '001')], 'cubes')[0]).toMatch(/never draws/);
    expect(problems([miss()], 'cubes')[0]).toMatch(/never has|figure/);
  });

  it('refuses more pairs or more time than the run had', () => {
    const fastest = Array.from({ length: rotationMaxTrials('quarter') }, () =>
      t('right', { ms: 200 }),
    );
    expect(problems([...fastest, t('right')])[0]).toMatch(/cannot be answered/);
    expect(problems(fastest, 'quarter', 20_000)).toContain(
      'the answers take longer than the run lasted',
    );
    // Two answers of 45 s each and the blank are longer than the 90 s clock.
    expect(problems([t('right', { ms: 45_000 }), t('right', { ms: 45_000 })])).toContain(
      'the answers take longer than the clock',
    );
    expect(problems([t('right', { ms: 45_000 }), t('right', { ms: 44_750 })])).toEqual([]);
    expect(ROTATION_GAP_MS).toBe(250);
  });

  it('caps a run at its clock and the countdown', () => {
    expect(rotation.maxElapsedMs('quarter')).toBe(93_000);
    expect(rotation.maxElapsedMs('cubes')).toBe(123_000);
    const parsed = RecordMinigameRunRequest.safeParse({
      game: 'rotation',
      mode: 'free',
      result: { trials: [t('right', { angle: 30 })] },
      elapsedMs: rotation.maxElapsedMs('free') + MINIGAME_GRACE_MS,
    });
    expect(parsed.success).toBe(true);
  });
});
