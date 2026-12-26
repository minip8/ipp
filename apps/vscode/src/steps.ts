/** Questions one after another, with their number and a way back. */
import * as vscode from 'vscode';

const BACK = Symbol('back');
const AWAY = Symbol('away');

/** Where a question stands. */
export interface Step {
  title: string;
  /** Goes on with the answer, back, or stops. */
  buttons: vscode.QuickInputButton[];
  step: number | undefined;
  totalSteps: number | undefined;
}

export type Item<T> = vscode.QuickPickItem & { value?: T };

/** Resolves to undefined when it is closed without an answer. */
export type Show<T> = (step: Step) => Promise<T | typeof BACK | undefined>;

/** `after`: how many more are known to follow. */
export type Ask = <T>(after: number, title: string, show: Show<T>) => Promise<T>;

/**
 * Runs `flow` until it is through or given up (undefined). Going back runs it again with the answers
 * before that one, so between its questions it may only do what can be done twice.
 */
export async function inSteps<T>(flow: (ask: Ask) => Promise<T>): Promise<T | undefined> {
  const given: unknown[] = [];
  for (;;) {
    let nth = 0;
    const ask: Ask = async <A>(after: number, title: string, show: Show<A>) => {
      if (nth < given.length) return given[nth++] as A;
      const total = nth + 1 + after;
      const answer = await show({
        title,
        buttons: nth > 0 ? [vscode.QuickInputButtons.Back] : [],
        step: total > 1 ? nth + 1 : undefined,
        totalSteps: total > 1 ? total : undefined,
      });
      if (answer === BACK) throw BACK;
      if (answer === undefined) throw AWAY;
      given.push(answer);
      nth++;
      return answer;
    };
    try {
      return await flow(ask);
    } catch (err) {
      if (err === AWAY) return undefined;
      if (err !== BACK) throw err;
      given.pop();
    }
  }
}

/** Ends the questions, from between them. */
export function giveUp(): never {
  throw AWAY;
}

/** A question that is not one of several. */
export const alone = (title: string): Step => ({
  title,
  buttons: [],
  step: undefined,
  totalSteps: undefined,
});

/** `show`, unless it was answered with something that `next` does not go on with. */
export const andThen =
  <A, B>(first: Show<A>, next: (answer: A, step: Step) => Promise<B | typeof BACK | undefined>) =>
  async (step: Step): Promise<B | typeof BACK | undefined> => {
    const answer = await first(step);
    if (answer === undefined || answer === BACK) return answer as typeof BACK | undefined;
    return next(answer as A, step);
  };

/** Shows a list and settles once, however it is closed. */
export function show<T, I extends vscode.QuickPickItem>(
  set: (
    list: vscode.QuickPick<I>,
    done: (answer: T | typeof BACK | undefined) => void,
    fail: (err: unknown) => void,
  ) => void,
): Promise<T | typeof BACK | undefined> {
  return new Promise((resolve, reject) => {
    const list = vscode.window.createQuickPick<I>();
    list.matchOnDescription = true;
    list.matchOnDetail = true;
    const done = (answer: T | typeof BACK | undefined) => {
      resolve(answer);
      list.dispose();
    };
    list.onDidTriggerButton((b) => {
      if (b === vscode.QuickInputButtons.Back) done(BACK);
    });
    list.onDidHide(() => done(undefined));
    set(list, done, (err) => {
      reject(err);
      list.dispose();
    });
    list.show();
  });
}

/** One question with a fixed list. `setting` answers it for good. */
export const from =
  <T>(items: Item<T>[], placeHolder: string, setting?: string): Show<T> =>
  ({ title, buttons, step, totalSteps }) =>
    show<T, Item<T>>((list, done) => {
      const gear: vscode.QuickInputButton = {
        iconPath: new vscode.ThemeIcon('gear'),
        tooltip: 'Always use the same one (settings)',
      };
      Object.assign(list, {
        title,
        step,
        totalSteps,
        placeholder: placeHolder,
        items,
        buttons: setting ? [...buttons, gear] : buttons,
      });
      list.onDidTriggerButton((b) => {
        if (b !== gear) return;
        void vscode.commands.executeCommand('workbench.action.openSettings', setting);
        done(undefined);
      });
      list.onDidAccept(() => {
        const [picked] = list.selectedItems;
        if (picked) done(picked.value);
      });
    });
