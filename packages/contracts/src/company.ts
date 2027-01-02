/**
 * Companies a coding problem or quiz question has been reported at, from candidates' interview reports.
 *
 * A tag says the problem (or one like it) came up at the company, never that it is the company's
 * own question: titles and statements are always in our own words, and a problem's `source` says
 * where the report came from.
 *
 *   round  oa         the online assessment
 *          interview  a live round (phone screen or onsite)
 *   match  reported   candidates reported this problem
 *          similar    the closest public practice problem to one they reported
 */
import { z } from 'zod';

/** In the order the library's filter lists them: trading firms, then technology companies. */
export const COMPANY_SLUGS = [
  'hrt',
  'citadel-securities',
  'jump',
  'imc',
  'optiver',
  'jane-street',
  'sig',
  'two-sigma',
  'de-shaw',
  'tower',
  'akuna',
  'aqr',
  'belvedere',
  'da-vinci',
  'drw',
  'flow-traders',
  'old-mission',
  'pdt',
  'radix',
  'virtu',
  'squarepoint',
  'rentech',
  'maven',
  'qrt',
  'point72',
  'five-rings',
  'citadel',
  'g-research',
  'millennium',
  'worldquant',
  'xtx',
  'google',
  'meta',
  'nvidia',
  'apple',
  'amazon',
  'microsoft',
  'netflix',
  'airbnb',
  'anthropic',
  'bloomberg',
  'bytedance',
  'databricks',
  'doordash',
  'figma',
  'intel',
  'linkedin',
  'openai',
  'qualcomm',
  'roblox',
  'scale',
  'snowflake',
  'spacex',
  'stripe',
  'tesla',
  'uber',
  'xai',
  'amd',
  'palantir',
  'ramp',
  'arm',
] as const;
export const CompanySlug = z.enum(COMPANY_SLUGS);
export type CompanySlug = z.infer<typeof CompanySlug>;

export const COMPANY_INFO: Record<CompanySlug, { name: string; short: string }> = {
  hrt: { name: 'Hudson River Trading', short: 'HRT' },
  'citadel-securities': { name: 'Citadel Securities', short: 'Citadel Sec.' },
  jump: { name: 'Jump Trading', short: 'Jump' },
  imc: { name: 'IMC Trading', short: 'IMC' },
  optiver: { name: 'Optiver', short: 'Optiver' },
  'jane-street': { name: 'Jane Street', short: 'Jane Street' },
  sig: { name: 'Susquehanna (SIG)', short: 'SIG' },
  'two-sigma': { name: 'Two Sigma', short: 'Two Sigma' },
  'de-shaw': { name: 'D. E. Shaw', short: 'D. E. Shaw' },
  tower: { name: 'Tower Research Capital', short: 'Tower' },
  akuna: { name: 'Akuna Capital', short: 'Akuna' },
  aqr: { name: 'AQR', short: 'AQR' },
  belvedere: { name: 'Belvedere Trading', short: 'Belvedere' },
  'da-vinci': { name: 'Da Vinci', short: 'Da Vinci' },
  drw: { name: 'DRW', short: 'DRW' },
  'flow-traders': { name: 'Flow Traders', short: 'Flow Traders' },
  'old-mission': { name: 'Old Mission', short: 'Old Mission' },
  pdt: { name: 'PDT Partners', short: 'PDT' },
  radix: { name: 'Radix Trading', short: 'Radix' },
  virtu: { name: 'Virtu Financial', short: 'Virtu' },
  squarepoint: { name: 'Squarepoint Capital', short: 'Squarepoint' },
  rentech: { name: 'Renaissance Technologies', short: 'RenTech' },
  maven: { name: 'Maven Securities', short: 'Maven' },
  qrt: { name: 'Qube Research & Technologies', short: 'QRT' },
  point72: { name: 'Point72', short: 'Point72' },
  'five-rings': { name: 'Five Rings', short: 'Five Rings' },
  citadel: { name: 'Citadel', short: 'Citadel' },
  'g-research': { name: 'G-Research', short: 'G-Research' },
  millennium: { name: 'Millennium', short: 'Millennium' },
  worldquant: { name: 'WorldQuant', short: 'WorldQuant' },
  xtx: { name: 'XTX Markets', short: 'XTX' },
  google: { name: 'Google', short: 'Google' },
  meta: { name: 'Meta', short: 'Meta' },
  nvidia: { name: 'NVIDIA', short: 'NVIDIA' },
  apple: { name: 'Apple', short: 'Apple' },
  amazon: { name: 'Amazon', short: 'Amazon' },
  microsoft: { name: 'Microsoft', short: 'Microsoft' },
  netflix: { name: 'Netflix', short: 'Netflix' },
  airbnb: { name: 'Airbnb', short: 'Airbnb' },
  anthropic: { name: 'Anthropic', short: 'Anthropic' },
  bloomberg: { name: 'Bloomberg', short: 'Bloomberg' },
  bytedance: { name: 'ByteDance', short: 'ByteDance' },
  databricks: { name: 'Databricks', short: 'Databricks' },
  doordash: { name: 'DoorDash', short: 'DoorDash' },
  figma: { name: 'Figma', short: 'Figma' },
  intel: { name: 'Intel', short: 'Intel' },
  linkedin: { name: 'LinkedIn', short: 'LinkedIn' },
  openai: { name: 'OpenAI', short: 'OpenAI' },
  qualcomm: { name: 'Qualcomm', short: 'Qualcomm' },
  roblox: { name: 'Roblox', short: 'Roblox' },
  scale: { name: 'Scale AI', short: 'Scale AI' },
  snowflake: { name: 'Snowflake', short: 'Snowflake' },
  spacex: { name: 'SpaceX', short: 'SpaceX' },
  stripe: { name: 'Stripe', short: 'Stripe' },
  tesla: { name: 'Tesla', short: 'Tesla' },
  uber: { name: 'Uber', short: 'Uber' },
  xai: { name: 'xAI', short: 'xAI' },
  amd: { name: 'AMD', short: 'AMD' },
  palantir: { name: 'Palantir', short: 'Palantir' },
  ramp: { name: 'Ramp', short: 'Ramp' },
  arm: { name: 'Arm', short: 'Arm' },
};

