/**
 * Bring-your-own API key. The operator pays for no model usage: the
 * interviewer, the end-of-interview assessment and AI grading of short answers run only on a key
 * the user saved, from one of the supported providers. The key itself never crosses back to the
 * browser; only these shapes do.
 *
 * What the browser may know about a provider lives here (label, key shape, help links). How the
 * server talks to it (fixed base URL, model listing, error classification) lives in
 * packages/interviewer/src/providers.ts and is never user-supplied.
 */
import { z } from 'zod';
import { IsoDate } from './common';

export const AiProvider = z.enum(['anthropic', 'openai', 'gemini', 'openrouter']);
export type AiProvider = z.infer<typeof AiProvider>;

interface AiProviderInfo {
  id: AiProvider;
  /** "Anthropic", "OpenAI", … */
  label: string;
  /** Where the key is created ("Anthropic Console"). */
  consoleName: string;
  consoleKeysUrl: string;
  consoleLimitsUrl: string | null;
  keyPrefix: string;
  keyPrefixes: string[];
  keyPattern: RegExp;
}

const AI_KEY_MAX_CHARS = 260;

/**
 * One entry per provider. Order is the order the UI offers them in. Patterns are deliberately
 * disjoint so a pasted key names its provider (`inferAiProvider`).
 */
export const AI_PROVIDERS: Record<AiProvider, AiProviderInfo> = {
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic',
    consoleName: 'Anthropic Console',
    consoleKeysUrl: 'https://console.anthropic.com/settings/keys',
    consoleLimitsUrl: 'https://console.anthropic.com/settings/limits',
    keyPrefix: 'sk-ant-',
    keyPrefixes: ['sk-ant-'],
    keyPattern: /^sk-ant-[A-Za-z0-9_-]{16,250}$/,
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    consoleName: 'OpenAI Platform',
    consoleKeysUrl: 'https://platform.openai.com/api-keys',
    consoleLimitsUrl: 'https://platform.openai.com/settings/organization/limits',
    keyPrefix: 'sk-',
    keyPrefixes: ['sk-'],
    // Project (sk-proj-), service-account (sk-svcacct-) and legacy (sk-) keys. Admin keys
    // (sk-admin-) cannot call models; Anthropic and OpenRouter keys also start with sk-.
    keyPattern: /^sk-(?!ant-|or-|admin-)[A-Za-z0-9_-]{20,250}$/,
  },
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    consoleName: 'Google AI Studio',
    consoleKeysUrl: 'https://aistudio.google.com/app/apikey',
    consoleLimitsUrl: null,
    keyPrefix: 'AIza',
    keyPrefixes: ['AIza', 'AQ.'],
    keyPattern: /^(AIza[A-Za-z0-9_-]{30,60}|AQ\.[A-Za-z0-9._-]{20,250})$/,
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    consoleName: 'OpenRouter dashboard',
    consoleKeysUrl: 'https://openrouter.ai/settings/keys',
    consoleLimitsUrl: 'https://openrouter.ai/settings/keys',
    keyPrefix: 'sk-or-',
    keyPrefixes: ['sk-or-'],
    keyPattern: /^sk-or-[A-Za-z0-9_-]{16,250}$/,
  },
};

/** "an Anthropic", "a Google Gemini". */
const an = (label: string) => `${/^[AEIOU]/i.test(label) ? 'an' : 'a'} ${label}`;

export function inferAiProvider(rawKey: string): AiProvider | null {
  const key = rawKey.trim();
  if (key.startsWith('sk-ant-')) return 'anthropic';
  if (key.startsWith('sk-or-')) return 'openrouter';
  if (key.startsWith('AIza') || key.startsWith('AQ.')) return 'gemini';
  if (key.startsWith('sk-') && !key.startsWith('sk-admin-')) return 'openai';
  return null;
}

/** Why a key cannot be saved for `provider` (shape only), or null when it looks right. */
export function aiKeyShapeError(provider: AiProvider, rawKey: string): string | null {
  const info = AI_PROVIDERS[provider];
  const key = rawKey.trim();
  if (!key) return 'Paste your API key.';
  if (key.length > AI_KEY_MAX_CHARS) return `That is too long to be ${an(info.label)} API key.`;
  if (/\s/.test(key)) return 'The key cannot contain spaces or line breaks.';
  const inferred = inferAiProvider(key);
  if (inferred && inferred !== provider)
    return `That looks like ${an(AI_PROVIDERS[inferred].label)} key, but ${info.label} is selected. Choose ${AI_PROVIDERS[inferred].label} or paste ${an(info.label)} key.`;
  if (!info.keyPrefixes.some((p) => key.startsWith(p)))
    return `${info.label} API keys start with ${info.keyPrefixes.map((p) => `“${p}”`).join(' or ')}.`;
  if (!info.keyPattern.test(key))
    return 'That key looks incomplete. Copy the whole key and try again.';
  return null;
}

