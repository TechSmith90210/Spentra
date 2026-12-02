'use client';

import { useState } from 'react';
import { Asterisk, Car, Coffee, Gamepad2, House, Music2, Plane, ShoppingBag, Tag, Tv, Utensils, Wallet, Zap } from 'lucide-react';

const merchants = [
  { aliases: ['claude', 'anthropic'], domain: 'claude.ai', mark: '/merchants/claude.svg', Icon: Asterisk, color: 'bg-orange-100 text-orange-800' },
  { aliases: ['netflix'], domain: 'netflix.com', mark: '/merchants/netflix.svg', Icon: Tv, color: 'bg-red-100 text-red-800' },
  { aliases: ['spotify'], domain: 'spotify.com', mark: '/merchants/spotify.svg', Icon: Music2, color: 'bg-green-100 text-green-800' },
  { aliases: ['uber eats'], domain: 'ubereats.com', Icon: Utensils },
  { aliases: ['uber'], domain: 'uber.com', mark: '/merchants/uber.svg', Icon: Car },
  { aliases: ['ola', 'ola cabs'], domain: 'olacabs.com', Icon: Car },
  { aliases: ['swiggy'], domain: 'swiggy.com', mark: '/merchants/swiggy.svg', Icon: Utensils },
  { aliases: ['zomato'], domain: 'zomato.com', mark: '/merchants/zomato.svg', Icon: Utensils },
  { aliases: ['amazon', 'amazon prime'], domain: 'amazon.in', Icon: ShoppingBag },
  { aliases: ['flipkart'], domain: 'flipkart.com', mark: '/merchants/flipkart.svg', Icon: ShoppingBag },
  { aliases: ['chatgpt', 'openai'], domain: 'openai.com', Icon: Asterisk },
  { aliases: ['youtube'], domain: 'youtube.com', mark: '/merchants/youtube.svg', Icon: Tv },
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

function topicColor(Icon: typeof Tag) {
  if (Icon === Coffee || Icon === Utensils) return 'bg-amber-100 text-amber-900';
  if (Icon === Car || Icon === Plane) return 'bg-sky-100 text-sky-900';
  if (Icon === Wallet) return 'bg-emerald-100 text-emerald-900';
  if (Icon === House || Icon === Zap) return 'bg-rose-100 text-rose-900';
  return 'bg-primary-container text-on-primary-container';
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

  const logoSource = merchant?.mark || (logoKey && domain
    ? `https://img.logo.dev/${domain}?token=${encodeURIComponent(logoKey)}&size=64&fallback=404`
    : undefined);
  const showLogo = logoSource && domain !== failedDomain;

  return (
    <span aria-hidden="true" className={`grid size-9 shrink-0 place-items-center overflow-hidden rounded-xl ${showLogo ? 'bg-white ring-1 ring-black/5' : merchant?.color ?? topicColor(Icon)}`}>
      <span key={animate ? domain ? domain + Boolean(showLogo) : Icon.displayName : undefined} className={animate ? "entry-icon-swap grid place-items-center" : "grid place-items-center"}>
      {showLogo ? (
        // Only curated domains are sent to the image provider.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoSource} alt="" width={28} height={28} className="rounded-md" onError={() => setFailedDomain(domain)} />
      ) : <Icon size={19} />}
      </span>
    </span>
  );
}
