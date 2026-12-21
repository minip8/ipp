/**
 * Streaming a quant turn's `message` while the model writes the turn. The turn is one JSON object
 * (`QuantTurnSchema`), and the text arrives in arbitrary pieces, so this reads the object
 * incrementally: `TurnJsonReader` follows the JSON's structure and decodes the top-level `action`
 * and `message` strings as they come (escapes split across pieces included), and `MessageStream`
 * decides what of the message may be shown yet.
 *
 * What is streamed is provisional: the posted message is the parsed turn after `normaliseTurn`
 * (`repairLatexEscapes`, `stripJsonDebris`, `cleanSay`), and it replaces the streamed text under
 * the same id. Both classes are pure (no I/O, no clock) and never throw on malformed input: they
 * simply stop producing text.
 */
import { repairLatexEscapes } from './latex';

type State = 'before' | 'key' | 'in_key' | 'colon' | 'value' | 'in_string' | 'other' | 'done';

const ESCAPES: Record<string, string> = {
  '"': '"',
  '\\': '\\',
  '/': '/',
  b: '\b',
  f: '\f',
  n: '\n',
  r: '\r',
  t: '\t',
};

type StringField = 'action' | 'message' | 'trade';
const STRING_FIELDS: ReadonlySet<string> = new Set<StringField>(['action', 'message', 'trade']);
const SCALAR_FIELDS: ReadonlySet<string> = new Set(['quantity', 'reveal']);

export class TurnJsonReader {
  private state: State = 'before';
  private key = '';
  private field: StringField | null = null;
  private escape: string | null = null;
  private skip = { depth: 0, inString: false, escaped: false };
  private scalar: { key: string; text: string } | null = null;
  private actionText = '';
  private tradeText = '';
  private messageText = '';
  action: string | null = null;
  trade: string | null = null;
  readonly scalars: Record<string, string> = {};
  messageStarted = false;
  atMessage: { trade: string | null; scalars: Record<string, string> } | null = null;
  messageDone = false;

  get message(): string {
    return this.messageText;
  }

  get done(): boolean {
    return this.state === 'done';
  }

  push(chunk: string): void {
    for (const c of chunk) {
      if (this.state === 'done') return;
      this.step(c);
    }
  }

  private step(c: string): void {
    switch (this.state) {
      case 'before':
        if (c === '{') this.state = 'key';
        return;
      case 'key':
        if (c === '"') {
          this.state = 'in_key';
          this.key = '';
        } else if (c === '}') this.state = 'done';
        return;
      case 'in_key':
        if (this.escape !== null) {
          this.key += this.decode(c) ?? '';
          return;
        }
        if (c === '\\') this.escape = '';
        else if (c === '"') this.state = 'colon';
        else this.key += c;
        return;
      case 'colon':
        if (c === ':') this.state = 'value';
        return;
      case 'value':
        if (/\s/.test(c)) return;
        if (c === '"') {
          this.state = 'in_string';
          this.field = STRING_FIELDS.has(this.key) ? (this.key as StringField) : null;
          if (this.field === 'action') this.actionText = '';
          if (this.field === 'trade') this.tradeText = '';
          if (this.field === 'message' && !this.messageStarted) {
            this.messageStarted = true;
            this.atMessage = { trade: this.trade, scalars: { ...this.scalars } };
          }
          return;
        }
        this.state = 'other';
        this.skip = { depth: 0, inString: false, escaped: false };
        this.scalar = SCALAR_FIELDS.has(this.key) ? { key: this.key, text: '' } : null;
        this.other(c);
        return;
      case 'in_string':
        this.string(c);
        return;
      case 'other':
        this.other(c);
        return;
    }
  }

  private string(c: string): void {
    if (this.escape !== null) {
      const out = this.decode(c);
      if (out !== null) this.append(out);
      return;
    }
    if (c === '\\') {
      this.escape = '';
      return;
    }
    if (c === '"') {
      if (this.field === 'action') this.action = this.actionText;
      if (this.field === 'trade') this.trade = this.tradeText;
      if (this.field === 'message') this.messageDone = true;
      this.field = null;
      this.state = 'key';
      return;
    }
    this.append(c);
  }

  private append(s: string): void {
    if (this.field === 'action') this.actionText += s;
    else if (this.field === 'trade') this.tradeText += s;
    else if (this.field === 'message') this.messageText += s;
  }

  private endScalar(): void {
    if (this.scalar) this.scalars[this.scalar.key] = this.scalar.text.trim();
    this.scalar = null;
  }

  private decode(c: string): string | null {
    const e = this.escape as string;
    if (e === '') {
      if (c in ESCAPES) {
        this.escape = null;
        return ESCAPES[c] as string;
      }
      if (c === 'u') {
        this.escape = 'u';
        return null;
      }
      this.escape = null;
      // `\a` stands for itself; a backslash before the closing quote cannot happen (`\"` is an
      // escape), so `c` is an ordinary character here.
      return `\\${c}`;
    }
    if (/[0-9a-fA-F]/.test(c)) {
      const next = e + c;
      if (next.length < 5) {
        this.escape = next;
        return null;
      }
      this.escape = null;
      return String.fromCharCode(Number.parseInt(next.slice(1), 16));
    }
    this.escape = null;
    const literal = `\\${e}`;
    if (this.state === 'in_key') {
      this.key += literal;
      this.step(c);
      return null;
    }
    this.append(literal);
    this.string(c);
    return null;
  }

