// Pattern cards: the goals each panel asks the player to weave. A card is only
// offered when the current board can actually spell a word that completes it,
// so no panel ever asks the impossible.
import { wordPoints } from './config.js';

function hasDouble(word) {
  for (let i = 1; i < word.length; i += 1) {
    if (word[i] === word[i - 1]) return true;
  }
  return false;
}

function endsWithOneOf(word, suffixes) {
  return suffixes.some((s) => word.endsWith(s));
}

export const PATTERN_POOL = [
  {
    id: 'long5',
    label: 'Spell a 5-letter word',
    detail: 'Any word of 5 letters or more',
    test: (word) => word.length >= 5,
    needs: (words) => words.some((w) => w.length >= 5),
  },
  {
    id: 'long6',
    label: 'Spell a 6-letter word',
    detail: 'Any word of 6 letters or more',
    test: (word) => word.length >= 6,
    needs: (words) => words.some((w) => w.length >= 6),
  },
  {
    id: 'long7',
    label: 'Spell a 7-letter word',
    detail: 'A long weave — 7 letters or more',
    test: (word) => word.length >= 7,
    needs: (words) => words.some((w) => w.length >= 7),
  },
  {
    id: 'thread',
    label: 'Weave the golden thread',
    detail: 'A word holding the golden letter',
    test: (word, ctx) => word.includes(ctx.thread),
    needs: (words, ctx) => words.some((w) => w.includes(ctx.thread)),
  },
  {
    id: 'double',
    label: 'Double letter word',
    detail: 'A word with a doubled letter, like LL or SS',
    test: (word) => hasDouble(word),
    needs: (words) => words.filter((w) => hasDouble(w)).length >= 3,
  },
  {
    id: 'ending-er',
    label: 'Word ending in -ER',
    detail: 'A word that ends in ER',
    test: (word) => word.endsWith('ER'),
    needs: (words) => words.filter((w) => w.endsWith('er')).length >= 3,
  },
  {
    id: 'ending-ing',
    label: 'Word ending in -ING',
    detail: 'A word that ends in ING',
    test: (word) => word.endsWith('ING'),
    needs: (words) => words.filter((w) => w.endsWith('ing')).length >= 3,
  },
  {
    id: 'rare',
    label: 'Rare letter word',
    detail: 'A word with J, Q, X or Z',
    test: (word) => /[JQXZ]/.test(word),
    needs: (words) => words.filter((w) => /[JQXZ]/.test(w)).length >= 3,
  },
  {
    id: 'no-e',
    label: 'Word with no E',
    detail: 'A word that never uses E',
    test: (word) => !word.includes('E'),
    needs: (words) => words.some((w) => !w.includes('E')),
  },
  {
    id: 'start-s',
    label: 'Word starting with S',
    detail: 'A word that begins with S',
    test: (word) => word.startsWith('S'),
    needs: (words) => words.filter((w) => w.startsWith('S')).length >= 3,
  },
  {
    id: 'start-t',
    label: 'Word starting with T',
    detail: 'A word that begins with T',
    test: (word) => word.startsWith('T'),
    needs: (words) => words.filter((w) => w.startsWith('T')).length >= 3,
  },
  {
    id: 'start-b',
    label: 'Word starting with B',
    detail: 'A word that begins with B',
    test: (word) => word.startsWith('B'),
    needs: (words) => words.filter((w) => w.startsWith('B')).length >= 3,
  },
  {
    id: 'points150',
    label: 'Score 150 in this panel',
    detail: 'Reach 150 panel points',
    test: (_word, ctx) => ctx.panelScore >= 150,
    needs: () => true,
  },
  {
    id: 'streak3',
    label: 'Three good words in a row',
    detail: 'Three valid words without a miss',
    test: (_word, ctx) => ctx.streak >= 3,
    needs: () => true,
  },
];

// Pick `count` distinct patterns the board can complete, shuffled.
export function pickPatterns(random, boardWords, thread, count) {
  const names = [...boardWords.keys()].map((w) => w.toUpperCase());
  const ctx = { thread };
  const offered = PATTERN_POOL.filter((p) => p.needs(names, ctx));
  const shuffled = random.shuffle(offered);
  return shuffled.slice(0, count).map((p) => ({ ...p, done: false }));
}

export function patternPoints(word, hasThread) {
  return wordPoints(word.length, hasThread);
}
