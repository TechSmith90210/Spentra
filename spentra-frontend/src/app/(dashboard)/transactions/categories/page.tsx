'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { createCategory, deleteCategory, getCategories, updateCategory } from '@/lib/api/categories';
import type { Category } from '@/lib/api/types';
import TransactionTabs from '@/features/categories/TransactionTabs';
import EntryIcon from '@/components/EntryIcon';
import Button from '@/components/Button';
import Input from '@/components/Input';

export default function CategoriesPage() {
  const [items, setItems] = useState<Category[]>([]);
  const [editing, setEditing] = useState<Category | null | undefined>(undefined);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    setError('');
    setLoading(true);
    try { setItems(await getCategories()); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load categories.'); }
    finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const saved = editing ? await updateCategory(editing.id, { name: name.trim() }) : await createCategory({ name: name.trim() });
      setItems(current => editing ? current.map(item => item.id === saved.id ? saved : item) : [...current, saved]);
      setEditing(undefined);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save category.'); }
    finally { setBusy(false); }
  }

  async function remove(item: Category) {
    if (busy || !window.confirm(`Delete “${item.name}”?`)) return;
    setBusy(true);
    setError('');
    try {
      await deleteCategory(item.id);
      setItems(current => current.filter(category => category.id !== item.id));
      if (editing?.id === item.id) setEditing(undefined);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not delete category.'); }
    finally { setBusy(false); }
  }

  return <div className="max-w-3xl space-y-5">
    <h1 className="text-3xl font-bold">Categories</h1>
    <TransactionTabs categories />
    <Button onClick={() => { setEditing(null); setName(''); setError(''); }}>New category</Button>
    {error && <p role="alert" className="text-error">{error} <button className="underline" onClick={refresh}>Reload categories</button></p>}
    {editing !== undefined && <form onSubmit={save} className="space-y-3 rounded-2xl bg-surface-container-lowest p-4">
      <Input label="Category name" value={name} onChange={event => setName(event.target.value)} required autoFocus />
      <div className="flex items-center gap-2"><EntryIcon category={name} />{name.trim() || 'Preview'}</div>
      <div className="flex gap-2"><Button type="submit" loading={busy}>Save category</Button><Button type="button" variant="secondary" disabled={busy} onClick={() => setEditing(undefined)}>Cancel</Button></div>
    </form>}
    {loading ? <p role="status">Loading categories…</p> : [false, true].map(builtIn => <section key={String(builtIn)}>
      <h2 className="mb-2 font-bold">{builtIn ? 'Built-in categories' : 'Your categories'}</h2>
      <ul className="divide-y divide-outline-variant/25 rounded-2xl bg-surface-container-lowest">
        {items.filter(item => (item.builtIn !== false) === builtIn).map(item => <li key={item.id} className="flex items-center gap-3 px-3 py-2">
          <EntryIcon category={item.name} /><span className="min-w-0 flex-1 break-words">{item.name}</span>
          {!builtIn && <><button disabled={busy} className="min-h-11 px-2 text-sm font-semibold" onClick={() => { setEditing(item); setName(item.name); setError(''); }}>Rename</button>
          <details className="relative"><summary aria-label={`Actions for ${item.name}`} className="cursor-pointer px-2 py-3">⋯</summary><button disabled={busy} className="absolute right-0 z-10 rounded-lg bg-surface-container p-3 text-error shadow" onClick={() => remove(item)}>Delete</button></details></>}
        </li>)}
      </ul>
      {!items.some(item => (item.builtIn !== false) === builtIn) && <p className="text-sm text-on-surface-variant">No categories in this group.</p>}
    </section>)}
  </div>;
}
