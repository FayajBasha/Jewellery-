import type { JewelryItem } from '../types/jewelry';

const SEARCH_SYNONYMS: Record<string, string[]> = {
  necklace: ['necklace', 'necklaces', 'choker', 'haram'],
  necklaces: ['necklace', 'necklaces', 'choker', 'haram'],
  haram: ['haram', 'harams'],
  harem: ['haram', 'harams'],
  ring: ['ring', 'rings'],
  rings: ['ring', 'rings'],
  earring: ['earring', 'earrings', 'jhumka', 'stud', 'studs', 'drop'],
  earrings: ['earring', 'earrings', 'jhumka', 'stud', 'studs', 'drop'],
  drop: ['jhumka', 'earrings', 'drop', 'drops'],
  drops: ['jhumka', 'earrings', 'drop', 'drops'],
  chain: ['chain', 'chains'],
  chains: ['chain', 'chains'],
  bangle: ['bangle', 'bangles', 'kada', 'kadas', 'bracelet', 'bracelets'],
  bangles: ['bangle', 'bangles', 'kada', 'kadas', 'bracelet', 'bracelets'],
  bracelet: ['bracelet', 'bracelets', 'bangle', 'bangles', 'kada'],
  bracelets: ['bracelet', 'bracelets', 'bangle', 'bangles', 'kada'],
  anklet: ['anklet', 'anklets', 'payal'],
  anklets: ['anklet', 'anklets', 'payal'],
  payal: ['payal', 'anklet', 'anklets'],
  coin: ['coin', 'coins', 'bar', 'bars'],
  coins: ['coin', 'coins', 'bar', 'bars'],
  pendant: ['pendant', 'pendants'],
  pendants: ['pendant', 'pendants'],
  stud: ['stud', 'studs', 'earrings'],
  studs: ['stud', 'studs', 'earrings'],
  idol: ['idol', 'idols', 'kalash', 'pooja'],
  idols: ['idol', 'idols', 'kalash', 'pooja'],
};

export function itemMatchesSearch(item: JewelryItem, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const haystack = [
    item.name,
    item.category,
    item.sku,
    item.description,
    item.metalPurity === 'NONE' ? '' : item.metalPurity,
    item.metalPurity === '999_SILVER' ? 'silver' : item.metalPurity === 'NONE' ? '' : 'gold',
    item.audience || 'Women',
  ]
    .join(' ')
    .toLowerCase();

  const words = q.split(/\s+/).filter(Boolean);
  return words.every((word) => {
    if (haystack.includes(word)) return true;
    const aliases = SEARCH_SYNONYMS[word];
    if (aliases) {
      return aliases.some((alias) => haystack.includes(alias));
    }
    const singular = word.endsWith('s') && word.length > 3 ? word.slice(0, -1) : word;
    return haystack.includes(singular);
  });
}
