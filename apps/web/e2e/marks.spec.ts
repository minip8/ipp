import { expect, type Page, test } from '@playwright/test';
import { setup, shoot } from './helpers';

const note = (page: Page) => page.getByLabel('Your note');

test('a starred problem is found again, and its note is saved on leaving the box', async ({
  page,
}) => {
  const b = await setup(page);
  await page.goto('/software/practice?view=problems&problem=two-sum');
  const library = page.getByRole('region', { name: 'Problem library' });
  await page.getByTestId('problem-card').getByRole('button', { name: 'Star' }).click();
  await library.getByRole('button', { name: 'Starred 1' }).click();
  await expect(library.getByRole('listitem').getByRole('link')).toHaveCount(1);
  await expect(page).toHaveURL(/starred=1/);
  await shoot(page, 'marks-library');
  await page.setViewportSize({ width: 390, height: 844 });
  await shoot(page, 'marks-library', { fullPage: true });
  await page.reload();
  await expect(library.getByRole('listitem').getByRole('link')).toHaveCount(1);

  await page.goto('/software/practice/problems/two-sum');
  await expect(page.getByRole('button', { name: 'Star' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Add a note' }).click();
  await note(page).fill('Forgot the empty case');
  await shoot(page, 'marks-problem', { fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await shoot(page, 'marks-problem');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('link', { name: 'Problems', exact: true }).click();
  await expect(page).toHaveURL(/view=problems/);
  await expect
    .poll(() => b.marks.problem.marks)
    .toEqual([{ id: 'two-sum', starred: true, note: 'Forgot the empty case' }]);
  await page.goBack();
  await expect(note(page)).toHaveValue('Forgot the empty case');

  b.marks.problem.notesHidden = ['two-sum'];
  await page.reload();
  await expect(page.getByTestId('note-hidden')).toBeVisible();
  await expect(note(page)).toHaveCount(0);
});

test('a question’s note shows beside its answer, not before', async ({ page }) => {
  const b = await setup(page, (m) => {
    m.marks.question.marks = [{ id: 'prob-dice-sum', starred: true, note: 'Count the pairs' }];
  });
  await page.goto('/quiz/topics/probability?starred=1');
  await expect(page.getByTestId('bank-summary')).toContainText('1 question');
  await page.goto('/quiz/topics/probability?question=prob-dice-sum&starred=1');
  const question = page.getByRole('region', { name: 'Question', exact: true });
  await expect(question.getByRole('button', { name: 'Star' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(note(page)).toHaveCount(0);
  await question.getByRole('textbox', { name: 'Your answer' }).fill('0.139');
  await page.getByTestId('bank-primary').click();
  await expect(note(page)).toHaveValue('Count the pairs');
  await question.getByRole('button', { name: 'Star' }).click();
  await expect(page.getByTestId('bank-counter')).toHaveText('Question 1 of 1');
  await expect.poll(() => b.marks.question.marks[0]?.starred).toBe(false);
  await shoot(page, 'marks-question');
  await page.setViewportSize({ width: 390, height: 844 });
  await shoot(page, 'marks-question', { fullPage: true });
});
