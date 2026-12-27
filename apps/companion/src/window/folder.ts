/** Choosing a folder. A page cannot open the system's own dialog for a path, so this lists them. */
import type { Folder, FolderChoice } from '../messages';
import { ask } from './connection';
import { h, quiet } from './dom';

const LOOK_MS = 250;

export function folderField(
  label: string,
  start: string,
): { element: HTMLElement; choice: () => FolderChoice; wrong: (why: string) => void } {
  const input = h('input', { type: 'text', value: start, spellcheck: false });
  const zed = h('input', { type: 'checkbox' });
  const about = h('p', { className: 'w-hint' });
  const error = h('p', { className: 'w-error' });
  error.role = 'alert';
  const quietRow = h(
    'label',
    { className: 'w-check' },
    zed,
    "Turn off Zed's AI suggestions in this folder",
  );
  const list = h('div', { className: 'w-folders', hidden: true });
  let asked = 0;

  const show = (f: Folder) => {
    about.textContent = f.zed
      ? 'This folder has Zed settings of its own, which stay as they are. To turn off AI suggestions there, add "show_edit_predictions": false to them.'
      : f.exists
        ? ''
        : 'This folder will be made.';
    quietRow.hidden = f.zed;
    // In a folder that is there already it is the user's to say.
    zed.checked = !f.exists;
    const go = (path: string) => () => {
      input.value = path;
      void look();
    };
    const inside = (name: string) =>
      `${f.path.replace(/[\\/]$/, '')}${f.path.includes('\\') ? '\\' : '/'}${name}`;
    list.replaceChildren(
      ...(f.parent === null ? [] : [quiet('↑ Up', go(f.parent))]),
      ...f.folders.map((name) => quiet(name, go(inside(name)))),
    );
    if (!f.folders.length) list.append(h('span', { textContent: 'No folders in here.' }));
  };
  async function look(): Promise<void> {
    const nth = ++asked;
    try {
      const f = await ask('folder', { path: input.value });
      if (nth !== asked) return;
      error.textContent = '';
      show(f);
    } catch (err) {
      if (nth === asked) error.textContent = (err as Error).message;
    }
  }
  let typing: ReturnType<typeof setTimeout> | undefined;
  input.oninput = () => {
    clearTimeout(typing);
    typing = setTimeout(() => void look(), LOOK_MS);
  };
  const browse = quiet('Browse', () => {
    list.hidden = !list.hidden;
    browse.ariaExpanded = String(!list.hidden);
  });
  browse.ariaExpanded = 'false';
  void look();

  return {
    element: h(
      'div',
      { className: 'w-folder' },
      h('label', { className: 'w-field' }, h('span', { textContent: label }), input),
      browse,
      error,
      list,
      about,
      quietRow,
    ),
    choice: () => ({ path: input.value, quiet: zed.checked && !quietRow.hidden }),
    wrong: (why) => {
      error.textContent = why;
    },
  };
}
