import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const vscode = join(__dirname, '..');
const judge = join(vscode, '../../infra/sandbox');

/** The launcher, and the judge's own drivers as they are. */
export function copyDrivers(to: string): void {
  for (const [from, name] of [
    [join(vscode, 'python/launcher.py'), 'launcher.py'],
    [join(judge, 'python/driver.py'), 'driver.py'],
    [join(judge, 'cpp/support.h'), 'cpp/support.h'],
    [join(judge, 'cpp/support.cpp'), 'cpp/support.cpp'],
    [join(judge, 'java/IppDriver.java'), 'java/IppDriver.java'],
  ] as const) {
    mkdirSync(dirname(join(to, name)), { recursive: true });
    copyFileSync(from, join(to, name));
  }
}
