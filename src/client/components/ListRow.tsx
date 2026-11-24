import { Check, ChevronRight } from 'lucide-react';
import type { MouseEvent, ReactNode } from 'react';

export interface ListRowProps {
  /** Catalogue letter or code shown in a violet chip, e.g. "A". */
  code?: string;
  title: string;
  subtitle?: string;
  /** Trailing mark: a done tick (with its spoken label) or a chevron for rows that open. */
  trailing?: { kind: 'done'; label: string } | { kind: 'chevron' };
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  /** Extra content below the title, e.g. an expanded exercise. */
  children?: ReactNode;
}

export function CodeChip({ code }: { code: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-6 flex-none items-center justify-center rounded-sm bg-violet-soft text-xs font-semibold text-violet"
    >
      {code}
    </span>
  );
}

/** The catalogue's ringed item: done. Small and unspoken where the words are elsewhere. */
export function DoneTick({ label, small = false }: { label?: string; small?: boolean }) {
  return (
    <span
      className={`flex flex-none items-center justify-center rounded-full bg-orange text-on-orange ${small ? 'size-4 max-[359px]:size-3.5' : 'size-[22px]'}`}
    >
      <Check size={small ? 10 : 13} strokeWidth={2.5} aria-hidden="true" />
      {label !== undefined && <span className="sr-only">{label}</span>}
    </span>
  );
}

function Trailing({ trailing }: { trailing: NonNullable<ListRowProps['trailing']> }) {
  if (trailing.kind === 'chevron') {
    return <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="text-mute" />;
  }
  return <DoneTick label={trailing.label} />;
}

/** A hairline-separated row: optional code chip, title, subtitle and a trailing mark. */
export function ListRow({ code, title, subtitle, trailing, onClick, children }: ListRowProps) {
  const body = (
    <>
      {code !== undefined && <CodeChip code={code} />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-base font-medium text-ink">{title}</span>
        {subtitle !== undefined && (
          <span className="truncate text-[13px] text-mute">{subtitle}</span>
        )}
      </span>
      {trailing !== undefined && <Trailing trailing={trailing} />}
    </>
  );

  const rowClass = 'flex min-h-[58px] w-full items-center gap-3.5 px-5 text-left';

  return (
    <li className="border-t border-line">
      {onClick ? (
        <button type="button" onClick={onClick} className={`${rowClass} hover:bg-raised`}>
          {body}
        </button>
      ) : (
        <div className={rowClass}>{body}</div>
      )}
      {children}
    </li>
  );
}
