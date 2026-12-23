/**
 * Code intelligence for a pad: one WebSocket per open editor at
 * <WS_URL>/ws/pads/<padId>/lsp?ticket=<ticket>, JSON text frames. The API checks the ticket and
 * relays the frames to apps/lsp, which runs a language server per socket.
 *
 * Deliberately not LSP itself: a client that could name files, compiler flags or server settings
 * could steer a native process. It sends the text of one buffer and positions in it, nothing else.
 */
import { z } from 'zod';
import { CAPS, type Language } from './common';

export const LSP_LANGUAGES = ['cpp', 'python'] as const satisfies readonly Language[];
export const LspLanguage = z.enum(LSP_LANGUAGES);
export type LspLanguage = z.infer<typeof LspLanguage>;

export const isLspLanguage = (l: Language): l is LspLanguage =>
  (LSP_LANGUAGES as readonly Language[]).includes(l);

/** Zero-based, in UTF-16 code units, as in LSP. */
const LspPosition = z.object({ line: z.int().min(0), character: z.int().min(0) });
export type LspPosition = z.infer<typeof LspPosition>;
export const LspRange = z.object({ start: LspPosition, end: LspPosition });
export type LspRange = z.infer<typeof LspRange>;

const Text = z.string().max(CAPS.sourceBytes);
const Version = z.int().min(1);
const RequestId = z.int().min(1);

export const LspClientMessage = z.discriminatedUnion('type', [
  /** First, and once: another language needs another socket. */
  z.object({ type: z.literal('open'), language: LspLanguage, version: Version, text: Text }),
  /** The whole buffer: at 64 KB at most, simpler than edits and unable to drift. */
  z.object({ type: z.literal('change'), version: Version, text: Text }),
  z.object({
    type: z.literal('completion'),
    id: RequestId,
    position: LspPosition,
    trigger: z.string().length(1).optional(),
  }),
  /** Documentation of one item of the latest completion, by its index there. */
  z.object({
    type: z.literal('resolve'),
    id: RequestId,
    completion: RequestId,
    index: z.int().min(0),
  }),
  z.object({ type: z.literal('hover'), id: RequestId, position: LspPosition }),
  z.object({ type: z.literal('signature'), id: RequestId, position: LspPosition }),
  z.object({ type: z.literal('definition'), id: RequestId, position: LspPosition }),
]);
export type LspClientMessage = z.infer<typeof LspClientMessage>;

const LspCompletionItem = z.object({
  label: z.string(),
  /** Shown right after the label: a parameter list. */
  signature: z.string().optional(),
  /** Shown at the far right: a return type. */
  description: z.string().optional(),
  /** LSP's CompletionItemKind. */
  kind: z.int(),
  insertText: z.string(),
  snippet: z.boolean(),
  range: LspRange.optional(),
  sortText: z.string().optional(),
  filterText: z.string().optional(),
  documentation: z.string().optional(),
});
export type LspCompletionItem = z.infer<typeof LspCompletionItem>;

export const LspCompletion = z.object({
  items: z.array(LspCompletionItem),
  incomplete: z.boolean(),
});
export type LspCompletion = z.infer<typeof LspCompletion>;

export const LspResolved = z.object({
  detail: z.string().optional(),
  documentation: z.string().optional(),
});
export type LspResolved = z.infer<typeof LspResolved>;

export const LspHover = z.object({ markdown: z.string(), range: LspRange.optional() });
export type LspHover = z.infer<typeof LspHover>;

export const LspSignatureHelp = z.object({
  signatures: z.array(
    z.object({
      label: z.string(),
      documentation: z.string().optional(),
      /** Each parameter's [start, end) in the label. */
      parameters: z.array(z.tuple([z.int(), z.int()])),
      activeParameter: z.int().optional(),
    }),
  ),
  activeSignature: z.int(),
  activeParameter: z.int(),
});
export type LspSignatureHelp = z.infer<typeof LspSignatureHelp>;

const LspDiagnostic = z.object({
  range: LspRange,
  severity: z.enum(['error', 'warning', 'info', 'hint']),
  message: z.string(),
});
export type LspDiagnostic = z.infer<typeof LspDiagnostic>;

const result = <N extends string, T extends z.ZodType>(of: N, value: T) =>
  z.object({
    type: z.literal('result'),
    of: z.literal(of),
    id: RequestId,
    value: value.nullable(),
  });

export const LspServerMessage = z.union([
  /** The buffer has been analysed once; requests before this are answered null. */
  z.object({ type: z.literal('ready') }),
  z.object({
    type: z.literal('diagnostics'),
    version: Version,
    items: z.array(LspDiagnostic),
  }),
  result('completion', LspCompletion),
  result('resolve', LspResolved),
  result('hover', LspHover),
  result('signature', LspSignatureHelp),
  /** Only a place in the buffer itself: a definition in a library header is null. */
  result('definition', LspRange),
]);
export type LspServerMessage = z.infer<typeof LspServerMessage>;

export const LSP_CLOSE = {
  /** The deployment has no language servers: do not try again. */
  unavailable: 4404,
  /** Nothing was sent for a while; connect again at the next edit. */
  idle: 4408,
  badMessage: 4400,
  /** Every slot is taken, or the service cannot be reached: try again later. */
  busy: 4429,
  /** The language server died, hung or outgrew its memory. */
  crashed: 4500,
} as const;
