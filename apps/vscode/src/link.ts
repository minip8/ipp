import { Slug } from '@ipp/contracts';

/** `<scheme>://minip8.interview-plus-plus-vscode/problem/<slug>`, which any website can open. */
export function problemInLink(path: string): string | null {
  const [, slug] = /^\/problem\/([^/]+)$/.exec(path) ?? [];
  return Slug.safeParse(slug).data ?? null;
}
