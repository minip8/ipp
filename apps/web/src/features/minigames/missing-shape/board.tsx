'use client';
/**
 * The shapes and the grid of missing shape, in play and in the review. Each shape differs in form
 * (round, square, pointed, a plus, a star) as well as colour, so it reads without colour; the
 * colours are the theme's tokens. The marked cell is a dashed question mark until it is answered;
 * in the review the cells worked out first are dashed with their step's number.
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { shapeName } from './logic';

const COLOUR = ['text-accent', 'text-ok', 'text-warn', 'text-bad', 'text-proactive'] as const;

/** A five-pointed star around (50, 52), its points on r and its inner corners on r × 0.45. */
const STAR = Array.from({ length: 10 }, (_, k) => {
  const r = k % 2 === 0 ? 40 : 18;
  const a = (Math.PI / 5) * k - Math.PI / 2;
  return `${(50 + r * Math.cos(a)).toFixed(1)},${(53 + r * Math.sin(a)).toFixed(1)}`;
}).join(' ');

/** One shape, drawn solid in its colour. */
export function MissingShapeGlyph({ shape, className }: { shape: number; className?: string }) {
  let body: ReactNode;
  if (shape === 1) body = <rect x="18" y="18" width="64" height="64" rx="4" />;
  else if (shape === 2) body = <polygon points="50,12 90,84 10,84" strokeLinejoin="round" />;
  else if (shape === 3)
    body = <path d="M38 12h24v26h26v24H62v26H38V62H12V38h26z" strokeLinejoin="round" />;
  else if (shape === 4) body = <polygon points={STAR} strokeLinejoin="round" />;
  else body = <circle cx="50" cy="50" r="36" />;
  return (
    <svg
      viewBox="0 0 100 100"
      className={cn('shrink-0', COLOUR[shape], className)}
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="4"
      aria-hidden
    >
      {body}
    </svg>
  );
}

/** How a cell is drawn: a given, the empty, the marked one, or one the review fills in. */
export type CellKind =
  | { kind: 'given'; shape: number; faint?: boolean }
  | { kind: 'empty' }
  | { kind: 'mark' }
  | { kind: 'answer'; shape: number; tone: 'right' | 'wrong' }
  | { kind: 'step'; shape: number; step: number };

function cellLabel(c: CellKind): string {
  switch (c.kind) {
    case 'given':
      return shapeName(c.shape).toLowerCase();
    case 'empty':
      return 'empty';
    case 'mark':
      return 'the marked cell';
    case 'answer':
      return `the marked cell: ${shapeName(c.shape).toLowerCase()}`;
    case 'step':
      return `worked out ${c.step === 1 ? 'first' : 'second'}: ${shapeName(c.shape).toLowerCase()}`;
  }
}

/** The whole grid in words, row by row, for a screen reader. */
const boardLabel = (side: number, cells: readonly CellKind[]) =>
  `${side} by ${side} grid. ${Array.from(
    { length: side },
    (_, r) =>
      `Row ${r + 1}: ${cells
        .slice(r * side, (r + 1) * side)
        .map(cellLabel)
        .join(', ')}.`,
  ).join(' ')}`;

export function Board({
  side,
  cells,
  className,
  small,
  testId,
}: {
  side: number;
  cells: CellKind[];
  className?: string;
  /** In the review: thinner borders, a smaller question mark and step number. */
  small?: boolean;
  testId?: string;
}) {
  return (
    <div
      role="img"
      aria-label={boardLabel(side, cells)}
      className={cn('grid aspect-square', small ? 'gap-0.5' : 'gap-1 sm:gap-1.5', className)}
      style={{
        gridTemplateColumns: `repeat(${side}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${side}, minmax(0, 1fr))`,
      }}
      data-testid={testId}
    >
      {cells.map((c, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: cells are positions
          key={i}
          aria-hidden
          data-testid={c.kind === 'mark' || c.kind === 'answer' ? 'ms-marked' : undefined}
          data-shape={'shape' in c ? c.shape : undefined}
          className={cn(
            'relative flex items-center justify-center border',
            small ? 'rounded-[3px]' : 'rounded-md',
            c.kind === 'mark'
              ? 'border-2 border-dashed border-accent bg-accent-soft/40'
              : c.kind === 'answer'
                ? c.tone === 'right'
                  ? 'border-2 border-ok bg-ok-soft'
                  : 'border-2 border-bad bg-bad-soft'
                : c.kind === 'step'
                  ? 'border-dashed border-fg-muted bg-surface-2'
                  : 'border-border bg-surface',
          )}
        >
          {c.kind === 'mark' && (
            <span
              aria-hidden
              className={cn(
                'font-semibold text-accent-text',
                small ? 'text-sm' : 'text-2xl sm:text-3xl',
              )}
            >
              ?
            </span>
          )}
          {(c.kind === 'given' || c.kind === 'answer' || c.kind === 'step') && (
            <MissingShapeGlyph
              shape={c.shape}
              className={cn(
                small ? 'size-[68%]' : 'size-[62%]',
                c.kind === 'given' && c.faint && 'opacity-35',
                c.kind === 'step' && 'opacity-80',
              )}
            />
          )}
          {c.kind === 'step' && (
            <span
              aria-hidden
              className="absolute top-0 left-0.5 text-2xs leading-tight font-semibold text-fg-muted tabular"
            >
              {c.step}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
