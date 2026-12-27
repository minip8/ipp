/** The list of the site's problems. It opens with what is on disk and is brought up to date in place. */
import { type Difficulty, type EditorLibrary, LANGUAGE_LABELS } from '@ipp/contracts';
import {
  type Entry,
  entries,
  type Filter,
  NO_FILTER,
  savedFirst,
  search,
  topics,
} from '@ipp/practice/library';
import * as vscode from 'vscode';
import { type Show, show } from './steps';

/** Kept while the window is open. Topics can give away the approach, so they start hidden. */
export interface View extends Filter {
  topicsShown: boolean;
}
export const FIRST_VIEW: View = { ...NO_FILTER, topicsShown: false };

export type Picked = { slug: string } | { session: string };
type Row = vscode.QuickPickItem & { leadsTo?: Picked | 'random' };

export interface ProblemList {
  view: View;
  /** What is on disk, for a start. */
  known: EditorLibrary | null;
  /** `stale`: why it is not up to date. */
  fresh: Promise<EditorLibrary & { stale: string | null }>;
  saved: Set<string>;
  here: (slug: string) => boolean;
  unfinished: { id: string; title: string; description: string }[];
}

const MARK = { solved: '$(pass-filled)', attempted: '$(circle-large-outline)', new: '$(blank)' };
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

const button = (icon: string, tooltip: string): vscode.QuickInputButton => ({
  iconPath: new vscode.ThemeIcon(icon),
  tooltip,
});

function row(e: Entry, view: View, offline: boolean): Row {
  return {
    label: `${MARK[e.status]} ${e.title}`,
    description: [
      e.difficulty,
      ...(e.status === 'new' ? [] : [e.status]),
      ...(e.languages.length === 1 ? e.languages.map((l) => `${LANGUAGE_LABELS[l]} only`) : []),
      ...(e.saved ? ['$(desktop-download) saved'] : offline ? ['needs a connection'] : []),
    ].join(' · '),
    ...(view.topicsShown ? { detail: e.tags.map((t) => t.replaceAll('-', ' ')).join(', ') } : {}),
    // The search is ours: VS Code's takes the words as one, and looks for it in each field.
    alwaysShow: true,
    leadsTo: { slug: e.slug },
  };
}

export const problemList =
  (o: ProblemList): Show<Picked> =>
  ({ title, buttons, step, totalSteps }) => {
    const { view } = o;
    return show<Picked, Row>((list, done, fail) => {
      let all = o.known ? entries(o.known, o.saved) : [];
      let stale: string | null = null;
      let open = true;
      /** While the list asks what to narrow it to. */
      let narrowing: ((label: string) => void) | null = null;
      list.onDidHide(() => {
        open = false;
      });

      const refresh = () => {
        const found = search(all, view, list.value);
        const rows = (stale ? savedFirst(found) : found).map((e) => row(e, view, stale !== null));
        const at = list.activeItems[0]?.label;
        list.items = [
          ...(list.value
            ? []
            : [
                ...o.unfinished.map((s) => ({
                  label: `$(debug-continue) Continue: ${s.title}`,
                  description: s.description,
                  alwaysShow: true,
                  leadsTo: { session: s.id },
                })),
                ...(all.some((e) => e.status !== 'solved')
                  ? [
                      {
                        label: '$(sparkle) Random unsolved problem',
                        alwaysShow: true,
                        leadsTo: 'random' as const,
                      },
                      { label: '', kind: vscode.QuickPickItemKind.Separator },
                    ]
                  : []),
              ]),
          ...rows,
        ];
        const again = at && list.items.find((i) => i.label === at);
        if (again) list.activeItems = [again];

        const only = [view.unsolved && 'unsolved', view.difficulty, view.topic].filter(Boolean);
        list.title = [title, ...(only.length ? [`only ${only.join(', ')}`] : [])].join(': ');
        list.placeholder = stale
          ? `${stale} Saved problems come first`
          : 'Search by name, difficulty or topic, such as "medium graph"';
        list.buttons = [
          ...buttons,
          view.unsolved ? every : unsolved,
          difficulty,
          topic,
          view.topicsShown ? hide : reveal,
        ];
      };

      const unsolved = button('circle-large-outline', 'Unsolved only');
      const every = button('pass-filled', 'Solved ones too');
      const difficulty = button('dashboard', 'Difficulty');
      const topic = button('filter', 'Topic');
      const reveal = button('eye', 'Show topics, which can give away the approach');
      const hide = button('eye-closed', 'Hide topics');
      const narrow = <K extends 'difficulty' | 'topic'>(key: K, values: View[K][]) => {
        const any = `Any ${key}`;
        narrowing = (label) => {
          view[key] = (label === any ? null : label) as View[K];
        };
        list.value = '';
        list.items = [any, ...values.map(String)].map((label) => ({ label }));
        list.buttons = [];
        list.placeholder = `Which ${key}?`;
      };

      list.onDidTriggerButton((b) => {
        if (b === unsolved || b === every) view.unsolved = b === unsolved;
        else if (b === reveal || b === hide) view.topicsShown = b === reveal;
        else if (b === difficulty) {
          narrow('difficulty', DIFFICULTIES);
          return;
        } else if (b === topic) {
          narrow(
            'topic',
            topics(all).map((t) => t.label),
          );
          return;
        } else return;
        refresh();
      });
      list.onDidChangeValue(() => {
        if (!narrowing) refresh();
      });
      list.onDidAccept(() => {
        const [picked] = list.selectedItems;
        if (!picked) return;
        if (narrowing) {
          narrowing(picked.label);
          narrowing = null;
          list.value = '';
          refresh();
          return;
        }
        if (picked.leadsTo !== 'random') {
          if (picked.leadsTo) done(picked.leadsTo);
          return;
        }
        const from = search(all, view, '').filter(
          (e) => e.status !== 'solved' && o.here(e.slug) && (stale === null || e.saved),
        );
        const one = from[Math.floor(Math.random() * from.length)];
        if (one) done({ slug: one.slug });
      });

      Object.assign(list, { step, totalSteps, keepScrollPosition: true, busy: true });
      refresh();
      o.fresh.then(
        (library) => {
          if (!open) return;
          all = entries(library, o.saved);
          stale = library.stale;
          list.busy = false;
          if (!narrowing) refresh();
        },
        (err) => {
          if (open) fail(err);
        },
      );
    });
  };
