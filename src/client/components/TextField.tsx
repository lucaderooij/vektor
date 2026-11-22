import { useId, type ComponentProps } from 'react';

export interface TextFieldProps extends Omit<ComponentProps<'input'>, 'id' | 'className'> {
  label: string;
  /** Shown under the field and announced; also marks the field invalid. */
  error?: string | undefined;
}

/** A labelled single-line field: 48 px tall, 16 px text (no iOS zoom), hairline border. */
export function TextField({ label, error, ...props }: TextFieldProps) {
  const id = useId();
  const errorId = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input
        id={id}
        type="text"
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={error === undefined ? undefined : errorId}
        className="h-12 w-full rounded-md border border-control bg-ground px-3 text-base text-ink placeholder:text-faint selection:bg-violet-soft selection:text-ink focus:border-violet focus:ring-1 focus:ring-violet focus:outline-none aria-invalid:border-danger"
        {...props}
      />
      {error !== undefined && (
        <p id={errorId} role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
