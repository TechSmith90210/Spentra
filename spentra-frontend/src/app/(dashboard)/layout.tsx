/**
 * @file Dashboard layout — authenticated shell with Navbar and MobileNav.
 */

'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/providers/AuthProvider';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, List, Wallet, Sparkles, Plus } from 'lucide-react';
import UserAvatar from '@/components/UserAvatar';
import AddTransactionModal from '@/features/transactions/AddTransactionModal';

const destinations = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/transactions', label: 'Transactions', icon: List },
  { href: '/budgets', label: 'Budgets', icon: Wallet },
  { href: '/ai-assistant', label: 'Ask AI', icon: Sparkles },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const path = usePathname();
  const active = destinations.findIndex(({ href }) => path === href || path.startsWith(href + "/"));
  const router = useRouter();
  const [showAddModal, setShowAddModal] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="flex flex-col items-center gap-4">
          <svg width="48" height="48" viewBox="0 0 32 32" fill="none" className="text-on-surface animate-pulse">
            <path d="M16 4L4 10V22L16 28L28 22V10L16 4Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" />
            <path d="M16 4V28" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" />
            <path d="M4 10L16 16L28 10" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" />
          </svg>
          <p className="text-sm text-on-surface-variant">Loading...</p>
        </div>
      </div>
    );
  }

  // Not authenticated
  if (!isAuthenticated) return null;

  function destination(item: typeof destinations[number]) {
    const selected = destinations[active] === item;
    return (
      <Link key={item.href} href={item.href} aria-current={selected ? 'page' : undefined}
        className={`relative z-10 flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold active:scale-95 md:flex-row md:justify-start md:gap-3 md:px-4 md:text-sm ${selected ? 'text-on-primary-container md:bg-primary-container' : 'text-on-surface-variant hover:text-on-surface'}`}>
        <item.icon size={19} />{item.label}
      </Link>
    );
  }

  return (
    <div className="min-h-screen bg-surface md:pl-48">
      <aside className="fixed inset-y-0 left-0 hidden w-48 border-r border-outline-variant/30 bg-surface-container-lowest p-4 md:block">
        <Link href="/dashboard" className="mb-8 block px-4 pt-2 text-xl font-black">Spentra</Link>
        <nav aria-label="Main navigation" className="space-y-1">{destinations.map(destination)}</nav>
      </aside>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-outline-variant/30 bg-surface/95 px-4 backdrop-blur md:justify-end md:px-6">
        <Link href="/dashboard" className="text-lg font-black md:hidden">Spentra</Link>
        <button onClick={() => setShowAddModal(true)} className="hidden rounded-full bg-on-surface px-4 py-2 text-sm font-semibold text-surface active:scale-95 md:block">+ Add transaction</button>
        <Link href="/profile" aria-label="Profile" className="grid size-11 place-items-center rounded-full"><UserAvatar size="sm" /></Link>
      </header>
      <main className="mx-auto max-w-7xl px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-6 md:px-6 md:pb-8">{children}</main>
      <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-outline-variant/30 bg-surface-container-lowest/95 px-1 pt-1 pb-[max(.25rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
        <span aria-hidden="true" className="absolute left-[4px] top-1 h-12 w-[calc((100%-8px)/5)] rounded-2xl bg-primary-container transition-transform duration-300 ease-out motion-reduce:transition-none" style={{ opacity: active < 0 ? 0 : 1, transform: `translateX(${(active > 1 ? active + 1 : active) * 100}%)` }} />
        {destinations.slice(0, 2).map(destination)}
        <button onClick={() => setShowAddModal(true)} aria-label="Add transaction" className="relative z-10 mx-auto flex size-12 items-center justify-center rounded-full bg-on-surface text-surface active:scale-95"><Plus size={23} /></button>
        {destinations.slice(2).map(destination)}
      </nav>
      <AddTransactionModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={() => {
          setShowAddModal(false);
          // Force refresh data by reloading current page
          router.refresh();
          // Dispatch global event for client components to refetch
          window.dispatchEvent(new CustomEvent('spentra-refresh-data'));
        }}
      />
    </div>
  );
}
