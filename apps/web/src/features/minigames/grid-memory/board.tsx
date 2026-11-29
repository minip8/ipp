'use client';
/**
 * The grid of grid memory, in play and in the review. A cell's look is never colour alone: a lit
 * cell is solid, a decoy is striped with a cross, a hit has a tick, a wrong tap a cross, a
 * target not reached a dashed outline.
 */
import { CheckIcon, XIcon } from 'lucide-react';
import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

export type CellLook =
  | 'idle'
  | 'lit'
  | 'decoy'
  | 'tapped'
  | 'hit'
  | 'missed'
  | 'wrong'
  | 'wrong-decoy';

const LOOK: Record<CellLook, string> = {
  idle: 'border-border-strong bg-surface-2',
  lit: 'border-accent bg-accent',
  decoy: 'border-warn bg-warn-soft text-warn',
  tapped: 'border-accent bg-accent-soft text-accent-text',
  hit: 'border-ok/70 bg-ok-soft text-ok',
  missed: 'border-dashed border-ok bg-surface text-ok-text',
  wrong: 'border-bad bg-bad-soft text-bad',
  'wrong-decoy': 'border-bad bg-warn-soft text-warn',
};

const WORDS: Record<CellLook, string> = {
  idle: '',
  lit: 'lit',
  decoy: 'decoy',
  tapped: 'tapped',
  hit: 'recalled',
  missed: 'not tapped',
  wrong: 'wrong tap',
  'wrong-decoy': 'decoy tapped',
};

export const lookWords = (look: CellLook) => WORDS[look];

/** Diagonal stripes in the cell's own colour, the decoy's mark beside its cross. */
function Stripes() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-45"
      style={{
        backgroundImage:
          'repeating-linear-gradient(135deg, currentColor 0 3px, transparent 3px 10px)',
      }}
    />
  );
}

/** What is drawn inside a cell: the decoy's stripes and cross, a tick, a cross, an order number. */
export function CellFace({
  look,
  label,
  small,
}: {
  look: CellLook;
  label?: number;
  small?: boolean;
}) {
  const icon = small ? 'size-3.5' : 'size-[45%] max-w-8';
  const decoy = look === 'decoy' || look === 'wrong-decoy';
  return (
    <>
      {decoy && <Stripes />}
      {decoy && (
        <XIcon
          aria-hidden
          strokeWidth={3}
          className={cn('relative', icon, look === 'wrong-decoy' ? 'text-bad' : 'text-warn-text')}
        />
      )}
      {look === 'hit' && !(small && label !== undefined) && (
        <CheckIcon aria-hidden strokeWidth={3} className={cn('relative', icon)} />
      )}
      {look === 'wrong' && <XIcon aria-hidden strokeWidth={3} className={cn('relative', icon)} />}
      {label !== undefined && !decoy && look !== 'wrong' && (
        <span
          className={cn(
            'font-semibold tabular',
            // On a small grid the number takes the middle (a hit is told by its fill).
            small ? 'relative text-[0.7rem] leading-none' : 'absolute top-0.5 left-1 text-xs',
            look === 'lit' && 'text-accent-fg',
            (look === 'hit' || look === 'missed') && 'text-ok-text',
          )}
        >
          {label}
        </span>
      )}
    </>
  );
}

export const cellClass = (look: CellLook) =>
  cn(
    'relative flex items-center justify-center overflow-hidden border-2 motion-safe:transition-colors',
    LOOK[look],
  );

/** One cell of the play grid: a real button, at least 44 px on the largest grid on a phone. */
export const Cell = forwardRef<
  HTMLButtonElement,
  {
    index: number;
    side: number;
    look: CellLook;
    label?: number;
    focused: boolean;
    showFocus: boolean;
    onTap: () => void;
  }
>(function Cell({ index, side, look, label, focused, showFocus, onTap }, ref) {
  const row = Math.floor(index / side) + 1;
  const col = (index % side) + 1;
  const words = lookWords(look);
  return (
    <button
      ref={ref}
      type="button"
      tabIndex={focused ? 0 : -1}
      data-testid={`grid-cell-${index}`}
      data-look={look}
      aria-label={`Row ${row}, column ${col}${words ? `, ${words}` : ''}`}
      onClick={onTap}
      className={cn(
        cellClass(look),
        'min-h-11 min-w-11 touch-manipulation rounded-md outline-none',
        showFocus && focused && 'outline-3 outline-offset-2 outline-fg outline-solid',
      )}
    >
      <CellFace look={look} label={label} />
    </button>
  );
});

/** A small grid for the review: what a round showed and how it went. */
export function MiniGrid({
  side,
  looks,
  labels,
}: {
  side: number;
  looks: CellLook[];
  labels?: (number | undefined)[];
}) {
  return (
    <div
      className="grid shrink-0 gap-[3px]"
      style={{
        // Cells of 30 px on every board: a 6×6 grid is 195 px wide.
        gridTemplateColumns: `repeat(${side}, 30px)`,
        gridTemplateRows: `repeat(${side}, 30px)`,
      }}
      aria-hidden
    >
      {looks.map((look, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: cells are positions
        <span key={i} className={cn(cellClass(look), 'rounded-[4px] border')}>
          <CellFace look={look} label={labels?.[i]} small />
        </span>
      ))}
    </div>
  );
}
