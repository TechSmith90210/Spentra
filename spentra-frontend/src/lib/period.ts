import type { Transaction } from '@/lib/api/types';

export function localDate(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part, index) => String(part).padStart(index ? 2 : 4, '0')).join('-');
}

export function shiftMonth(month: string, offset: number) {
  const [year, value] = month.split('-').map(Number);
  return localDate(new Date(year, value - 1 + offset, 1)).slice(0, 7);
}

export function monthLabel(month: string) {
  return new Date(month + '-01T12:00:00').toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

export function inPeriod(date: string, month: string, start = '', end = '') {
  const day = date.slice(0, 10);
  if (start) return day >= start && day <= (end || start);
  return month === 'all' || day.startsWith(month);
}

export function transactionTotals(entries: Transaction[]) {
  return entries.reduce((totals, entry) => {
    if (entry.type === 'CREDIT') totals.income += entry.amount;
    else totals.spending += entry.amount;
    return totals;
  }, { income: 0, spending: 0 });
}
