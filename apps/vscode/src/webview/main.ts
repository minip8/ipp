import type { FromPanel, HiddenTest, ToPanel } from '../messages';

declare function acquireVsCodeApi(): {
  postMessage(m: FromPanel): void;
  setState(state: { session: string }): void;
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
function button(text: string, onClick: () => void): HTMLElement {
  const b = el('button', text, 'quiet');
  b.onclick = onClick;
  return b;
}

const log = $('log');
const results = $('results');
const thinking = $('thinking');
const input = $<HTMLTextAreaElement>('input');
const bubbles = new Map<string, HTMLElement>();
const saved = $('saved');
const finish = $<HTMLButtonElement>('finish');
let agent = 'Interviewer';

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

const words = (s: string) => s.replaceAll('_', ' ');

function showRun(run: Extract<ToPanel, { type: 'run' }>['run']): void {
  const ok = run.verdict === 'accepted';
  results.replaceChildren(
    el(
      'p',
      `${words(run.verdict ?? '')}: ${run.passed} of ${run.total} passed`,
      ok ? 'good' : 'bad',
    ),
  );
  if (run.compile && !run.compile.ok) results.append(el('pre', run.compile.output));
  if (run.message) results.append(el('pre', run.message));
  for (const t of run.tests) {
    if (t.verdict === 'pass' || t.verdict === 'skipped') continue;
    const box = el('div');
    box.append(el('p', `${t.hidden ? 'Hidden test' : 'Test'} ${t.id}: ${words(t.verdict)}`, 'bad'));
    if (t.hidden) {
      const reveal = button('Reveal this test', () => send({ type: 'reveal', id: t.id }));
      reveal.id = `reveal-${t.id}`;
      box.append(reveal);
    } else {
      if (t.message) box.append(el('pre', t.message));
      if (t.stdout) box.append(el('pre', `Printed:\n${t.stdout}`));
      if (t.stderr) box.append(el('pre', `Errors:\n${t.stderr}`));
    }
    results.append(box);
  }
  const skipped = run.tests.filter((t) => t.verdict === 'skipped').length;
  if (skipped)
    results.append(el('p', `${skipped} not run, because an earlier test stopped the program.`));
}

function showRevealed(t: HiddenTest): void {
  const got = t.got === null ? '' : `\nGot:      ${t.got}`;
  document
    .getElementById(`reveal-${t.id}`)
    ?.replaceWith(el('pre', `Input:    ${t.input}\nExpected: ${t.expected}${got}`));
}

function showFeedback(a: Extract<ToPanel, { type: 'feedback' }>['assessment']): void {
  const box = el('div', '', 'message');
  finish.disabled = a !== null;
  if (!a) {
    box.append(el('p', 'The feedback could not be written. You can try again.', 'notice'));
    finish.textContent = 'Get feedback';
  } else {
    box.append(el('b', `Feedback: ${words(a.recommendation)}`), el('p', a.summary));
    const scores = el('ul');
    for (const s of a.scores)
      scores.append(el('li', `${words(s.dimension)}: ${s.score} of 4. ${s.evidence}`));
    box.append(scores);
    for (const [title, items] of [
      ['Strengths', a.strengths],
      ['To work on', a.improvements],
    ] as const) {
      const list = el('ul');
      for (const item of items) list.append(el('li', item));
      box.append(el('b', title), list);
    }
  }
  thinking.hidden = true;
  log.append(box);
  box.scrollIntoView();
}

function busy(running: boolean): void {
  $<HTMLButtonElement>('samples').disabled = running;
  $<HTMLButtonElement>('submit').disabled = running;
  $('stop').hidden = !running;
}

window.addEventListener('message', (event: MessageEvent<ToPanel>) => {
  const m = event.data;
  switch (m.type) {
    case 'init':
      agent = m.agent;
      vscode.setState({ session: m.session });
      log.replaceChildren();
      results.replaceChildren();
      bubbles.clear();
      thinking.hidden = true;
      busy(false);
      input.disabled = m.ended;
      finish.disabled = false;
      finish.textContent = m.ended ? 'Get feedback' : 'Finish and get feedback';
      $('title').textContent = m.title;
      $('difficulty').textContent = m.difficulty;
      $('statement').innerHTML = m.statementHtml;
      break;
    case 'message':
      follow(() => {
        bubble(m.message.id, m.message.role).innerHTML = m.html;
      });
      break;
    case 'delta':
      follow(() => {
        bubble(m.id, 'interviewer').append(m.delta);
      });
      break;
    case 'discard':
      bubbles.get(m.id)?.parentElement?.remove();
      bubbles.delete(m.id);
      break;
    case 'thinking':
      thinking.textContent = `Interviewer (${agent}) is thinking…`;
      thinking.hidden = !m.active;
      break;
    case 'notice':
      follow(() => {
        const box = el('div', m.text, 'message notice');
        if (m.signIn)
          box.append(
            ' ',
            button('Sign in', () => send({ type: 'signIn' })),
          );
        log.append(box);
      });
      break;
    case 'running':
      busy(true);
      results.replaceChildren(el('p', m.stage ?? `Running… ${m.done} of ${m.total}`));
      break;
    case 'run':
      busy(false);
      showRun(m.run);
      break;
    case 'runFailed':
      busy(false);
      results.replaceChildren(el('p', m.text, 'bad'));
      break;
    case 'revealed':
      showRevealed(m.test);
      break;
    case 'saved':
      saved.replaceChildren(m.text);
      if (m.signIn)
        saved.append(
          ' ',
          button('Sign in', () => send({ type: 'signInSite' })),
        );
      break;
    case 'finishing':
      thinking.textContent = 'Writing your feedback. This can take a minute or two…';
      thinking.hidden = false;
      finish.disabled = true;
      input.disabled = true;
      break;
    case 'feedback':
      showFeedback(m.assessment);
      break;
  }
});

$('samples').onclick = () => send({ type: 'run', mode: 'samples' });
$('submit').onclick = () => send({ type: 'run', mode: 'submit' });
$('stop').onclick = () => send({ type: 'stop' });
finish.onclick = () => send({ type: 'finish' });
const say = () => {
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  send({ type: 'say', text });
};
$('form').onsubmit = (e) => {
  e.preventDefault();
  say();
};
input.onkeydown = (e) => {
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
  e.preventDefault();
  say();
};
send({ type: 'ready' });
