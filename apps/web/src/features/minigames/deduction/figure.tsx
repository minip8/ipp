'use client';
/**
 * The figures of hidden figure, drawn in SVG: the shape, in its colour and fill, one to four
 * times, inside its frame, with its mark in the corner. Attributes a round does not use are
 * drawn at their first value, except the mark, which is left out until a round has it (a dot
 * no one can change would only puzzle). Colours are the design tokens; every figure also differs
 * in shape, fill or pattern, so it reads without colour.
 */
import type { DeductionAttribute } from '@ipp/contracts';
import { type ReactNode, useId } from 'react';
import { cn } from '@/lib/utils';

const COLOUR_CLASS = ['text-accent', 'text-ok', 'text-warn', 'text-bad'] as const;

const SPOTS: readonly (readonly [number, number])[][] = [
  [[50, 52]],
  [
    [35, 52],
    [65, 52],
  ],
  [
    [50, 38],
    [36, 63],
    [64, 63],
  ],
  [
    [37, 39],
    [63, 39],
    [37, 65],
    [63, 65],
  ],
];
const RADIUS = [21, 13, 11.5, 11.5];
/** Larger shapes for a small drawing, filling more of it. */
const RADIUS_COMPACT = [27, 17, 15, 15];

function Shape({
  shape,
  x,
  y,
  r,
  fill,
  width = 2.5,
}: {
  shape: number;
  x: number;
  y: number;
  r: number;
  fill: string;
  width?: number;
}) {
  const common = {
    fill,
    stroke: 'currentColor',
    strokeWidth: width,
    strokeLinejoin: 'round' as const,
  };
  if (shape === 1) {
    const h = r * 0.86;
    return <rect x={x - h} y={y - h} width={2 * h} height={2 * h} rx={1.5} {...common} />;
  }
  if (shape === 2)
    return (
      <polygon
        points={`${x},${y - r} ${x + r * 0.97},${y + r * 0.72} ${x - r * 0.97},${y + r * 0.72}`}
        {...common}
      />
    );
  if (shape === 3)
    return (
      <polygon points={`${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`} {...common} />
    );
  return <circle cx={x} cy={y} r={r * 0.9} {...common} />;
}

/** The stripes and dots of the fills, under ids unique to one drawing. */
function Patterns({ id, scale = 1 }: { id: string; scale?: number }) {
  const w = 7 * scale;
  return (
    <defs>
      <pattern
        id={`${id}-stripes`}
        width={w}
        height={w}
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width={w * 0.45} height={w} fill="currentColor" />
      </pattern>
      <pattern id={`${id}-dots`} width={w} height={w} patternUnits="userSpaceOnUse">
        <circle cx={w / 2} cy={w / 2} r={w * 0.25} fill="currentColor" />
      </pattern>
    </defs>
  );
}

const fillOf = (fill: number, id: string) =>
  fill === 0
    ? 'currentColor'
    : fill === 1
      ? `url(#${id}-stripes)`
      : fill === 2
        ? `url(#${id}-dots)`
        : 'none';

function Frame({ frame, width = 2 }: { frame: number; width?: number }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: width };
  if (frame === 1) return <circle cx="50" cy="50" r="46" {...common} />;
  if (frame === 2) return <rect x="4" y="4" width="92" height="92" rx="3" {...common} />;
  if (frame === 3)
    return (
      <>
        <rect x="3" y="3" width="94" height="94" rx="3" {...common} />
        <rect x="9" y="9" width="82" height="82" rx="2" {...common} />
      </>
    );
  return null;
}

function MarkGlyph({ mark, x, y, s }: { mark: number; x: number; y: number; s: number }) {
  if (mark === 1)
    return (
      <rect x={x - s} y={y - s * 0.32} width={2 * s} height={s * 0.64} rx={1} fill="currentColor" />
    );
  if (mark === 2)
    return (
      <path
        d={`M${x - s} ${y - s}L${x + s} ${y + s}M${x + s} ${y - s}L${x - s} ${y + s}`}
        stroke="currentColor"
        strokeWidth={s * 0.45}
        strokeLinecap="round"
      />
    );
  if (mark === 3)
    return (
      <circle cx={x} cy={y} r={s * 0.8} fill="none" stroke="currentColor" strokeWidth={s * 0.38} />
    );
  return <circle cx={x} cy={y} r={s * 0.62} fill="currentColor" />;
}

