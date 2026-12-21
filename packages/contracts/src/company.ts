/**
 * Companies a coding problem has been reported at, from candidates' interview reports.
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

export const COMPANY_SLUGS = ['hrt', 'citadel-securities', 'jump', 'imc', 'optiver'] as const;
export const CompanySlug = z.enum(COMPANY_SLUGS);
export type CompanySlug = z.infer<typeof CompanySlug>;

export const COMPANY_INFO: Record<CompanySlug, { name: string; short: string }> = {
  hrt: { name: 'Hudson River Trading', short: 'HRT' },
  'citadel-securities': { name: 'Citadel Securities', short: 'Citadel' },
  jump: { name: 'Jump Trading', short: 'Jump' },
  imc: { name: 'IMC Trading', short: 'IMC' },
  optiver: { name: 'Optiver', short: 'Optiver' },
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

export function companiesOf(problems: readonly { companies: readonly ProblemCompany[] }[]) {
  const used = new Set(problems.flatMap((p) => p.companies.map((c) => c.company)));
  return COMPANY_SLUGS.filter((s) => used.has(s));
}
