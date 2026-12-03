// Wordloom tuning: one place holds every number the game plays by.
export const GRID_SIZE = 6;
export const MIN_WORD = 3;
export const MAX_WORD = 8;
export const PANEL_SECONDS = 75;
export const PANELS_TOTAL = 3;
export const PATTERNS_PER_PANEL = 3;
export const PATTERNS_TO_FINISH = 2;
export const PATTERN_BONUS = 100;
export const PATTERN_TIME_BONUS = 10;
export const PANEL_BONUS = 150;
export const HINTS_PER_GAME = 3;
export const SHUFFLES_PER_PANEL = 2;
export const STREAK_BONUS_EVERY = 3;
export const STREAK_BONUS = 25;
export const BEST_KEY = 'wordloom-best';

// Letter bag weights: vowels run heavy so boards stay spellable.
export const LETTER_WEIGHTS = [
  ['E', 12], ['A', 9], ['I', 9], ['O', 8], ['T', 9], ['N', 7], ['R', 6], ['S', 6],
  ['L', 5], ['U', 4], ['C', 4], ['D', 4], ['G', 3], ['M', 3], ['H', 3], ['B', 2],
  ['P', 2], ['F', 2], ['W', 2], ['Y', 2], ['K', 1], ['V', 1], ['J', 1], ['X', 1],
  ['Q', 1], ['Z', 1],
];

export function wordPoints(length, hasThread) {
  const base = length * 10 + Math.max(0, length - 4) * 20;
  return hasThread ? base * 2 : base;
}
