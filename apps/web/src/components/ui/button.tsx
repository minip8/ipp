import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type * as React from 'react';
import { cn } from '@/lib/utils';
import { Spinner } from './spinner';

const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-[background-color,border-color,color,box-shadow] duration-100 select-none disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-busy:[&>svg:not(:first-child)]:hidden [&_svg]:pointer-events-none [&_svg]:shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
  {
    variants: {
      variant: {
        primary:
          'bg-accent text-accent-fg hover:bg-accent-hover shadow-[inset_0_1px_0_oklch(1_0_0/0.12)]',
        secondary:
          'border border-border-strong bg-surface text-fg hover:bg-surface-3 shadow-[0_1px_0_oklch(0_0_0/0.03)]',
        ghost: 'text-fg-muted hover:bg-surface-3 hover:text-fg',
        danger: 'bg-bad text-white hover:opacity-90',
        'danger-ghost': 'text-bad-text hover:bg-bad-soft',
        ok: 'bg-ok text-white hover:opacity-90 dark:text-[oklch(0.17_0.03_152)]',
        link: 'text-accent-text underline-offset-4 hover:underline px-0 h-auto',
      },
      size: {
        xs: 'h-6 px-2 text-xs [&_svg]:size-3.5',
        sm: 'h-7 px-2.5 text-sm [&_svg]:size-3.5',
        md: 'h-8 px-3 text-sm [&_svg]:size-4',
        lg: 'h-10 px-4 text-base [&_svg]:size-4',
        icon: 'size-8 [&_svg]:size-4',
        'icon-sm': 'size-7 [&_svg]:size-4',
        'icon-xs': 'size-6 [&_svg]:size-3.5',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
);

type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** Its request is running: a spinner takes the place of the icon and clicks do nothing. */
    pending?: boolean;
  };

/**
 * `disabled` takes the focus away from a button that has it, and a keyboard user back to the top of
 * the page. So where pressing the button is what stops it from working for a while (a running
 * request, a rate limit), use `pending` or `aria-disabled`, which keep the focus and do nothing.
 */
export function Button({
  className,
  variant,
  size,
  asChild,
  type,
  pending = false,
  onClick,
  children,
  ...props
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className);
  if (asChild)
    return (
      <Slot.Root data-slot="button" className={classes} onClick={onClick} {...props}>
        {children}
      </Slot.Root>
    );
  const inert = pending || props['aria-disabled'] === true || props['aria-disabled'] === 'true';
  return (
    <button
      data-slot="button"
      type={type ?? 'button'}
      className={classes}
      {...props}
      aria-disabled={inert || undefined}
      aria-busy={pending || undefined}
      // Prevented, not only ignored: a submit button's form must not be sent by Enter either.
      onClick={inert ? (e) => e.preventDefault() : onClick}
    >
      {pending && <Spinner />}
      {children}
    </button>
  );
}
