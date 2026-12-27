import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { look, use } from '../src/folders';
import { webAddress } from '../src/open';
import { SettingsFile } from '../src/settings';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ipp-companion-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('the solutions folder', () => {
  const zed = (folder: string) => join(folder, '.zed', 'settings.json');

  it('gets settings for Zed only when that was chosen', () => {
    use({ path: join(dir, 'a'), quiet: false });
    expect(existsSync(join(dir, 'a'))).toBe(true);
    expect(existsSync(join(dir, 'a', '.zed'))).toBe(false);
    use({ path: join(dir, 'b'), quiet: true });
    expect(JSON.parse(readFileSync(zed(join(dir, 'b')), 'utf8'))).toEqual({
      show_edit_predictions: false,
    });
  });

  it('keeps the Zed settings the user has there', () => {
    mkdirSync(join(dir, '.zed'));
    writeFileSync(zed(dir), 'theirs');
    expect(look(dir).zed).toBe(true);
    use({ path: dir, quiet: true });
    expect(readFileSync(zed(dir), 'utf8')).toBe('theirs');
  });

  it('is a full path, and not a file', () => {
    writeFileSync(join(dir, 'file'), '');
    expect(() => use({ path: join(dir, 'file'), quiet: false })).toThrow();
    expect(() => use({ path: 'relative', quiet: false })).toThrow();
  });
});

it('loses only the setting that is damaged', () => {
  const file = join(dir, 'settings.json');
  writeFileSync(file, JSON.stringify({ folder: '/solutions', style: 'rude', minutes: 'x' }));
  const settings = new SettingsFile(file);
  settings.change({ language: 'java' });
  expect(settings.read()).toMatchObject({
    folder: '/solutions',
    style: 'neutral',
    minutes: 0,
    language: 'java',
  });
});

it('has the system open web pages only', () => {
  expect(webAddress('https://example.com/a?b=c&d')).toBe('https://example.com/a?b=c&d');
  for (const other of [
    'file:///C:/Windows/System32/calc.exe',
    'C:\\Windows\\System32\\calc.exe',
    'javascript:alert(1)',
    'ms-settings:',
    '--version',
    '',
  ])
    expect(webAddress(other)).toBeNull();
});
