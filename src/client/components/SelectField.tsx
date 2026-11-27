import { ChevronDown } from 'lucide-react';
import { useId, type ReactNode } from 'react';

interface SelectFieldProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  /** What explains the choice: an InfoButton, after the label. */
  info?: ReactNode;
}

/** A labelled choice from a list, made with the device's own picker: as tall as a text field. */
export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  info,
}: SelectFieldProps<T>) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center">
        <label htmlFor={id} className="label">
          {label}
        </label>
        {info}
      </div>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(event) => {
            onChange(event.currentTarget.value as T);
          }}
          className="h-12 w-full appearance-none truncate rounded-md border border-control bg-ground pr-9 pl-3 text-base text-ink focus:border-violet focus:ring-1 focus:ring-violet focus:outline-none"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
          className="pointer-events-none absolute top-[15px] right-3 text-mute"
        />
      </div>
    </div>
  );
}
