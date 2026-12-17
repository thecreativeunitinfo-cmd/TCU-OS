import { formatMoneyFromPaise } from "@/lib/money/paise";
import { formatDateTimeInZone } from "@/lib/dates/ist";
import { DEFAULT_CURRENCY, DEFAULT_TIMEZONE } from "@/types/domain";

export function CurrencyDisplay({
  amountPaise,
  currency = DEFAULT_CURRENCY,
}: {
  amountPaise: number;
  currency?: string;
}) {
  return <span className="tabular-nums">{formatMoneyFromPaise(amountPaise, currency)}</span>;
}

export function DateTimeDisplay({
  value,
  timeZone = DEFAULT_TIMEZONE,
}: {
  value?: string;
  timeZone?: string;
}) {
  if (!value) return <span className="text-[var(--text-muted)]">—</span>;
  return <span className="tabular-nums">{formatDateTimeInZone(value, timeZone)}</span>;
}
