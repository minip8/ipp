/** What the extension and its panel say to each other. */
import type { Message, ReportAssessment } from '@ipp/contracts';
import type { AboutView, RunView, TestView } from './results';

export interface Clock {
  /** When this was sent. The panel may be on another machine, with a clock of its own. */
  elapsedMs: number;
  limitMin: number | null;
  running: boolean;
}

export type RunKind = 'samples' | 'submit' | 'custom';

/** Why the interviewer said nothing, and what can be done about it. */
export interface Trouble {
  text: string;
  signIn: boolean;
  /** Another interviewer that is installed. */
  other: string | null;
}

export type ToPanel =
  | {
      type: 'init';
      title: string;
      difficulty: string;
      /** Rendered with HTML in the source disabled. */
      statementHtml: string;
      about: AboutView;
      /** A test to start one's own from. */
      custom: string;
      /** Null without an interviewer. */
      agent: string | null;
      /** Kept by the webview, so VS Code can bring the panel back after a reload. */
      session: string;
      ended: boolean;
      clock: Clock;
    }
  /** `old`: only shown again, not said now. */
  | {
      type: 'message';
      message: Pick<Message, 'id' | 'role' | 'text'>;
      html: string;
      old?: boolean;
    }
  /** All that has arrived of a message so far. */
  | { type: 'stream'; id: string; html: string }
  | { type: 'discard'; id: string }
  | { type: 'thinking'; active: boolean }
  | { type: 'trouble'; trouble: Trouble | null }
  | { type: 'running'; done: number; total: number; stage: string | null }
  | { type: 'run'; run: RunView }
  /** `fixable`: something is not installed. */
  | { type: 'runFailed'; mode: RunKind; text: string; fixable: boolean }
  /** Null: there is nothing wrong with it. */
  | { type: 'customError'; text: string | null }
  | { type: 'revealed'; nth: number; test: TestView }
  | { type: 'saved'; text: string; signIn: boolean }
  | { type: 'finishing'; clock: Clock }
  /** Null: it could not be written. */
  | { type: 'feedback'; assessment: ReportAssessment | null }
  | { type: 'focusInput' };

export type FromPanel =
  | { type: 'ready' }
  | { type: 'say'; text: string }
  | { type: 'run'; mode: 'samples' | 'submit' }
  | { type: 'custom'; text: string }
  | { type: 'stop' }
  | { type: 'fix'; with: 'install' | 'settings' }
  | { type: 'reveal'; nth: number }
  /** To a place in the solution. */
  | { type: 'goto'; line: number; column: number | null }
  | { type: 'signIn' }
  | { type: 'signInSite' }
  | { type: 'retry' }
  | { type: 'switchAgent' }
  | { type: 'showLog' }
  | { type: 'finish' }
  | { type: 'copyFeedback' }
  | { type: 'next'; what: 'choose' | 'again' | 'site' };
