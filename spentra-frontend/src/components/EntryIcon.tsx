'use client';

import { useState } from 'react';
import { Asterisk, Car, Coffee, Gamepad2, House, Music2, Plane, ShoppingBag, Tag, Tv, Utensils, Wallet, Zap } from 'lucide-react';

const merchants = [
  { aliases: ['claude', 'anthropic'], domain: 'claude.ai', Icon: Asterisk, color: 'bg-orange-100 text-orange-800' },
  { aliases: ['netflix'], domain: 'netflix.com', Icon: Tv, color: 'bg-red-100 text-red-800' },
  { aliases: ['spotify'], domain: 'spotify.com', Icon: Music2, color: 'bg-green-100 text-green-800' },
  { aliases: ['uber eats'], domain: 'ubereats.com', Icon: Utensils },
  { aliases: ['uber'], domain: 'uber.com', Icon: Car },
  { aliases: ['ola', 'ola cabs'], domain: 'olacabs.com', Icon: Car },
  { aliases: ['swiggy'], domain: 'swiggy.com', Icon: Utensils },
  { aliases: ['zomato'], domain: 'zomato.com', Icon: Utensils },
  { aliases: ['amazon', 'amazon prime'], domain: 'amazon.in', Icon: ShoppingBag },
  { aliases: ['flipkart'], domain: 'flipkart.com', Icon: ShoppingBag },
  { aliases: ['chatgpt', 'openai'], domain: 'openai.com', Icon: Asterisk },
  { aliases: ['youtube'], domain: 'youtube.com', Icon: Tv },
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

// Accept one substitution, insertion, deletion, or adjacent transposition.
function oneEditApart(word: string, alias: string): boolean {
  if (Math.abs(word.length - alias.length) > 1) return false;
  if (word.length > alias.length) return oneEditApart(alias, word);
  let index = 0;
  while (index < word.length && word[index] === alias[index]) index++;
  if (word.length !== alias.length) return word.slice(index) === alias.slice(index + 1);
  if (index === word.length) return false;
  return word.slice(index + 1) === alias.slice(index + 1)
    || (word[index] === alias[index + 1] && word[index + 1] === alias[index]
      && word.slice(index + 2) === alias.slice(index + 2));
}

function matchMerchant(title: string) {
  const words = title.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const normalized = ` ${words.join(' ')} `;
  const exact = merchants.find(item => item.aliases.some(alias => normalized.includes(` ${alias} `)));
  if (exact) return exact;

  const matches = merchants.filter(item => item.aliases.some(alias =>
    alias.length >= 6 && !alias.includes(' ') && words.some(word =>
      word.length >= 5 && !alias.startsWith(word) && oneEditApart(word, alias),
    ),
  ));
  return matches.length === 1 ? matches[0] : undefined;
}

const logoKey = process.env.NEXT_PUBLIC_LOGO_DEV_KEY;

export default function EntryIcon({ title = '', category = '', animate = false }: { title?: string; category?: string; animate?: boolean }) {
  const [failedDomain, setFailedDomain] = useState<string>();
  const merchant = matchMerchant(title);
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
