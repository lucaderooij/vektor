import { Link } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';
import type { MouseEventHandler } from 'react';

interface BackLinkProps {
  to: '/' | '/history' | '/progress' | '/routines' | '/settings';
  label: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}

/** Above a screen that isn't a tab: an installed iPhone app has no browser back button. */
export function BackLink({ to, label, onClick }: BackLinkProps) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="-mb-3 ml-2 inline-flex min-h-11 items-center gap-1 px-3 pt-3 text-sm font-medium text-violet"
    >
      <ChevronLeft size={18} strokeWidth={1.75} aria-hidden="true" />
      {label}
    </Link>
  );
}
