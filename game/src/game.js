// Wordloom rules: panels, the golden thread, scoring, timer and streaks.
// Pure state — no DOM here, so the same rules run in the browser and in tests.
import {
  BEST_KEY, HINTS_PER_GAME, PANELS_TOTAL, PANEL_BONUS, PANEL_SECONDS,
  PATTERNS_PER_PANEL, PATTERNS_TO_FINISH, PATTERN_BONUS, PATTERN_TIME_BONUS,
  SHUFFLES_PER_PANEL, STREAK_BONUS, STREAK_BONUS_EVERY, wordPoints,
} from './config.js';
import { dealBoard, findWords, pathWord, pathIsWord } from './grid.js';
import { pickPatterns } from './patterns.js';
import { createRandom } from './random.js';
import { isWord } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_PANEL = 'panel';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export function createGame(seed) {
  const random = createRandom(seed);
  const game = {
    seed,
    screen: SCREEN_TITLE,
    panel: 1,
    score: 0,
    panelScore: 0,
    best: 0,
    timeLeft: PANEL_SECONDS,
    thread: 'E',
    letters: [],
    boardWords: new Map(),
    patterns: [],
    found: [],
    foundSet: new Set(),
    streak: 0,
    bestStreak: 0,
    hintsLeft: HINTS_PER_GAME,
    shufflesLeft: SHUFFLES_PER_PANEL,
    hintPath: null,
    message: '',
    messageKind: '',
    lastBonus: null,
    panelsDone: 0,
  };

  function startPanel(panel) {
    const board = dealBoard(random);
    game.letters = board.letters;
    game.boardWords = board.words;
    // The golden thread is a letter the board actually holds.
    const present = [...new Set(board.letters)];
    game.thread = random.pick(present);
    game.patterns = pickPatterns(random, board.words, game.thread, PATTERNS_PER_PANEL);
    game.panelScore = 0;
    game.timeLeft = PANEL_SECONDS;
    game.shufflesLeft = SHUFFLES_PER_PANEL;
    game.hintPath = null;
    game.panel = panel;
  }

  function checkPatterns(word) {
    const ctx = { thread: game.thread, panelScore: game.panelScore, streak: game.streak };
    let completed = 0;
    for (const p of game.patterns) {
      if (!p.done && p.test(word, ctx)) {
        p.done = true;
        completed += 1;
        game.score += PATTERN_BONUS;
        game.panelScore += PATTERN_BONUS;
        game.timeLeft = Math.min(PANEL_SECONDS + 30, game.timeLeft + PATTERN_TIME_BONUS);
      }
    }
    return completed;
  }

  function panelDoneCount() {
    return game.patterns.filter((p) => p.done).length;
  }

  function finishPanel() {
    game.score += PANEL_BONUS;
    game.panelsDone += 1;
    game.lastBonus = { text: `Panel bonus +${PANEL_BONUS}`, kind: 'good' };
    if (game.panel >= PANELS_TOTAL) {
      game.screen = SCREEN_WIN;
      saveBest();
    } else {
      game.screen = SCREEN_PANEL;
    }
  }

  function saveBest() {
    if (game.score > game.best) {
      game.best = game.score;
      try {
        window.localStorage.setItem(BEST_KEY, String(game.best));
      } catch {
        // Storage can be off: the best score then lasts this visit only.
      }
    }
  }

  return {
    state: game,

    readBest() {
      try {
        game.best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
      } catch {
        game.best = 0;
      }
      return game.best;
    },

    startGame() {
      game.score = 0;
      game.found = [];
      game.foundSet = new Set();
      game.streak = 0;
      game.bestStreak = 0;
      game.hintsLeft = HINTS_PER_GAME;
      game.panelsDone = 0;
      game.message = '';
      game.lastBonus = null;
      startPanel(1);
      game.screen = SCREEN_PLAY;
    },

    nextPanel() {
      if (game.screen !== SCREEN_PANEL) return;
      startPanel(game.panel + 1);
      game.screen = SCREEN_PLAY;
    },

    pause() {
      if (game.screen === SCREEN_PLAY) game.screen = SCREEN_PAUSED;
    },

    resume() {
      if (game.screen === SCREEN_PAUSED) game.screen = SCREEN_PLAY;
    },

    // Submit the tiles in `path` (array of board indexes). Returns a result
    // object the renderer reads: { ok, word, points, reason }.
    submitPath(path) {
      if (game.screen !== SCREEN_PLAY) return { ok: false, reason: 'not-playing' };
      const word = pathWord(game.letters, path);
      if (word.length < 3) {
        game.streak = 0;
        game.message = 'Too short — weave at least 3 letters.';
        game.messageKind = 'bad';
        return { ok: false, word, reason: 'short' };
      }
      if (!pathIsWord(game.letters, path)) {
        game.streak = 0;
        game.message = isWord(word) ? 'That word is not on this board.' : `"${word}" is not a word I know.`;
        game.messageKind = 'bad';
        return { ok: false, word, reason: 'not-word' };
      }
      if (game.foundSet.has(word)) {
        game.streak = 0;
        game.message = `"${word}" is already woven.`;
        game.messageKind = 'bad';
        return { ok: false, word, reason: 'repeat' };
      }
      const hasThread = word.includes(game.thread);
      let points = wordPoints(word.length, hasThread);
      game.streak += 1;
      game.bestStreak = Math.max(game.bestStreak, game.streak);
      let streakBonus = 0;
      if (game.streak > 0 && game.streak % STREAK_BONUS_EVERY === 0) {
        streakBonus = STREAK_BONUS;
        points += streakBonus;
      }
      game.score += points;
      game.panelScore += points;
      game.found.push({ word, points, thread: hasThread });
      game.foundSet.add(word);
      const done = checkPatterns(word);
      game.message = hasThread
        ? `"${word}" +${points} — golden thread!`
        : `"${word}" +${points}`;
      game.messageKind = 'good';
      if (done > 0) {
        game.message += `  Pattern woven! +${PATTERN_BONUS * done}`;
      }
      if (streakBonus > 0) game.message += `  Streak bonus +${streakBonus}`;
      if (panelDoneCount() >= PATTERNS_TO_FINISH) finishPanel();
      return { ok: true, word, points, done };
    },

    hint() {
      if (game.screen !== SCREEN_PLAY || game.hintsLeft <= 0) return null;
      const remaining = [...game.boardWords.entries()].filter(([w]) => !game.foundSet.has(w.toUpperCase()));
      if (remaining.length === 0) return null;
      // Prefer a word that finishes an open pattern card — a hint should
      // help the player weave the panel, not just any word.
      const ctx = { thread: game.thread, panelScore: game.panelScore, streak: game.streak };
      const open = game.patterns.filter((p) => !p.done);
      const useful = remaining.filter(([w]) => open.some((p) => p.test(w.toUpperCase(), ctx)));
      const pool = useful.length > 0 ? useful : remaining;
      const [word, path] = pool[game.hintsLeft % pool.length] ?? pool[0];
      game.hintsLeft -= 1;
      game.hintPath = path;
      game.message = `Hint: a ${word.length}-letter word hides here.`;
      game.messageKind = 'hint';
      return { word, path };
    },

    clearHint() {
      game.hintPath = null;
    },

    shuffle() {
      if (game.screen !== SCREEN_PLAY || game.shufflesLeft <= 0) return false;
      const board = dealBoard(random);
      game.letters = board.letters;
      game.boardWords = board.words;
      game.patterns = pickPatterns(random, board.words, game.thread, PATTERNS_PER_PANEL);
      game.shufflesLeft -= 1;
      game.hintPath = null;
      game.message = 'Board re-woven.';
      game.messageKind = 'hint';
      return true;
    },

    tick(dtSeconds) {
      if (game.screen !== SCREEN_PLAY) return;
      game.timeLeft -= dtSeconds;
      if (game.timeLeft <= 0) {
        game.timeLeft = 0;
        game.screen = SCREEN_OVER;
        saveBest();
      }
    },

    // Words the board holds that the player has not woven yet.
    remainingWords() {
      return [...game.boardWords.keys()].filter((w) => !game.foundSet.has(w.toUpperCase()));
    },

    boardWordCount() {
      return game.boardWords.size;
    },

    // Rebuild a board from fixed letters (used by screenshot staging).
    setBoard(letters, thread) {
      game.letters = letters;
      game.boardWords = findWords(letters, 400);
      game.thread = thread;
      game.patterns = pickPatterns(createRandom(game.seed + game.panel), game.boardWords, thread, PATTERNS_PER_PANEL);
    },
  };
}