  private other(c: string): void {
    const k = this.skip;
    if (k.inString) {
      if (k.escaped) k.escaped = false;
      else if (c === '\\') k.escaped = true;
      else if (c === '"') k.inString = false;
      return;
    }
    if (c === '"') k.inString = true;
    else if (c === '{' || c === '[') k.depth++;
    else if (c === '}' || c === ']') {
      if (k.depth === 0) {
        if (c === '}') {
          this.endScalar();
          this.state = 'done';
        }
        return;
      }
      k.depth--;
    } else if (c === ',' && k.depth === 0) {
      this.endScalar();
      this.state = 'key';
    } else if (k.depth === 0 && this.scalar) this.scalar.text += c;
  }
}

/** The actions whose message is shown as it streams (never `silent`, nor an unknown one). */
const SPOKEN_ACTIONS: ReadonlySet<string> = new Set(['stay', 'hint', 'follow_up', 'close']);

const LABEL = /^(?:interviewer|assistant)\s*:\s*/i;
const LABEL_PREFIXES = ['interviewer:', 'assistant:'];

/**
 * How far the message is settled, so text once shown never changes: `repairLatexEscapes` decides
 * a tab, carriage return or newline by up to 15 characters after it, and `mathMask` a `$` or `\`
 * by the character after it, so those wait for what follows (or for the end of the message).
 */
function settledLength(text: string, complete: boolean): number {
  if (complete) return text.length;
  let end = text.length;
  for (let i = Math.max(0, text.length - 15); i < text.length; i++) {
    const c = text[i];
    if (c === '\t' || c === '\r' || c === '\n') {
      end = i;
      break;
    }
  }
  while (end > 0 && (text[end - 1] === '$' || text[end - 1] === '\\')) end--;
  const last = text.charCodeAt(end - 1);
  if (end > 0 && last >= 0xd800 && last <= 0xdbff) end--;
  return end;
}

/**
 * The head of a turn: what it does, read before a word of its message. A move field is null when
 * the message began before it was written (a provider that does not keep the schema's order).
 */
interface TurnHead {
  action: string;
  trade: string | null;
  quantity: number | null;
  reveal: boolean | null;
}

export type StreamGate = (head: TurnHead) => string | null;

const numberOf = (raw: string | undefined): number | null => {
  if (raw === undefined) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
};
const boolOf = (raw: string | undefined): boolean | null =>
  raw === 'true' ? true : raw === 'false' ? false : null;

export class MessageStream {
  private readonly reader = new TurnJsonReader();
  private shown = '';
  private stopped = false;
  private prefix: string | undefined;

  constructor(private readonly gate: StreamGate | null = null) {}

  get text(): string {
    if (this.prefix === undefined) return '';
    return [this.prefix, this.shown].filter(Boolean).join(' ');
  }

  push(chunk: string): string {
    if (this.stopped) return '';
    this.reader.push(chunk);
    const action = this.reader.action;
    if (action === null) return '';
    if (!SPOKEN_ACTIONS.has(action)) {
      this.stopped = true;
      return '';
    }
    if (!this.reader.messageStarted) return '';
    let head = '';
    if (this.prefix === undefined) {
      const r = this.reader;
      const p = this.gate
        ? this.gate({
            action,
            trade: r.atMessage?.trade ?? null,
            quantity: numberOf(r.atMessage?.scalars.quantity),
            reveal: boolOf(r.atMessage?.scalars.reveal),
          })
        : '';
      if (p === null) {
        this.stopped = true;
        return '';
      }
      this.prefix = p;
      head = p;
    }
    const first = this.shown.length === 0;
    const delta = this.messageDelta();
    if (!delta) return head;
    return head + (this.prefix && first ? ' ' : '') + delta;
  }

  private messageDelta(): string {
    const raw = this.reader.message;
    const settled = raw.slice(0, settledLength(raw, this.reader.messageDone));
    let visible = repairLatexEscapes(settled).trimStart();
    if (!this.reader.messageDone) {
      // "Interv…" could still become a label: wait until it cannot.
      const lower = visible.toLowerCase();
      if (LABEL_PREFIXES.some((p) => p.startsWith(lower) && lower.length < p.length)) return '';
      const label = LABEL.exec(visible);
      if (label && label[0].length === visible.length) return '';
    }
    visible = visible.replace(LABEL, '');
    if (!visible.startsWith(this.shown)) {
      this.stopped = true;
      return '';
    }
    const delta = visible.slice(this.shown.length);
    this.shown = visible;
    return delta;
  }
}
