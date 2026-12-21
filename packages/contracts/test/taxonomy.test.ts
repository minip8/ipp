import { describe, expect, it } from 'vitest';
import { EXCLUDED_TAGS, groupTags, Slug, TOPIC_GROUPS } from '../src';

describe('topic groups', () => {
  it('each tag is in at most one group, and excluded tags are in none', () => {
    const seen = new Map<string, string>();
    for (const g of TOPIC_GROUPS) {
      expect(Slug.safeParse(g.slug).success).toBe(true);
      expect(groupTags(g).length).toBeGreaterThan(0);
      for (const t of groupTags(g)) {
        expect(Slug.safeParse(t).success).toBe(true);
        expect(seen.get(t), `${t} is in ${seen.get(t)} and ${g.slug}`).toBeUndefined();
        expect(EXCLUDED_TAGS[t]).toBeUndefined();
        seen.set(t, g.slug);
      }
    }
    expect(new Set(TOPIC_GROUPS.map((g) => g.slug)).size).toBe(TOPIC_GROUPS.length);
  });
});
