import type Decimal from 'decimal.js';
import { formatDate, formatMoney, type MoneyInput } from '@/lib/format';
import { computeChange } from '@/lib/utils/periodChange';
import { useLocale } from '@/stores/settingsStore';

interface PeriodChangeProps {
  current: MoneyInput;
  reference: Decimal;
  date: string;
  currency: string;
}

/** Discreet "↑ 2.4% vs Nov 18, 2026" line. Renders nothing when there is no meaningful percentage. */
export function PeriodChange({ current, reference, date, currency }: PeriodChangeProps) {
  const locale = useLocale();
  const change = computeChange(current, reference);
  if (!change) return null;

  const percent = change.ratio.times(100).toDecimalPlaces(1);
  const label = new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(percent.abs().div(100).toNumber());

  const amount = formatMoney(change.amount.abs(), {
    currency, locale, minimumFractionDigits: 0, maximumFractionDigits: 0,
  });
  const sign = change.amount.isZero() ? '' : change.amount.isPositive() ? '+' : '−';
  const referenceDate = formatDate(date, { locale });

  return (
    <p className="text-xs text-muted-foreground mt-1" title={`${sign}${amount} since ${referenceDate}`}>
      {percent.isZero() ? (
        <span className="font-medium">{label}</span>
      ) : percent.isPositive() ? (
        <span className="font-medium text-green-600 dark:text-green-400">
          <span className="sr-only">Up </span><span aria-hidden="true">↑ </span>{label}
        </span>
      ) : (
        <span className="font-medium text-red-600 dark:text-red-400">
          <span className="sr-only">Down </span><span aria-hidden="true">↓ </span>{label}
        </span>
      )}
      {' '}vs {referenceDate}
    </p>
  );
}
