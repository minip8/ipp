import type { Clock, FromPanel, ToPanel } from '../src/messages';
import type { AboutView, RunView, TestView, Text } from '../src/results';

/** Brings the panel back after a reload, with the heights the user gave its parts, in percent. */
interface Kept {
  session: string;
  heights?: Partial<Record<Part, number>>;
}
type Part = 'problem' | 'tests';

declare function acquireVsCodeApi(): {
  postMessage(m: FromPanel): void;
  setState(state: Kept): void;
  getState(): Kept | undefined;
};
const vscode = acquireVsCodeApi();
const send = (m: FromPanel) => vscode.postMessage(m);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Text only: program output and model text never become markup here. */
function el(tag: string, text = '', className = ''): HTMLElement {
  const e = document.createElement(tag);
  e.textContent = text;
  e.className = className;
  return e;
}
/** As `el`, with the places it names as links into the solution. */
function linked(tag: string, text: Text): HTMLElement {
  const e = el(tag);
  for (const part of typeof text === 'string' ? [text] : text) {
    if (typeof part === 'string') {
      e.append(part);
      continue;
    }
    const { line, column } = part;
    const link = button(part.text, () => send({ type: 'goto', line, column }));
    link.className = 'link';
    link.title = `Go to line ${line}`;
    e.append(link);
  }
  return e;
}
function button(text: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', text, 'quiet') as HTMLButtonElement;
  b.type = 'button';
  b.onclick = onClick;
  return b;
}
function bar(...children: HTMLElement[]): HTMLElement {
  const e = el('div', '', 'bar');
  e.append(...children);
  return e;
}
/** The colour is on the mark alone: not every theme's is readable as text. */
function verdict(ok: boolean, text: string): HTMLElement {
  const p = el('p', '', 'verdict');
  const mark = el('span', ok ? '✓' : '✗', ok ? 'good' : 'bad');
  mark.ariaHidden = 'true';
  p.append(mark, el('span', text));
  return p;
}

const log = $('log');
const results = $('results');
const thinking = $('thinking');
const writing = $('writing');
const trouble = $('trouble');
const next = $('next');
const form = $('form');
const input = $<HTMLTextAreaElement>('input');
const saved = $('saved');
const finish = $<HTMLButtonElement>('finish');
const bubbles = new Map<string, HTMLElement>();
/** Messages that have only partly arrived. */
const partial = new Set<string>();
let agent: string | null = null;
let over = false;

/** Said once and whole. Reading out the parts as they change would repeat them again and again. */
function announce(text: string): void {
  // What comes before the panel is filled comes again with it.
  if (!session) return;
  const said = $('announce');
  // What replaces another too soon is all that is heard.
  while (said.childElementCount > 4) said.firstElementChild?.remove();
  said.append(el('p', text));
}

/** Whatever has the focus may be replaced by `change`; the page's start is no place to go on from. */
function keepFocus(within: HTMLElement, change: () => void, instead: HTMLElement): void {
  const had = within.contains(document.activeElement);
  change();
  const now = document.activeElement as HTMLElement | null;
  // What is hidden keeps the focus for a moment.
  if (had && !(within.contains(now) && now?.offsetParent)) instead.focus();
}

function follow(change: () => void): void {
  const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
  change();
  if (atEnd) log.scrollTop = log.scrollHeight;
}

function bubble(id: string, role: 'interviewer' | 'candidate'): HTMLElement {
  let body = bubbles.get(id);
  if (!body) {
    const box = el('div', '', `message ${role}`);
    box.append(el('b', role === 'candidate' ? 'You' : 'Interviewer'));
    body = el('div');
    box.append(body);
    log.append(box);
    bubbles.set(id, body);
  }
  return body;
}

function drop(id: string): void {
  bubbles.get(id)?.parentElement?.remove();
  bubbles.delete(id);
  partial.delete(id);
}

const words = (s: string) => s.replaceAll('_', ' ');

const nextSteps = () => [
  button('Choose another problem', () => send({ type: 'next', what: 'choose' })),
  button('Try this one again', () => send({ type: 'next', what: 'again' })),
  button('See it on the website', () => send({ type: 'next', what: 'site' })),
];

