import { Minus, Plus } from 'lucide-react';
import { useId, useState } from 'react';
import { formatNumber, parseTypedNumber, stepValue, type StepOptions } from './stepper-math.ts';

export interface NumberStepperProps {
  /** Full accessible name of the field, e.g. "Weight (kg)". */
  label: string;
  /** Short visible label, e.g. "kg"; must be part of `label`. */
  shortLabel: string;
  increaseLabel: string;
  decreaseLabel: string;
  value: number | null;
  onChange: (value: number | null) => void;
  options: StepOptions;
  /** "decimal" for kg and RIR, "numeric" for reps. */
  inputMode: 'decimal' | 'numeric';
  /**
   * The value may be empty (e.g. RIR not recorded): shown as "–", reached by stepping below the
   * minimum or clearing the field; + from empty starts at `startAt`.
   */
  nullable?: { startAt: number };
  disabled?: boolean;
}

/** A big tappable number with − and + below it; the number can also be typed. */
export function NumberStepper({
  label,
  shortLabel,
  increaseLabel,
  decreaseLabel,
  value,
  onChange,
  options,
  inputMode,
  nullable,
  disabled = false,
}: NumberStepperProps) {
  const id = useId();
  const shown = value === null ? '' : formatNumber(value, options);
  // While typing, the field holds a draft; it settles to a valid value on blur.
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    if (draft === null) return;
    setDraft(null);
    if (nullable && draft.trim() === '') {
      if (value !== null) onChange(null);
      return;
    }
    const parsed = parseTypedNumber(draft, options);
    if (parsed !== null && parsed !== value) onChange(parsed);
  }

  function decrease() {
    setDraft(null);
    if (value === null) return;
    if (nullable && value <= options.min) onChange(null);
    else onChange(stepValue(value, -1, options));
  }

  function increase() {
    setDraft(null);
    onChange(value === null ? (nullable?.startAt ?? options.min) : stepValue(value, 1, options));
  }

  const canDecrease = value !== null && (nullable !== undefined || value > options.min);
  const canIncrease = value === null || value < options.max;

  return (
    <div className="flex flex-col overflow-hidden rounded-md border border-line bg-ground has-[input:focus]:border-violet has-[input:focus]:ring-1 has-[input:focus]:ring-violet">
      <label htmlFor={id} className="label pt-2 text-center" aria-hidden="true">
        {shortLabel}
      </label>
      <input
        id={id}
        aria-label={label}
        type="text"
        inputMode={inputMode}
        autoComplete="off"
        enterKeyHint="done"
        placeholder={nullable ? '–' : undefined}
        disabled={disabled}
        value={draft ?? shown}
        onFocus={(event) => {
          event.currentTarget.select();
        }}
        onChange={(event) => {
          setDraft(event.currentTarget.value);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
        className="w-full bg-transparent px-1 pb-1 text-center text-[36px] leading-[1.15] font-light tracking-[-0.04em] text-ink placeholder:text-mute selection:bg-violet-soft selection:text-ink focus:outline-none disabled:opacity-40"
      />
      <div className="flex border-t border-line">
        <button
          type="button"
          aria-label={decreaseLabel}
          onClick={decrease}
          disabled={disabled || !canDecrease}
          className="flex min-h-11 flex-1 items-center justify-center text-violet hover:bg-raised active:bg-line disabled:text-faint/50"
        >
          <Minus size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={increaseLabel}
          onClick={increase}
          disabled={disabled || !canIncrease}
          className="flex min-h-11 flex-1 items-center justify-center border-l border-line text-violet hover:bg-raised active:bg-line disabled:text-faint/50"
        >
          <Plus size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
