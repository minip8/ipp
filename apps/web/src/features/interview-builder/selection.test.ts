import { type InterviewStage, presetById, presetStages } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import {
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
  takeDraft,
  toStored,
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
