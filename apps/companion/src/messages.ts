import type { Difficulty, Language } from '@ipp/contracts';
import type { Interviewer } from '@ipp/practice/interview';
import type { Entry } from '@ipp/practice/library';
import type { FromPanel, ToPanel } from '@ipp/practice/messages';
import type { Settings } from './settings';

/** What the window does itself, around the panel. */
export type ToWindow =
  | ToPanel
  | { type: 'notice'; text: string }
  /** Answered with `answer`. */
  | { type: 'confirm'; id: number; text: string }
  | { type: 'copy'; text: string }
  /** Only when the program was told to open nothing itself. */
  | { type: 'openPage'; url: string }
  /** When the solution was last saved. */
  | { type: 'savedAt'; at: number }
  | { type: 'show'; view: 'home' | 'settings' }
  /** This problem was asked for in the terminal. */
  | { type: 'choose'; slug: string }
  /** What the start screen shows has changed. */
  | { type: 'homeChanged' };

export type FromWindow =
  | FromPanel
  | { type: 'answer'; id: number; yes: boolean }
  /** A link was followed. */
  | { type: 'link'; url: string };

export type Row = Entry & {
  /** Its tests work on this system. */
  here: boolean;
};

export interface Past {
  id: string;
  title: string;
  description: string;
}

export interface Home {
  account: { name: string; signedIn: boolean } | null;
  signingIn: { code: string; url: string } | null;
  /** What is on this machine. Null: nothing yet. */
  rows: Row[] | null;
  /** The problem that needs no account. */
  sample: { slug: string; title: string; difficulty: Difficulty };
  /** The interview that is open now. */
  current: { title: string } | null;
  unfinished: Past[];
  past: Past[];
}

export type How = 'continue' | 'keep' | 'adopt' | 'website' | 'fresh';

export interface Setup {
  slug: string;
  title: string;
  difficulty: Difficulty;
  languages: {
    id: Language;
    label: string;
    /** In the order they are offered, the first one chosen. */
    ways: { how: How; label: string; description: string }[];
    /** What tests in it need, if it was not found. */
    missing: { what: string; help: string } | null;
  }[];
  language: Language;
  agents: { id: Interviewer; label: string; description: string; help: string | null }[];
  agent: Interviewer;
  /** Null when it is set. */
  folder: string | null;
}

export interface Folder {
  path: string;
  exists: boolean;
  /** It has Zed settings of its own, which are left alone. */
  zed: boolean;
  parent: string | null;
  folders: string[];
}

/** Given only when the user chooses a folder. */
export interface FolderChoice {
  path: string;
  /** Turn off Zed's suggestions there. */
  quiet: boolean;
}

/** `last` is nobody's choice of a setting. */
export type SettingsForm = Omit<Settings, 'last' | 'folder'>;

/** Questions of the window, with their answers. */
export interface Asks {
  home: [question: null, answer: Home];
  /** From the website. `stale`: why it is not up to date. */
  library: [null, { rows: Row[]; stale: string | null }];
  setup: [{ slug: string }, Setup];
  start: [
    { slug: string; language: Language; how: How; agent: Interviewer; folder: FolderChoice | null },
    null,
  ];
  open: [{ id: string }, null];
  folder: [{ path: string }, Folder];
  settings: [null, { form: SettingsForm; folder: string; version: string }];
  /** The answer has what is wrong with which field. */
  saveSettings: [
    { form: SettingsForm; folder: FolderChoice | null },
    Partial<Record<keyof SettingsForm | 'folder', string>>,
  ];
  signIn: [null, null];
  cancelSignIn: [null, null];
  signOut: [null, null];
}
