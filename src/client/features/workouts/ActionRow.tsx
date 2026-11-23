import type { LucideIcon } from 'lucide-react';

/** A list's closing action on the letter column, e.g. "Add exercise". */
export function ActionRow({
  icon: Icon,
  label,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  onClick: (opener: HTMLElement) => void;
}) {
  return (
    <li className="border-t border-line">
      <button
        type="button"
        onClick={(event) => {
          onClick(event.currentTarget);
        }}
        className="flex min-h-[58px] w-full items-center gap-3.5 px-5 text-left font-medium text-violet hover:bg-raised"
      >
        <span
          aria-hidden="true"
          className="flex size-6 flex-none items-center justify-center rounded-sm bg-violet-soft"
        >
          <Icon size={14} strokeWidth={2} />
        </span>
        {label}
      </button>
    </li>
  );
}
