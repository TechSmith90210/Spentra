import Link from 'next/link';

export default function TransactionTabs({ categories = false }: { categories?: boolean }) {
  return <nav aria-label="Transactions" className="mb-5 flex w-fit gap-1 rounded-full bg-surface-container p-1 text-sm font-semibold">
    <Link href="/transactions" aria-current={!categories ? 'page' : undefined} className={`rounded-full px-4 py-2 ${!categories ? 'bg-surface-container-lowest' : ''}`}>Activity</Link>
    <Link href="/transactions/categories" aria-current={categories ? 'page' : undefined} className={`rounded-full px-4 py-2 ${categories ? 'bg-surface-container-lowest' : ''}`}>Categories</Link>
  </nav>;
}
