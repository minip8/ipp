/**
 * Where focus goes when one of the builder's dialogs closes and what opened it has gone (the Save
 * button once the plan is saved, a deleted plan's menu): the card now chosen.
 */
export const chosenCard = () =>
  document.querySelector<HTMLElement>(
    '[data-testid="presets"] [role="radio"][aria-checked="true"]',
  );

export const focusChosenCard = () => chosenCard()?.focus();
