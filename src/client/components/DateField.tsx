import { useId } from 'react';

interface DateFieldProps {
  label: string;
  /** "YYYY-MM-DD"; empty while what is entered isn't a date. */
  value: string;
  onChange: (value: string) => void;
  /** "YYYY-MM-DD"; the defaults suit workout dates. */
  min?: string;
  max?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}

/** A labelled date, entered with the device's own picker: as tall as a text field. */
export function DateField({
  label,
  value,
  onChange,
  min = '2000-01-01',
  max = '2100-12-31',
  ...invalid
}: DateFieldProps) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input
        id={id}
        type="date"
        required
        min={min}
        max={max}
        value={value}
        onChange={(event) => {
          onChange(event.currentTarget.value);
        }}
        className="h-12 w-full min-w-0 appearance-none rounded-md border border-control bg-ground px-2 text-left text-base text-ink focus:border-violet focus:ring-1 focus:ring-violet focus:outline-none aria-invalid:border-danger [&::-webkit-date-and-time-value]:text-left"
        {...invalid}
      />
    </div>
  );
}