const CompanyRound = z.enum(['oa', 'interview']);
type CompanyRound = z.infer<typeof CompanyRound>;

const CompanyMatch = z.enum(['reported', 'similar']);

export const ProblemCompany = z.object({
  company: CompanySlug,
  round: CompanyRound,
  match: CompanyMatch.default('reported'),
});
export type ProblemCompany = z.infer<typeof ProblemCompany>;

export const ProblemCompanies = z
  .array(ProblemCompany)
  .refine((cs) => new Set(cs.map((c) => `${c.company}/${c.round}`)).size === cs.length, {
    message: 'a company and round may be listed only once',
  });

/** A quiz question is tagged only where it was itself reported: nothing shows a `similar` one. */
export const ReportedCompanies = ProblemCompanies.refine(
  (cs) => cs.every((c) => c.match === 'reported'),
  { message: 'a quiz question can only be tagged as reported' },
);

const ROUND_LABEL: Record<CompanyRound, string> = { oa: 'OA', interview: 'interview' };

export function companyTagLabel(c: Pick<ProblemCompany, 'company' | 'round'>): string {
  return `${COMPANY_INFO[c.company].short} ${ROUND_LABEL[c.round]}`;
}

export function companyTagTitle(c: ProblemCompany): string {
  const where = `${COMPANY_INFO[c.company].name} ${c.round === 'oa' ? 'online assessments' : 'live interviews'}`;
  return c.match === 'similar'
    ? `Close to a problem candidates reported in ${where}`
    : `Reported by candidates in ${where}`;
}

/** Whether a word of a search (lower case) is in the company's name. */
export function companyHasWord(company: CompanySlug, word: string): boolean {
  const { name, short } = COMPANY_INFO[company];
  return `${name}\n${short}`.toLowerCase().includes(word);
}

export function companiesOf(problems: readonly { companies: readonly ProblemCompany[] }[]) {
  const used = new Set(problems.flatMap((p) => p.companies.map((c) => c.company)));
  return COMPANY_SLUGS.filter((s) => used.has(s));
}
