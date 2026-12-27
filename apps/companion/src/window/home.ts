/** The start screen: the account, unfinished interviews and the problems. */
import type { Difficulty } from '@ipp/contracts';
import { type Filter, NO_FILTER, savedFirst, search, topics } from '@ipp/practice/library';
import type { Home, Past, Row } from '../messages';
import { ask, notice, send } from './connection';
import { $, h, quiet, select } from './dom';

export interface Go {
  /** To the interview that is open now. */
  practice(): void;
  setup(slug: string): void;
}

const MARK = { solved: '✓', attempted: '○', new: '' };
/** Kept while the window is open. Topics can give away the approach, so they start hidden. */
const view = { filter: { ...NO_FILTER } as Filter, query: '', topicsShown: false };
let rows: Row[] | null = null;
let stale: string | null = null;
let shownFor = 0;

const failed = (err: Error) => notice(err.message);
const act = (work: Promise<unknown>, go: Go) => void work.then(() => showHome(go), failed);

function account({ account, signingIn }: Home, go: Go): HTMLElement {
  if (signingIn)
    return h(
      'div',
      { className: 'w-card' },
      h(
        'p',
        {},
        'Signing in. Check that the website shows ',
        h('b', { textContent: signingIn.code }),
        '.',
      ),
      h(
        'div',
        { className: 'bar' },
        quiet('Open the website again', () => send({ type: 'link', url: signingIn.url })),
        quiet('Cancel', () => act(ask('cancelSignIn'), go)),
      ),
    );
  if (account?.signedIn)
    return h(
      'p',
      { className: 'w-account' },
      `Signed in as ${account.name}.`,
      quiet('Sign out', () => act(ask('signOut'), go)),
    );
  return h(
    'div',
    { className: 'w-card' },
    h('p', {
      textContent: account
        ? 'The website signed you out. Sign in again to save your runs.'
        : 'Sign in to get all the problems and to save your solves.',
    }),
    h('button', {
      type: 'button',
      textContent: 'Sign in',
      onclick: () => void ask('signIn').catch(failed),
    }),
  );
}

const interviews = (list: Past[], go: Go) =>
  list.map((s) =>
    h(
      'button',
      {
        type: 'button',
        className: 'w-row',
        onclick: () => void ask('open', { id: s.id }).then(() => go.practice(), failed),
      },
      h('span', { textContent: s.title }),
      h('small', { textContent: s.description }),
    ),
  );

function problem(e: Row, go: Go): HTMLElement {
  const mark = h('span', { className: 'w-mark good', textContent: MARK[e.status] });
  mark.ariaHidden = 'true';
  const about = [
    e.difficulty,
    ...(e.status === 'new' ? [] : [e.status]),
    ...(e.here ? [] : ['only on Linux']),
    ...(e.saved ? ['saved'] : stale ? ['needs a connection'] : []),
    ...(view.topicsShown ? [e.tags.map((t) => t.replaceAll('-', ' ')).join(', ')] : []),
  ];
  return h(
    'button',
    { type: 'button', className: 'w-row', onclick: () => go.setup(e.slug) },
    h('span', {}, mark, e.title),
    h('small', { textContent: about.join(' · ') }),
  );
}

function problems(all: Row[], go: Go): HTMLElement[] {
  const list = h('div', {});
  const count = h('p', { className: 'w-hint' });
  count.role = 'status';
  const found = () => search(all, view.filter, view.query) as Row[];
  const refresh = () => {
    const now = stale ? (savedFirst(found()) as Row[]) : found();
    count.textContent = [stale, now.length === 1 ? '1 problem' : `${now.length} problems`]
      .filter(Boolean)
      .join(' ');
    list.replaceChildren(...now.map((e) => problem(e, go)));
  };
  const query = h('input', {
    type: 'search',
    id: 'w-query',
    value: view.query,
    placeholder: 'Search by name, difficulty or topic, such as "medium graph"',
    oninput: () => {
      view.query = query.value;
      refresh();
    },
  });
  query.ariaLabel = 'Search the problems';
  const check = (text: string, checked: boolean, change: (on: boolean) => void) => {
    const box = h('input', {
      type: 'checkbox',
      checked,
      onchange: () => {
        change(box.checked);
        refresh();
      },
    });
    return h('label', { className: 'w-check' }, box, text);
  };
  refresh();
  return [
    query,
    h(
      'div',
      { className: 'bar' },
      select(
        'Difficulty',
        [['', 'any'], ...['easy', 'medium', 'hard'].map((d): [string, string] => [d, d])],
        view.filter.difficulty ?? '',
        (d) => {
          view.filter.difficulty = (d || null) as Difficulty | null;
          refresh();
        },
      ),
      select(
        'Topic',
        [['', 'any'], ...topics(all).map((t): [string, string] => [t.label, t.label])],
        view.filter.topic ?? '',
        (t) => {
          view.filter.topic = t || null;
          refresh();
        },
      ),
      check('Unsolved only', view.filter.unsolved, (on) => {
        view.filter.unsolved = on;
      }),
      check('Show topics', view.topicsShown, (on) => {
        view.topicsShown = on;
      }),
      quiet('Random unsolved', () => {
        const from = found().filter((e) => e.status !== 'solved' && e.here && (!stale || e.saved));
        const one = from[Math.floor(Math.random() * from.length)];
        if (one) go.setup(one.slug);
        else notice('There is no unsolved problem in this list.');
      }),
    ),
    count,
    list,
  ];
}

export async function showHome(go: Go): Promise<void> {
  const nth = ++shownFor;
  const now = () => nth === shownFor;
  let home: Home;
  try {
    home = await ask('home');
  } catch (err) {
    failed(err as Error);
    return;
  }
  if (!now()) return;
  // One list for each account.
  rows = home.account ? (rows ?? home.rows) : null;
  const draw = () => {
    const at = $('w-home').scrollTop;
    const searching = document.activeElement?.id === 'w-query';
    const { sample } = home;
    $('w-home').replaceChildren(
      account(home, go),
      ...(home.current || home.unfinished.length
        ? [
            h('h2', { textContent: 'Continue' }),
            ...(home.current
              ? [
                  h(
                    'button',
                    { type: 'button', className: 'w-row', onclick: () => go.practice() },
                    h('span', { textContent: home.current.title }),
                    h('small', { textContent: 'open now' }),
                  ),
                ]
              : []),
            ...interviews(home.unfinished, go),
          ]
        : []),
      h('h2', { textContent: 'Problems' }),
      ...(rows
        ? problems(rows, go)
        : home.account?.signedIn
          ? [h('p', { textContent: 'Loading the problems…' })]
          : [
              h(
                'button',
                { type: 'button', className: 'w-row', onclick: () => go.setup(sample.slug) },
                h('span', { textContent: sample.title }),
                h('small', { textContent: `${sample.difficulty} · no account needed` }),
              ),
            ]),
      ...(home.past.length
        ? [
            h(
              'details',
              {},
              h('summary', { textContent: `Past interviews (${home.past.length})` }),
              ...interviews(home.past, go),
            ),
          ]
        : []),
    );
    $('w-home').scrollTop = at;
    if (searching) $('w-query')?.focus();
  };
  draw();
  if (!home.account?.signedIn) return;
  try {
    const fresh = await ask('library');
    if (!now()) return;
    ({ rows, stale } = fresh);
    // The website may have just refused the account, which the screen should say.
    if (stale) home = await ask('home');
  } catch (err) {
    if (!now()) return;
    failed(err as Error);
    home = await ask('home').catch(() => home);
  }
  if (now()) draw();
}
