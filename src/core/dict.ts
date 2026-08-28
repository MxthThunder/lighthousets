import { DictionaryEntry } from '../types';

export const POS_NAME: Record<string, string> = {
  n: 'noun',
  v: 'verb',
  adj: 'adjective',
  adv: 'adverb'
};

let dictState: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';

/**
 * Loads the local dictionary script dynamically on demand.
 */
export function loadDictionary(): Promise<boolean> {
  return new Promise((resolve) => {
    if (dictState === 'ready') return resolve(true);
    if (dictState === 'failed') return resolve(false);

    if (window.LH_DICT) {
      dictState = 'ready';
      return resolve(true);
    }

    const script = document.createElement('script');
    script.src = 'vendor/dict.js';
    script.onload = () => {
      dictState = 'ready';
      resolve(true);
    };
    script.onerror = () => {
      dictState = 'failed';
      resolve(false);
    };
    dictState = 'loading';
    document.head.appendChild(script);
  });
}

/**
 * Searches the dictionary for a word or its inflections.
 */
export function dictLookup(word: string): DictionaryEntry | null {
  const dictionary = window.LH_DICT || {};
  const w = word.toLowerCase();

  if (dictionary[w]) {
    return { word: w, ...dictionary[w] };
  }

  // Try common English inflections & suffixes
  const inflections = [
    w.replace(/ies$/, 'y'),
    w.replace(/es$/, ''),
    w.replace(/s$/, ''),
    w.replace(/ing$/, ''),
    w.replace(/ing$/, 'e'),
    w.replace(/ed$/, ''),
    w.replace(/ed$/, 'e'),
  ];

  for (const inf of inflections) {
    if (inf.length > 2 && dictionary[inf]) {
      return { word: inf, ...dictionary[inf] };
    }
  }

  return null;
}

/**
 * Extracts a concise excerpt around the word's first occurrence in text.
 */
export function firstUse(text: string, word: string): string {
  const i = text.toLowerCase().indexOf(word.toLowerCase());
  if (i < 0) return text.slice(0, 70);

  let start = Math.max(0, i - 32);
  let end = Math.min(text.length, i + word.length + 38);

  if (start > 0) {
    const spacePos = text.indexOf(' ', start);
    if (spacePos > -1 && spacePos < i) start = spacePos + 1;
  }
  if (end < text.length) {
    const lastSpace = text.lastIndexOf(' ', end);
    if (lastSpace > i + word.length) end = lastSpace;
  }

  return (start > 0 ? '\u2026' : '') + text.slice(start, end).trim() + (end < text.length ? '\u2026' : '');
}
