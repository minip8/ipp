export const $ = (id: string) => document.getElementById(id) as HTMLElement;

type Child = Node | string | null | false;

/** Text stays text: nothing given here becomes markup. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children.filter((c) => c !== null && c !== false));
  return e;
}

export const quiet = (text: string, onclick: () => void) =>
  h('button', { type: 'button', className: 'quiet', textContent: text, onclick });

export function select(
  label: string,
  options: [value: string, text: string][],
  value: string,
  onchange: (value: string) => void,
): HTMLLabelElement {
  const list = h(
    'select',
    { onchange: () => onchange(list.value) },
    ...options.map(([v, text]) => h('option', { value: v, textContent: text })),
  );
  list.value = value;
  return h('label', { className: 'w-field' }, h('span', { textContent: label }), list);
}

/** One of a few, each with a line about it. */
export function radios<T extends string>(
  legend: string,
  name: string,
  options: { value: T; label: string; description: string; disabled?: boolean; extra?: Node }[],
  value: T,
  onchange: (value: T) => void,
): HTMLFieldSetElement {
  return h(
    'fieldset',
    {},
    h('legend', { textContent: legend }),
    ...options.map((o) =>
      h(
        'div',
        { className: 'w-choice' },
        h(
          'label',
          {},
          h('input', {
            type: 'radio',
            name,
            value: o.value,
            checked: o.value === value,
            disabled: o.disabled ?? false,
            onchange: () => onchange(o.value),
          }),
          h('span', {}, o.label, o.description ? h('small', { textContent: o.description }) : null),
        ),
        o.extra ?? null,
      ),
    ),
  );
}
