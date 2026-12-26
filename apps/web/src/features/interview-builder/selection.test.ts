import { type InterviewStage, presetById, presetStages } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import {
  againLink,
  applyLink,
  type Builder,
  type Ctx,
  choose,
  discard,
  draftHoldsWork,
  edit,
  initialBuilder,
  linkFromParams,
  parseStoredBuilder,
  type SavedPlan,
  shownPlan,
  shownSaved,
  startPlan,
  takeDraft,
  toStored,
  withdrawnStages,
} from './selection';

const game: InterviewStage = { kind: 'game', durationMin: 15 };
const questions: InterviewStage = { kind: 'questions', topics: ['probability'], durationMin: 20 };

const preset = (id: string) => {
  const p = presetById(id);
  if (!p) throw new Error(id);
  return p;
};
const trader = presetStages(preset('trader'), 'cpp');

const mine: SavedPlan = { id: 't1', name: 'Mine', stages: [questions, game] };
const quant: Ctx = { track: 'quant', saved: [mine] };

const withWork = (): Builder => ({
  ...initialBuilder('quant', 'cpp'),
  draft: { preset: 'trader', stages: [game, game], template: null },
});

describe('the selection and the draft', () => {
  it('editing the draft changes it; editing anything else starts a draft from it', () => {
    const b = withWork();
    const onDraft = choose(b, { kind: 'custom' }, quant);
    const changed = edit(onDraft, [game], quant);
    expect(changed.ask).toBe(false);
    expect(changed.next.draft?.stages).toEqual([game]);

    const fresh = edit(initialBuilder('quant', 'cpp'), [...trader, game], quant);
    expect(fresh.ask).toBe(false);
    expect(fresh.next.selection).toEqual({ kind: 'custom' });
    expect(fresh.next.stored).toEqual({ kind: 'custom' });
    expect(fresh.next.draft).toEqual({
      preset: 'trader',
      stages: [...trader, game],
      template: null,
    });

    const fromSaved = edit(choose(b, { kind: 'saved', ...mine }, quant), [questions], quant);
    expect(fromSaved.next.draft).toEqual({ preset: null, stages: [questions], template: 't1' });
  });

  it('asks before replacing a draft that holds work, not one that is a preset or saved plan', () => {
    const b = withWork();
    expect(draftHoldsWork(b.draft, quant)).toBe(true);
    expect(edit(b, [...trader, game], quant).ask).toBe(true);
    const asPreset = { ...b, draft: { preset: null, stages: trader, template: null } };
    expect(edit(asPreset, [...trader, game], quant).ask).toBe(false);
    const python = presetStages(preset('quant-developer'), 'python');
    expect(draftHoldsWork({ preset: null, stages: python, template: null }, quant)).toBe(false);
    const asSaved = { ...b, draft: { preset: null, stages: mine.stages, template: null } };
    expect(edit(asSaved, [...trader, game], quant).ask).toBe(false);
    expect(draftHoldsWork(null, quant)).toBe(false);
  });
});

describe('links in', () => {
  it('a preview is shown, not the draft, and never remembered', () => {
    const b = withWork();
    const l = linkFromParams(new URLSearchParams('topics=statistics'), 'quant', 'cpp');
    if (!l) throw new Error('no link');
    const p = applyLink(b, l);
    expect(p.selection).toEqual({ kind: 'preview' });
    expect(p.draft).toBe(b.draft);
    expect(p.stored).toEqual(b.stored);
    expect(shownPlan(p, quant).stages).toEqual([
      { kind: 'questions', topics: ['statistics'], durationMin: 20 },
    ]);
    expect(toStored(p).selection).toEqual({ kind: 'preset', id: 'trader' });
    const edited = edit(p, [{ kind: 'questions', topics: ['statistics'], durationMin: 30 }], quant);
    expect(edited.ask).toBe(true);
    expect(edited.next.draft).toEqual({
      preset: null,
      stages: [{ kind: 'questions', topics: ['statistics'], durationMin: 30 }],
      template: null,
    });
    const away = choose(p, { kind: 'custom' }, quant);
    expect(away.preview).toBe(p.preview);
    expect(choose(away, { kind: 'preview' }, quant).selection).toEqual({ kind: 'preview' });
    expect(choose(b, { kind: 'preview' }, quant)).toBe(b);
  });
});