export const AiKeyState = z.enum(['active', 'missing', 'rejected']);
export type AiKeyState = z.infer<typeof AiKeyState>;

export const AiKeyProblem = z.enum([
  'invalid',
  /** 403 / 404: the key cannot use the provider's default interviewer model. */
  'permission',
  'billing',
  'spend_limit',
]);
export type AiKeyProblem = z.infer<typeof AiKeyProblem>;

export const AiModelId = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:/@-]*$/, 'Not a model id');

export const AiModelChoice = z.object({ provider: AiProvider, id: AiModelId });
export type AiModelChoice = z.infer<typeof AiModelChoice>;

export const AiKeyStatus = z.object({
  state: AiKeyState,
  provider: AiProvider.nullable().default(null),
  /** Last four characters of the saved (or rejected) key; never more. */
  last4: z.string().length(4).nullable(),
  expiresAt: IsoDate.nullable(),
  problem: AiKeyProblem.nullable(),
  /**
   * The provider's default interviewer model (Anthropic's without a key), so the user knows what
   * the key is billed for unless they choose another model for an interview.
   */
  model: z.string(),
  ttlHours: z.int(),
});
export type AiKeyStatus = z.infer<typeof AiKeyStatus>;

/**
 * `provider` is what the user chose in the UI. Without it the provider is inferred from the
 * key's shape (older clients sent only `apiKey`). A key that does not fit the provider is refused
 * here, before anything is sent anywhere.
 */
export const SaveAiKeyRequest = z
  .object({
    provider: AiProvider.optional(),
    apiKey: z
      .string()
      .max(AI_KEY_MAX_CHARS, 'That is too long to be an API key')
      .transform((s) => s.trim()),
  })
  .transform((v, ctx) => {
    const provider = v.provider ?? inferAiProvider(v.apiKey);
    if (!provider) {
      ctx.addIssue({
        code: 'custom',
        path: ['apiKey'],
        message:
          'That does not look like an API key from a supported provider (Anthropic, OpenAI, Google Gemini or OpenRouter)',
      });
      return z.NEVER;
    }
    const error = aiKeyShapeError(provider, v.apiKey);
    if (error) {
      ctx.addIssue({ code: 'custom', path: ['apiKey'], message: error });
      return z.NEVER;
    }
    return { provider, apiKey: v.apiKey };
  });
export type SaveAiKeyRequest = z.input<typeof SaveAiKeyRequest>;

export const AiModelOption = z.object({
  id: AiModelId,
  label: z.string(),
  default: z.boolean(),
});
export type AiModelOption = z.infer<typeof AiModelOption>;

export const AiModelList = z.object({
  provider: AiProvider,
  defaultModel: AiModelId,
  models: z.array(AiModelOption),
  source: z.enum(['live', 'fallback']),
});
export type AiModelList = z.infer<typeof AiModelList>;

export const InterviewerModel = z.object({
  provider: AiProvider,
  id: AiModelId,
  chosen: z.boolean(),
  defaultModel: AiModelId,
});
export type InterviewerModel = z.infer<typeof InterviewerModel>;

/**
 * The model for a call on a `provider` key: the pad's choice when it is for that provider,
 * otherwise the provider default.
 */
export function effectiveModel(
  choice: AiModelChoice | null | undefined,
  provider: AiProvider,
  defaultModel: string,
): InterviewerModel {
  return choice && choice.provider === provider
    ? { provider, id: choice.id, chosen: choice.id !== defaultModel, defaultModel }
    : { provider, id: defaultModel, chosen: false, defaultModel };
}

export const AI_KEY_ERROR_CODES = {
  rejected: 'ai_key_rejected',
  unverifiable: 'ai_key_unverifiable',
  missing: 'ai_key_missing',
} as const;

export const AI_LIMIT_BOUNDS = {
  /** Micro-dollars (1,000,000 = one US dollar): one cent to one thousand dollars. */
  costMicros: { min: 10_000, max: 1_000_000_000 },
  tokens: { min: 1_000, max: 1_000_000_000 },
  messages: { min: 1, max: 100_000 },
} as const;