const own = $('own');
const custom = $('custom');
const customInput = $<HTMLTextAreaElement>('custom-input');
function openCustom(open: boolean): void {
  custom.hidden = !open;
  own.ariaExpanded = String(open);
  if (open) customInput.focus();
}
const runCustom = () => send({ type: 'custom', text: customInput.value });

function showTest(t: TestView): HTMLElement {
  const box = el('div', '', 'test');
  box.append(el('b', t.title));
  const rows = el('dl');
  for (const [label, text] of t.rows) rows.append(el('dt', label), linked('dd', text));
  box.append(rows);
  return box;
}

function showAbout({ signature, samples, limits }: AboutView): void {
  $('about').replaceChildren(
    ...(signature ? [el('pre', signature)] : []),
    ...samples.map(showTest),
    el('p', limits, 'limits'),
  );
}

const heights: Partial<Record<Part, number>> = vscode.getState()?.heights ?? {};
let session = '';
const keep = () => vscode.setState({ session, heights });

/** The line below a part, moved with the pointer or the arrow keys. */
function splitter(part: Part): void {
  const section = $(part);
  const line = $(`split-${part}`);
  const set = (percent: number) => {
    const height = Math.round(Math.min(part === 'tests' ? 60 : 80, Math.max(10, percent)));
    heights[part] = height;
    document.body.style.setProperty(`--${part}`, `${height}vh`);
    document.body.classList.add(`sized-${part}`);
    line.ariaValueNow = String(height);
  };
  const now = () => (section.offsetHeight * 100) / window.innerHeight;
  if (heights[part]) set(heights[part]);
  line.onpointerdown = (e) => {
    line.setPointerCapture(e.pointerId);
    const from = e.clientY;
    const height = now();
    line.onpointermove = (to) => set(height + ((to.clientY - from) * 100) / window.innerHeight);
  };
  line.onlostpointercapture = () => {
    line.onpointermove = null;
    keep();
  };
  line.onkeydown = (e) => {
    const by = { ArrowUp: -5, ArrowDown: 5 }[e.key];
    if (!by) return;
    e.preventDefault();
    set(now() + by);
    keep();
  };
}
splitter('problem');
splitter('tests');

function showRun(run: RunView): void {
  results.replaceChildren(verdict(run.ok, run.title));
  for (const text of run.output) results.append(linked('pre', text));
  results.append(...run.tests.map(showTest));
  if (run.hidden.length) {
    const failed =
      run.hidden.length === 1
        ? 'A hidden test did not pass. Choose it to see what it was:'
        : `${run.hidden.length} hidden tests did not pass. Choose one to see what it was:`;
    const chips = run.hidden.map(({ nth, verdict }) => {
      // There can be dozens, so only what is unusual about one is spelt out.
      const label = verdict === 'wrong answer' ? `${nth}` : `${nth}: ${verdict}`;
      const chip = button(label, () => send({ type: 'reveal', nth }));
      chip.id = `hidden-${nth}`;
      chip.ariaLabel = `Hidden test ${nth}: ${verdict}`;
      chip.ariaPressed = 'false';
      return chip;
    });
    const shown = el('div');
    shown.id = 'revealed';
    results.append(el('p', failed), bar(...chips), shown);
  }
  if (run.skipped)
    results.append(el('p', `${run.skipped} not run, because an earlier test stopped the program.`));
  if (run.ok && run.submitted && !over) {
    if (agent === null) results.append(bar(...nextSteps()));
    else {
      const hint = 'Talk through the complexity of your solution, or finish to get your feedback.';
      results.append(el('p', hint, 'hint'));
    }
  }
}

function showRevealed(nth: number, test: TestView): void {
  const shown = $('revealed');
  if (!shown) return;
  shown.replaceChildren(showTest(test));
  const { copy } = test;
  if (copy !== undefined)
    shown.append(
      button('Copy to custom test', () => {
        customInput.value = copy;
        openCustom(true);
      }),
    );
  shown.tabIndex = -1;
  shown.focus({ preventScroll: true });
  shown.scrollIntoView({ block: 'nearest' });
  for (const chip of results.querySelectorAll('[id^=hidden-]'))
    chip.ariaPressed = String(chip.id === `hidden-${nth}`);
}

