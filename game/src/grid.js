// The letter board: dealing, adjacency, and finding every word it holds.
import { GRID_SIZE, LETTER_WEIGHTS, MAX_WORD, MIN_WORD } from './config.js';
import { TRIE, isWord } from './words.js';

const BAG = [];
for (const [letter, weight] of LETTER_WEIGHTS) {
  for (let i = 0; i < weight; i += 1) BAG.push(letter);
}

export function neighbours(index) {
  const row = Math.floor(index / GRID_SIZE);
  const col = index % GRID_SIZE;
  const out = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE) out.push(r * GRID_SIZE + c);
    }
  }
  return out;
}

export function isAdjacent(a, b) {
  return neighbours(a).includes(b);
}

function dealLetters(random) {
  const letters = [];
  for (let i = 0; i < GRID_SIZE * GRID_SIZE; i += 1) {
    letters.push(BAG[random.int(BAG.length)]);
  }
  return letters;
}

// Every word of MIN_WORD..MAX_WORD letters the board holds, with one path each.
// Depth-first walk over the trie, so the search prunes dead branches early.
export function findWords(letters, limit = 400) {
  const found = new Map();
  const visited = new Array(letters.length).fill(false);
  const path = [];
  function walk(index, node) {
    if (found.size >= limit) return;
    visited[index] = true;
    path.push(index);
    // Board letters are upper case; the trie is built from lower-case words.
    const child = node.next.get(letters[index].toLowerCase());
    if (child) {
      if (child.word && path.length >= MIN_WORD) {
        if (!found.has(child.word)) found.set(child.word, path.slice());
      }
      if (path.length < MAX_WORD) {
        for (const n of neighbours(index)) {
          if (!visited[n]) walk(n, child);
        }
      }
    }
    path.pop();
    visited[index] = false;
  }
  for (let i = 0; i < letters.length; i += 1) {
    walk(i, TRIE);
    if (found.size >= limit) break;
  }
  return found;
}

// Deal until the board holds at least `minWords` playable words (bounded tries,
// then keep the best board seen so the game never stalls on a dry board).
export function dealBoard(random, minWords = 12) {
  let best = null;
  let bestCount = -1;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const letters = dealLetters(random);
    const words = findWords(letters, 200);
    if (words.size >= minWords) return { letters, words };
    if (words.size > bestCount) {
      bestCount = words.size;
      best = { letters, words };
    }
  }
  return best;
}

// A word is playable on this board when its letters form an adjacent path.
export function wordPath(letters, word) {
  const target = word.toUpperCase();
  const visited = new Array(letters.length).fill(false);
  const path = [];
  function walk(index, depth) {
    if (letters[index] !== target[depth]) return null;
    visited[index] = true;
    path.push(index);
    if (depth === target.length - 1) return path.slice();
    for (const n of neighbours(index)) {
      if (!visited[n]) {
        const hit = walk(n, depth + 1);
        if (hit) return hit;
      }
    }
    path.pop();
    visited[index] = false;
    return null;
  }
  for (let i = 0; i < letters.length; i += 1) {
    const hit = walk(i, 0);
    if (hit) return hit;
  }
  return null;
}

export function pathWord(letters, path) {
  return path.map((i) => letters[i]).join('');
}

export function pathIsWord(letters, path) {
  if (path.length < MIN_WORD || path.length > MAX_WORD) return false;
  return isWord(pathWord(letters, path));
}
