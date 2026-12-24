import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadProblem } from '@ipp/content';
import type { ModelClient } from '@ipp/interviewer';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { withoutSolutions } from '../src/problem';
import { SavedSessions, type SessionState, withoutGap } from '../src/saved-sessions';
import { PracticeSession } from '../src/session';
import { folderFrom, movedPath, Solutions } from '../src/solutions';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ipp-files-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('solution files', () => {
  const make = () => ({ solutions: new Solutions(join(dir, 'known')), folder: join(dir, 'code') });

  it('never overwrites, and tells its own files from others with the same name', () => {
    const { solutions, folder } = make();
    mkdirSync(folder);
    const theirs = join(folder, 'two-sum.py');
    writeFileSync(theirs, 'theirs');
    expect(solutions.current('two-sum', 'python')).toBeNull();
    expect(solutions.unknownFile(folder, 'two-sum', 'python')).toBe(theirs);
    const first = solutions.create(folder, 'two-sum', 'python', 'one');
    const second = solutions.create(folder, 'two-sum', 'python', 'two');
    expect(new Set([theirs, first, second]).size).toBe(3);
    expect([theirs, first, second].map((f) => readFileSync(f, 'utf8'))).toEqual([
      'theirs',
      'one',
      'two',
    ]);
    expect(solutions.current('two-sum', 'python')).toBe(second);
  });

  it('steps around folders and dead links with the name', () => {
    const { solutions, folder } = make();
    mkdirSync(join(folder, 'a.py'), { recursive: true });
    symlinkSync(join(dir, 'nowhere'), join(folder, 'b.py'));
    expect(solutions.unknownFile(folder, 'a', 'python')).toBeNull();
    expect(solutions.create(folder, 'a', 'python', '')).toBe(join(folder, 'a.2.py'));
    expect(solutions.create(folder, 'b', 'python', '')).toBe(join(folder, 'b.2.py'));
  });

  it('gives each Java solution a folder, even when a file has its name', () => {
    const { solutions, folder } = make();
    mkdirSync(folder);
    writeFileSync(join(folder, 'two-sum'), 'theirs');
    const first = solutions.create(folder, 'two-sum', 'java', 'one');
    const second = solutions.create(folder, 'two-sum', 'java', 'two');
    expect([first, second]).toEqual([
      join(folder, 'two-sum.2', 'Main.java'),
      join(folder, 'two-sum.3', 'Main.java'),
    ]);
    expect(solutions.current('two-sum', 'python')).toBeNull();
  });

  it('follows a moved file or folder, and forgets a deleted one', () => {
    const { solutions, folder } = make();
    solutions.create(folder, 'two-sum', 'python', 'x');
    const moved = join(dir, 'elsewhere');
    renameSync(folder, moved);
    solutions.moved(folder, moved);
    expect(solutions.current('two-sum', 'python')).toBe(join(moved, 'two-sum.py'));
    rmSync(moved, { recursive: true });
    expect(solutions.current('two-sum', 'python')).toBeNull();
    expect(movedPath('/a/bc/x.py', '/a/b', '/z')).toBeNull();
  });

  it('expands ~ and refuses a relative folder', () => {
    expect(folderFrom('~/code', '/home/me')).toBe(join('/home/me', 'code'));
    expect(folderFrom('~', '/home/me')).toBe(join('/home/me'));
    expect(() => folderFrom('code', '/home/me')).toThrow();
    expect(() => folderFrom('~other/code', '/home/me')).toThrow();
  });
});

describe('a saved interview', () => {
  const problem = withoutSolutions(loadProblem('two-sum'));
  const silent: ModelClient = {
    model: 'none',
    call: () => new Promise(() => {}),
  };
  const open = (restore?: SessionState) =>
    new PracticeSession({
      problem,
      language: 'cpp',
      model: silent,
      provider: 'anthropic',
      readCode: () => '',
      onEvent: () => {},
      ...(restore ? { restore } : {}),
    });

  it('carries on after a reload, without the time in between', () => {
    const sessions = new SavedSessions(join(dir, 'sessions'));
    const first = open();
    first.say('hello');
    const { pad, transcript, runs, notes, assessment } = first;
    sessions.create(problem, {
      v: 1,
      agent: 'claude',
      file: '/x.py',
      savedAt: 0,
      pad,
      transcript,
      runs,
      notes,
      assessment,
    });
    first.dispose();
    const saved = sessions.load(pad.id);
    if (!saved) throw new Error('not saved');
    expect(saved.problem).toEqual(problem);
    const hour = 3_600_000;
    const state = withoutGap(saved.state, saved.state.savedAt + hour);
    expect(Date.parse(state.pad.startedAt) - Date.parse(pad.startedAt)).toBe(hour);
    const second = open(state);
    expect(second.transcript.map((m) => m.text)).toEqual(['hello']);
    second.dispose();
    expect(sessions.unfinished().map((s) => s.pad.id)).toEqual([pad.id]);
  });

  it('that is damaged is not opened', () => {
    const sessions = new SavedSessions(join(dir, 'sessions'));
    const id = '6d8e3c1e-6f0e-4b43-9a53-0d6f0a0f3a11';
    mkdirSync(join(dir, 'sessions', id), { recursive: true });
    writeFileSync(join(dir, 'sessions', id, 'state.json'), '{"v":1');
    expect(sessions.load(id)).toBeNull();
    expect(sessions.load('../../etc')).toBeNull();
    expect(sessions.unfinished()).toEqual([]);
  });
});