function showFeedback(a: NonNullable<Extract<ToPanel, { type: 'feedback' }>['assessment']>): void {
  const box = el('div', '', 'message');
  box.append(el('b', `Feedback: ${words(a.recommendation)}`), el('p', a.summary));
  const scores = el('ul');
  for (const s of a.scores)
    scores.append(el('li', `${words(s.dimension)}: ${s.score} of 4. ${s.evidence}`));
  box.append(scores);
  for (const [title, items] of [
    ['Strengths', a.strengths],
    ['To work on', a.improvements],
  ] as const) {
    if (!items.length) continue;
    const list = el('ul');
    for (const item of items) list.append(el('li', item));
    box.append(el('b', title), list);
  }
  box.append(button('Copy as Markdown', () => send({ type: 'copyFeedback' })));
  log.append(box);
  box.scrollIntoView();
}

function showTrouble(t: Extract<ToPanel, { type: 'trouble' }>['trouble']): void {
  if (!t) {
    keepFocus(
      trouble,
      () => {
        trouble.hidden = true;
        trouble.replaceChildren();
      },
      over ? finish : input,
    );
    return;
  }
  trouble.hidden = false;
  announce(t.text);
  const actions = [
    button('Try again', () => send({ type: 'retry' })),
    ...(t.other ? [button(`Continue with ${t.other}`, () => send({ type: 'switchAgent' }))] : []),
    button('Show log', () => send({ type: 'showLog' })),
  ];
  if (t.signIn) actions.unshift(button('Sign in', () => send({ type: 'signIn' })));
  trouble.replaceChildren(verdict(false, t.text), bar(...actions));
}

/** Not `disabled`, which would drop the focus of whoever just pressed it. */
const setDisabled = (id: string, disabled: boolean) => {
  $(id).ariaDisabled = String(disabled);
};
const pressed = (id: string, run: () => void) => () => {
  if ($(id).ariaDisabled !== 'true') run();
};

function busy(running: boolean): void {
  for (const id of ['samples', 'submit', 'run-custom']) setDisabled(id, running);
  keepFocus(
    $('stop'),
    () => {
      $('stop').hidden = !running;
    },
    $('samples'),
  );
  if (running !== wasBusy && running) announce('Running the tests.');
  wasBusy = running;
}
let wasBusy = false;

let clock: { startedAt: number; limitMin: number | null; stoppedAt: number | null } | null = null;
function setClock({ elapsedMs, limitMin, running }: Clock): void {
  const startedAt = Date.now() - elapsedMs;
  clock = { startedAt, limitMin, stoppedAt: running ? null : Date.now() };
  showClock();
}
/** As the website's: what is left of the time, or without a limit how long it has been. */
function showClock(): void {
  if (!clock) return;
  const { startedAt, limitMin, stoppedAt } = clock;
  const elapsed = Math.max(0, ((stoppedAt ?? Date.now()) - startedAt) / 1000);
  const left = limitMin === null ? null : limitMin * 60 - elapsed;
  const sec = Math.round(Math.abs(left ?? elapsed));
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(sec / 3600);
  const min = Math.floor(sec / 60) % 60;
  const text = `${hours ? `${hours}:${pad(min)}` : min}:${pad(sec % 60)}`;
  const over = left !== null && left < 0;
  const box = $('clock');
  box.textContent = over ? `+${text}` : text;
  box.title = left === null ? 'Time so far' : over ? 'Over time' : 'Time left';
  box.ariaLabel = `${box.title}: ${text}`;
  box.classList.toggle('late', stoppedAt === null && left !== null && left <= 5 * 60);
}
setInterval(showClock, 1000);

/** The interview is over: what is left is its feedback, and going on to the next. */
function end(hasFeedback: boolean): void {
  over = true;
  results.querySelector('.hint')?.remove();
  form.hidden = true;
  next.hidden = false;
  finish.hidden = hasFeedback;
  setDisabled('finish', false);
  finish.textContent = 'Get feedback';
}

