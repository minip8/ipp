import type { FromPanel, ToPanel } from '../../vscode/src/messages';

/** What the window does itself, around the panel. */
export type ToWindow =
  | ToPanel
  | { type: 'notice'; text: string }
  /** Answered with `finish` and `sure`. */
  | { type: 'confirmFinish'; text: string }
  | { type: 'copy'; text: string }
  /** When the solution was last saved. */
  | { type: 'savedAt'; at: number };

export type FromWindow = FromPanel | { type: 'finish'; sure: true };
