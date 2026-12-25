import type { HostNotes } from '@ipp/contracts';

const SAVE_AFTER_MS = 700;
const RETRY_MS = 2000;
const RETRY_MAX_MS = 30_000;

/** The part of `base` that `to` replaced, in lines. */
function change(base: string[], to: string[]) {
  const shorter = Math.min(base.length, to.length);
  let head = 0;
  while (head < shorter && base[head] === to[head]) head++;
  let tail = 0;
  while (tail < shorter - head && base.at(-1 - tail) === to.at(-1 - tail)) tail++;
  return { from: head, to: base.length - tail, lines: to.slice(head, to.length - tail) };
}

/**
 * Notes edited in two places since `base`. Changes to different lines are both made; where they
 * touch the same lines both versions stay, one after the other, so nothing written is lost.
 */
export function mergeNotes(base: string, mine: string, theirs: string): string {
  if (mine === theirs || mine === base) return theirs;
  if (theirs === base) return mine;
  const lines = base.split('\n');
  const a = change(lines, mine.split('\n'));
  const b = change(lines, theirs.split('\n'));
  const [first, second] = a.to <= b.from ? [a, b] : [b, a];
  if (first.to <= second.from)
    return [
      ...lines.slice(0, first.from),
      ...first.lines,
      ...lines.slice(first.to, second.from),
      ...second.lines,
      ...lines.slice(second.to),
    ].join('\n');
  const from = Math.min(a.from, b.from);
  const to = Math.max(a.to, b.to);
  const region = (c: typeof a) => [
    ...lines.slice(from, c.from),
    ...c.lines,
    ...lines.slice(c.to, to),
  ];
  return [...lines.slice(0, from), ...region(b), ...region(a), ...lines.slice(to)].join('\n');
}

/** Text the server does not have yet, and the server's text it was written on. */
export type NotesDraft = { text: string; base: string };

export type NotesView = {
  /** null until the notes have loaded. */
  text: string | null;
  status: 'saved' | 'dirty' | 'saving' | 'failed';
  /** Text from another device was brought in. */
  merged: boolean;
};

type Deps = {
  save: (notes: string, baseVersion: number) => Promise<HostNotes>;
  load: () => Promise<HostNotes>;
  draft: { get: () => NotesDraft | null; set: (d: NotesDraft | null) => void };
  /** What the server holds now. */
  onServer: (notes: HostNotes) => void;
  isConflict: (e: unknown) => boolean;
  /** Whether the same request may succeed later. */
  isPassing: (e: unknown) => boolean;
};

/**
 * Keeps a host's notes until the server has them: one save at a time, tried again when it fails,
 * merged when another device saved first, with a copy in the browser that outlives a refresh.
 */
export class NotesSaver {
  private server: HostNotes | null = null;
  private view: NotesView = { text: null, status: 'saved', merged: false };
  private readonly listeners = new Set<() => void>();
  private debounce: ReturnType<typeof setTimeout> | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private failures = 0;
  private saving: Promise<void> | null = null;
  private stopped = false;

  constructor(private readonly deps: Deps) {}

  getView = () => this.view;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  get unsaved() {
    return this.server !== null && this.view.text !== this.server.notes;
  }

  private set(patch: Partial<NotesView>) {
    this.view = { ...this.view, ...patch };
    for (const l of this.listeners) l();
  }

  private keepDraft() {
    this.deps.draft.set(
      this.unsaved && this.server ? { text: this.view.text ?? '', base: this.server.notes } : null,
    );
  }

  /** The notes as the server has them, each time they are fetched. */
  loaded(server: HostNotes) {
    if (this.server === null) {
      const draft = this.deps.draft.get();
      this.server = server;
      this.set({ text: draft ? mergeNotes(draft.base, draft.text, server.notes) : server.notes });
      this.keepDraft();
      if (this.unsaved) void this.flush().catch(() => {});
    } else if (server.version > this.server.version && !this.unsaved && !this.saving) {
      this.server = server;
      this.set({ text: server.notes });
    }
  }

  edit(text: string) {
    this.set({ text, status: 'dirty', merged: false });
    this.keepDraft();
    if (this.debounce) clearTimeout(this.debounce);
    this.debounce = setTimeout(() => void this.flush().catch(() => {}), SAVE_AFTER_MS);
  }

  /** Adds a paragraph once, however often it is tried, and resolves when the server has it. */
  async append(paragraph: string, max: number) {
    if (this.view.text === null) throw new Error('They have not loaded yet.');
    if (!this.view.text.includes(paragraph)) {
      const text = this.view.text.trim()
        ? `${this.view.text.trimEnd()}\n\n${paragraph}`
        : paragraph;
      if (text.length > max) throw new Error('They are full.');
      this.edit(text);
    }
    while (this.unsaved && !this.server?.notes.includes(paragraph)) await this.flush();
  }

  /** Saves now. Rejects when it could not; it is then tried again later. */
  flush(): Promise<void> {
    this.clearTimers();
    if (!this.unsaved && !this.saving) {
      if (this.view.status !== 'saved') this.set({ status: 'saved' });
      return Promise.resolve();
    }
    this.saving ??= this.run().finally(() => {
      this.saving = null;
    });
    return this.saving;
  }

  private async run() {
    this.set({ status: 'saving' });
    try {
      // Typing during a save has its own timer, unless someone is waiting in `flush`.
      do await this.saveOnce();
      while (this.unsaved && !this.debounce);
      this.failures = 0;
      this.set({ status: this.unsaved ? 'dirty' : 'saved' });
    } catch (e) {
      this.set({ status: 'failed' });
      if (!this.stopped && !this.debounce && this.deps.isPassing(e))
        this.retry = setTimeout(
          () => void this.flush().catch(() => {}),
          Math.min(RETRY_MAX_MS, RETRY_MS * 2 ** this.failures++),
        );
      throw e;
    }
  }

  private async saveOnce() {
    const base = this.server as HostNotes;
    const text = this.view.text ?? '';
    try {
      const { version } = await this.deps.save(text, base.version);
      this.server = { notes: text, version };
    } catch (e) {
      if (!this.deps.isConflict(e)) throw e;
      const server = await this.deps.load();
      const mine = this.view.text ?? '';
      const merged = mergeNotes(base.notes, mine, server.notes);
      this.server = server;
      if (merged !== mine) this.set({ text: merged, merged: true });
    }
    this.keepDraft();
    this.deps.onServer(this.server);
  }

  private clearTimers() {
    if (this.debounce) clearTimeout(this.debounce);
    if (this.retry) clearTimeout(this.retry);
    this.debounce = null;
    this.retry = null;
  }

  start() {
    this.stopped = false;
  }

  /** The page is done with the notes: one last try. What fails now is in the draft. */
  stop() {
    this.stopped = true;
    if (this.unsaved) void this.flush().catch(() => {});
    else this.clearTimers();
  }
}
