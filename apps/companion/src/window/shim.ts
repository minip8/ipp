/** Stands in for VS Code around the panel, whose script comes after this one, and has the other screens. */
import type { FromWindow, ToWindow } from '../messages';
import { notice, send, stayConnected } from './connection';
import { $ } from './dom';
import { showHome } from './home';
import { showSettings } from './settings';
import { retrySetup, showSetup } from './setup';

type View = 'home' | 'setup' | 'settings' | 'practice';
const VIEW = 'view';
/** There is an interview to go back to. */
let open = false;

function show(view: View): void {
  document.body.dataset.view = view;
  sessionStorage.setItem(VIEW, view);
  $('w-to-practice').hidden = !open || view === 'practice';
  $('w-to-home').ariaCurrent = view === 'home' ? 'page' : null;
  $('w-to-settings').ariaCurrent = view === 'settings' ? 'page' : null;
  if (view !== 'practice') document.title = 'interview++';
}
const go = {
  home: () => {
    show('home');
    void showHome(go);
  },
  settings: () => {
    show('settings');
    void showSettings(() => (open ? go.practice() : go.home()));
  },
  setup: (slug: string) => {
    show('setup');
    void showSetup(slug, go);
  },
  practice: () => {
    show('practice');
    document.title = $('title').textContent || 'interview++';
  },
};

Object.assign(window, {
  acquireVsCodeApi: () => ({
    // `ready` is sent once there is a connection to answer it on.
    postMessage: (m: FromWindow) => m.type !== 'ready' && send(m),
    getState: () => JSON.parse(sessionStorage.getItem('state') ?? 'null') ?? undefined,
    setState: (state: unknown) => sessionStorage.setItem('state', JSON.stringify(state)),
  }),
});

const mark = () => {
  if (!document.title.startsWith('● ')) document.title = `● ${document.title}`;
};

/** The messages name VS Code's settings. */
const OURS: Record<string, string> = {
  pythonPath: 'Python',
  cppCompiler: 'C++ compiler',
  javaHome: 'JDK folder',
  claudePath: 'Claude Code',
  codexPath: 'Codex',
};
const ours = (text: string) =>
  text.replace(/interviewpp\.(\w+)/g, (all, name) =>
    OURS[name] ? `"${OURS[name]}" in Settings` : all,
  );

function receive(m: ToWindow): void {
  switch (m.type) {
    case 'notice':
      notice(ours(m.text));
      return;
    case 'confirm':
      send({ type: 'answer', id: m.id, yes: confirm(m.text) });
      return;
    case 'copy':
      navigator.clipboard.writeText(m.text).then(
        () => notice('Copied.'),
        () => notice('The browser did not allow copying.'),
      );
      return;
    case 'openPage':
      window.open(m.url, '_blank', 'noopener');
      return;
    case 'savedAt':
      $('saved-at').textContent = m.at ? `Last saved ${new Date(m.at).toLocaleTimeString()}.` : '';
      return;
    case 'show':
      go[m.view]();
      return;
    case 'choose':
      go.setup(m.slug);
      return;
    case 'homeChanged':
      if (document.body.dataset.view === 'home') void showHome(go);
      // Signed in for a problem that needed it.
      if (document.body.dataset.view === 'setup') retrySetup(go);
      return;
    case 'runFailed':
      m = { ...m, text: ours(m.text) };
      break;
    case 'init':
      open = true;
      show(document.body.dataset.view as View);
      break;
    case 'message':
      if (m.message.role !== 'interviewer' || m.old) break;
      if (!document.hasFocus()) mark();
      else if (document.body.dataset.view !== 'practice') notice('The interviewer wrote to you.');
      break;
  }
  window.dispatchEvent(new MessageEvent('message', { data: m }));
  if (m.type === 'init' && document.body.dataset.view === 'practice') document.title = m.title;
}

$('w-to-home').onclick = go.home;
$('w-to-settings').onclick = go.settings;
$('w-to-practice').onclick = go.practice;
window.addEventListener('focus', () => {
  document.title = document.title.replace(/^● /, '');
});
window.addEventListener('keydown', (e) => {
  if (e.code !== 'Quote' || !(e.ctrlKey || e.metaKey) || document.body.dataset.view !== 'practice')
    return;
  e.preventDefault();
  $(e.shiftKey ? 'submit' : 'samples').click();
});
// The interviewer's words can have links; followed here they would replace the interview.
window.addEventListener('click', (e) => {
  const link = (e.target as Element).closest('a');
  if (!link) return;
  e.preventDefault();
  send({ type: 'link', url: link.href });
});
// After the panel's own script, which has to be listening.
window.addEventListener('DOMContentLoaded', () => {
  const last = sessionStorage.getItem(VIEW);
  void stayConnected(() => {
    send({ type: 'ready' });
    if (last === 'practice') go.practice();
    else if (last === 'settings') go.settings();
    else go.home();
  }, receive);
});
