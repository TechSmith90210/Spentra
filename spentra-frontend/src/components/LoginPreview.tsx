'use client';

import { useState } from 'react';
import EntryIcon from '@/components/EntryIcon';

export default function LoginPreview() {
  const [activity, setActivity] = useState(false);
  return <section aria-label="Spentra preview" className="flex min-h-64 flex-col justify-between gap-5 rounded-3xl bg-indigo-100 p-5 text-indigo-950 sm:p-8 dark:bg-indigo-950 dark:text-indigo-100">
    <div><p className="text-xs font-semibold uppercase tracking-widest">Sample data</p><h2 className="mt-1 text-2xl font-bold">{activity ? 'Recent activity' : 'Spending at a glance'}</h2></div>
    {activity ? <ul className="space-y-2" id="login-preview">
      {[['Lunch', 'Food', '₹320'], ['Claude subscription', 'Software', '₹999']].map(([title, category, price]) =>
        <li key={title} className="flex items-center gap-2 rounded-xl bg-white/60 p-2 dark:bg-white/10"><EntryIcon title={title} category={category} /><span className="flex-1 text-sm font-semibold">{title}</span><span className="text-sm">−{price}</span></li>)}
    </ul> : <div id="login-preview" role="img" aria-label="Sample spending across five weeks" className="flex h-28 items-end gap-3">
      {[32, 58, 45, 83, 65].map((height, index) => <span key={height} className={`flex-1 rounded-t-xl ${index === 3 ? 'bg-indigo-600 dark:bg-indigo-300' : 'bg-indigo-300 dark:bg-indigo-700'}`} style={{ height: height + '%' }} />)}
    </div>}
    <div className="flex gap-2" aria-label="Preview view">
      {[false, true].map(value => <button key={String(value)} type="button" aria-pressed={activity === value} aria-controls="login-preview" onClick={() => setActivity(value)} className={`rounded-full px-4 py-2 text-sm font-semibold motion-safe:transition-colors ${activity === value ? 'bg-indigo-700 text-white' : 'bg-white/70 dark:bg-white/10'}`}>{value ? 'Activity' : 'Overview'}</button>)}
    </div>
  </section>;
}