window.addEventListener('message', (event: MessageEvent<ToPanel>) => {
  const m = event.data;
  switch (m.type) {
    case 'init':
      agent = m.agent;
      over = m.ended;
      if (m.session !== session) {
        customInput.value = '';
        openCustom(false);
      }
      $('custom-error').textContent = '';
      saved.replaceChildren();
      session = m.session;
      keep();
      document.body.classList.toggle('solo', agent === null);
      $('chat').hidden = agent === null;
      log.replaceChildren();
      results.replaceChildren();
      bubbles.clear();
      partial.clear();
      thinking.textContent = '';
      writing.hidden = true;
      showTrouble(null);
      busy(false);
      form.hidden = false;
      next.hidden = true;
      finish.hidden = agent === null;
      setDisabled('finish', false);
      finish.textContent = 'Finish';
      if (m.ended) end(false);
      setClock(m.clock);
      $('title').textContent = m.title;
      $('difficulty').textContent = m.difficulty;
      $('statement').innerHTML = m.statementHtml;
      showAbout(m.about);
      // Filled again when the interviewer changes: what the user wrote stays.
      customInput.value ||= m.custom;
      break;
    case 'message':
      partial.delete(m.message.id);
      follow(() => {
        bubble(m.message.id, m.message.role).innerHTML = m.html;
      });
      if (!m.old && m.message.role === 'interviewer') announce(`Interviewer: ${m.message.text}`);
      break;
    case 'stream':
      partial.add(m.id);
      thinking.textContent = '';
      follow(() => {
        bubble(m.id, 'interviewer').innerHTML = m.html;
      });
      break;
    case 'discard':
      drop(m.id);
      break;
    case 'thinking':
      thinking.textContent = m.active ? `Interviewer (${agent}) is thinking…` : '';
      break;
    case 'trouble':
      showTrouble(m.trouble);
      break;
    case 'running':
      busy(true);
      keepFocus(
        results,
        () => results.replaceChildren(el('p', m.stage ?? `Running… ${m.done} of ${m.total}`)),
        $('stop'),
      );
      break;
    case 'run':
      if (wasBusy) announce(m.run.title);
      busy(false);
      keepFocus(results, () => showRun(m.run), $('samples'));
      break;
    case 'runFailed':
      busy(false);
      announce(m.text);
      results.replaceChildren(verdict(false, m.text));
      if (m.fixable)
        results.append(
          bar(
            button('How to install', () => send({ type: 'fix', with: 'install' })),
            button('Open settings', () => send({ type: 'fix', with: 'settings' })),
            button('Try again', () =>
              m.mode === 'custom' ? runCustom() : send({ type: 'run', mode: m.mode }),
            ),
          ),
        );
      break;
    case 'customError':
      $('custom-error').textContent = m.text;
      break;
    case 'revealed':
      showRevealed(m.nth, m.test);
      break;
    case 'saved':
      if (saved.textContent !== m.text) announce(m.text);
      saved.replaceChildren(m.text);
      if (m.signIn)
        saved.append(
          ' ',
          button('Sign in', () => send({ type: 'signInSite' })),
        );
      break;
    case 'finishing':
      setClock(m.clock);
      for (const id of partial) drop(id);
      thinking.textContent = '';
      end(false);
      next.hidden = true;
      setDisabled('finish', true);
      announce('Writing your feedback. This can take a minute or two.');
      writing.hidden = false;
      break;
    case 'feedback':
      writing.hidden = true;
      end(m.assessment !== null);
      if (m.assessment) {
        showFeedback(m.assessment);
        announce('Your feedback is written.');
      }
      break;
    case 'focusInput':
      input.focus();
      break;
  }
});

next.append(bar(...nextSteps()));
$('samples').onclick = pressed('samples', () => send({ type: 'run', mode: 'samples' }));
$('submit').onclick = pressed('submit', () => send({ type: 'run', mode: 'submit' }));
own.onclick = () => openCustom(custom.hidden);
custom.onsubmit = (e) => {
  e.preventDefault();
  if ($('run-custom').ariaDisabled !== 'true') runCustom();
};
$('stop').onclick = () => send({ type: 'stop' });
finish.onclick = pressed('finish', () => send({ type: 'finish' }));
const say = () => {
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  send({ type: 'say', text });
};
form.onsubmit = (e) => {
  e.preventDefault();
  say();
};
input.onkeydown = (e) => {
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
  e.preventDefault();
  say();
};
send({ type: 'ready' });