/** A whole figure. `figure` has a value per attribute of its round. */
export function FigureSvg({
  figure,
  className,
  label,
  compact = false,
}: {
  figure: readonly number[];
  className?: string;
  /** Its name for a screen reader; none hides it (the text beside it says it). */
  label?: string;
  /**
   * Drawn small (a guess in a list): heavier lines, a coarser pattern and a larger corner mark,
   * so fill, count, frame and mark still read at 40 px.
   */
  compact?: boolean;
}) {
  const id = useId().replace(/:/g, '');
  const [shape = 0, colour = 0, fill = 0, count = 0, frame = 0] = figure;
  const mark = figure.length > 5 ? figure[5] : null;
  const r = (compact ? RADIUS_COMPACT : RADIUS)[count] ?? 12;
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <g className={COLOUR_CLASS[colour]}>
        <Patterns id={id} scale={compact ? 1.5 : 1} />
        {(SPOTS[count] ?? []).map(([x, y]) => (
          <Shape
            key={`${x}-${y}`}
            shape={shape}
            x={x}
            y={y}
            r={r}
            fill={fillOf(fill, id)}
            width={compact ? 4 : 2.5}
          />
        ))}
      </g>
      <g className="text-fg-muted">
        <Frame frame={frame} width={compact ? 3.5 : 2} />
      </g>
      {mark !== null && mark !== undefined && (
        <g className="text-fg">
          {compact ? (
            <>
              {/* A patch of the surface behind it, so it reads over a frame line. */}
              <circle cx={83} cy={17} r={14} className="fill-surface" />
              <MarkGlyph mark={mark} x={83} y={17} s={10} />
            </>
          ) : (
            <MarkGlyph mark={mark} x={83} y={17} s={6} />
          )}
        </g>
      )}
    </svg>
  );
}

/** The picture on an option button: the one attribute, on its own. */
export function ValueIcon({
  attribute,
  value,
  className,
}: {
  attribute: DeductionAttribute;
  value: number;
  className?: string;
}) {
  const id = useId().replace(/:/g, '');
  const box = cn('shrink-0', className);
  let body: ReactNode;
  switch (attribute) {
    case 'shape':
      body = (
        <g className="text-fg-muted">
          <Shape shape={value} x={50} y={52} r={40} fill="none" />
        </g>
      );
      break;
    case 'colour':
      body = (
        <g className={COLOUR_CLASS[value]}>
          <circle cx="50" cy="50" r="36" fill="currentColor" />
        </g>
      );
      break;
    case 'fill':
      body = (
        <g className="text-fg-muted">
          <Patterns id={id} scale={2.4} />
          <rect
            x="16"
            y="16"
            width="68"
            height="68"
            rx="3"
            fill={fillOf(value, id)}
            stroke="currentColor"
            strokeWidth="5"
          />
        </g>
      );
      break;
    case 'count':
      body = (
        <g className="text-fg-muted">
          {(SPOTS[value] ?? []).map(([x, y]) => (
            <circle
              key={`${x}-${y}`}
              cx={x}
              cy={y - 2}
              r={value === 0 ? 16 : 11}
              fill="currentColor"
            />
          ))}
        </g>
      );
      break;
    case 'frame':
      body = (
        <g className="text-fg-muted">
          <Frame frame={value} width={6} />
          {value === 0 && (
            <rect
              x="6"
              y="6"
              width="88"
              height="88"
              rx="4"
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              strokeDasharray="8 10"
              opacity="0.5"
            />
          )}
        </g>
      );
      break;
    case 'mark':
      body = (
        <g className="text-fg-muted">
          <MarkGlyph mark={value} x={50} y={50} s={24} />
        </g>
      );
      break;
  }
  return (
    <svg viewBox="0 0 100 100" className={box} aria-hidden>
      {body}
    </svg>
  );
}
