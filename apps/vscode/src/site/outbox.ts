/**
 * Runs waiting to be saved on the website: one file each, in a folder per account. A run leaves only
 * once the site has it, and carries its own id, so sending it twice is harmless.
 */
import { createHash } from 'node:crypto';
import { readdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { RecordLocalRunRequest } from '@ipp/contracts';
import { readJson, writeJson } from '../files';
import { SiteError } from './client';

/** Answers that will be the same however often the run is sent. */
const HOPELESS = new Set(['validation_error', 'invalid_json', 'too_large', 'unknown_problem']);

export class Outbox {
  constructor(private readonly dir: string) {}

  private folder(userId: string): string {
    return join(this.dir, createHash('sha256').update(userId).digest('hex').slice(0, 32));
  }

  add(userId: string, run: RecordLocalRunRequest): void {
    const at = String(Date.parse(run.ranAt)).padStart(15, '0');
    writeJson(join(this.folder(userId), `${at}-${run.id}.json`), run);
  }

  /** Oldest first. */
  waiting(userId: string): string[] {
    const folder = this.folder(userId);
    try {
      return readdirSync(folder)
        .filter((n) => n.endsWith('.json'))
        .sort()
        .map((n) => join(folder, n));
    } catch {
      return [];
    }
  }

  /** Stops at the first failure that waiting may fix, and throws it. */
  async send(
    userId: string,
    post: (run: RecordLocalRunRequest) => Promise<unknown>,
    onRefused: (reason: string) => void,
  ): Promise<void> {
    for (const file of this.waiting(userId)) {
      const run = readJson(file, RecordLocalRunRequest);
      let reason = 'the saved run is damaged';
      if (run) {
        try {
          await post(run);
          rmSync(file, { force: true });
          continue;
        } catch (err) {
          if (!(err instanceof SiteError) || err.kind !== 'refused' || !HOPELESS.has(err.code))
            throw err;
          reason = err.message;
        }
      }
      // Kept under another name: it is the user's code.
      try {
        renameSync(file, `${file}.refused`);
      } catch {
        continue; // another window sent it meanwhile
      }
      onRefused(reason);
    }
  }
}
