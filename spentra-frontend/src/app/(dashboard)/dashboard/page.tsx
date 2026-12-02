/**
 * @file Dashboard page — Financial Summary matching Stitch "Summary Dashboard (Spentra)".
 *
 * Features asymmetric grid layout with hero balance card, income/expense
 * summary, spending trends chart, category breakdown, and financial health.
 */

'use client';

import { useState, useEffect, useMemo } from 'react';
import { Receipt, Sparkles, ChevronLeft, ChevronRight, PieChart } from 'lucide-react';
import { getTransactions } from '@/lib/api/transactions';
import { getBudgetSummary } from '@/lib/api/budgets';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Transaction, BudgetSummary } from '@/lib/api/types';
import { useSettings } from '@/providers/SettingsProvider';
import Skeleton from '@/components/Skeleton';
import Badge from '@/components/Badge';
import Modal from '@/components/Modal';
import Link from 'next/link';
import EntryIcon from '@/components/EntryIcon';
import { inPeriod, monthLabel, shiftMonth, transactionTotals } from '@/lib/period';

export interface MonthlySpendingItem {
  year: number;
  monthIndex: number;
  monthKey: string;
  label: string;
  fullLabel: string;
  spent: number;
}

export default function DashboardPage() {
  const { currency } = useSettings();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<BudgetSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Month navigation and Modal State
  const [focusedMonthIndex, setFocusedMonthIndex] = useState<number>(new Date().getMonth());
  const [focusedYear, setFocusedYear] = useState<number>(new Date().getFullYear());
  const month = `${focusedYear}-${String(focusedMonthIndex + 1).padStart(2, '0')}`;
  const [showMonthModal, setShowMonthModal] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    async function fetchData() {
      setLoading(true);
      setError('');
      try {
        const [txData, budgetData] = await Promise.all([
          getTransactions(),
          getBudgetSummary(month),
        ]);
        if (!active) return;
        setTransactions(txData);
        setBudgets(budgetData);
      } catch (err: unknown) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load data.');
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchData();

    const handleRefresh = () => {
      fetchData();
    };

    window.addEventListener('spentra-refresh-data', handleRefresh);
    return () => { active = false; window.removeEventListener('spentra-refresh-data', handleRefresh); };
  }, [month]);

  /** Computed financial summary */
  const summary = useMemo(() => {
    const selected = transactions.filter(item => inPeriod(item.transactionDate, month));
    const { income: totalIncome, spending: totalExpenses } = transactionTotals(selected);
    const balance = totalIncome - totalExpenses;

    // Category breakdown
    const categoryMap = new Map<string, number>();
    selected
      .filter((t) => t.type === 'EXPENSE')
      .forEach((t) => {
        const name = t.category?.name || 'Uncategorized';
        categoryMap.set(name, (categoryMap.get(name) || 0) + t.amount);
      });

    const categories = Array.from(categoryMap.entries())
      .map(([name, amount]) => ({ name, amount, percentage: totalExpenses > 0 ? Math.round((amount / totalExpenses) * 100) : 0 }))
      .sort((a, b) => b.amount - a.amount);

    const recentTransactions = [...selected]
      .sort((a, b) => new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime())
      .slice(0, 5);

    return { totalIncome, totalExpenses, balance, categories, recentTransactions };
  }, [transactions, month]);

  /** Computed monthly spending trends dynamically for all months with spending data */
  const { monthlySpendingList, activeYearLabel } = useMemo(() => {
    const spendingMap = new Map<string, number>();

    // 1. Group expense transactions by "YYYY-MM" key
    transactions.forEach((t) => {
      if (t.type === "CREDIT" || !t.transactionDate || typeof t.amount !== "number" || t.amount <= 0) return;
      const dateStr = t.transactionDate.split("T")[0].split(" ")[0];
      const parts = dateStr.split("-");
      if (parts.length >= 2) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10);
        if (!isNaN(y) && !isNaN(m) && m >= 1 && m <= 12) {
          const monthKey = `${y}-${String(m).padStart(2, "0")}`;
          spendingMap.set(monthKey, (spendingMap.get(monthKey) || 0) + t.amount);
        }
      }
    });

    // 2. Collect all month keys with transactions
    const monthKeysWithTx = Array.from(spendingMap.keys()).sort();

    let startYear: number;
    let startMonth: number; // 1-indexed
    let endYear: number;
    let endMonth: number;   // 1-indexed

    const now = new Date();
    const nowYear = now.getFullYear();
    const nowMonth = now.getMonth() + 1; // 1-indexed

    if (monthKeysWithTx.length === 0) {
      // Fall back to a default 6-month window ending in the current month
      const endDate = new Date(nowYear, nowMonth - 1, 1);
      const startDate = new Date(nowYear, nowMonth - 6, 1);
      startYear = startDate.getFullYear();
      startMonth = startDate.getMonth() + 1;
      endYear = endDate.getFullYear();
      endMonth = endDate.getMonth() + 1;
    } else {
      const firstParts = monthKeysWithTx[0].split("-").map(Number);
      const lastParts = monthKeysWithTx[monthKeysWithTx.length - 1].split("-").map(Number);

      startYear = firstParts[0];
      startMonth = firstParts[1];

      if (lastParts[0] > nowYear || (lastParts[0] === nowYear && lastParts[1] >= nowMonth)) {
        endYear = lastParts[0];
        endMonth = lastParts[1];
      } else {
        endYear = nowYear;
        endMonth = nowMonth;
      }
    }

    // 3. Generate contiguous sequence of month items from start to end
    const items: MonthlySpendingItem[] = [];
    const uniqueYears = new Set<number>();

    let curY = startYear;
    let curM = startMonth;

    while (curY < endYear || (curY === endYear && curM <= endMonth)) {
      const monthKey = `${curY}-${String(curM).padStart(2, "0")}`;
      const spent = spendingMap.get(monthKey) || 0;
      const dateObj = new Date(curY, curM - 1, 1);

      const shortMonth = dateObj.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
      const fullLabel = dateObj.toLocaleDateString("en-US", { month: "long", year: "numeric" });

      uniqueYears.add(curY);

      items.push({
        year: curY,
        monthIndex: curM - 1,
        monthKey,
        label: shortMonth,
        fullLabel,
        spent,
      });

      curM++;
      if (curM > 12) {
        curM = 1;
        curY++;
      }
    }

    // 4. Determine year label for chart header
    let label = "";
    if (uniqueYears.size === 1) {
      label = String(Array.from(uniqueYears)[0]);
    } else if (uniqueYears.size > 1) {
      const sortedYears = Array.from(uniqueYears).sort((a, b) => a - b);
      label = `${sortedYears[0]} – ${sortedYears[sortedYears.length - 1]}`;
    }

    return { monthlySpendingList: items, activeYearLabel: label };
  }, [transactions]);

  const maxMonthlyExpense = useMemo(
    () => Math.max(...monthlySpendingList.map((m) => m.spent), 1),
    [monthlySpendingList]
  );

  /** Data computed specifically for the selected month summary modal */
  const monthModalSummary = useMemo(() => {
    const monthTxs = transactions.filter((t) => {
      if (!t.transactionDate) return false;
      const parts = t.transactionDate.split('T')[0].split('-');
      if (parts.length < 2) return false;
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      return y === focusedYear && m === focusedMonthIndex;
    });

    const income = monthTxs
      .filter((t) => t.type === 'CREDIT')
      .reduce((s, t) => s + t.amount, 0);

    const expenses = monthTxs
      .filter((t) => t.type === 'EXPENSE')
      .reduce((s, t) => s + t.amount, 0);

    const net = income - expenses;

    const catMap = new Map<string, number>();
    monthTxs
      .filter((t) => t.type === 'EXPENSE')
      .forEach((t) => {
        const catName = t.category?.name || 'Uncategorized';
        catMap.set(catName, (catMap.get(catName) || 0) + t.amount);
      });

    const categories = Array.from(catMap.entries())
      .map(([name, amount]) => ({
        name,
        amount,
        percentage: expenses > 0 ? Math.round((amount / expenses) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const sortedTxs = [...monthTxs].sort(
      (a, b) => new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime()
    );

    const monthName = new Date(focusedYear, focusedMonthIndex, 1).toLocaleDateString('en-US', { month: 'long' });

    return {
      monthName,
      monthTxs: sortedTxs,
      income,
      expenses,
      net,
      categories,
    };
  }, [transactions, focusedYear, focusedMonthIndex]);

  /** Computed financial insights */
  function navigateMonth(offset: number) {
    const [year, value] = shiftMonth(month, offset).split('-').map(Number);
    setFocusedYear(year);
    setFocusedMonthIndex(value - 1);
  }

  if (loading) return <DashboardSkeleton />;

  if (error) {
    return (
      <div className="py-16 text-center">
        <p className="text-error mb-4">{error}</p>
        <button onClick={() => window.location.reload()} className="text-tertiary font-semibold hover:underline">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Overview</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button aria-label="Previous month" className="grid size-11 place-items-center rounded-xl bg-surface-container-low" onClick={() => navigateMonth(-1)}><ChevronLeft size={18} /></button>
          <span className="text-sm font-bold">{monthLabel(month)}</span>
          <button aria-label="Next month" className="grid size-11 place-items-center rounded-xl bg-surface-container-low" onClick={() => navigateMonth(1)}><ChevronRight size={18} /></button>
          <button className="min-h-11 rounded-xl bg-surface-container px-3 text-sm font-semibold" onClick={() => setShowMonthModal(true)}>Month breakdown</button>
        </div>
      </header>
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {([['Net', summary.balance], ['Income', summary.totalIncome], ['Spending', summary.totalExpenses]] as const).map(([label, amount], index) => <div key={label} className={`rounded-2xl p-4 ${index === 0 ? 'col-span-2 bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-700 text-white shadow-lg shadow-violet-900/10 sm:col-span-1' : 'bg-surface-container-lowest'}`}>
          <p className="text-sm font-semibold">{label}</p><p className="break-words text-xl font-bold tabular-nums">{formatCurrency(amount, currency)}</p>
        </div>)}
      </div>
      <section className="mb-5 rounded-2xl bg-surface-container-lowest p-4">
        <div className="mb-2 flex items-center justify-between gap-2"><h2 className="font-bold">Recent activity</h2><Link className="text-sm font-semibold text-tertiary" href={`/transactions?month=${month}`}>See all</Link></div>
        {summary.recentTransactions.length === 0 ? <p className="text-sm text-on-surface-variant">No transactions this month.</p> : <ul className="divide-y divide-outline-variant/25">
          {summary.recentTransactions.map(tx => <li key={tx.id} className="flex items-center gap-2 py-2">
            <EntryIcon title={tx.title} category={tx.category?.name} />
            <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{tx.title}</p><p className="text-xs text-on-surface-variant">{tx.category?.name || 'Uncategorized'} · {tx.transactionDate.slice(0, 10)}</p></div>
            <span className={`shrink-0 text-sm font-bold ${tx.type === 'CREDIT' ? 'text-income' : ''}`}>{tx.type === 'CREDIT' ? '+' : '−'}{formatCurrency(tx.amount, currency)}</span>
          </li>)}
        </ul>}
      </section>
      <section className="mb-5 rounded-2xl bg-surface-container-low p-4">
        <h2 className="mb-2 font-bold">Budget watch</h2>
        {budgets.length ? [...budgets].sort((a, b) => b.actualSpent / (b.amountLimit || 1) - a.actualSpent / (a.amountLimit || 1)).slice(0, 3).map(budget => <p className="flex justify-between gap-2 py-1 text-sm" key={budget.budgetId}><span>{budget.categoryName}</span><span className={budget.isExceeded ? 'text-error' : ''}>{formatCurrency(Math.abs(budget.remaining), currency)} {budget.isExceeded ? 'over' : 'left'}</span></p>) : <p className="text-sm text-on-surface-variant">No budgets for this month.</p>}
      </section>

      {/* Trends Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12">
        {/* Spending Trends Chart */}
        <div className="lg:col-span-2 bg-surface-container-lowest p-8 rounded-[1.5rem] shadow-sm flex flex-col animate-slide-up stagger-4 hover:-translate-y-0.5 transition-all duration-300 ease-out" style={{ animationFillMode: "both" }}>
          <div className="flex justify-between items-center mb-10">
            <div>
              <h4 className="text-xl font-bold tracking-tight text-on-surface">Spending Trends</h4>
              <p className="text-xs text-on-surface-variant mt-0.5">Click any month to view detailed breakdown {activeYearLabel ? `(${activeYearLabel})` : ""}</p>
            </div>
            <div className="flex gap-4">
              <span className="flex items-center gap-2 text-xs font-medium text-on-surface-variant">
                <span className="w-2 h-2 rounded-full bg-tertiary" /> Spending
              </span>
            </div>
          </div>
          {/* Real data bar chart */}
          <div className="flex-grow flex items-end gap-2 h-64 relative pt-8">
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="border-b border-surface-container h-0 w-full" />
              ))}
            </div>
            {monthlySpendingList.map((item) => {
              const spent = item.spent;
              const heightPercent = maxMonthlyExpense > 0 && spent > 0
                ? Math.max(8, Math.round((spent / maxMonthlyExpense) * 100))
                : 0;
              const isCurrentMonth = item.monthIndex === new Date().getMonth() && item.year === new Date().getFullYear();

              return (
                <div
                  key={item.monthKey}
                  onClick={() => {
                    setFocusedMonthIndex(item.monthIndex);
                    setFocusedYear(item.year);
                    setShowMonthModal(true);
                  }}
                  className="flex-1 flex flex-col items-center justify-end h-full relative group cursor-pointer hover:scale-[1.03] active:scale-95 transition-all"
                >
                  {/* Hover Tooltip */}
                  <div className="absolute -top-10 opacity-0 group-hover:opacity-100 transition-all duration-200 bg-surface-container-highest text-on-surface text-[11px] font-bold px-2.5 py-1 rounded-lg shadow-md pointer-events-none z-20 whitespace-nowrap border border-outline-variant/10">
                    {item.label}: {formatCurrency(spent, currency)} · Click for summary
                  </div>

                  {/* Bar */}
                  <div
                    className={`w-full rounded-t-lg transition-all duration-300 ${
                      spent > 0
                        ? isCurrentMonth
                          ? "bg-tertiary shadow-sm ring-2 ring-tertiary/30"
                          : "bg-tertiary/80 hover:bg-tertiary"
                        : "bg-surface-container-low hover:bg-surface-container-high"
                    }`}
                    style={{ height: `${heightPercent}%`, minHeight: spent > 0 ? "12px" : "4px" }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between mt-6 px-1">
            {monthlySpendingList.map((item) => {
              const isCurrentMonth = item.monthIndex === new Date().getMonth() && item.year === new Date().getFullYear();
              const hasData = item.spent > 0;
              return (
                <span
                  key={item.monthKey}
                  className={`text-[10px] ${
                    isCurrentMonth
                      ? "text-tertiary font-extrabold"
                      : hasData
                      ? "text-on-surface font-semibold"
                      : "text-on-surface-variant/70"
                  }`}
                >
                  {item.label}
                </span>
              );
            })}
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="bg-surface-container p-8 rounded-[1.5rem] flex flex-col animate-slide-up stagger-5 hover:-translate-y-0.5 transition-all duration-300 ease-out" style={{ animationFillMode: "both" }}>
          <h4 className="text-xl font-bold tracking-tight text-on-surface mb-8">Top categories</h4>
          {summary.categories.length === 0 ? (
            <p className="text-sm text-on-surface-variant py-8 text-center">No expense data yet.</p>
          ) : (
            <div className="space-y-6 flex-grow">
              {summary.categories.slice(0, 5).map((cat) => (
                <div key={cat.name}>
                  <div className="flex justify-between mb-2 items-center">
                    <span className="text-sm font-semibold text-on-surface">{cat.name}</span>
                    <span className="text-sm font-bold text-on-surface">{formatCurrency(cat.amount, currency)}</span>
                  </div>
                  <div className="w-full h-1.5 bg-surface-container-lowest rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(cat.percentage, 100)}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-on-surface-variant mt-1.5 uppercase tracking-widest">
                    {cat.percentage}% of spending
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Month Insights Summary Modal */}
      <Modal
        isOpen={showMonthModal}
        onClose={() => setShowMonthModal(false)}
        title={`${monthModalSummary.monthName} ${focusedYear} breakdown`}
        size="lg"
      >
        <div className="space-y-4 sm:space-y-6">
          <Link className="text-sm font-semibold text-tertiary" href={`/transactions?month=${month}`} onClick={() => setShowMonthModal(false)}>View transactions for this month</Link>
          {/* Key Stats Cards - Responsive 3 grid */}
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            <div className="p-2.5 sm:p-4 bg-surface-container-low rounded-xl sm:rounded-2xl border border-outline-variant/10 min-w-0">
              <p className="text-[10px] sm:text-xs uppercase tracking-wider text-on-surface-variant font-semibold truncate">Income</p>
              <p className="text-xs sm:text-2xl font-extrabold text-income mt-0.5 sm:mt-1 truncate">
                +{formatCurrency(monthModalSummary.income, currency)}
              </p>
            </div>
            <div className="p-2.5 sm:p-4 bg-surface-container-low rounded-xl sm:rounded-2xl border border-outline-variant/10 min-w-0">
              <p className="text-[10px] sm:text-xs uppercase tracking-wider text-on-surface-variant font-semibold truncate">Expenses</p>
              <p className="text-xs sm:text-2xl font-extrabold text-error mt-0.5 sm:mt-1 truncate">
                -{formatCurrency(monthModalSummary.expenses, currency)}
              </p>
            </div>
            <div className="p-2.5 sm:p-4 bg-surface-container-low rounded-xl sm:rounded-2xl border border-outline-variant/10 min-w-0">
              <p className="text-[10px] sm:text-xs uppercase tracking-wider text-on-surface-variant font-semibold truncate">Net</p>
              <p className={`text-xs sm:text-2xl font-extrabold mt-0.5 sm:mt-1 truncate ${monthModalSummary.net >= 0 ? 'text-income' : 'text-error'}`}>
                {formatCurrency(monthModalSummary.net, currency)}
              </p>
            </div>
          </div>

          {/* Dynamic Insight Banner */}
          <div className="p-3 sm:p-4 bg-tertiary/10 border border-tertiary/20 rounded-xl sm:rounded-2xl flex items-start gap-2.5 sm:gap-3">
            <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-tertiary shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-on-surface leading-relaxed">
              {monthModalSummary.monthTxs.length === 0 ? (
                <p>No transaction data logged for {monthModalSummary.monthName} {focusedYear}.</p>
              ) : (
                <p>
                  In <span className="font-bold">{monthModalSummary.monthName} {focusedYear}</span>, you logged{' '}
                  <span className="font-bold">{monthModalSummary.monthTxs.length} transaction(s)</span> total carrying{' '}
                  <span className="font-bold">{formatCurrency(monthModalSummary.expenses, currency)}</span> in expenses.
                  {monthModalSummary.categories.length > 0 && (
                    <span> Top category: <span className="font-bold">&quot;{monthModalSummary.categories[0].name}&quot;</span> ({formatCurrency(monthModalSummary.categories[0].amount, currency)}).</span>
                  )}
                </p>
              )}
            </div>
          </div>

          {/* Category Breakdown for Month */}
          {monthModalSummary.categories.length > 0 && (
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-on-surface mb-2 sm:mb-3 flex items-center gap-2">
                <PieChart className="w-4 h-4 text-tertiary shrink-0" />
                Category Breakdown ({monthModalSummary.monthName})
              </h4>
              <div className="space-y-2.5 sm:space-y-3 bg-surface-container-low p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-outline-variant/10">
                {monthModalSummary.categories.map((cat) => (
                  <div key={cat.name}>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="text-on-surface truncate pr-2">{cat.name}</span>
                      <span className="text-on-surface shrink-0">{formatCurrency(cat.amount, currency)} ({cat.percentage}%)</span>
                    </div>
                    <div className="w-full h-1.5 sm:h-2 bg-surface-container-highest rounded-full overflow-hidden">
                      <div
                        className="h-full bg-tertiary rounded-full transition-all duration-300"
                        style={{ width: `${Math.min(cat.percentage, 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Transactions List for Month */}
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-on-surface mb-2 sm:mb-3 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-tertiary shrink-0" />
              Transactions in {monthModalSummary.monthName} {focusedYear} ({monthModalSummary.monthTxs.length})
            </h4>
            {monthModalSummary.monthTxs.length === 0 ? (
              <p className="text-xs text-on-surface-variant py-4 text-center">No transactions recorded for this month.</p>
            ) : (
              <div className="space-y-2 max-h-48 sm:max-h-60 overflow-y-auto pr-1">
                {monthModalSummary.monthTxs.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between p-2.5 sm:p-3 bg-surface-container-low rounded-xl border border-outline-variant/5 text-xs">
                    <div className="flex-1 min-w-0 pr-2">
                      <p className="font-semibold text-on-surface truncate">{tx.title}</p>
                      <p className="text-[10px] text-on-surface-variant truncate">
                        {tx.category?.name || 'Uncategorized'} · {formatDate(tx.transactionDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                      <span className={`font-bold text-xs sm:text-sm ${tx.type === 'CREDIT' ? 'text-income' : 'text-error'}`}>
                        {tx.type === 'CREDIT' ? '+' : '-'}{formatCurrency(tx.amount, currency)}
                      </span>
                      <Badge variant={tx.type === 'CREDIT' ? 'income' : 'expense'} size="sm">
                        {tx.type === 'CREDIT' ? 'Income' : 'Expense'}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}

/** Skeleton loading state for the dashboard */
function DashboardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="mb-12">
        <Skeleton className="h-4 w-32 mb-3" />
        <Skeleton className="h-12 w-80" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mb-12">
        <div className="md:col-span-5"><Skeleton className="h-48 rounded-[1.5rem]" /></div>
        <div className="md:col-span-3"><Skeleton className="h-48 rounded-[1.5rem]" /></div>
        <div className="md:col-span-4"><Skeleton className="h-48 rounded-[1.5rem]" /></div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2"><Skeleton className="h-96 rounded-[1.5rem]" /></div>
        <Skeleton className="h-96 rounded-[1.5rem]" />
      </div>
    </div>
  );
}
