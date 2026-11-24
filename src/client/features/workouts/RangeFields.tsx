import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { DateField } from '../../components/DateField.tsx';
import { rangeProblem, type DateRange } from './period.ts';

const PROBLEMS = { date: 'progress.dateProblem', order: 'progress.orderProblem' } as const;

interface RangeFieldsProps {
  range: DateRange;
  onChange: (to: DateRange) => void;
}

/** The days of a date range, under the choice of a period. */
export function RangeFields({ range, onChange }: RangeFieldsProps) {
  const { t } = useTranslation();
  const problemId = useId();
  const problem = rangeProblem(range);
  const invalid = problem === null ? {} : { 'aria-invalid': true, 'aria-describedby': problemId };
  return (
    <div className="-mt-4 px-5 pb-8">
      <div className="grid grid-cols-2 gap-3">
        <DateField
          label={t('progress.from')}
          value={range.from}
          onChange={(from) => {
            onChange({ ...range, from });
          }}
          {...invalid}
        />
        <DateField
          label={t('progress.to')}
          value={range.to}
          onChange={(to) => {
            onChange({ ...range, to });
          }}
          {...invalid}
        />
      </div>
      {problem !== null && (
        <p id={problemId} role="alert" className="pt-2 text-[13px] text-danger">
          {t(PROBLEMS[problem])}
        </p>
      )}
    </div>
  );
}
