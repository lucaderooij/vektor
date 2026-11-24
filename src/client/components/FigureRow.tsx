import type { ReactNode } from 'react';

/** A figure and, small after it, its unit or what it is measured against ("12 h", "1 / 3"). */
export interface Figure {
  value: string;
  after?: string;
}

interface FigureRowProps {
  title: string;
  /** Null: not known (yet). */
  figures: Figure[] | null;
  /** The same in words. */
  spoken: string;
  /** What explains it: an InfoButton. */
  info?: ReactNode;
  /** Under it, such as a bar. */
  children?: ReactNode;
}

/** A list row with a name on the left and its figure on the right. */
export function FigureRow({ title, figures, spoken, info, children }: FigureRowProps) {
  return (
    <li className="border-t border-line px-5 py-3.5">
      <span className="flex items-baseline justify-between gap-3.5">
        <span className="flex items-center text-base font-medium text-ink">
          <span>{title}</span>
          <span className="sr-only">: {spoken}</span>
          {info}
        </span>
        <span aria-hidden="true" className="text-right text-[13px] text-mute">
          {(figures ?? [{ value: '–' }]).map(({ value, after }: Figure, n) => (
            <span key={n}>
              {n > 0 && ' '}
              <span className="text-[21px] leading-none font-light tracking-[-0.03em] text-ink">
                {value}
              </span>
              {after !== undefined && ` ${after}`}
            </span>
          ))}
        </span>
      </span>
      {children}
    </li>
  );
}
