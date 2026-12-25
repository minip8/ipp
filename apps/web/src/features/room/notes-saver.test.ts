import type { HostNotes } from '@ipp/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mergeNotes, type NotesDraft, NotesSaver } from './notes-saver';

describe('mergeNotes', () => {
  it('makes both changes when they are on different lines', () => {
    expect(mergeNotes('a\nb\nc', 'A\nb\nc', 'a\nb\nc\nd')).toBe('A\nb\nc\nd');
    expect(mergeNotes('a\nb\nc', 'a\nb\nc\nd', 'A\nb\nc')).toBe('A\nb\nc\nd');
    expect(mergeNotes('a', 'a\nmine', 'a\ntheirs').split('\n').sort()).toEqual([
      'a',
      'mine',
      'theirs',
    ]);
  });
  it('keeps both versions of a line changed twice', () => {
    expect(mergeNotes('a\nb', 'a\nb mine', 'a\nb theirs')).toBe('a\nb theirs\nb mine');
    expect(mergeNotes('', 'x', 'long notes\nfrom the laptop')).toBe(
      'long notes\nfrom the laptop\nx',
    );
  });
  it('takes the only change there is, and the same change once', () => {
    expect(mergeNotes('a', 'a', 'b')).toBe('b');
    expect(mergeNotes('a', 'b', 'a')).toBe('b');
    expect(mergeNotes('a', 'b', 'b')).toBe('b');
  });
});

const CONFLICT = new Error('conflict');
const DOWN = new Error('down');
const INVALID = new Error('invalid');

function backend(notes = '') {
  const server: HostNotes = { notes, version: 0 };
  let draft: NotesDraft | null = null;
  const fail: Error[] = [];
  const saves: string[] = [];
  const open = () => {
    const saver = new NotesSaver({
      save: async (text, base) => {
        saves.push(text);
        const e = fail.shift();
        if (e) throw e;
        await Promise.resolve();
        if (base !== server.version) throw CONFLICT;
        server.notes = text;
        server.version++;
        return { ...server };
      },
      load: async () => ({ ...server }),
      draft: {
        get: () => draft,
        set: (d) => {
          draft = d;
        },
      },
      onServer: () => {},
      isConflict: (e) => e === CONFLICT,
      isPassing: (e) => e === DOWN,
    });
    saver.loaded({ ...server });
    return saver;
  };
  const elsewhere = (text: string) => {
    server.notes = text;
    server.version++;
  };
  return { server, saves, fail, open, elsewhere, draft: () => draft };
}

describe('NotesSaver', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('has text typed just before a refresh when it opens again, and saves it', async () => {
    const b = backend('old');
    b.open().edit('old and new');
    vi.clearAllTimers();
    const again = b.open();
    expect(again.getView().text).toBe('old and new');
    await vi.runAllTimersAsync();
    expect(b.server.notes).toBe('old and new');
    expect(b.draft()).toBeNull();
  });

  it('merges a kept draft with what was saved elsewhere since', async () => {
    const b = backend('a');
    b.open().edit('a\nmine');
    vi.clearAllTimers();
    b.elsewhere('a\ntheirs');
    b.open();
    await vi.runAllTimersAsync();
    expect(b.server.notes.split('\n').sort()).toEqual(['a', 'mine', 'theirs']);
  });

  it('keeps trying after a failed save, but not one that can never succeed', async () => {
    const b = backend();
    const s = b.open();
    b.fail.push(DOWN, DOWN);
    s.edit('x');
    await vi.advanceTimersByTimeAsync(800);
    expect([s.getView().status, s.unsaved]).toEqual(['failed', true]);
    await vi.runAllTimersAsync();
    expect([b.server.notes, s.getView().status]).toEqual(['x', 'saved']);

    b.fail.push(INVALID);
    s.edit('xy');
    await vi.runAllTimersAsync();
    expect(b.saves).toHaveLength(4);
    expect([s.getView().status, b.draft()?.text]).toEqual(['failed', 'xy']);
  });

  it('never overwrites a newer version from another device', async () => {
    const b = backend('a');
    const s = b.open();
    b.elsewhere('a\nwritten on the laptop');
    s.edit('ax');
    await vi.runAllTimersAsync();
    expect(b.server.notes).toBe('ax\nwritten on the laptop');
    expect(s.getView()).toEqual({ text: b.server.notes, status: 'saved', merged: true });
  });

  it('takes a newer version only while nothing is unsaved', () => {
    const b = backend('a');
    const s = b.open();
    s.loaded({ notes: 'b', version: 1 });
    expect(s.getView().text).toBe('b');
    s.loaded({ notes: 'a', version: 0 });
    expect(s.getView().text).toBe('b');
    s.edit('mine');
    s.loaded({ notes: 'c', version: 2 });
    expect(s.getView().text).toBe('mine');
  });

  it('saves what was typed during a save, one save at a time', async () => {
    const b = backend();
    const s = b.open();
    s.edit('one');
    const first = s.flush();
    s.edit('one two');
    await Promise.all([first, s.flush()]);
    expect(b.saves).toEqual(['one', 'one two']);
    expect([b.server.notes, b.server.version]).toEqual(['one two', 2]);
  });

  it('appends a paragraph once, however often it is tried', async () => {
    const b = backend('a');
    const s = b.open();
    b.fail.push(INVALID);
    await expect(s.append('Question 1: ok', 100)).rejects.toThrow();
    await s.append('Question 1: ok', 100);
    expect(b.server.notes).toBe('a\n\nQuestion 1: ok');
    await expect(s.append('x'.repeat(100), 100)).rejects.toThrow('full');
  });
});
