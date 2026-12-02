'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { getTransactions } from '@/lib/api/transactions';
import { getCategories } from '@/lib/api/categories';
import { useSettings } from '@/providers/SettingsProvider';
import { formatCurrency } from '@/lib/utils';
import { inPeriod, localDate, monthLabel, shiftMonth, transactionTotals } from '@/lib/period';
import type { Transaction, Category } from '@/lib/api/types';
import TransactionTabs from '@/features/categories/TransactionTabs';
import AddTransactionModal from '@/features/transactions/AddTransactionModal';
import EntryIcon from '@/components/EntryIcon';
import Modal from '@/components/Modal';

const field = 'min-h-11 min-w-0 rounded-xl border border-outline-variant/40 bg-surface-container-lowest px-3 text-sm';

export default function TransactionsPage() {
  return <Suspense fallback={<p role="status">Loading activity…</p>}><Activity /></Suspense>;
}

function Activity() {
  const params = useSearchParams();
  const { currency } = useSettings();
  const [entries, setEntries] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [calendar, setCalendar] = useState(false);
  const [mode, setMode] = useState('month');
  const [editing, setEditing] = useState<Transaction | null>(null);
  const today = localDate();
  const requestedMonth = params.get('month') || '';
  const month = /^(?:\d{4}-(?:0[1-9]|1[0-2])|all)$/.test(requestedMonth) ? requestedMonth : today.slice(0, 7);
  const start = params.get('start') || '';
  const end = params.get('end') || '';
  const type = params.get('type') || '';
  const category = params.get('category') || '';
  const query = params.get('q') || '';
  const activeMonth = month === 'all' ? today.slice(0, 7) : month;
  const [selectedMonth, setSelectedMonth] = useState(activeMonth);
  const [from, setFrom] = useState(start || today);
  const [to, setTo] = useState(end || start || today);

  function change(values: Record<string, string>, replace = false) {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const url = '/transactions' + (next.size ? '?' + next : '');
    if (replace) window.history.replaceState(null, '', url);
    else window.history.pushState(null, '', url);
  }

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const [data, list] = await Promise.all([getTransactions(), getCategories()]);
      setEntries(data);
      setCategories(list);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load activity.'); }
    finally { setLoading(false); }
  }

  useEffect(() => {
    void refresh();
    window.addEventListener('spentra-refresh-data', refresh);
    return () => window.removeEventListener('spentra-refresh-data', refresh);
  }, []);

  const filtered = entries.filter(entry => inPeriod(entry.transactionDate, month, start, end)
    && (!type || entry.type === type)
    && (!category || entry.category?.id === category)
    && [entry.title, entry.category?.name].some(value => value?.toLowerCase().includes(query.trim().toLowerCase())))
    .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate));
  const { income, spending } = transactionTotals(filtered);
  const byDate = new Map<string, Transaction[]>();
  for (const entry of filtered) {
    const day = entry.transactionDate.slice(0, 10);
    const group = byDate.get(day);
    if (group) group.push(entry);
    else byDate.set(day, [entry]);
  }
  const display = (value: number) => formatCurrency(value, currency);

  return <div className="space-y-4">
    <h1 className="text-3xl font-bold">Transactions</h1>
    <TransactionTabs />
    <div className="flex flex-wrap items-center gap-2">
      <button className={field} aria-label="Previous month" onClick={() => change({ month: shiftMonth(activeMonth, -1), start: '', end: '' })}>‹</button>
      <span className="text-sm font-bold">{start ? (end && end !== start ? start + ' – ' + end : start) : month === 'all' ? 'All time' : monthLabel(month)}</span>
      <button className={field} aria-label="Next month" onClick={() => change({ month: shiftMonth(activeMonth, 1), start: '', end: '' })}>›</button>
      <button className={field} onClick={() => { setMode(start ? (end ? 'range' : 'day') : month === 'all' ? 'all' : 'month'); setSelectedMonth(activeMonth); setFrom(start || today); setTo(end || start || today); setCalendar(true); }}>Calendar</button>
    </div>
    <div className="flex flex-wrap gap-2">
      <input aria-label="Search transactions" placeholder="Search transactions" className={field + ' flex-1'} value={query} onChange={event => change({ q: event.target.value }, true)} />
      <details className="relative"><summary className={field + ' flex cursor-pointer items-center'}>Filters</summary>
        <div className="absolute right-0 z-20 grid w-52 gap-2 rounded-xl bg-surface-container p-3 shadow-lg">
          <select aria-label="Transaction type" className={field} value={type} onChange={event => change({ type: event.target.value })}><option value="">All types</option><option value="EXPENSE">Expenses</option><option value="CREDIT">Income</option></select>
          <select aria-label="Category" className={field} value={category} onChange={event => change({ category: event.target.value })}><option value="">All categories</option>{categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        </div>
      </details>
    </div>
    {(type || category) && <div className="flex flex-wrap gap-2">
      {type && <button className={field} onClick={() => change({ type: '' })}>{type === 'CREDIT' ? 'Income' : 'Expenses'} ×</button>}
      {category && <button className={field} onClick={() => change({ category: '' })}>{categories.find(item => item.id === category)?.name || 'Category'} ×</button>}
    </div>}
    {error ? <p role="alert" className="text-error">{error} <button className="underline" onClick={refresh}>Retry</button></p> : loading ? <p role="status">Loading transactions…</p> : <>
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-surface-container-lowest p-3 text-sm dark:border-indigo-800/60 dark:from-indigo-950"><span>Income <strong className="block">{display(income)}</strong></span><span>Spending <strong className="block">{display(spending)}</strong></span></div>
      {byDate.size === 0 && <p className="py-6 text-on-surface-variant">No transactions match this selection.</p>}
      {[...byDate].map(([day, group]) => <section key={day}>
        <h2 className="mb-2 text-sm font-bold">{new Date(day + 'T12:00:00').toLocaleDateString(undefined, { dateStyle: 'medium' })}</h2>
        <div className="divide-y divide-outline-variant/25 rounded-2xl bg-surface-container-lowest">
          {group.map(entry => <button key={entry.id} onClick={() => setEditing(entry)} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 p-3 text-left hover:bg-surface-container-low sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <EntryIcon title={entry.title} category={entry.category?.name} />
            <span className="min-w-0 break-words text-sm font-semibold">{entry.title}<span className="block text-xs font-normal text-on-surface-variant sm:hidden">{entry.category?.name || 'Uncategorized'}</span></span>
            <span className="hidden truncate text-sm text-on-surface-variant sm:block">{entry.category?.name || 'Uncategorized'}</span>
            <span className={entry.type === 'CREDIT' ? 'text-sm font-semibold text-income' : 'text-sm font-semibold'}>{entry.type === 'CREDIT' ? '+' : '−'}{display(entry.amount)}</span>
          </button>)}
        </div>
      </section>)}
    </>}
    <Modal title="Filter by date" isOpen={calendar} onClose={() => setCalendar(false)}>
      <form className="grid gap-3" onSubmit={event => {
        event.preventDefault();
        change({ month: mode === 'all' ? 'all' : mode === 'month' ? selectedMonth : from.slice(0, 7), start: mode === 'day' || mode === 'range' ? from : '', end: mode === 'range' ? to : '' });
        setCalendar(false);
      }}>
        <select aria-label="Period" className={field} value={mode} onChange={event => setMode(event.target.value)}><option value="month">Month</option><option value="day">Day</option><option value="range">Range</option><option value="all">All time</option></select>
        {mode === 'month' && <input aria-label="Month" type="month" required className={field} value={selectedMonth} onChange={event => setSelectedMonth(event.target.value)} />}
        {(mode === 'day' || mode === 'range') && <label className="grid gap-1">{mode === 'day' ? 'Date' : 'From'}<input type="date" required className={field} value={from} onChange={event => setFrom(event.target.value)} /></label>}
        {mode === 'range' && <label className="grid gap-1">To<input type="date" required min={from} className={field} value={to} onChange={event => setTo(event.target.value)} /></label>}
        <button className="min-h-11 rounded-full bg-on-surface font-semibold text-surface">Apply period</button>
      </form>
    </Modal>
    <AddTransactionModal transaction={editing} isOpen={!!editing} onClose={() => setEditing(null)} onSuccess={() => { setEditing(null); void refresh(); }} />
  </div>;
}
