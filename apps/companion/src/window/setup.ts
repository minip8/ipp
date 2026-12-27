/** Between choosing a problem and its interview: the language, the file and the interviewer. */
import type { How, Setup } from '../messages';
import { ask, notice, send } from './connection';
import { $, h, quiet, radios } from './dom';
import { folderField } from './folder';

export async function showSetup(
  slug: string,
  go: { home(): void; practice(): void; settings(): void },
): Promise<void> {
  const view = $('w-setup');
  view.replaceChildren(h('p', { textContent: 'Loading the problem…' }));
  let s: Setup;
  try {
    s = await ask('setup', { slug });
  } catch (err) {
    view.replaceChildren(h('p', { textContent: (err as Error).message }), quiet('Back', go.home));
    return;
  }
  let { language, agent } = s;
  let how: How = 'fresh';
  const folder =
    s.folder === null ? null : folderField('Where should your solutions be saved?', s.folder);
  const rest = h('div', {});
  const start = h('button', { type: 'submit', textContent: 'Start' });

  /** What depends on the language. */
  const draw = () => {
    const l = s.languages.find((x) => x.id === language);
    if (!l) return;
    how = l.ways[0]?.how ?? 'fresh';
    const file = () => {
      // Continued, an interview keeps its interviewer; code that is there keeps its place.
      who.hidden = how === 'continue';
      if (folder) folder.element.hidden = how === 'continue' || how === 'keep';
      start.textContent = how === 'continue' ? 'Continue' : 'Start';
    };
    rest.replaceChildren(
      ...(l.missing
        ? [
            h(
              'div',
              { className: 'w-card' },
              h('p', { textContent: `${l.missing.what} Tests cannot run without it.` }),
              h(
                'div',
                { className: 'bar' },
                quiet('How to install', () => send({ type: 'link', url: l.missing?.help ?? '' })),
                quiet('It is somewhere else', go.settings),
                quiet('Look again', () => void showSetup(slug, go)),
              ),
            ),
          ]
        : []),
      ...(l.ways.length > 1
        ? [
            radios(
              'You have worked on this before',
              'w-how',
              l.ways.map((w) => ({ value: w.how, label: w.label, description: w.description })),
              how,
              (w) => {
                how = w;
                file();
              },
            ),
          ]
        : []),
    );
    file();
  };
  const who = radios(
    'Who interviews you?',
    'w-agent',
    s.agents.map((a) => ({
      value: a.id,
      label: a.label,
      description: a.description,
      ...(a.help
        ? {
            disabled: true,
            extra: quiet('How to install', () => send({ type: 'link', url: a.help ?? '' })),
          }
        : {}),
    })),
    agent,
    (a) => {
      agent = a;
    },
  );
  const form = h(
    'form',
    {
      onsubmit: (e) => {
        e.preventDefault();
        if (start.disabled) return;
        start.disabled = true;
        const place = folder && !folder.element.hidden ? folder.choice() : null;
        void ask('start', { slug, language, how, agent, folder: place })
          .then(go.practice, (err) => notice(err.message))
          .finally(() => {
            start.disabled = false;
          });
      },
    },
    ...(s.languages.length > 1
      ? [
          radios(
            'Language',
            'w-language',
            s.languages.map((l) => ({ value: l.id, label: l.label, description: '' })),
            language,
            (l) => {
              language = l;
              draw();
            },
          ),
        ]
      : []),
    rest,
    who,
    folder?.element ?? null,
    h('div', { className: 'bar' }, start, quiet('Back', go.home)),
  );
  view.replaceChildren(
    h('h1', { textContent: s.title }),
    h('span', { className: 'difficulty', textContent: s.difficulty }),
    form,
  );
  draw();
}
