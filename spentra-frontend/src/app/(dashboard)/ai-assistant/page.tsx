'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Paperclip, Sparkles } from 'lucide-react';
import { MAX_RECEIPT_SIZE_BYTES, RECEIPT_SIZE_ERROR, parseReceiptImage, parseTextPrompt } from '@/lib/api/ai';
import { getTransactions } from '@/lib/api/transactions';
import { formatCurrency } from '@/lib/utils';
import { inPeriod, localDate, transactionTotals } from '@/lib/period';
import { useSettings } from '@/providers/SettingsProvider';
import type { TransactionDraft } from '@/lib/api/types';
import Button from '@/components/Button';
import { TransactionForm } from '@/features/transactions/AddTransactionModal';
import AiInsightsCard from '@/features/ai/AiInsightsCard';

const examples = ['Lunch for 320 today', 'Claude subscription for 999', 'Received 500 for freelance work'];

export default function AiAssistantPage() {
  const [insights, setInsights] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [receipt, setReceipt] = useState<File | null>(null);
  const [draft, setDraft] = useState<{ id: number; value: TransactionDraft } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const attachment = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => { if (draft && !insights) heading.current?.focus(); }, [draft, insights]);

  async function generate(event: FormEvent) {
    event.preventDefault();
    if (busy || (!receipt && !prompt.trim())) return;
    setError('');
    setSaved(false);
    setBusy(true);
    try {
      const result = receipt ? await parseReceiptImage(receipt) : await parseTextPrompt(prompt.trim());
      setDraft(previous => ({ id: (previous?.id ?? 0) + 1, value: result }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not create a draft. Try again.'); }
    finally { setBusy(false); }
  }

  return <div className="space-y-5">
    <h1 className="text-3xl font-bold">Ask AI</h1>
    <div className="flex w-fit gap-1 rounded-full bg-surface-container p-1">
      {[false, true].map(value => <button key={String(value)} aria-pressed={insights === value} className={`rounded-full px-3 py-2 text-sm font-semibold ${insights === value ? 'bg-surface-container-lowest' : ''}`} onClick={() => setInsights(value)}>{value ? 'Monthly insights' : 'Log a transaction'}</button>)}
    </div>
    {insights ? <MonthlyInsights /> : <div className="grid items-start gap-5 lg:grid-cols-2">
      <form onSubmit={generate} className="grid gap-4 rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-50 to-surface-container-lowest p-4 sm:p-6 dark:border-violet-800/60 dark:from-violet-950">
        <label htmlFor="transaction-prompt" className="flex items-center gap-2 text-lg font-bold"><Sparkles size={20} className="text-violet-600 dark:text-violet-300" />Describe an expense or income</label>
        <div className="flex flex-wrap gap-2">
          {examples.map(example => <button type="button" key={example} disabled={busy} className="rounded-full bg-primary-container px-3 py-2 text-xs font-semibold text-on-primary-container" onClick={() => { setPrompt(example); setReceipt(null); setError(''); }}>{example}</button>)}
        </div>
        <textarea id="transaction-prompt" className="min-h-28 rounded-xl bg-surface-container-low p-3" value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="What did you pay for or receive?" />
        <input ref={attachment} type="file" accept="image/*" hidden onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (!file) return;
          if (!file.type.startsWith('image/')) {
            setReceipt(null);
            setError('Choose an image of your receipt.');
          } else if (file.size > MAX_RECEIPT_SIZE_BYTES) {
            setReceipt(null);
            setError(RECEIPT_SIZE_ERROR);
          } else {
            setReceipt(file);
            setError('');
          }
        }} />
        {receipt && <div className="flex items-center gap-3 text-sm"><span className="min-w-0 truncate">{receipt.name}</span><button type="button" onClick={() => setReceipt(null)} className="underline">Remove</button></div>}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={busy} icon={<Paperclip size={16} />} onClick={() => attachment.current?.click()}>Attach receipt</Button>
          <Button type="submit" loading={busy} disabled={!receipt && !prompt.trim()} icon={<Sparkles size={16} />}>Create draft</Button>
        </div>
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
        {saved && <p role="status" className="text-sm text-income">Transaction saved.</p>}
      </form>
      {draft && <section className="rounded-2xl bg-surface-container-lowest p-4 sm:p-6">
        <h2 ref={heading} tabIndex={-1} className="mb-3 text-lg font-bold">Review transaction draft</h2>
        {draft.value.confidence === 'LOW' && <p className="mb-3 text-sm text-on-surface-variant">Double-check the details before saving.</p>}
        <TransactionForm key={draft.id} draft={draft.value} onSuccess={() => { setDraft(null); setPrompt(''); setReceipt(null); setSaved(true); }} />
      </section>}
    </div>}
  </div>;
}

function MonthlyInsights() {
  const { currency } = useSettings();
  const [month, setMonth] = useState(localDate().slice(0, 7));
  const [total, setTotal] = useState<number>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    getTransactions().then(items => {
      if (current) setTotal(transactionTotals(items.filter(item => inPeriod(item.transactionDate, month))).spending);
    }).catch(() => { if (current) setError(true); });
    return () => { current = false; };
  }, [month, attempt]);

  return <section className="space-y-4">
    <label className="flex w-fit items-center gap-3 text-sm font-semibold">Month<input type="month" className="rounded-xl bg-surface-container-lowest p-2" value={month} onChange={event => {
      if (event.target.value) { setMonth(event.target.value); setTotal(undefined); setError(false); }
    }} /></label>
    <div className="rounded-xl bg-surface-container-low p-4">
      <h2 className="font-semibold">Recorded spending</h2>
      {error ? <p role="alert">Could not load spending. <button className="underline" onClick={() => { setError(false); setAttempt(value => value + 1); }}>Retry</button></p> : total === undefined ? <p role="status">Loading…</p> : <p className="text-2xl font-bold">{formatCurrency(total, currency)}</p>}
    </div>
    <AiInsightsCard key={month} month={month} recordedSpending={total} />
  </section>;
}
