import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const vscode = join(__dirname, '..');
const judge = join(vscode, '../../infra/sandbox');

/**
 * What the judge's drivers need to run outside its Linux containers. Made here and not in the judge's
 * files, because a change there means rebuilding the judge by hand.
 */
const PATCHES: Record<string, [find: string, replace: string][]> = {
  'cpp/support.h': [
    // Clang instantiates `obj` while Json is incomplete, unless the special members come later.
    [
      '    std::vector<std::pair<std::string, Json>> obj;\n',
      `    std::vector<std::pair<std::string, Json>> obj;
    Json();
    Json(const Json&);
    Json(Json&&) noexcept;
    Json& operator=(const Json&);
    Json& operator=(Json&&) noexcept;
    ~Json();
`,
    ],
    // The elements of Apple's vector<bool> are not `bool`.
    [
      '        out += v ? "true" : "false";\n',
      `        out += v ? "true" : "false";
    } else if constexpr (std::is_same_v<U, std::vector<bool>::const_reference> ||
                         std::is_same_v<U, std::vector<bool>::reference>) {
        out += static_cast<bool>(v) ? "true" : "false";
`,
    ],
    [
      '/// Input from the judge that does not fit',
      `inline Json::Json() = default;
inline Json::Json(const Json&) = default;
inline Json::Json(Json&&) noexcept = default;
inline Json& Json::operator=(const Json&) = default;
inline Json& Json::operator=(Json&&) noexcept = default;
inline Json::~Json() = default;

/// Input from the judge that does not fit`,
    ],
  ],
  'java/IppDriver.java': [
    [
      'new FileInputStream("/proc/self/fd/3")',
      'new FileInputStream(System.getProperty("ipp.channel"))',
    ],
  ],
};

export function copyDrivers(to: string): void {
  cpSync(join(vscode, 'runner'), to, { recursive: true });
  for (const name of [
    'python/driver.py',
    'cpp/support.h',
    'cpp/support.cpp',
    'java/IppDriver.java',
  ]) {
    let text = readFileSync(join(judge, name), 'utf8').replaceAll('\r\n', '\n');
    for (const [find, replace] of PATCHES[name] ?? []) {
      if (text.split(find).length !== 2) throw new Error(`${name} changed: check its patches here`);
      text = text.replace(find, () => replace);
    }
    mkdirSync(dirname(join(to, name)), { recursive: true });
    writeFileSync(join(to, name), text);
  }
}