describe('remembered in this browser', () => {
  it('falls back to the default preset and no draft when it is missing, stale or invalid', () => {
    const fallback = initialBuilder('quant', 'java');
    expect(parseStoredBuilder(null, 'quant', 'java')).toEqual(fallback);
    expect(parseStoredBuilder({ v: 3 }, 'quant', 'java')).toEqual(fallback);
    expect(
      parseStoredBuilder(
        { v: 2, language: 'cpp', selection: { kind: 'custom' }, draft: { stages: [] } },
        'quant',
        'java',
      ),
    ).toEqual(fallback);
    expect(
      parseStoredBuilder(
        {
          v: 2,
          language: 'cpp',
          selection: { kind: 'custom' },
          draft: { preset: null, stages: [{ kind: 'game', durationMin: 99 }], template: null },
        },
        'quant',
        'java',
      ),
    ).toEqual(fallback);
  });
});

describe('leaving the draft', () => {
  it('goes back to what it was started from', () => {
    const fromTrader = choose(withWork(), { kind: 'custom' }, quant);
    expect(discard(fromTrader, quant).selection).toEqual({ kind: 'preset', id: 'trader' });
    const fromSaved = edit(
      choose(initialBuilder('quant', 'cpp'), { kind: 'saved', ...mine }, quant),
      [game],
      quant,
    ).next;
    expect(discard(fromSaved, quant).selection).toEqual({ kind: 'saved', ...mine });
    expect(discard(fromSaved, { ...quant, saved: [] }).selection.kind).toBe('preset');
    expect(discard(fromSaved, quant).draft).toBeNull();
  });
});

describe('a draft stored by another tab', () => {
  it('replaces this tab’s older one, but a draft shown here is not dropped for none', () => {
    const mineIsOld = initialBuilder('quant', 'cpp');
    const other = withWork();
    const taken = takeDraft(mineIsOld, other);
    expect(taken.draft).toEqual(other.draft);
    expect(taken.selection).toEqual(mineIsOld.selection);
    // So an edit here asks about it.
    expect(edit(taken, [...trader, game], quant).ask).toBe(true);
    const shown = choose(withWork(), { kind: 'custom' }, quant);
    expect(takeDraft(shown, mineIsOld)).toBe(shown);
    expect(takeDraft(shown, withWork())).toBe(shown);
  });
});

describe('an earlier interview’s plan', () => {
  it('is shown and started under its name, and leaves the draft and what is stored alone', () => {
    const b = withWork();
    const stages = [questions, game];
    const link = againLink({
      id: 'i1',
      title: 'My loop',
      stages: stages.map((stage, index) => ({
        index,
        stage,
        status: 'done' as const,
        pad: null,
        result: null,
      })),
    });
    const next = applyLink(b, link);
    const names = { problem: () => undefined, topic: () => undefined };
    expect(startPlan(next, quant, names)).toEqual({
      plan: { preset: null, stages },
      title: 'My loop',
    });
    expect(toStored(next)).toEqual(toStored(b));
    expect(edit(next, [game], quant).ask).toBe(true);
  });
});

describe('problems and saved plans that are many or gone', () => {
  it('finds the stages whose problem is no longer offered', () => {
    const coding = (problemSlug?: string): InterviewStage => ({
      kind: 'coding',
      language: 'cpp',
      durationMin: 45,
      ...(problemSlug ? { problemSlug } : {}),
    });
    const stages = [coding('gone'), game, coding(), coding('two-sum')];
    expect(withdrawnStages(stages, [{ slug: 'two-sum' }])).toEqual([0]);
  });

  it('never hides the chosen plan', () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ ...mine, id: `t${i}` }));
    const ids = (chosen: string | null) => shownSaved(many, chosen).map((t) => t.id);
    expect(ids(null)).toEqual(['t0', 't1', 't2', 't3', 't4', 't5']);
    expect(ids('t2')).toEqual(ids(null));
    expect(ids('t8')).toEqual(['t0', 't1', 't2', 't3', 't4', 't8']);
    expect(shownSaved(many.slice(0, 6), 't5')).toHaveLength(6);
  });
});
