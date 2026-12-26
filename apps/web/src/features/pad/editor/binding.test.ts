import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { MonacoBinding, undoableStep, undoManagerOf } from './binding';

const binding = () => Object.create(MonacoBinding.prototype) as MonacoBinding;

function text(initial: string) {
  const doc = new Y.Doc();
  const t = doc.getText('code');
  t.insert(0, initial);
  undoManagerOf(t);
  const replace = (by: unknown, next: string) =>
    doc.transact(() => {
      t.delete(0, t.length);
      t.insert(0, next);
    }, by);
  return { doc, t, replace };
}

describe('undo of a reset', () => {
  it('works from a later binding, after more typing, and only once', () => {
    const { t, replace } = text('');
    replace(binding(), 'my code');
    const undo = undoableStep(t, () => replace(binding(), 'starter'));
    replace(binding(), 'starter and more');
    undo();
    expect(t.toString()).toBe('my code');
    replace(binding(), 'my code, continued');
    undo();
    expect(t.toString()).toBe('my code, continued');
  });

  it('leaves what others wrote', () => {
    const { doc, t, replace } = text('');
    replace(binding(), 'mine');
    const undo = undoableStep(t, () => replace(binding(), 'starter'));
    doc.transact(() => t.insert(t.length, ' theirs'), 'someone else');
    undo();
    expect(t.toString()).toContain('mine');
    expect(t.toString()).toContain('theirs');
  });
});
