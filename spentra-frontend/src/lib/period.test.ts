import { describe, expect, it } from 'vitest';
import { inPeriod, localDate, shiftMonth, transactionTotals } from './period';
import type { Transaction } from './api/types';

describe('transaction periods', () => {
  it('uses the local calendar date and navigates across years', () => {
    expect(localDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
  });

  it('matches calendar days and inclusive ranges without timezone shifts', () => {
    expect(inPeriod('2026-12-31T23:00:00-08:00', '2026-12')).toBe(true);
    expect(inPeriod('2027-01-01', '2026-12')).toBe(false);
    expect(inPeriod('2027-01-01', '2026-12', '2026-12-31', '2027-01-01')).toBe(true);
    expect(inPeriod('2027-01-01', '2026-12', '2026-12-31')).toBe(false);
    expect(inPeriod('2026-06-20', 'all')).toBe(true);
  });

  it('uses income and spending from the filtered month', () => {
    const example: Transaction = { id: '1', title: 'Claude subscription', amount: 999, category: null, type: 'EXPENSE', transactionDate: '2026-12-01', isRecurring: false, recurrence: 'NONE', nextExecutionDate: null };
    const items: Transaction[] = [example, { ...example, id: '2', type: 'CREDIT', amount: 2000 }, { ...example, id: '3', transactionDate: '2026-11-25' }];
    expect(transactionTotals(items.filter(item => inPeriod(item.transactionDate, '2026-12')))).toEqual({ income: 2000, spending: 999 });
  });
});
