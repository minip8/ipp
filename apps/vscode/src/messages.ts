/** What the extension and its panel say to each other. */
import type { Message, ReportAssessment, Run } from '@ipp/contracts';

export interface HiddenTest {
  id: string;
  input: string;
  expected: string;
  /** Null when it has not run since the panel was restored, or never got an answer. */
  got: string | null;
}

export type ToPanel =
  | {
      type: 'init';
      title: string;
      difficulty: string;
      /** Rendered with HTML in the source disabled. */
      statementHtml: string;
      agent: string;
      /** Kept by the webview, so VS Code can bring the panel back after a reload. */
      session: string;
      ended: boolean;
    }
  | { type: 'message'; message: Pick<Message, 'id' | 'role' | 'text'>; html: string }
  | { type: 'delta'; id: string; delta: string }
  | { type: 'discard'; id: string }
  | { type: 'thinking'; active: boolean }
  | { type: 'notice'; text: string; signIn: boolean }
  | { type: 'running'; done: number; total: number; stage: string | null }
  | { type: 'run'; run: Run }
  | { type: 'runFailed'; text: string }
  | { type: 'revealed'; test: HiddenTest }
  | { type: 'saved'; text: string; signIn: boolean }
  | { type: 'finishing' }
  | { type: 'feedback'; assessment: ReportAssessment | null };

export type FromPanel =
  | { type: 'ready' }
  | { type: 'say'; text: string }
  | { type: 'run'; mode: 'samples' | 'submit' }
  | { type: 'stop' }
  | { type: 'reveal'; id: string }
  | { type: 'signIn' }
  | { type: 'signInSite' }
  | { type: 'finish' };
