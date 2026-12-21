import { describe, expect, it } from 'vitest';
import { companiesOf, companyTagLabel, ProblemCompanies, ProblemSummary } from '../src';

describe('problem companies', () => {
  it('defaults match to reported and refuses a company and round twice', () => {
    expect(ProblemCompanies.parse([{ company: 'hrt', round: 'oa' }])).toEqual([
      { company: 'hrt', round: 'oa', match: 'reported' },
    ]);
    expect(
      ProblemCompanies.safeParse([
        { company: 'hrt', round: 'oa' },
        { company: 'hrt', round: 'oa', match: 'similar' },
      ]).success,
    ).toBe(false);
    expect(
      ProblemCompanies.safeParse([
        { company: 'hrt', round: 'oa' },
        { company: 'hrt', round: 'interview' },
      ]).success,
    ).toBe(true);
    expect(ProblemCompanies.safeParse([{ company: 'acme', round: 'oa' }]).success).toBe(false);
  });
  it('labels a tag and lists the companies in registry order', () => {
    expect(companyTagLabel({ company: 'citadel-securities', round: 'oa', match: 'reported' })).toBe(
      'Citadel OA',
    );
    expect(companyTagLabel({ company: 'jump', round: 'interview', match: 'similar' })).toBe(
      'Like Jump interview',
    );
    expect(
      companiesOf([
        { companies: [{ company: 'optiver', round: 'oa', match: 'reported' }] },
        { companies: [{ company: 'hrt', round: 'oa', match: 'similar' }] },
      ]),
    ).toEqual(['hrt', 'optiver']);
  });
  it('a summary without companies parses (older responses)', () => {
    const s = ProblemSummary.parse({
      slug: 'two-sum',
      title: 'Two Sum',
      difficulty: 'easy',
      category: 'dsa',
      tags: [],
    });
    expect(s.companies).toEqual([]);
  });
});
