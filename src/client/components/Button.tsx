import type { ComponentProps } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-quiet';

const variants: Record<Variant, string> = {
  // The one orange action on a screen.
  primary: 'bg-orange text-on-orange hover:brightness-110 active:brightness-95',
  secondary: 'border border-control text-ink hover:bg-raised active:bg-line',
  ghost: 'text-violet hover:bg-raised active:bg-line',
  danger: 'border border-danger/70 text-danger hover:bg-danger/10 active:bg-danger/15',
  // A rare destructive action next to a main one: same red, no border.
  'danger-quiet': 'text-danger hover:bg-danger/10 active:bg-danger/15',
};

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: Variant;
  /** Stretch to the full width of the container. */
  block?: boolean;
}

export function Button({
  variant = 'secondary',
  block = false,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-md px-5 text-[15px] font-semibold transition-[background-color,filter] duration-150 ease-out disabled:pointer-events-none disabled:opacity-40 ${variants[variant]} ${block ? 'w-full' : ''} ${className}`}
      {...props}
    />
  );
}
