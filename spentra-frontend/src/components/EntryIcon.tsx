import { Asterisk, Coffee, Gamepad2, ShoppingBag, Tag } from 'lucide-react';

export default function EntryIcon({ title = '', category = '' }: { title?: string; category?: string }) {
  const label = category.toLowerCase();
  const Icon = /\bclaude\b/i.test(title) ? Asterisk
    : /food|dining|eating|coffee/.test(label) ? Coffee
    : /gaming|games/.test(label) ? Gamepad2
    : /shopping|grocer/.test(label) ? ShoppingBag : Tag;
  return <span aria-hidden="true" className={`grid size-9 shrink-0 place-items-center rounded-xl ${Icon === Asterisk ? 'bg-orange-100 text-orange-800' : 'bg-primary-container text-on-primary-container'}`}><Icon size={19} /></span>;
}
