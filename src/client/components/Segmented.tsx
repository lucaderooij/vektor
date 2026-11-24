import type { ReactNode } from 'react';

export interface SegmentedProps<T extends string> {
  /** The question this choice answers, shown as the section's label. */
  legend: string;
  /** Radio group name; unique on the screen. */
  name: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  /** With more options than fit beside each other: at most three in a row. */
  wrap?: boolean;
  /** Optional note under the choice (Mist, 13 px). */
  children?: ReactNode;
}

/**
 * A hairline-topped section with one choice of a few options, side by side. Native radios, so
 * arrow keys, screen readers and forms work as expected; the chosen option looks like the
 * active rail item (violet hairline border on Violet Dusk).
 */
export function Segmented<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
  wrap = false,
  children,
}: SegmentedProps<T>) {
  return (
    <fieldset className="border-t border-line px-5 pt-4 pb-8">
      {/* float + full width keeps the legend inside the padding like any other label. */}
      <legend className="label float-left w-full pb-3">{legend}</legend>
      <div
        className={`clear-both flex gap-1 rounded-md border border-line p-1 ${wrap ? 'flex-wrap' : ''}`}
      >
        {options.map((option) => (
          <label
            key={option.value}
            className={`flex min-h-11 cursor-pointer items-center justify-center rounded-sm border border-transparent px-3 text-center text-[15px] font-medium text-mute hover:text-ink has-checked:border-violet/60 has-checked:bg-violet-soft has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-violet ${wrap ? 'grow basis-[30%]' : 'flex-1'}`}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => {
                onChange(option.value);
              }}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
      {children}
    </fieldset>
  );
}
