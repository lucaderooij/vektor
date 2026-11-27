import { useLocation, useNavigate, useRouter } from '@tanstack/react-router';
import { useEffect, useRef, type MouseEvent } from 'react';

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** The screen a workout was opened on. */
    openedFrom?: 'home' | 'history';
    /** Home was come to by ending the workout in progress. */
    endedWorkout?: true;
    /** …by finishing it (not discarding it): a reminder can ask then (Future 11a-2). */
    finishedWorkout?: true;
    /** The workout screen was opened by starting a workout, not by resuming one. */
    startedWorkout?: true;
  }
}

/** Where a completed workout was opened, and going back there as it was left. */
export function useOrigin() {
  const router = useRouter();
  const navigate = useNavigate();
  const from = useLocation({ select: (location) => location.state.openedFrom });
  const leaving = useRef(false);
  const to = from === 'home' ? ('/' as const) : ('/history' as const);

  function goBack() {
    // A second tap must not go back further.
    if (leaving.current) return;
    leaving.current = true;
    // Opened by its address, there is nothing of the app to go back to.
    if (from === undefined) void navigate({ to });
    else router.history.back();
  }

  return {
    to,
    labelKey: from === 'home' ? ('nav.home' as const) : ('history.title' as const),
    goBack,
    onClick: (event: MouseEvent) => {
      // Not a click that opens the link somewhere else.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      goBack();
    },
  };
}

const GUARD_MS = 500;

/**
 * Ending the workout leads to Home, where Start can come to lie under the finger: for a moment the
 * screen lets taps go, so a double tap doesn't start the next workout.
 */
export function useEndedGuard() {
  const ended = useLocation({ select: (location) => location.state.endedWorkout === true });
  useEffect(() => {
    const main = document.querySelector('main');
    if (!ended || !main) return;
    const stop = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    const end = () => {
      main.removeEventListener('click', stop, true);
    };
    main.addEventListener('click', stop, true);
    const timer = setTimeout(end, GUARD_MS);
    return () => {
      clearTimeout(timer);
      end();
    };
  }, [ended]);
}
