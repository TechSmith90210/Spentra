/**
 * @file AddTransactionModal — create or edit a transaction.
 */

'use client';

import { useState, useEffect, type FormEvent } from 'react';
import Link from 'next/link';
import EntryIcon from '@/components/EntryIcon';
import { localDate } from '@/lib/period';
import Modal from '@/components/Modal';
import Input from '@/components/Input';
import Select from '@/components/Select';
import Button from '@/components/Button';
import { createCategory, getCategories } from '@/lib/api/categories';
import { createTransaction, updateTransaction, deleteTransaction } from '@/lib/api/transactions';
import type { Category, Transaction, TransactionType, Recurrence, TransactionDraft } from '@/lib/api/types';
import { useSettings } from '@/providers/SettingsProvider';
import { formatInputAmount } from '@/lib/utils';

interface AddTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  /** If provided, the modal opens in edit mode */
  transaction?: Transaction | null;
  draft?: TransactionDraft | null;
}

const TYPE_OPTIONS = [
  { value: 'EXPENSE', label: 'Expense' },
  { value: 'CREDIT', label: 'Income / Credit' },
];

const RECURRENCE_OPTIONS = [
  { value: 'NONE', label: 'None' },
  { value: 'DAILY', label: 'Daily' },
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'YEARLY', label: 'Yearly' },
];

export default function AddTransactionModal({ isOpen, onClose, onSuccess, transaction }: AddTransactionModalProps) {
  return <Modal isOpen={isOpen} onClose={onClose} title={transaction ? 'Edit transaction' : 'New transaction'}>
    {isOpen && <TransactionForm transaction={transaction} onSuccess={onSuccess} />}
  </Modal>;
}

export function TransactionForm({ onSuccess, transaction, draft }: Pick<AddTransactionModalProps, 'onSuccess' | 'transaction' | 'draft'>) {
  const { currency } = useSettings();
  const [categories, setCategories] = useState<Category[]>([]);
  const isEditing = !!transaction;

  const [title, setTitle] = useState(transaction?.title ?? draft?.title ?? '');
  const [amount, setAmount] = useState(String(transaction?.amount ?? draft?.amount ?? ''));
  const [type, setType] = useState<TransactionType>(transaction?.type ?? draft?.type ?? 'EXPENSE');
  const [categoryId, setCategoryId] = useState(transaction?.category?.id ?? draft?.categoryId ?? '');
  const [transactionDate, setTransactionDate] = useState(transaction?.transactionDate ?? draft?.transactionDate ?? localDate());
  const [isRecurring, setIsRecurring] = useState(transaction?.isRecurring ?? false);
  const [recurrence, setRecurrence] = useState<Recurrence>(transaction?.recurrence ?? 'NONE');
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [showCategoryForm, setShowCategoryForm] = useState(false);

  useEffect(() => {
    let active = true;
    getCategories().then(items => { if (active) setCategories(items); })
      .catch(() => { if (active) setError('Could not load categories.'); });
    return () => { active = false; };
  }, []);

  async function addCategory() {
    if (!newCategory.trim() || creatingCategory) return;
    setCreatingCategory(true);
    setError('');
    try {
      const item = await createCategory({ name: newCategory.trim() });
      setCategories(items => [...items, item]);
      setCategoryId(item.id);
      setShowCategoryForm(false);
      setNewCategory('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create category.');
    } finally { setCreatingCategory(false); }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading || deleting || creatingCategory) return;
    if (!title.trim() || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      setError('Enter a description and an amount greater than zero.');
      return;
    }
    setError('');
    setLoading(true);

    try {
      const payload = {
        title: title.trim(),
        amount: parseFloat(amount),
        type,
        categoryId: categoryId || undefined,
        transactionDate,
        isRecurring,
        recurrence: isRecurring ? recurrence : ('NONE' as Recurrence),
      };

      if (isEditing && transaction) {
        await updateTransaction(transaction.id, payload);
      } else {
        await createTransaction(payload);
      }
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    if (!transaction || loading || deleting || !window.confirm('Delete this transaction?')) return;
    setDeleting(true);
    try {
      await deleteTransaction(transaction.id);
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete.');
    } finally {
      setDeleting(false);
    }
  }

  const categoryOptions = [
    { value: '', label: 'No category' },
    ...categories.map((c) => ({ value: c.id, label: c.name })),
  ];

  return (
    <div>
      {error && (
        <div role="alert" className="mb-4 px-4 py-3 bg-error-container/20 text-on-error-container rounded-xl text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-2 gap-2" aria-label="Transaction type">
          {TYPE_OPTIONS.map(option => <button key={option.value} type="button" aria-pressed={type === option.value} onClick={() => setType(option.value as TransactionType)} className={`rounded-full px-3 py-2 text-sm font-semibold ${type === option.value ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container'}`}>{option.value === 'CREDIT' ? 'Income' : option.label}</button>)}
        </div>
          <Input
            label="Amount"
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            value={formatInputAmount(amount, currency)}
            onChange={(e) => {
              const raw = e.target.value.replace(/,/g, '');
              if (/^-?\d*\.?\d*$/.test(raw)) {
                setAmount(raw);
              }
            }}
            required
            name="amount"
          />
        <div className="flex items-end gap-2">
        <span className="mb-1"><EntryIcon animate title={title} category={categories.find(item => item.id === categoryId)?.name} /></span>
        <Input
          label="Description"
          placeholder="e.g. Grocery Shopping"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          name="title"
        />
        </div>


        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Category"
            options={categoryOptions}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            placeholder="Select category"
          />
          <Input
            label="Date"
            type="date"
            value={transactionDate}
            onChange={(e) => setTransactionDate(e.target.value)}
            name="transactionDate"
            required
          />
        </div>

        <div className="flex flex-wrap gap-3 text-sm text-tertiary">
          <button type="button" className="font-semibold" onClick={() => setShowCategoryForm(value => !value)}>{showCategoryForm ? 'Cancel new category' : 'New category'}</button>
          <Link href="/transactions/categories" target="_blank" rel="noopener noreferrer">Manage categories</Link>
        </div>
        {showCategoryForm && <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1"><Input label="New category name" value={newCategory} onChange={event => setNewCategory(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void addCategory(); } }} /></div>
          <Button type="button" loading={creatingCategory} onClick={addCategory}>Add</Button>
        </div>}
        {/* Recurring toggle */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-label="Repeat transaction"
            aria-checked={isRecurring}
            onClick={() => setIsRecurring(!isRecurring)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
              isRecurring ? 'bg-tertiary' : 'bg-surface-container-high'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                isRecurring ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
          <span className="text-sm text-on-surface">Repeat</span>
        </div>

        {isRecurring && (
          <Select
            label="Recurrence"
            options={RECURRENCE_OPTIONS}
            value={recurrence}
            onChange={(e) => setRecurrence(e.target.value as Recurrence)}
          />
        )}

        <div className="flex gap-3 pt-2">
          {isEditing && (
            <Button
              type="button"
              variant="danger"
              onClick={handleDelete}
              loading={deleting}
            >
              Delete
            </Button>
          )}
          <Button type="submit" variant="primary" fullWidth loading={loading} disabled={deleting || creatingCategory}>
            {isEditing ? 'Save changes' : 'Save transaction'}
          </Button>
        </div>
      </form>
    </div>
  );
}
