import type { MetadataRoute } from 'next';

/** The app's own pages say `noindex` themselves: a crawler kept away would never read that. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: '/api/' } };
}
