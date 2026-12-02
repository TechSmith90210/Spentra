/**
 * @file Budgets page — budget overview and recurring transactions.
 * Matches Stitch "Budgeting & Recurring (Spentra)" design.
 */

'use client';

import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Plus, AlertTriangle } from 'lucide-react';
import { getBudgetSummary, setBudget } from '@/lib/api/budgets';
import { getTransactions } from '@/lib/api/transactions';
import { getCategories } from '@/lib/api/categories';
import { useSettings } from '@/providers/SettingsProvider';
import { formatCurrency, formatMonth, getCurrentMonth, formatInputAmount } from '@/lib/utils';
import type { BudgetSummary, Transaction, Category, CreateBudgetRequest } from '@/lib/api/types';
import ProgressBar from '@/components/ProgressBar';
import Skeleton from '@/components/Skeleton';
import Link from 'next/link';
import { inPeriod, shiftMonth, transactionTotals } from '@/lib/period';
import Modal from '@/components/Modal';
import Input from '@/components/Input';
import Select from '@/components/Select';
import Button from '@/components/Button';

export default function BudgetsPage() {
  const { currency } = useSettings();
  const [month, setMonth] = useState(getCurrentMonth());
  const [budgets, setBudgets] = useState<BudgetSummary[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAddBudget, setShowAddBudget] = useState(false);
  const [editingBudget, setEditingBudget] = useState<BudgetSummary | null>(null);

  async function fetchData(signal?: AbortSignal) {
    setLoading(true);
    setError('');
    try {
      const [budgetData, txData, catData] = await Promise.all([
        getBudgetSummary(month),
        getTransactions(),
        getCategories(),
      ]);
      if (signal?.aborted) return;
      setBudgets(budgetData);
      setTransactions(txData);
      setCategories(catData);
    } catch (err: unknown) {
      if (!signal?.aborted) setError(err instanceof Error ? err.message : 'Failed to load data.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    const refresh = () => { void fetchData(controller.signal); };
    refresh();
    window.addEventListener('spentra-refresh-data', refresh);
    return () => { controller.abort(); window.removeEventListener('spentra-refresh-data', refresh); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  const monthlyExpenses = transactions.filter(tx => tx.type === 'EXPENSE' && inPeriod(tx.transactionDate, month));
  const covered = new Set(budgets.map(budget => budget.categoryId));
  const unbudgeted = covered.has(null) ? [] : monthlyExpenses.filter(tx => !covered.has(tx.category?.id ?? null));
  const spendingByCategory = unbudgeted.reduce((result, tx) => {
    const name = tx.category?.name || 'Uncategorized';
    result.set(name, (result.get(name) || 0) + tx.amount);
    return result;
  }, new Map<string, number>());
  const totalLimit = budgets.find(budget => !budget.categoryId)?.amountLimit ?? budgets.reduce((sum, budget) => sum + budget.amountLimit, 0);

  if (error && !loading) {
    return (
      <div className="py-16 text-center">
        <p className="text-error mb-4">{error}</p>
        <button onClick={() => void fetchData()} className="text-tertiary font-semibold hover:underline cursor-pointer">Retry</button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-6">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-on-surface-variant mb-2 font-medium">
            Financial Planning
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-on-surface">
            Budgets
          </h1>
        </div>

        {/* Month selector */}
        <div className="flex items-center gap-2">
          <button aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} className="p-2 rounded-lg hover:bg-surface-container-low transition-all cursor-pointer active:scale-95">
            <ChevronLeft className="w-5 h-5 text-on-surface-variant" />
          </button>
          <span className="px-4 py-2 bg-surface-container-low rounded-xl text-sm font-semibold text-on-surface min-w-[140px] text-center">
            {formatMonth(month)}
          </span>
          <button aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))} className="p-2 rounded-lg hover:bg-surface-container-low transition-all cursor-pointer active:scale-95">
            <ChevronRight className="w-5 h-5 text-on-surface-variant" />
          </button>
        </div>
        <Button icon={<Plus size={16} />} onClick={() => { setEditingBudget(null); setShowAddBudget(true); }}>Set budget</Button>
      </header>

      {/* Budget Cards Grid */}
      <section className="mb-12">
        <h2 className="text-xs uppercase tracking-widest text-on-surface-variant mb-6 font-medium">
          Spent against budget
        </h2>

        {!loading && <p className="mb-4 rounded-2xl bg-gradient-to-br from-emerald-800 to-teal-700 p-4 text-xl font-bold text-white">{formatCurrency(transactionTotals(monthlyExpenses).spending, currency)} of {formatCurrency(totalLimit, currency)}</p>}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-48 rounded-[1.5rem]" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...budgets].sort((a, b) => b.actualSpent / (b.amountLimit || 1) - a.actualSpent / (a.amountLimit || 1)).map((budget, i) => {
              const percentage = budget.amountLimit > 0
                ? Math.round((budget.actualSpent / budget.amountLimit) * 100)
                : 0;

              return (
                <div
                  key={budget.budgetId}
                  className={`bg-surface-container-lowest p-6 rounded-[1.5rem] shadow-sm transition-all duration-300 hover:-translate-y-1 hover:scale-[1.01] hover:shadow-md animate-slide-up stagger-${Math.min(i + 1, 6)} ${
                    budget.isExceeded ? 'ring-1 ring-error/20' : ''
                  }`}
                  style={{ animationFillMode: "both" }}
                >
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold text-on-surface">
                      <Link className="hover:underline" href={`/transactions?month=${month}&type=EXPENSE${budget.categoryId ? "&category=" + encodeURIComponent(budget.categoryId) : ""}`}>{budget.categoryName}</Link>
                    </h3>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setEditingBudget(budget);
                          setShowAddBudget(true);
                        }}
                        className="p-1 rounded-md hover:bg-surface-container transition-all cursor-pointer text-on-surface-variant hover:text-on-surface active:scale-95"
                        title="Edit Budget"
                      >
                        <span className="text-xs font-semibold">Edit limit</span>
                      </button>
                      {budget.isExceeded && (
                        <AlertTriangle className="w-4 h-4 text-error" />
                      )}
                    </div>
                  </div>

                  <ProgressBar
                    value={percentage}
                    variant={
                      percentage > 90 ? 'danger' : percentage > 70 ? 'warning' : 'default'
                    }
                  />

                  <div className="flex justify-between mt-4 text-xs">
                    <span className="text-on-surface-variant">
                      Spent: <span className="font-bold text-on-surface">{formatCurrency(budget.actualSpent, currency)}</span>
                    </span>
                    <span className="text-on-surface-variant">
                      Limit: <span className="font-bold text-on-surface">{formatCurrency(budget.amountLimit, currency)}</span>
                    </span>
                  </div>

                  <p className={`text-xs mt-2 font-medium ${budget.isExceeded ? 'text-error' : 'text-income'}`}>
                    {budget.isExceeded
                      ? `Over by ${formatCurrency(Math.abs(budget.remaining), currency)}`
                      : `${formatCurrency(budget.remaining, currency)} remaining`}
                  </p>
                </div>
              );
            })}

          </div>
        )}
      </section>

      {!loading && <section className="rounded-2xl bg-surface-container-lowest p-4">
        <h2 className="mb-2 font-bold">Unbudgeted spending</h2>
        {spendingByCategory.size ? <ul className="divide-y divide-outline-variant/20">
          {[...spendingByCategory].sort((a, b) => b[1] - a[1]).map(([name, total]) => <li key={name} className="flex justify-between gap-2 py-2 text-sm"><span>{name}</span><strong>{formatCurrency(total, currency)}</strong></li>)}
        </ul> : <p className="text-sm text-on-surface-variant">No unbudgeted spending this month.</p>}
      </section>}

      {/* Set Budget Modal */}
      <SetBudgetModal
        isOpen={showAddBudget}
        onClose={() => { setShowAddBudget(false); setEditingBudget(null); }}
        categories={categories}
        month={month}
        onSuccess={() => { setShowAddBudget(false); setEditingBudget(null); fetchData(); }}
        budget={editingBudget}
      />
    </div>
  );
}

