import { expect, test } from '@playwright/test';
import {
  aiKeyStatus,
  DISCUSSION_ATTEMPT_ID,
  DISCUSSION_FOLLOW_UP,
  makeAttempt,
  oldDiscussion,
  oldDiscussionSummary,
  QUIZ_ATTEMPT_ID,
  QUIZ_FEEDBACK,
} from './fixtures';
import { QUIZ_BANK_LONG, QUIZ_BANK_TOPIC } from './fixtures-quiz-bank';
import { setup } from './helpers';

test.describe('quizzes', () => {
  test('starts a practice attempt from the hub', async ({ page }) => {
    const backend = await setup(page);
    await page.goto('/software/practice');
    await expect(page.getByRole('button', { name: /^Computer architecture/ })).toContainText(
      '0 of 30 questions answered',
    );
    const start = page.getByRole('button', { name: 'Start quiz' });
    await expect(start).toBeDisabled();
    await page.getByRole('button', { name: /^Operating systems/ }).click();
    await page.getByRole('button', { name: /^Concurrency/ }).click();
    await page.getByRole('radio', { name: 'Hard' }).click();
    await page.getByRole('radio', { name: '5', exact: true }).click();
    await start.click();
    await expect(page).toHaveURL(/\/quiz\/[0-9a-f-]{36}$/);
    await expect(page.getByTestId('quiz-counter')).toHaveText('Question 1 of 3');
    const create = backend.requests.find(
      (r) => r.method === 'POST' && r.path === '/api/quiz/attempts',
    );
    expect(create?.body).toEqual({
      topics: ['operating-systems', 'concurrency'],
      mode: 'practice',
      difficulty: 'hard',
      count: 5,
      focusWeak: true,
    });
  });

  test('answers every question type in practice mode', async ({ page }) => {
    await setup(page);
    await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
    const primary = page.getByTestId('quiz-primary');

    await expect(page.getByRole('radio', { name: /page fault/ })).toBeVisible();
    await expect(primary).toBeDisabled();
    await page.keyboard.press('a');
    await expect(page.getByRole('radio', { name: /page fault/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.keyboard.press('Enter');
    const feedback = page.getByRole('region', { name: 'Feedback' });
    await expect(feedback).toContainText('Correct');
    await expect(feedback).toContainText('page fault');
    await expect(page.getByRole('radio', { name: /page fault/ })).toContainText(
      'Your answer · correct',
    );
    await page.keyboard.press('Enter');

    await expect(page.getByTestId('quiz-counter')).toHaveText('Question 2 of 4');
    await page.getByRole('checkbox', { name: /opposite orders/ }).click();
    await page.getByRole('checkbox', { name: /condition variable/ }).click();
    await primary.click();
    await expect(feedback).toContainText('Partly correct');
    await expect(page.getByRole('checkbox', { name: /non-recursive/ })).toContainText(
      'Correct answer',
    );
    await expect(page.getByRole('checkbox', { name: /condition variable/ })).toContainText(
      'Your answer · incorrect',
    );
    await primary.click();

    await expect(page.getByText('C++20')).toBeVisible();
    await expect(page.getByRole('radio', { name: /Undefined behaviour/ })).toBeVisible();
    await expect(page.getByRole('radio', { name: /exception/ })).toHaveCount(0);
    await page.getByRole('radio', { name: /Prints exactly/ }).click();
    await page.getByLabel('Output').fill('a|d');
    await page.keyboard.press('Control+Enter');
    await expect(feedback).toContainText('Correct');
    await expect(feedback).toContainText('copy elision');
    await primary.click();

    await page
      .getByLabel('Your answer')
      .fill(
        'So the final ACK can be retransmitted if the peer resends its FIN, and old segments expire.',
      );
    await expect(page.getByText(/\/ 4,000/)).toBeVisible();
    await primary.click();
    await expect(feedback).toContainText('Graded by the AI');
    await expect(feedback).toContainText('Missed: letting old duplicate segments expire');
    await expect(feedback).toContainText('Reference answer');
    await expect(primary).toHaveText(/See results/);
    await primary.click();

    await expect(page.getByTestId('quiz-score')).toBeVisible();
    await expect(page.getByText('3 of 4 questions correct')).toBeVisible();
    await page.getByRole('button', { name: 'Practice 1 missed question' }).click();
    await expect(page.getByTestId('quiz-counter')).toHaveText('Question 1 of 1');
    await expect(page.getByRole('checkbox', { name: /opposite orders/ })).toBeVisible();
  });

  test('an exam saves a chosen answer by whichever way its question is left', async ({ page }) => {
    const backend = await setup(page, (b) => {
      b.quizMode = 'exam';
    });
    await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
    const saved = () =>
      backend.requests
        .filter((r) => r.path.endsWith('/answers'))
        .map((r) => (r.body as { questionId: string }).questionId);

    await page.getByRole('radio', { name: /page fault/ }).click();
    backend.fail(/POST .*\/answers$/, 429, { error: { code: 'rate_limited', message: 'Wait.' } });
    await page.getByRole('button', { name: 'Next question' }).click();
    await expect(page.getByTestId('quiz-counter')).toHaveText('Question 2 of 4');
    await expect(page.getByText('1 answer on other questions could not be saved.')).toBeVisible();
    await page.getByRole('button', { name: 'Save now' }).click();
    await expect(page.getByRole('button', { name: 'Question 1: Answered' })).toBeVisible();

    await page.getByRole('checkbox', { name: /opposite orders/ }).click();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('button', { name: 'Question 2: Answered' })).toBeVisible();
    // Going past an answer that is saved already sends nothing.
    await page.getByRole('button', { name: 'Question 1: Answered' }).click();
    await page.getByRole('button', { name: 'Question 3: Not answered' }).click();
    expect(saved()).toHaveLength(3);

    await page.getByRole('radio', { name: /Undefined behaviour/ }).click();
    await page.getByRole('button', { name: 'Finish quiz' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('1 unanswered question');
    await dialog.getByRole('button', { name: 'Finish quiz' }).click();
    await expect(page.getByTestId('quiz-score')).toBeVisible();
    expect(saved()).toHaveLength(4);
  });

  test('an exam answer chosen last is saved when the page is left through a link', async ({
    page,
  }) => {
    const backend = await setup(page, (b) => {
      b.quizMode = 'exam';
    });
    await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
    await page.getByRole('radio', { name: /page fault/ }).click();
    await page.getByRole('link', { name: 'Practice', exact: true }).first().click();
    await expect
      .poll(() => backend.requests.filter((r) => r.path.endsWith('/answers')).length)
      .toBe(1);
  });

  test('exam mode withholds feedback until the end', async ({ page }) => {
    const backend = await setup(page, (b) => {
      b.quizMode = 'exam';
    });
    await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
    await expect(page.getByText('Exam', { exact: true })).toBeVisible();
    const primary = page.getByTestId('quiz-primary');

    await page.getByRole('radio', { name: /TLB/ }).click();
    await primary.click();
    await expect(page.getByTestId('quiz-counter')).toHaveText('Question 2 of 4');
    await expect(page.getByRole('region', { name: 'Feedback' })).toHaveCount(0);
    await page.getByRole('checkbox', { name: /opposite orders/ }).click();
    await page.getByRole('checkbox', { name: /non-recursive/ }).click();
    await primary.click();
    await expect(page.getByTestId('quiz-counter')).toHaveText('Question 3 of 4');

    await page.getByRole('button', { name: 'Question 1: Answered' }).click();
    await expect(page.getByRole('radio', { name: /TLB/ })).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('radio', { name: /page fault/ }).click();
    await primary.click();
    await expect(page.getByTestId('quiz-counter')).toHaveText('Question 3 of 4');
    const firstAnswers = backend.requests.filter(
      (r) =>
        r.path.endsWith('/answers') &&
        (r.body as { questionId: string }).questionId === 'os-virtual-memory-002',
    );
    expect(firstAnswers).toHaveLength(2);

    await page.getByRole('button', { name: 'Finish quiz' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('2 unanswered questions');
    await dialog.getByRole('button', { name: 'Finish quiz' }).click();

    await expect(page.getByTestId('quiz-score')).toHaveText('50%');
    await expect(page.getByText('2 of 4 questions correct')).toBeVisible();
    await expect(page.getByText('Not answered').first()).toBeVisible();
  });

  test('short answers are self-graded without an API key', async ({ page }) => {
    const backend = await setup(page, (b) => {
      b.aiKey = aiKeyStatus('missing');
    });
    await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
    await page.getByRole('button', { name: 'Question 4: Not answered' }).click();
    await page.getByLabel('Your answer').fill('So the final ACK can be retransmitted.');
    await page.getByTestId('quiz-primary').click();
    const feedback = page.getByRole('region', { name: 'Feedback' });
    await expect(feedback).toContainText('Grade yourself');
    await expect(feedback).toContainText('TIME_WAIT lasts 2×MSL');
    await expect(page.getByTestId('quiz-primary')).toBeDisabled();
    await feedback.getByRole('button', { name: 'Got it' }).click();
    await expect(feedback).toContainText('Correct');
    await expect(feedback).toContainText('Self-graded');
    const last = backend.requests.filter((r) => r.path.endsWith('/answers')).at(-1);
    expect(
      (last?.body as { response: { selfGrade?: number } } | undefined)?.response.selfGrade,
    ).toBe(1);
  });

  test('shows rate limits and missing attempts', async ({ page }) => {
    const backend = await setup(page);
    backend.fail(/POST \/api\/quiz\/attempts\/.+\/answers/, 429, {
      error: { code: 'rate_limited', message: 'You are answering too fast.', retryAfter: 2 },
    });
    await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
    await page.getByRole('radio', { name: /page fault/ }).click();
    await page.getByTestId('quiz-primary').click();
    await expect(page.locator('p[role=alert]')).toContainText('You are answering too fast');
    await expect(page.getByTestId('quiz-primary')).toHaveText(/Try again in \ds/);
    await expect(page.getByTestId('quiz-primary')).toHaveText(/Submit answer/, { timeout: 5000 });
    await page.getByTestId('quiz-primary').click();
    await expect(page.getByRole('region', { name: 'Feedback' })).toContainText('Correct');

    backend.fail(/GET \/api\/quiz\/attempts\/00000000-0000-4000-8000-00000000dead/, 404, {
      error: { code: 'not_found', message: 'Quiz not found.' },
    });
    await page.goto('/quiz/00000000-0000-4000-8000-00000000dead');
    await expect(page.getByText('This quiz does not exist')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to practice' })).toBeVisible();
  });
});

test.describe('quiz setup', () => {
  test('remembers the choices after leaving the page and coming back', async ({ page }) => {
    await setup(page);
    await page.goto('/software/practice');
    await page.getByRole('button', { name: /^Networking/ }).click();
    await page.getByRole('radio', { name: 'Exam' }).click();
    await page.getByRole('radio', { name: 'Hard' }).click();
    await page.getByRole('radio', { name: '20', exact: true }).click();
    await page.getByRole('switch').click();

    await page.getByRole('link', { name: 'Interviews' }).click();
    await expect(page).toHaveURL(/\/software\/interviews$/);
    await page.getByRole('link', { name: 'Practice' }).click();
    await expect(page.getByRole('button', { name: /^Networking/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('radio', { name: 'Exam' })).toBeChecked();
    await expect(page.getByRole('radio', { name: 'Hard' })).toBeChecked();
    await expect(page.getByRole('radio', { name: '20', exact: true })).toBeChecked();
    await expect(page.getByRole('switch')).not.toBeChecked();
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Exam' })).toBeChecked();
    await expect(page.getByRole('button', { name: 'Start quiz' })).toBeEnabled();
  });

  test('offers practice and exam only, and remembers no discussion', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('ipp.quiz.setup.software'))
        localStorage.setItem(
          'ipp.quiz.setup.software',
          JSON.stringify({ topics: ['networking'], mode: 'discussion', discussionCount: '3' }),
        );
    });
    const backend = await setup(page, (b) => {
      b.aiKey = aiKeyStatus('missing');
    });
    await page.goto('/software/practice');
    const modes = page.getByRole('radiogroup', { name: 'Mode' }).getByRole('radio');
    await expect(modes).toHaveText(['Practice', 'Exam']);
    await expect(page.getByRole('radio', { name: 'Practice' })).toBeChecked();
    await expect(page.getByRole('button', { name: /^Networking/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('button', { name: 'Add API key' })).toHaveCount(0);
    await expect(page.getByTestId('setup-summary')).toHaveText(
      'Networking · 36 questions to draw from',
    );
    await page.getByRole('button', { name: 'Start quiz' }).click();
    await expect(page).toHaveURL(/\/quiz\/[0-9a-f-]{36}$/);
    expect(
      backend.requests.find((r) => r.method === 'POST' && r.path === '/api/quiz/attempts')?.body,
    ).toMatchObject({ topics: ['networking'], mode: 'practice', count: 10 });
  });

  test('open questions lead to an interview on the selected topics', async ({ page }) => {
    await setup(page);
    await page.goto('/software/practice');
    const line = page.getByTestId('setup-interview');
    const link = line.getByRole('link', {
      name: 'Talk open questions through in an interview',
    });
    await expect(link).toHaveAttribute('href', '/software/interviews');
    await page.getByRole('button', { name: /^Networking/ }).click();
    await page.getByRole('button', { name: /^Concurrency/ }).click();
    await expect(link).toHaveAttribute(
      'href',
      '/software/interviews?topics=networking%2Cconcurrency',
    );

    await page.goto('/quant/practice');
    await page.getByRole('button', { name: /^Probability/ }).click();
    await expect(link).toHaveAttribute('href', '/quant/interviews?topics=probability');
    await link.click();
    await expect(page).toHaveURL(/\/quant\/interviews\?topics=probability$/);
    await expect(page.getByTestId('stage-summary')).toHaveText([
      'Probability · 3 questions · 20 min',
    ]);
    await expect(page.getByRole('button', { name: 'Start the interview' })).toBeEnabled();
  });
});

test.describe('a quiz interrupted', () => {
  test('an unsent answer survives a reload, until it is sent', async ({ page }) => {
    await setup(page);
    await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
    const choice = page.getByRole('radio', { name: /TLB/ });
    await choice.click();
    await page.getByRole('button', { name: 'Question 4: Not answered' }).click();
    await page.getByLabel('Your answer').fill('So the final ACK can be sent again.');
    await page.reload();
    await expect(choice).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('button', { name: 'Question 4: Not answered' }).click();
    await expect(page.getByLabel('Your answer')).toHaveValue('So the final ACK can be sent again.');
    await page.getByTestId('quiz-primary').click();
    await expect(page.getByRole('region', { name: 'Feedback' })).toBeVisible();
    const kept = () =>
      page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('.draft.')));
    expect(await kept()).toHaveLength(1);
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page).not.toHaveURL(/\/quiz\//);
    expect(await kept()).toEqual([]);
  });

  test('shows the answer and feedback when another tab answered first', async ({ page }) => {
    const backend = await setup(page);
    await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
    await page.getByRole('radio', { name: /TLB/ }).click();
    const attempt = backend.attempts.get(QUIZ_ATTEMPT_ID);
    const response = { type: 'single' as const, choice: 'a' };
    const id = 'os-virtual-memory-002';
    const feedback = QUIZ_FEEDBACK[id]?.(response);
    if (!attempt || !feedback) throw new Error('no attempt');
    attempt.responses[id] = response;
    attempt.feedback = [feedback];
    backend.fail(/POST .*\/answers$/, 409, {
      error: { code: 'already_answered', message: 'This question has already been answered' },
    });
    await page.getByTestId('quiz-primary').click();
    await expect(page.getByRole('region', { name: 'Feedback' })).toContainText('Correct');
    await expect(page.getByRole('radio', { name: /page fault/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.locator('p[role=alert]')).toHaveCount(0);
    await expect(page.getByTestId('quiz-primary')).toHaveText(/Continue/);
  });

  test('shows the results when another tab finished it', async ({ page }) => {
    const backend = await setup(page);
    await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
    await page.getByRole('radio', { name: /TLB/ }).click();
    await page.evaluate(
      (id) => fetch(`/api/quiz/attempts/${id}/finish`, { method: 'POST' }),
      QUIZ_ATTEMPT_ID,
    );
    backend.fail(/POST .*\/answers$/, 409, {
      error: { code: 'attempt_finished', message: 'This attempt is finished' },
    });
    await page.getByTestId('quiz-primary').click();
    await expect(page.getByTestId('quiz-score')).toBeVisible();
  });

  test('a failure stays with its question', async ({ page }) => {
    const backend = await setup(page);
    await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
    backend.fail(/POST .*\/answers$/, 500, { error: { code: 'internal', message: 'Broken.' } });
    await page.getByRole('radio', { name: /TLB/ }).click();
    await page.getByTestId('quiz-primary').click();
    const alert = page.locator('p[role=alert]');
    await expect(alert).toBeVisible();
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect(page.getByTestId('quiz-counter')).toHaveText('Question 2 of 4');
    await expect(alert).toHaveCount(0);
  });
});

test.describe('from the keyboard', () => {
  test('arrows move the choice, and Enter on it submits', async ({ page }) => {
    await setup(page);
    await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
    const radios = page.getByRole('radio');
    await radios.first().focus();
    await page.keyboard.press('ArrowDown');
    await expect(radios.nth(1)).toBeFocused();
    await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('ArrowLeft');
    await expect(radios.first()).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(radios.last()).toBeFocused();
    await expect(page.getByTestId('quiz-counter')).toHaveText('Question 1 of 4');
    // One Tab stop: the next one is past the whole group.
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).not.toBe(
      'radio',
    );
    await page.keyboard.press('Shift+Tab');
    await expect(radios.last()).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('region', { name: 'Feedback' })).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('quiz-counter')).toHaveText('Question 2 of 4');
  });

  test('typing a number goes to the answer, and it survives a reload', async ({ page }) => {
    await setup(page);
    await page.goto('/quiz/topics/probability?question=prob-dice-sum');
    const field = page.getByRole('textbox', { name: 'Your answer' });
    await expect(field).toBeVisible();
    await expect(field).not.toBeFocused();
    await page.keyboard.type('0.139');
    await expect(field).toHaveValue('0.139');
    await page.reload();
    await expect(field).toHaveValue('0.139');
    await page.getByTestId('bank-primary').click();
    await expect(page.getByRole('region', { name: 'Feedback' })).toBeVisible();
    // A second go is a draft too, and does not come back as the answer given.
    await page.getByRole('button', { name: 'Answer again' }).click();
    await page.keyboard.type('.5');
    await expect(field).toHaveValue('.5');
    await page.reload();
    await expect(field).toHaveValue('.5');
    await expect(page.getByTestId('bank-primary')).toHaveText(/Submit answer/);
  });
});

test.describe('the Practice page', () => {
  test('offers the unfinished quiz and one on the weakest areas', async ({ page }) => {
    const backend = await setup(page);
    await page.goto('/software/practice');
    const unfinished = page.getByTestId('continue-quiz');
    await expect(unfinished).toContainText('Python');
    await expect(unfinished).toContainText('3 of 10 answered');
    await expect(unfinished.getByRole('link', { name: 'Resume' })).toHaveAttribute(
      'href',
      /^\/quiz\//,
    );
    const weakest = page.getByTestId('weakest-areas');
    await expect(weakest.getByRole('listitem')).toHaveCount(3);
    await weakest.getByRole('button', { name: 'Practise these' }).click();
    await expect(page).toHaveURL(/\/quiz\/[0-9a-f-]{36}$/);
    const create = backend.requests.find(
      (r) => r.method === 'POST' && r.path === '/api/quiz/attempts',
    );
    expect((create?.body as { nodes?: string[] } | undefined)?.nodes).toHaveLength(3);
  });

  test('offers what is due for review, of this track', async ({ page }) => {
    const backend = await setup(page, (b) => {
      b.quizTopics = b.quizTopics.map((t) => ({
        ...t,
        due: { cpp: 20, networking: 5, options: 7 }[t.slug] ?? 0,
      }));
    });
    await page.goto('/software/practice');
    const review = page.getByTestId('review-queue');
    await expect(review).toContainText('Review: 25 due');
    await review.getByRole('button', { name: 'Start review' }).click();
    await expect(page.getByTestId('quiz-counter')).toHaveText('Question 1 of 2');
    expect(backend.requests.find((r) => r.method === 'POST')?.body).toEqual({ review: 'software' });
  });

  test('searches every topic, and opens a match in its bank', async ({ page }) => {
    await setup(page);
    await page.goto('/software/practice');
    const search = page.getByRole('searchbox', { name: 'Search all questions' });
    await search.pressSequentially('fork child');
    const results = page.getByTestId('search-results');
    await expect(results).toContainText('1 question in 1 topic');
    await expect(page.getByTestId('topic-grid')).toHaveCount(0);
    await page.reload();
    await expect(search).toHaveValue('fork child');
    await results.getByRole('link').first().click();
    await expect(page).toHaveURL(/\/quiz\/topics\/operating-systems\?q=fork\+child&question=/);
    await expect(page.getByTestId('bank-counter')).toHaveText('Question 1 of 1');
    await page.goBack();
    await expect(results).toBeVisible();
    await search.fill('derangement');
    await expect(results).toContainText('No questions match');
    await search.press('Escape');
    await expect(page.getByTestId('topic-grid')).toBeVisible();
    await expect(page).toHaveURL(/\/software\/practice$/);
  });

  test('a topic with only open questions cannot start a quiz, and says why', async ({ page }) => {
    await setup(page, (b) => {
      b.quizTopics = b.quizTopics.map((t) =>
        t.slug === 'networking' ? { ...t, questionCount: 17, shortCount: 17 } : t,
      );
    });
    await page.goto('/software/practice');
    await page.getByRole('button', { name: /^Networking/ }).click();
    await expect(page.getByTestId('setup-summary')).toContainText('Only open questions');
    await expect(page.getByRole('button', { name: 'Start quiz' })).toBeDisabled();
  });

  test('counts the questions of the chosen difficulty', async ({ page }) => {
    await setup(page, (b) => {
      b.quizTopics = b.quizTopics.map((t) =>
        t.slug === 'networking'
          ? { ...t, practiceByDifficulty: { easy: 20, medium: 14, hard: 0 } }
          : t,
      );
    });
    await page.goto('/software/practice');
    await page.getByRole('button', { name: /^Networking/ }).click();
    const summary = page.getByTestId('setup-summary');
    const start = page.getByRole('button', { name: 'Start quiz' });
    await page.getByRole('radio', { name: '20', exact: true }).click();
    await page.getByRole('radio', { name: 'Medium' }).click();
    await expect(summary).toContainText('14');
    await expect(start).toBeEnabled();
    await page.getByRole('radio', { name: 'Hard' }).click();
    await expect(start).toBeDisabled();
  });

  test('history shows every quiz a page at a time, and filters them', async ({ page }) => {
    const backend = await setup(page, (b) => {
      b.quizHistoryPage = 2;
    });
    await page.goto('/software/practice?view=history');
    const history = page.getByRole('region', { name: 'Past quizzes' });
    const rows = history.getByRole('listitem');
    await expect(rows).toHaveCount(2);
    await expect(page.getByTestId('quiz-history-count')).toHaveText('3 attempts');
    await history.getByRole('button', { name: 'Show older quizzes' }).click();
    await expect(rows).toHaveCount(3);
    await expect(history.getByRole('button', { name: 'Show older quizzes' })).toHaveCount(0);

    await history.getByRole('combobox', { name: 'Status' }).click();
    await page.getByRole('option', { name: 'Unfinished' }).click();
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText('3 of 10 answered');
    await rows.getByRole('button', { name: /Delete/ }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /Delete/ })
      .click();
    await expect(history).toContainText('No quizzes match');
    expect(backend.quizHistory).toHaveLength(2);
    await history.getByRole('button', { name: 'Show all quizzes' }).click();
    await expect(rows).toHaveCount(2);
  });
});

test.describe('topic maps', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('Back closes an area; closing one leaves nothing behind to go back to', async ({ page }) => {
    await setup(page);
    await page.goto('/software/roadmap');
    await page.getByRole('tab', { name: 'Topic maps' }).click();
    const sheet = page.getByRole('dialog');
    const node = page.getByTestId('roadmap-node');
    const maps = /\/software\/roadmap\?view=maps$/;

    await node.first().click();
    await expect(sheet).toBeVisible();
    await sheet.getByRole('region', { name: 'Leads to' }).getByRole('button').first().click();
    await expect(sheet).toBeVisible();
    await page.goBack();
    await expect(sheet).toHaveCount(0);
    await expect(page).toHaveURL(maps);

    await node.first().click();
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await expect(page).toHaveURL(maps);

    await page.getByRole('radio', { name: /^Python/ }).click();
    await expect(page).toHaveURL(/roadmap=python/);
    await page.goBack();
    await expect(page).toHaveURL(maps);
    await page.goBack();
    await expect(page).toHaveURL(/\/software\/roadmap$/);

    // Linked to directly, there is no closed map before it to go back to.
    await page.goto('/software/roadmap?view=maps&roadmap=cpp&node=cpp-initialization');
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await expect(page).toHaveURL(/view=maps&roadmap=cpp$/);
  });
});

test.describe('the way back', () => {
  test('a quiz started on a map leads back to that map', async ({ page }) => {
    await setup(page);
    const map = '/software/roadmap?view=maps&roadmap=cpp&node=cpp-initialization';
    await page.goto(map);
    await page.getByRole('button', { name: 'Practise', exact: true }).click();
    await expect(page.getByTestId('quiz-counter')).toBeVisible();
    await page.getByRole('button', { name: 'Finish quiz' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Finish quiz' }).click();
    const back = page.getByRole('link', { name: 'Back to the C++ map' });
    await expect(back).toHaveAttribute('href', map);
    // A quiz of what it missed keeps the way back.
    await page.getByRole('button', { name: /^Practice \d missed question/ }).click();
    await expect(page.getByTestId('quiz-counter')).toBeVisible();
    await expect(page).toHaveURL(/\?from=map&node=cpp-initialization$/);
    await page.goBack();
    await back.click();
    await expect(page).toHaveURL(new RegExp(`${map.replace('?', '\\?')}$`));
  });

  test('a finished quiz leads to the history, on the track of its topics', async ({ page }) => {
    const backend = await setup(page, (b) => {
      b.track = 'quant';
      b.attempts.set(
        QUIZ_ATTEMPT_ID,
        makeAttempt({ status: 'finished', topics: ['cpp'], questions: [], score: 0 }),
      );
    });
    await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
    await expect(page.getByRole('link', { name: 'History' })).toHaveAttribute(
      'href',
      '/software/practice?view=history',
    );
    await expect.poll(() => backend.trackSaves).toEqual(['software']);
    await expect(page.getByRole('link', { name: 'New quiz' })).toHaveAttribute(
      'href',
      '/software/practice',
    );
  });
});

test.describe('a timed exam', () => {
  const timed = (secondsLeft: number) =>
    makeAttempt({
      mode: 'exam',
      timeLimitSec: 480,
      startedAt: new Date(Date.now() - (480 - secondsLeft) * 1000).toISOString(),
    });

  test('sends the chosen answer at zero and shows the results', async ({ page }) => {
    const backend = await setup(page);
    await page.goto('/software/practice');
    backend.attempts.set(QUIZ_ATTEMPT_ID, timed(6));
    await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
    await expect(page.getByTestId('exam-clock')).toHaveText(/^0:0\d/);
    await page.getByRole('radio', { name: /page fault/ }).click();
    await expect(page.getByTestId('quiz-score')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('1 of 4 questions correct')).toBeVisible();
    await expect(page.getByText('Time ran out')).toBeVisible();
  });

  test('without a connection at zero nothing changes any more, and the results can be asked for', async ({
    page,
  }) => {
    const backend = await setup(page);
    await page.goto('/software/practice');
    backend.attempts.set(QUIZ_ATTEMPT_ID, timed(5));
    await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
    await page.getByRole('radio', { name: /page fault/ }).click();
    backend.fail(
      /POST .*\/(answers|finish)$/,
      503,
      { error: { code: 'down', message: 'Down.' } },
      2,
    );
    const again = page.getByRole('button', { name: 'Get my results' });
    await expect(again).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('radio', { name: /TLB/ })).toBeDisabled();
    // Looking at another question must not take the way out away.
    await page.getByRole('button', { name: 'Next question' }).click();
    await again.click();
    await expect(page.getByText('1 of 4 questions correct')).toBeVisible();
  });

  test('is set up with a pace, or as the ready-made probability set', async ({ page }) => {
    const backend = await setup(page);
    const sent = () => backend.requests.findLast((r) => r.method === 'POST')?.body;
    await page.goto('/software/practice');
    await page.getByRole('button', { name: /^Networking/ }).click();
    await expect(page.getByRole('group', { name: 'Time limit' })).toHaveCount(0);
    await page.getByRole('radio', { name: 'Exam' }).click();
    await page.getByRole('radio', { name: '2 min' }).click();
    await expect(page.getByTestId('setup-summary')).toContainText('20 min');
    await page.getByRole('button', { name: 'Start quiz' }).click();
    await expect(page.getByTestId('exam-clock')).toBeVisible();
    expect(sent()).toMatchObject({ mode: 'exam', count: 10, minutesPerQuestion: 2 });

    await page.goto('/quant/practice');
    await page.getByTestId('timed-preset').getByRole('button').click();
    await expect(page.getByTestId('exam-clock')).toBeVisible();
    expect(sent()).toMatchObject({
      topics: ['probability'],
      type: 'numeric',
      count: 15,
      minutesPerQuestion: 3,
    });
  });
});

test('an exam question can be marked to come back to', async ({ page }) => {
  await setup(page, (b) => {
    b.quizMode = 'exam';
  });
  await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByRole('button', { name: 'Mark for review' }).click();
  const segment = page.getByRole('button', { name: 'Question 2: Not answered, marked for review' });
  await expect(segment).toBeVisible();
  await page.reload();
  await expect(segment).toBeVisible();
  await page.getByRole('button', { name: 'Finish quiz' }).first().click();
  await expect(page.getByRole('dialog')).toContainText('marked question 2');
  await page.getByRole('dialog').getByRole('button', { name: 'Finish quiz' }).click();
  await expect(page.getByTestId('quiz-score')).toBeVisible();
  const kept = await page.evaluate(() =>
    Object.keys(localStorage).filter((k) => k.includes(':marks')),
  );
  expect(kept).toEqual([]);
});

test('a question can be reported, naming nothing but the question', async ({ page }) => {
  await setup(page);
  await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
  await page.getByRole('radio', { name: /TLB/ }).click();
  await page.getByTestId('quiz-primary').click();
  const href = await page.getByRole('link', { name: /^Report a problem/ }).getAttribute('href');
  const url = new URL(href ?? '');
  expect(url.origin + url.pathname).toBe('https://github.com/minip8/ipp/issues/new');
  expect(Object.fromEntries(url.searchParams)).toEqual({
    title: 'Question os-virtual-memory-002: ',
    body: 'Question: os-virtual-memory-002\nTopic: operating-systems\n\nWhat is wrong or unclear:\n',
  });
});

test.describe('old discussions', () => {
  test('an unfinished one still opens, talks its question through and grades it', async ({
    page,
  }) => {
    await setup(page, (b) => {
      b.attempts.set(DISCUSSION_ATTEMPT_ID, oldDiscussion());
      b.quizHistory = [oldDiscussionSummary(), ...b.quizHistory];
    });
    await page.goto('/software/practice?view=history');
    const row = page
      .getByRole('region', { name: 'Past quizzes' })
      .getByRole('listitem')
      .filter({ hasText: 'Discussion' });
    await expect(row).toContainText('Networking');
    await expect(row).toContainText('Resume');
    await row.getByRole('link').click();
    await expect(page).toHaveURL(new RegExp(`/quiz/${DISCUSSION_ATTEMPT_ID}\\?from=history$`));

    const thread = page.getByRole('list', { name: 'Conversation' });
    await expect(page.getByTestId('quiz-counter')).toHaveText('Question 1 of 1');
    await expect(thread).toContainText('TIME_WAIT');
    const send = page.getByRole('button', { name: 'Send' });
    await expect(send).toBeDisabled();
    await page.getByLabel('Your reply').fill('So late segments from the old connection die out.');
    await send.click();
    await expect(thread).toContainText(DISCUSSION_FOLLOW_UP);
    await expect(page.getByRole('region', { name: 'Feedback' })).toHaveCount(0);

    await page.getByLabel('Your reply').fill('And so the final ACK can be resent.');
    await page.getByLabel('Your reply').press('ControlOrMeta+Enter');
    await expect(page.getByRole('region', { name: 'Feedback' })).toBeVisible();
    await expect(page.getByLabel('Your reply')).toHaveCount(0);
    await expect(thread.getByRole('listitem')).toHaveCount(4);

    await page.getByRole('button', { name: 'See results' }).click();
    await expect(page.getByTestId('quiz-score')).toBeVisible();
    await expect(page.getByText('Discussion', { exact: true })).toBeVisible();
  });

  test('a finished one shows its grade, and again is an interview on its topics', async ({
    page,
  }) => {
    const backend = await setup(page, (b) => {
      b.attempts.set(DISCUSSION_ATTEMPT_ID, oldDiscussion('finished'));
      b.quizHistory = [oldDiscussionSummary('finished'), ...b.quizHistory];
    });
    await page.goto('/software/practice?view=history');
    const row = page
      .getByRole('region', { name: 'Past quizzes' })
      .getByRole('listitem')
      .filter({ hasText: 'Discussion' });
    await expect(row).toContainText('67%');
    await row.getByRole('link').click();

    await expect(page.getByTestId('quiz-score')).toHaveText('67%');
    await expect(page.getByText('Discussion', { exact: true })).toBeVisible();
    const review = page.getByRole('region', { name: 'Review' });
    await review.getByRole('button', { name: /TIME_WAIT/ }).click();
    await expect(review).toContainText('So late segments from the old connection die out');
    await expect(review).toContainText('And so the final ACK can be resent');
    await expect(review).toContainText('Missed: letting old duplicate segments expire');
    await expect(review).toContainText('Graded by the AI');
    await expect(
      review.getByRole('link', { name: 'Open in the question bank' }).first(),
    ).toHaveAttribute('href', /^\/quiz\/topics\/networking\?question=/);

    await expect(page.getByRole('button', { name: /Discuss/ })).toHaveCount(0);
    const again = page.getByRole('link', { name: 'Interview on this topic' });
    await expect(again).toHaveAttribute('href', '/software/interviews?topics=networking');
    await expect(page.getByTestId('results-interview-note')).toHaveText(
      'Open questions are now talked through in an interview, which runs on your AI key.',
    );
    await expect(page.getByRole('link', { name: 'New quiz' })).toHaveAttribute(
      'href',
      '/software/practice',
    );
    await again.click();
    await expect(page).toHaveURL(/\/software\/interviews\?topics=networking$/);
    expect(
      backend.requests.some((r) => r.method === 'POST' && r.path === '/api/quiz/attempts'),
    ).toBe(false);
  });
});

test.describe('question bank', () => {
  const BANK = `/quiz/topics/${QUIZ_BANK_TOPIC}`;

  test('is reachable from the hub and browsed by subtopic', async ({ page }) => {
    await setup(page);
    await page.goto('/software/practice');
    await page.getByRole('link', { name: 'Browse Operating systems questions' }).click();
    await expect(page).toHaveURL(new RegExp(`${BANK}$`));
    await expect(page.getByRole('heading', { name: 'Operating systems' })).toBeVisible();
    await expect(page.getByTestId('bank-progress')).toHaveText(
      '1 correct · 2 to revisit · 3 not answered yet, of 6 questions',
    );

    await expect(page.getByTestId('bank-summary')).toHaveText('3 subtopics · 6 questions');
    const cards = page.getByTestId('bank-subtopics').getByRole('link');
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(0)).toHaveAccessibleName('Processes 1 of 3 correct');
    await expect(cards.nth(1)).toHaveAccessibleName('Synchronisation 0 of 1 correct');
    await expect(cards.nth(2)).toHaveAccessibleName('Virtual memory 0 of 2 correct');

    await cards.nth(0).click();
    await expect(page).toHaveURL(/question=os-processes-004$/);
    await expect(page.getByRole('heading', { name: 'Processes' })).toBeVisible();
    await expect(page.getByText('Subtopic 1 of 3')).toBeVisible();
    await expect(page.getByTestId('bank-subtopic-progress')).toHaveText('1 of 3 correct');
    const rows = page.getByTestId('bank-list').getByRole('link');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toHaveAccessibleName(/fork\(\) return.*Correct$/);
    await expect(rows.nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(page.getByLabel('Your answer')).toBeVisible();

    await page.getByRole('button', { name: 'Next subtopic: Synchronisation' }).click();
    await expect(page).toHaveURL(/question=concurrency-primitives-004$/);
    await expect(rows).toHaveCount(1);
    await expect(rows.nth(0)).toHaveAccessibleName(/Partly correct$/);
    await page.getByRole('button', { name: 'Next subtopic Virtual memory' }).click();
    await expect(page).toHaveURL(/question=os-virtual-memory-001$/);
    await expect(rows.nth(0)).toHaveAccessibleName(/Incorrect$/);
    await expect(rows.nth(1)).toHaveAccessibleName(/Not answered$/);
    await page.getByRole('button', { name: 'Previous subtopic: Synchronisation' }).click();
    await expect(page.getByRole('heading', { name: 'Synchronisation' })).toBeVisible();

    await page.getByRole('link', { name: 'All subtopics' }).click();
    await expect(page).toHaveURL(new RegExp(`${BANK}$`));
    await expect(cards.nth(1)).toBeFocused();

    await page.getByRole('link', { name: 'Take a quiz instead' }).click();
    await expect(page).toHaveURL(/\/software\/practice\?topic=operating-systems$/);
    await expect(page.getByRole('button', { name: /^Operating systems/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('button', { name: 'Start quiz' })).toBeEnabled();
  });

  test('answers questions in place and steps through the filtered list', async ({ page }) => {
    const backend = await setup(page);
    await page.goto(`${BANK}?status=new`);
    await expect(page.getByRole('radio', { name: 'New 3' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.getByTestId('bank-summary')).toHaveText('2 subtopics · 3 questions match');
    const cards = page.getByTestId('bank-subtopics').getByRole('link');
    await expect(cards.nth(0)).toHaveAccessibleName('Processes 1 of 3 correct. 2 of 3 match');
    await page.getByRole('button', { name: 'Start with the first open question' }).click();
    await expect(page).toHaveURL(/status=new&question=os-processes-004$/);
    const rows = page.getByTestId('bank-list').getByRole('link');
    await expect(rows).toHaveCount(2);
    await expect(page.getByTestId('bank-subtopic-progress')).toHaveText(
      '1 of 3 correct · showing 2',
    );
    const counter = page.getByTestId('bank-counter');
    const primary = page.getByTestId('bank-primary');
    const feedback = page.getByRole('region', { name: 'Feedback' });
    await expect(counter).toHaveText('Question 1 of 3');

    const text = 'They share the address space and open files; each thread has its own stack.';
    await page.getByLabel('Your answer').fill(text);
    await primary.click();
    await expect(feedback).toContainText('Graded by the AI');
    await expect(feedback).toContainText('Missed: registers and TLS');
    await expect(page.getByTestId('bank-status')).toContainText('Correct');
    await expect(rows).toHaveCount(2);
    await expect(page.getByRole('radio', { name: 'New 2' })).toBeVisible();
    await expect(page.getByTestId('bank-subtopic-progress')).toHaveText(
      '2 of 3 correct · showing 2',
    );
    const sent = backend.requests.find(
      (r) => r.method === 'POST' && r.path === '/api/quiz/questions/os-processes-004/answers',
    );
    expect(sent?.body).toEqual({ response: { type: 'short', text } });
    await expect
      .poll(() => backend.requests.filter((r) => r.path === '/api/quiz/topics').length)
      .toBeGreaterThan(1);

    await primary.click();
    await expect(counter).toHaveText('Question 2 of 3');
    await expect(page).toHaveURL(/question=os-processes-007$/);
    await page.getByRole('radio', { name: /Prints exactly/ }).click();
    await page.getByLabel('Output').fill('x\nx');
    await primary.click();
    await expect(feedback).toContainText('printed twice');
    await expect(page.getByTestId('bank-status')).toHaveText(/^Correct/);

    await primary.click();
    await expect(counter).toHaveText('Question 3 of 3');
    await expect(page.getByRole('heading', { name: 'Virtual memory' })).toBeVisible();
    await expect(rows).toHaveCount(1);
    await page.keyboard.press('a');
    await expect(page.getByRole('radio', { name: /page fault/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.keyboard.press('Enter');
    await expect(feedback).toContainText('Correct');

    await page.keyboard.press('k');
    await expect(counter).toHaveText('Question 2 of 3');
    await expect(page.getByRole('heading', { name: 'Processes' })).toBeVisible();
    await expect(feedback).toContainText('printed twice');
    await page.keyboard.press('j');
    await expect(counter).toHaveText('Question 3 of 3');
    await expect(primary).toHaveText(/All done/);
    await expect(primary).toBeDisabled();
    await expect(
      page.getByText('Every question in this list is answered correctly.'),
    ).toBeVisible();

    expect(backend.requests.filter((r) => r.path.startsWith('/api/quiz/attempts'))).toEqual([]);

    await page.getByRole('radio', { name: /^All/ }).click();
    await expect(rows).toHaveCount(2);
    await expect(counter).toHaveText('Question 6 of 6');
    await page.getByRole('radio', { name: 'New 0' }).click();
    await expect(rows).toHaveCount(1);
    await expect(counter).toHaveText('Question 1 of 1');
    await page.getByRole('link', { name: 'All subtopics' }).click();
    await expect(page.getByText('You have answered every question that matches.')).toBeVisible();
  });

  test('deep links show the previous answer and allow answering again', async ({ page }) => {
    await setup(page);
    await page.goto(`${BANK}?question=os-virtual-memory-001`);
    const feedback = page.getByRole('region', { name: 'Feedback' });
    await expect(feedback).toContainText('Incorrect');
    await expect(page.getByText(/^Your previous answer/)).toBeVisible();
    await expect(page.getByRole('radio', { name: /page table/ })).toContainText(
      'Your answer · incorrect',
    );
    await expect(page.getByRole('radio', { name: /TLB/ })).toContainText('Correct answer');
    await expect(page.getByRole('heading', { name: 'Virtual memory' })).toBeVisible();
    await expect(page.getByTestId('bank-list').locator('[aria-current="true"]')).toBeInViewport();
    await expect(page.getByTestId('bank-subtopic-progress')).toHaveText(
      '0 of 2 correct · 1 to revisit',
    );

    await page.getByRole('button', { name: 'Answer again' }).click();
    await expect(feedback).toHaveCount(0);
    await expect(page.getByRole('radio', { name: /page table/ })).toHaveAttribute(
      'aria-checked',
      'false',
    );
    await page.getByRole('radio', { name: /TLB/ }).click();
    await page.getByTestId('bank-primary').click();
    await expect(feedback).toContainText('Correct');
    await expect(page.getByTestId('bank-status')).toContainText('Correct');
    await expect(page.getByTestId('bank-subtopic-progress')).toHaveText('1 of 2 correct');

    await page.reload();
    await expect(feedback).toContainText('Correct');
    await expect(page.getByRole('radio', { name: /TLB/ })).toContainText('Your answer · correct');
    await page.getByRole('link', { name: 'All subtopics' }).click();
    await expect(page.getByTestId('bank-progress')).toHaveText(
      '2 correct · 1 to revisit · 3 not answered yet, of 6 questions',
    );
  });

  test('filters by company and shows where a question was reported', async ({ page }) => {
    await setup(page);
    await page.goto(BANK);
    await page.getByRole('combobox', { name: 'Company' }).click();
    await page.getByRole('option', { name: 'Optiver' }).click();
    await expect(page).toHaveURL(/company=optiver$/);
    await expect(page.getByTestId('bank-summary')).toHaveText('1 subtopic · 1 question matches');
    await page.getByTestId('bank-subtopics').getByRole('link').click();
    await expect(page.getByTestId('company-tag')).toHaveText('Optiver interview');
  });

  test('filters by difficulty and type; empty, unknown and missing states', async ({ page }) => {
    await setup(page);
    await page.goto(BANK);
    const cards = page.getByTestId('bank-subtopics').getByRole('link');
    const summary = page.getByTestId('bank-summary');
    await expect(cards).toHaveCount(3);
    await page.getByRole('combobox', { name: 'Difficulty' }).click();
    await page.getByRole('option', { name: 'Hard' }).click();
    await expect(page).toHaveURL(/difficulty=hard$/);
    await expect(summary).toHaveText('1 subtopic · 1 question matches');
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveAccessibleName('Processes 1 of 3 correct. 1 of 3 matches');
    await cards.first().click();
    const rows = page.getByTestId('bank-list').getByRole('link');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('What does this program print?');
    await expect(page).toHaveURL(/difficulty=hard&question=os-processes-007$/);
    await page.getByRole('combobox', { name: 'Difficulty' }).click();
    await page.getByRole('option', { name: 'Any difficulty' }).click();
    await expect(rows).toHaveCount(3);
    await page.getByRole('link', { name: 'All subtopics' }).click();

    await page.getByRole('combobox', { name: 'Question type' }).click();
    await page.getByRole('option', { name: 'Single choice' }).click();
    await expect(summary).toHaveText('2 subtopics · 3 questions match');
    await page.getByRole('radio', { name: /^Missed/ }).click();
    await expect(summary).toHaveText('1 subtopic · 1 question matches');
    await expect(page).toHaveURL(/status=missed&type=single$/);
    await page.getByRole('button', { name: 'Clear filters' }).first().click();
    await expect(cards).toHaveCount(3);
    await expect(page).toHaveURL(new RegExp(`${BANK}$`));

    await page.goto(`${BANK}?status=correct&type=short`);
    await expect(page.getByText('No questions match')).toBeVisible();

    await page.goto(`${BANK}?question=not-a-question`);
    await expect(page.getByText('This question is not in the bank')).toBeVisible();
    await page.getByRole('button', { name: 'Show all subtopics' }).click();
    await expect(cards).toHaveCount(3);
    await page.goto(`${BANK}?subtopic=Nope`);
    await expect(cards).toHaveCount(3);

    await page.goto('/quiz/topics/python');
    await expect(page.getByText('No questions in this topic yet')).toBeVisible();
    await page.goto('/quiz/topics/nope');
    await expect(page.getByText('This topic does not exist')).toBeVisible();
  });

  test('search finds subtopics and questions', async ({ page }) => {
    await setup(page);
    await page.goto(BANK);
    const cards = page.getByTestId('bank-subtopics').getByRole('link');
    const summary = page.getByTestId('bank-summary');
    const search = page.getByRole('searchbox', { name: 'Search questions' });
    await expect(cards).toHaveCount(3);

    await page.keyboard.press('/');
    await expect(search).toBeFocused();
    await page.keyboard.type('fork');
    await expect(summary).toHaveText('1 subtopic · 2 questions match');
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveAccessibleName('Processes 1 of 3 correct. 2 of 3 match');
    await expect(page.getByRole('radio', { name: 'All 2' })).toBeVisible();

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/question=os-processes-007$/);
    const rows = page.getByTestId('bank-list').getByRole('link');
    await expect(rows).toHaveCount(2);
    await expect(page.getByTestId('bank-counter')).toHaveText('Question 2 of 2');

    await search.fill('sigsegv');
    await expect(page).toHaveURL(new RegExp(`${BANK}\\?q=sigsegv$`));
    await expect(search).toBeFocused();
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveAccessibleName(
      'Virtual memory 0 of 2 correct. 1 of 2 matches',
    );

    await search.fill('virtual mem');
    await expect(cards.first()).toHaveAccessibleName('Virtual memory 0 of 2 correct. 2 of 2 match');

    await search.fill('no such thing');
    await expect(page.getByText('No questions match')).toBeVisible();
    await expect(page.getByText('Try other words')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).first().click();
    await expect(search).toHaveValue('');
    await expect(cards).toHaveCount(3);
  });

  test('the search is in the address: a reload, a link and Back all have it', async ({ page }) => {
    await setup(page);
    await page.goto(`${BANK}?q=fork`);
    const cards = page.getByTestId('bank-subtopics').getByRole('link');
    const search = page.getByRole('searchbox', { name: 'Search questions' });
    await expect(search).toHaveValue('fork');
    await expect(cards).toHaveCount(1);
    // Typed and followed by Enter at once, before the address has settled.
    await search.fill('sigsegv');
    await search.press('Enter');
    await expect(page).toHaveURL(/q=sigsegv&question=/);
    await expect(page.getByTestId('bank-counter')).toBeVisible();
    await search.fill('virtual');
    await expect(page).toHaveURL(/\?q=virtual$/);
    await page.goBack();
    await expect(page).toHaveURL(/q=sigsegv&question=/);
    await expect(search).toHaveValue('sigsegv');
    await page.goBack();
    await expect(search).toHaveValue('sigsegv');
    await expect(cards).toHaveCount(1);
    await search.pressSequentially(' x', { delay: 20 });
    await page.reload();
    await expect(search).toHaveValue(/^sigsegv/);
  });

  test('a long bank: subtopic to subtopic, and links to a subtopic', async ({ page }) => {
    await setup(page, (b) => {
      b.quizBank.questions = QUIZ_BANK_LONG;
    });
    await page.goto(BANK);
    const cards = page.getByTestId('bank-subtopics').getByRole('link');
    const list = page.getByTestId('bank-list');
    const rows = list.getByRole('link');
    const counter = page.getByTestId('bank-counter');
    await expect(page.getByTestId('bank-summary')).toHaveText('7 subtopics · 30 questions');
    await expect(cards).toHaveCount(7);
    await expect(cards.first()).toHaveAccessibleName('File systems 0 of 6 correct');

    await page.getByRole('button', { name: 'Start with the first open question' }).click();
    await expect(page).toHaveURL(/question=os-long-0-0$/);
    await expect(page.getByText('Subtopic 1 of 7')).toBeVisible();
    await expect(rows).toHaveCount(6);
    await expect(rows.first()).toHaveAttribute('aria-current', 'true');
    await expect(page.getByRole('button', { name: 'Previous subtopic' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );

    for (let n = 2; n <= 7; n++) {
      await page.keyboard.press('j');
      await expect(counter).toHaveText(`Question ${n} of 30`);
    }
    await expect(page.getByRole('heading', { name: 'Processes' })).toBeVisible();
    await expect(page.getByText('Subtopic 2 of 7')).toBeVisible();
    await expect(rows).toHaveCount(3);
    await expect(rows.first()).toHaveAttribute('aria-current', 'true');

    await page.getByRole('button', { name: 'Next subtopic: Scheduling' }).click();
    await expect(page).toHaveURL(/question=os-long-1-0$/);
    await expect(counter).toHaveText('Question 10 of 30');
    await expect(rows).toHaveCount(6);

    await page.getByRole('link', { name: 'All subtopics' }).click();
    await expect(cards.nth(2)).toBeFocused();
    await expect(cards.nth(2)).toBeInViewport();

    await page.goto(`${BANK}?question=os-virtual-memory-002`);
    await expect(page.getByRole('heading', { name: 'Virtual memory' })).toBeVisible();
    await expect(page.getByText('Subtopic 7 of 7')).toBeVisible();
    await expect(list.locator('[aria-current="true"]')).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Next subtopic' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );

    await page.goto(`${BANK}?subtopic=Signals`);
    await expect(page.getByRole('heading', { name: 'Signals' })).toBeVisible();
    await expect(rows).toHaveCount(6);
    await expect(page.getByText('Pick a question')).toBeVisible();
    await page.getByRole('button', { name: 'Start this subtopic' }).click();
    await expect(page).toHaveURL(/question=os-long-2-0$/);
    await expect(counter).toHaveText('Question 16 of 30');
  });

  test('short answers are self-graded without an API key', async ({ page }) => {
    const backend = await setup(page, (b) => {
      b.aiKey = aiKeyStatus('missing');
    });
    await page.goto(`${BANK}?question=os-processes-004`);
    await expect(page.getByTestId('quiz-key-prompt')).toBeVisible();
    await page.getByLabel('Your answer').fill('Threads share memory.');
    await page.getByTestId('bank-primary').click();
    const feedback = page.getByRole('region', { name: 'Feedback' });
    await expect(feedback).toContainText('Grade yourself');
    await expect(page.getByTestId('bank-primary')).toBeDisabled();
    await feedback.getByRole('button', { name: 'Got it' }).click();
    await expect(feedback).toContainText('Self-graded');
    await expect(page.getByTestId('bank-status')).toContainText('Correct');
    const last = backend.requests.filter((r) => r.path.endsWith('/answers')).at(-1);
    expect(last?.body).toEqual({
      response: { type: 'short', text: 'Threads share memory.', selfGrade: 1 },
    });
  });

  test('rate limits show a countdown', async ({ page }) => {
    const backend = await setup(page);
    backend.fail(/POST \/api\/quiz\/questions\/.+\/answers/, 429, {
      error: { code: 'rate_limited', message: 'You are answering too fast.', retryAfter: 2 },
    });
    await page.goto(`${BANK}?question=os-virtual-memory-002`);
    await page.getByRole('radio', { name: /page fault/ }).click();
    const primary = page.getByTestId('bank-primary');
    await primary.click();
    await expect(page.locator('p[role=alert]')).toContainText('You are answering too fast');
    await expect(primary).toHaveText(/Try again in \ds/);
    await expect(primary).toHaveText(/Submit answer/, { timeout: 5000 });
    await primary.click();
    await expect(page.getByRole('region', { name: 'Feedback' })).toContainText('Correct');
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('goes from subtopics to a list to a question, and back', async ({ page }) => {
      await setup(page);
      await page.goto(BANK);
      const cards = page.getByTestId('bank-subtopics').getByRole('link');
      const list = page.getByTestId('bank-list');
      await expect(cards).toHaveCount(3);

      await cards.nth(2).click();
      await expect(page).toHaveURL(/subtopic=Virtual\+memory$/);
      await expect(page.getByRole('heading', { name: 'Virtual memory' })).toBeVisible();
      await expect(list.getByRole('link')).toHaveCount(2);
      await expect(page.getByText('Pick a question')).toBeHidden();

      await list.getByRole('link').nth(1).click();
      await expect(list).toBeHidden();
      await expect(page.getByTestId('bank-counter')).toHaveText('Question 6 of 6');
      await page.getByRole('button', { name: 'Previous question' }).click();
      await expect(page.getByTestId('bank-counter')).toHaveText('Question 5 of 6');

      await page.getByRole('link', { name: 'Virtual memory', exact: true }).click();
      await expect(list).toBeVisible();
      await expect(page).toHaveURL(/subtopic=Virtual\+memory$/);
      await page.getByRole('link', { name: 'All subtopics' }).click();
      await expect(cards).toHaveCount(3);
      await expect(page).toHaveURL(new RegExp(`${BANK}$`));
    });

    test('a new place starts at the top of the page', async ({ page }) => {
      await setup(page, (b) => {
        b.quizBank.questions = QUIZ_BANK_LONG;
      });
      await page.goto(BANK);
      const cards = page.getByTestId('bank-subtopics').getByRole('link');
      await cards.last().scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      await cards.nth(5).click();
      await expect(page.getByRole('heading', { name: 'System calls' })).toBeVisible();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
      const rows = page.getByTestId('bank-list').getByRole('link');
      await rows.last().scrollIntoViewIfNeeded();
      await rows.last().click();
      await expect(page.getByTestId('bank-counter')).toBeInViewport();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    });
  });
});
