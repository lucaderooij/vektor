import type { Figure } from '../../components/FigureRow.tsx';

export interface RecordFigureProps {
  /** Null: there is none, or it isn't known (yet). */
  figure: Figure | null;
}

/** A record's figure and, small after it, the rest. Not spoken: its row says it in words. */
export function RecordFigure({ figure }: RecordFigureProps) {
  return (
    <span aria-hidden="true" className="text-[13px] whitespace-nowrap text-mute">
      <span className="text-[21px] leading-none font-light tracking-[-0.03em] text-ink">
        {figure?.value ?? '–'}
      </span>
      {figure?.after !== undefined && ` ${figure.after}`}
    </span>
  );
}
