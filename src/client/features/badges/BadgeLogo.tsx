import { Award } from 'lucide-react';

interface Props {
  earned: boolean;
  /** Its width and height in px. */
  size?: 40 | 48;
  className?: string;
}

/**
 * The temporary logo of every badge and tier (the owner, 2026-11-25): their designs are item 14. Not
 * spoken: its row says what it is.
 */
export function BadgeLogo({ earned, size = 40, className = '' }: Props) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={`flex flex-none items-center justify-center rounded-full border ${
        earned ? 'border-violet/60 bg-violet-soft text-violet' : 'border-line bg-ground text-faint'
      } ${className}`}
    >
      <Award size={size / 2} strokeWidth={1.5} />
    </span>
  );
}
