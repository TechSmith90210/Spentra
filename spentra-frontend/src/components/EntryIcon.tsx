'use client';

import { useState } from 'react';
import { Asterisk, Car, Coffee, Gamepad2, House, Music2, Plane, ShoppingBag, Tag, Tv, Utensils, Wallet, Zap } from 'lucide-react';

const merchants = [
  { names: /\b(?:claude|anthropic)\b/i, domain: 'claude.ai', Icon: Asterisk, color: 'bg-orange-100 text-orange-800' },
  { names: /\bnetflix\b/i, domain: 'netflix.com', Icon: Tv, color: 'bg-red-100 text-red-800' },
  { names: /\bspotify\b/i, domain: 'spotify.com', Icon: Music2, color: 'bg-green-100 text-green-800' },
  { names: /\buber eats\b/i, domain: 'ubereats.com', Icon: Utensils },
  { names: /\buber\b/i, domain: 'uber.com', Icon: Car },
  { names: /\bola(?: cabs)?\b/i, domain: 'olacabs.com', Icon: Car },
  { names: /\bswiggy\b/i, domain: 'swiggy.com', Icon: Utensils },
  { names: /\bzomato\b/i, domain: 'zomato.com', Icon: Utensils },
  { names: /\bamazon(?: prime)?\b/i, domain: 'amazon.in', Icon: ShoppingBag },
  { names: /\bflipkart\b/i, domain: 'flipkart.com', Icon: ShoppingBag },
  { names: /\b(?:chatgpt|openai)\b/i, domain: 'openai.com', Icon: Asterisk },
  { names: /\byoutube\b/i, domain: 'youtube.com', Icon: Tv },
];

const topics = [
  { words: /\b(?:coffee|cafe|tea|chai)\b/i, Icon: Coffee },
  { words: /\b(?:food|dining|eating|lunch|dinner|breakfast|restaurant)\b/i, Icon: Utensils },
  { words: /\b(?:rent|mortgage|housing)\b/i, Icon: House },
  { words: /\b(?:cab|taxi|fuel|petrol|parking|transport)\b/i, Icon: Car },
  { words: /\b(?:flight|travel|airfare)\b/i, Icon: Plane },
  { words: /\b(?:electricity|internet|utilities)\b/i, Icon: Zap },
  { words: /\b(?:salary|payroll|income)\b/i, Icon: Wallet },
  { words: /\b(?:gaming|games|game)\b/i, Icon: Gamepad2 },
  { words: /\b(?:shopping|grocery|groceries|supermarket)\b/i, Icon: ShoppingBag },
];

const logoKey = process.env.NEXT_PUBLIC_LOGO_DEV_KEY;

export default function EntryIcon({ title = '', category = '', animate = false }: { title?: string; category?: string; animate?: boolean }) {
  const [failedDomain, setFailedDomain] = useState<string>();
  const merchant = merchants.find(item => item.names.test(title));
  const Icon = merchant?.Icon
    ?? topics.find(item => item.words.test(title))?.Icon
    ?? topics.find(item => item.words.test(category))?.Icon
    ?? Tag;
  const domain = merchant?.domain;

  const showLogo = logoKey && domain && domain !== failedDomain;

  return (
    <span aria-hidden="true" className={`grid size-9 shrink-0 place-items-center overflow-hidden rounded-xl ${merchant?.color ?? 'bg-primary-container text-on-primary-container'}`}>
      <span key={animate ? domain ? domain + Boolean(showLogo) : Icon.displayName : undefined} className={animate ? "entry-icon-swap grid place-items-center" : "grid place-items-center"}>
      {showLogo ? (
        // Only curated domains are sent to the image provider.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`https://img.logo.dev/${domain}?token=${encodeURIComponent(logoKey)}&size=64&fallback=404`} alt="" width={28} height={28} className="rounded-md" onError={() => setFailedDomain(domain)} />
      ) : <Icon size={19} />}
      </span>
    </span>
  );
}
