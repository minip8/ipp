import katex from 'katex';

const cache = new Map<string, string>();

export function tex(source: string, display = false): string {
  const key = `${display ? 'D' : 'I'}${source}`;
  let html = cache.get(key);
  if (html === undefined) {
    html = katex.renderToString(source, {
      displayMode: display,
      output: 'html',
      throwOnError: true,
    });
    cache.set(key, html);
  }
  return html;
}
