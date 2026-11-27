import { ChevronRight } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Exercise } from '../../../shared/exercises.ts';
import { loadOf } from '../../../shared/load.ts';
import { ActionBar } from '../../components/ActionBar.tsx';
import { BackLink } from '../../components/BackLink.tsx';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { ScreenHeader } from '../../shell/AppShell.tsx';
import { useExercises } from '../exercises/api.ts';
import { loadSummary } from './format.ts';
import { ShareDialog } from './ShareDialog.tsx';

const ROW = 'flex min-h-[58px] w-full items-center gap-3.5 px-5 text-left hover:bg-raised';

/**
 * The exercises set to Bodyweight, each with the user's share and where it came from, and adding one
 * from the bar at the bottom (Future 11b-1). The same share dialog as in the exercise itself.
 */
export function BodyweightExercisesScreen() {
  const { t } = useTranslation();
  const { data, isError } = useExercises();
  const [choosing, setChoosing] = useState(false);
  const [open, setOpen] = useState<{ id: string; adding: boolean } | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  const all = data ?? [];
  const mine = all.filter((e) => loadOf(e).kind === 'bodyweight');
  const others = all.filter((e) => loadOf(e).kind === 'weights');
  const opened = open && all.find((e) => e.id === open.id);

  const openShare = (exercise: Exercise, adding: boolean, from: HTMLElement | null) => {
    opener.current = from;
    setOpen({ id: exercise.id, adding });
  };

  return (
    <>
      <BackLink to="/settings" label={t('body.back')} />
      <ScreenHeader title={t('load.section')} />
      {isError ? (
        <p className="border-t border-line px-5 py-6 text-[15px] text-mute">
          {t('exercises.loadFailed')}
        </p>
      ) : data !== undefined && mine.length === 0 ? (
        <div className="border-t border-line px-5 pt-4 pb-12">
          <p className="text-base font-medium text-ink">{t('load.emptyTitle')}</p>
          <p className="pt-1 text-[15px] text-mute">{t('load.emptyBody')}</p>
        </div>
      ) : (
        <ul>
          {mine.map((exercise) => (
            <li key={exercise.id} className="border-t border-line">
              <button
                type="button"
                onClick={(event) => {
                  openShare(exercise, false, event.currentTarget);
                }}
                className={ROW}
              >
                <span className="flex min-w-0 flex-1 flex-col py-2">
                  <span className="truncate text-base font-medium text-ink">{exercise.name}</span>
                  <span className="truncate text-[13px] text-mute">
                    {loadSummary(loadOf(exercise), t)}
                  </span>
                </span>
                <ChevronRight
                  size={18}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="flex-none text-mute"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
      <ActionBar>
        <Button
          ref={addButton}
          variant="primary"
          block
          onClick={() => {
            setChoosing(true);
          }}
        >
          {t('load.add')}
        </Button>
      </ActionBar>
      <Dialog
        open={choosing}
        onClose={() => {
          setChoosing(false);
        }}
        title={t('load.choose')}
        {...(others.length === 0
          ? { description: t(all.length === 0 ? 'load.chooseEmpty' : 'load.chooseNone') }
          : {})}
        returnFocusRef={addButton}
        actions={
          <Button
            onClick={() => {
              setChoosing(false);
            }}
          >
            {t('common.cancel')}
          </Button>
        }
      >
        {others.length > 0 && (
          <ul className="-mx-5 max-h-[50vh] overflow-y-auto pt-2">
            {others.map((exercise) => (
              <li key={exercise.id} className="border-t border-line">
                <button
                  type="button"
                  onClick={() => {
                    setChoosing(false);
                    openShare(exercise, true, addButton.current);
                  }}
                  className="flex min-h-12 w-full items-center px-5 text-left text-base text-ink hover:bg-ground"
                >
                  {exercise.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Dialog>
      {opened && (
        <ShareDialog
          key={opened.id}
          exercise={opened}
          startBodyweight={open.adding}
          returnFocusRef={opener}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
    </>
  );
}
