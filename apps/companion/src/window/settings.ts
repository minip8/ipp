import type { SettingsForm } from '../messages';
import { ask, notice } from './connection';
import { $, h, select } from './dom';
import { folderField } from './folder';

type Key = keyof SettingsForm;

const CHOICES: [key: Key, label: string, options: [string, string][]][] = [
  [
    'language',
    'Language',
    [
      ['ask', 'the last one used'],
      ['python', 'Python'],
      ['cpp', 'C++'],
      ['java', 'Java'],
    ],
  ],
  [
    'agent',
    'Interviewer',
    [
      ['ask', 'the last one used'],
      ['claude', 'Claude'],
      ['codex', 'ChatGPT'],
      ['none', 'No interviewer'],
    ],
  ],
  [
    'style',
    'Style',
    [
      ['supportive', 'supportive: encouraging, and quicker to help'],
      ['neutral', 'neutral: matter-of-fact'],
      ['tough', 'tough: sparing with help, and asks more'],
    ],
  ],
  [
    'proactivity',
    'Speaks up',
    [
      ['low', 'rarely: mostly answers'],
      ['normal', 'when there is a reason to'],
      ['high', 'often: follows closely'],
    ],
  ],
];

const PATHS: [key: Key, label: string][] = [
  ['python', 'Python'],
  ['cpp', 'C++ compiler'],
  ['javaHome', 'JDK folder'],
  ['claude', 'Claude Code'],
  ['codex', 'Codex'],
  ['zed', 'Zed'],
];

export async function showSettings(done: () => void): Promise<void> {
  const view = $('w-settings');
  let form: SettingsForm;
  let current: string;
  let version: string;
  try {
    ({ form, folder: current, version } = await ask('settings'));
  } catch (err) {
    notice((err as Error).message);
    return;
  }
  const errors = new Map<Key, HTMLElement>();
  const set = (key: Key, value: string | number) => Object.assign(form, { [key]: value });
  const typed = (key: Key, label: string, type: 'text' | 'number', placeholder = '') => {
    const input = h('input', {
      type,
      value: String(form[key]),
      placeholder,
      spellcheck: false,
      oninput: () => set(key, type === 'number' ? Number(input.value) : input.value),
    });
    const error = h('p', { className: 'w-error' });
    error.role = 'alert';
    errors.set(key, error);
    return h(
      'div',
      {},
      h('label', { className: 'w-field' }, h('span', { textContent: label }), input),
      error,
    );
  };
  const folder = folderField('Solutions folder', current);
  view.replaceChildren(
    h('h1', { textContent: 'Settings' }),
    h(
      'form',
      {
        onsubmit: (e) => {
          e.preventDefault();
          const choice = folder.choice();
          void ask('saveSettings', {
            form,
            folder: choice.path !== current || choice.quiet ? choice : null,
          }).then(
            (wrong) => {
              for (const [key, error] of errors) error.textContent = wrong[key] ?? '';
              folder.wrong(wrong.folder ?? '');
              if (Object.keys(wrong).length) {
                notice('Not saved. Look for the message below what is wrong.');
                return;
              }
              notice('Saved.');
              done();
            },
            (err) => notice(err.message),
          );
        },
      },
      folder.element,
      h('p', {
        className: 'w-hint',
        textContent: 'Solutions you have already stay where they are.',
      }),
      h('h2', { textContent: 'New interviews' }),
      ...CHOICES.map(([key, label, options]) =>
        select(label, options, String(form[key]), (value) => set(key, value)),
      ),
      typed('minutes', 'Time limit in minutes, 0 for none', 'number'),
      h('h2', { textContent: 'Your tools' }),
      h('p', {
        className: 'w-hint',
        textContent: 'Only needed for what interview++ does not find by itself.',
      }),
      ...PATHS.map(([key, label]) => typed(key, label, 'text', 'found automatically')),
      h('h2', { textContent: 'Saving as you type' }),
      h(
        'p',
        { className: 'w-hint' },
        'Tests and the interviewer see your code when it is saved. To have Zed save as you type, add this to your Zed settings:',
      ),
      h('pre', { textContent: '"autosave": { "after_delay": { "milliseconds": 1000 } }' }),
      h('div', { className: 'bar' }, h('button', { type: 'submit', textContent: 'Save' })),
      h('p', { className: 'w-hint', textContent: `interview++ ${version}` }),
    ),
  );
}
