/** Reading C++ and Java just closely enough: the compiler has the final word on everything else. */

/**
 * The source with comments, strings and character literals blanked, every position kept. What is left
 * of a file that does not parse is only ever used to look for names.
 */
export function bare(source: string, language: 'cpp' | 'java'): string {
  const literal =
    language === 'cpp'
      ? /\/\/(?:\\\r?\n|[^\n])*|\/\*[\s\S]*?(?:\*\/|$)|\bu?8?[LuU]?R"([^()\\\s]{0,16})\([\s\S]*?(?:\)\1"|$)|"(?:\\[\s\S]|[^"\\\n])*"?|(?<![0-9a-fA-F])'(?:\\[\s\S]|[^'\\\n])*'?/g
      : /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"""(?:\\[\s\S]|[^\\])*?(?:"""|$)|"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?/g;
  return source.replace(literal, (s) => s.replace(/[^\n]/g, ' '));
}

export const notFound = (name: string) =>
  `class \`${name}\` not found: the tests call \`${name}\`, so the file must define it`;
