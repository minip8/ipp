'use client';
/**
 * The shapes of shape code, drawn in SVG, and a row of them. Each shape has its own form and its
 * own colour from the design tokens, so a row reads at a glance and still reads without colour.
 */
import { SHAPE_CODE_SHAPES, type ShapeCodeShape } from '@ipp/contracts';
import { cn } from '@/lib/utils';
import { describeRow } from './logic';

const COLOUR: Record<ShapeCodeShape, string> = {
  circle: 'text-accent',
  square: 'text-ok',
  triangle: 'text-warn',
  diamond: 'text-bad',
  star: 'text-proactive',
  cross: 'text-fg',
};

function Body({ shape }: { shape: ShapeCodeShape }) {
  switch (shape) {
    case 'circle':
      return <circle cx="50" cy="50" r="41" />;
    case 'square':
      return <rect x="13" y="13" width="74" height="74" rx="6" />;
    case 'triangle':
      return <polygon points="50,8 94,88 6,88" />;
    case 'diamond':
      return <polygon points="50,4 95,50 50,96 5,50" />;
    case 'star':
      return (
        <polygon points="50,6 61.8,37.8 95.7,39.2 69,60.2 78.2,92.8 50,74 21.8,92.8 31,60.2 4.3,39.2 38.2,37.8" />
      );
    case 'cross':
      return (
        <polygon points="36,7 64,7 64,36 93,36 93,64 64,64 64,93 36,93 36,64 7,64 7,36 36,36" />
      );
  }
}

/** One shape, by its index in `SHAPE_CODE_SHAPES`. */
export function ShapeCodeGlyph({ shape, className }: { shape: number; className?: string }) {
  const name = SHAPE_CODE_SHAPES[shape] ?? 'circle';
  return (
    <svg
      viewBox="0 0 100 100"
      className={cn('shrink-0', COLOUR[name], className)}
      aria-hidden
      data-shape={name}
    >
      <g fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <Body shape={name} />
      </g>
    </svg>
  );
}

/**
 * A row of four shapes, each in a cell of its own, with the place numbers above (`numbered`) and
 * an optional line of small labels under each (the digits of the code that made the row).
 */
export function ShapeRow({
  row,
  size = 'lg',
  numbered,
  under,
  highlight,
  label,
  testId,
}: {
  row: readonly number[];
  size?: 'lg' | 'sm';
  numbered?: boolean;
  /** A label under each shape (the digit naming the place it came from). */
  under?: readonly string[];
  /** The under labels are the answer: drawn in the accent. */
  highlight?: boolean;
  /** Said to a screen reader before the shapes: "In". */
  label: string;
  testId?: string;
}) {
  const big = size === 'lg';
  return (
    <ol
      className={cn('flex', big ? 'gap-2 sm:gap-3' : 'gap-1')}
      aria-label={`${label}: ${describeRow(row)}`}
      data-testid={testId}
      data-row={row.join('')}
    >
      {row.map((v, i) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: a row's places never reorder
          key={i}
          aria-hidden
          className="flex flex-col items-center"
        >
          {numbered && (
            <span className={cn('text-fg-subtle tabular', big ? 'text-xs' : 'text-2xs')}>
              {i + 1}
            </span>
          )}
          <span
            className={cn(
              'flex items-center justify-center rounded-md border border-border bg-surface',
              big ? 'size-14 sm:size-16' : 'size-10',
            )}
          >
            <ShapeCodeGlyph shape={v} className={big ? 'size-9 sm:size-10' : 'size-7'} />
          </span>
          {under && (
            <span
              className={cn(
                'font-mono text-xs font-semibold tabular',
                highlight ? 'text-accent-text' : 'text-fg-muted',
              )}
            >
              {under[i]}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}