const capOf = (b: { min: number; max: number }, what: string) =>
  z
    .int()
    .min(b.min, `The daily ${what} limit is too small`)
    .max(b.max, `The daily ${what} limit is too large`)
    .nullable();

/**
 * A user's own daily caps, each null (not capped) or a positive amount; the interviewer stops at
 * whichever is reached first. At least one must be set: "no limit at all" is not offered. They
 * replace the server defaults for that user; with none saved the defaults apply.
 */
export const AiDailyLimits = z
  .strictObject({
    /** Estimated cost from list prices, in micro-dollars. */
    costMicros: capOf(AI_LIMIT_BOUNDS.costMicros, 'cost'),
    tokens: capOf(AI_LIMIT_BOUNDS.tokens, 'token'),
    messages: capOf(AI_LIMIT_BOUNDS.messages, 'message'),
  })
  .refine((l) => l.costMicros !== null || l.tokens !== null || l.messages !== null, {
    message: 'Set at least one limit',
  });
export type AiDailyLimits = z.infer<typeof AiDailyLimits>;

export const SetAiLimitsRequest = AiDailyLimits;
export type SetAiLimitsRequest = AiDailyLimits;

export const AiDefaultLimits = z.object({
  messages: z.int().min(0),
  inputTokens: z.int().min(0),
  outputTokens: z.int().min(0),
});
export type AiDefaultLimits = z.infer<typeof AiDefaultLimits>;

/** Today's (UTC) usage of one user, as the spend guard counts it. */
export const AiUsageToday = z.object({
  /** `YYYY-MM-DD`, UTC. */
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  messages: z.int().min(0),
  inputTokens: z.int().min(0),
  outputTokens: z.int().min(0),
  totalTokens: z.int().min(0),
  /** Estimated from list prices (or as the provider reported it); never the bill. */
  costMicros: z.int().min(0),
  unpricedTokens: z.int().min(0),
});
export type AiUsageToday = z.infer<typeof AiUsageToday>;

export const AiModelPrice = z.object({
  input: z.number().min(0),
  output: z.number().min(0),
  cacheRead: z.number().min(0),
  cacheWrite: z.number().min(0),
});
export type AiModelPrice = z.infer<typeof AiModelPrice>;

/**
 * Whether the cost of the user's calls can be estimated, for their key's provider and its
 * default model. `list`: a price table (static for Anthropic, OpenAI and Gemini, OpenRouter's
 * catalogue); `reported`: the provider reports each call's cost (OpenRouter), `price` then being
 * its catalogue price when known. Calls on a model with neither count as unpriced.
 */
export const AiCostTracking = z.object({
  provider: AiProvider,
  model: AiModelId,
  tracked: z.boolean(),
  source: z.enum(['list', 'reported']).nullable(),
  price: AiModelPrice.nullable(),
});
export type AiCostTracking = z.infer<typeof AiCostTracking>;

export const AiUsageStatus = z.object({
  usage: AiUsageToday,
  limits: AiDailyLimits.nullable(),
  defaults: AiDefaultLimits,
  costTracking: AiCostTracking.nullable(),
  /** When today's usage starts again from zero (the next UTC midnight). */
  resetsAt: IsoDate,
});
export type AiUsageStatus = z.infer<typeof AiUsageStatus>;

/** Which daily cap stopped the interviewer (the reason names it, never the amounts). */
export const AiLimitKind = z.enum(['cost', 'tokens', 'messages']);
export type AiLimitKind = z.infer<typeof AiLimitKind>;

/**
 * The interviewer is over a limit and stays silent. Collaborators see this too, so it never says
 * which limit or how much was used. `resetsAt` is null when it is the pad's own message limit,
 * which does not come back.
 */
export const InterviewerPause = z.object({ resetsAt: IsoDate.nullable() });
export type InterviewerPause = z.infer<typeof InterviewerPause>;

/**
 * What the pad shows (to collaborators too) when a daily cap stops the interviewer: which cap, in
 * plain words, and where to change it; never an amount spent or a cap's value.
 */
export function aiLimitReason(kind: AiLimitKind): string {
  const what = { cost: 'spending', tokens: 'token', messages: 'message' }[kind];
  return `The daily AI ${what} limit for this account has been reached. It can be changed in Settings, under AI key.`;
}