/** Modal for adding/editing a budget */
function SetBudgetModal({
  isOpen,
  onClose,
  categories,
  month,
  onSuccess,
  budget,
}: {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  month: string;
  onSuccess: () => void;
  budget: BudgetSummary | null;
}) {
  const { currency } = useSettings();
  const [categoryId, setCategoryId] = useState('');
  const [amountLimit, setAmountLimit] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (budget) {
        setCategoryId(budget.categoryId || '');
        setAmountLimit(budget.amountLimit.toString());
      } else {
        setCategoryId('');
        setAmountLimit('');
      }
      setError('');
    }
  }, [isOpen, budget]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const payload: CreateBudgetRequest = {
        amountLimit: parseFloat(amountLimit),
        categoryId: categoryId || undefined,
        budgetMonth: month,
      };
      await setBudget(payload);
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to set budget.');
    } finally {
      setLoading(false);
    }
  }

  const categoryOptions = [
    { value: '', label: 'Global (All Categories)' },
    ...categories.map((c) => ({ value: c.id, label: c.name })),
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={budget ? "Edit Budget" : "Set Budget"} size="sm">
      {error && (
        <div className="mb-4 px-4 py-3 bg-error-container/20 text-on-error-container rounded-xl text-sm">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-5">
        <Select
          label="Category"
          options={categoryOptions}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        />
        <Input
          label="Budget Limit"
          type="text"
          inputMode="decimal"
          placeholder="500.00"
          value={formatInputAmount(amountLimit, currency)}
          onChange={(e) => {
            const raw = e.target.value.replace(/,/g, '');
            if (/^-?\d*\.?\d*$/.test(raw)) {
              setAmountLimit(raw);
            }
          }}
          required
          name="amountLimit"
        />
        <p className="text-xs text-on-surface-variant">
          Budget for: <span className="font-semibold text-on-surface">{formatMonth(month)}</span>
        </p>
        <Button type="submit" variant="primary" fullWidth loading={loading}>
          {budget ? "Update Budget" : "Set Budget"}
        </Button>
      </form>
    </Modal>
  );
}
