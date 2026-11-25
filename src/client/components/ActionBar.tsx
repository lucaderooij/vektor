import { useLayoutEffect, useRef, type ReactNode } from 'react';

/**
 * A screen's one primary action, always in reach: fixed over the bottom of the screen, directly above
 * the tab bar. Notices go above it. The page ends with as much extra space (app.css), so nothing
 * stays hidden behind it.
 */
export function ActionBar({ children }: { children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = bar.current;
    if (!element) return;
    const root = document.documentElement.style;
    const measure = () => {
      root.setProperty('--action-bar', `${String(element.offsetHeight)}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.removeProperty('--action-bar');
    };
  }, []);

  return (
    <div
      ref={bar}
      className="fixed inset-x-0 bottom-(--tab-bar) z-10 border-t border-line bg-ground md:left-56 md:pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex max-w-2xl flex-col gap-2 px-5 py-3">{children}</div>
    </div>
  );
}
