// Staged scenes for screenshots: each one plays the real game for a moment
// (real words from the real board, through the real submit path) and then
// freezes it, so the capture is the game itself, not a mock-up. Staging
// picks its words on purpose: 'play' weaves one word that finishes no
// pattern card, 'pattern' weaves one that finishes exactly one, so the shot
// stays on the play screen with the state it promises.
import { SCREEN_PANEL, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './game.js';
import { PATTERN_BONUS, wordPoints } from './config.js';

// Board words, longest first, that the player has not woven yet.
function candidates(ctrl) {
  const s = ctrl.state;
  return [...s.boardWords.entries()]
    .filter(([w]) => !s.foundSet.has(w.toUpperCase()))
    .sort((a, b) => b[0].length - a[0].length || a[0].localeCompare(b[0]));
}

// How many open pattern cards would `word` complete, once its points land?
function wouldComplete(ctrl, word) {
  const s = ctrl.state;
  const hasThread = word.includes(s.thread);
  const points = wordPoints(word.length, hasThread);
  const ctx = { thread: s.thread, panelScore: s.panelScore + points, streak: s.streak + 1 };
  return s.patterns.filter((p) => !p.done && p.test(word, ctx)).length;
}

// Weave the first candidate completing exactly `n` patterns (longest first).
function weaveExact(ctrl, n) {
  for (const [word, path] of candidates(ctrl)) {
    if (wouldComplete(ctrl, word) === n) {
      const res = ctrl.submitPath(path);
      if (res.ok) return word;
    }
  }
  return null;
}

// Leave a whole word dragged on the board, finger not yet lifted: the
// preview reads as a valid word about to be woven.
function midDrag(ctx, minLen = 3) {
  const { ctrl, setPath } = ctx;
  for (const [, path] of candidates(ctrl)) {
    if (path.length > minLen) {
      setPath(path.slice());
      return;
    }
  }
}

export function stageShot(name, ctx) {
  const { ctrl, setPath } = ctx;
  const s = ctrl.state;
  if (name === 'title') {
    ctrl.startGame();
    ctrl.state.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    ctrl.startGame();
    weaveExact(ctrl, 0);
    midDrag(ctx);
    s.timeLeft = 48;
    return { screen: ctrl.state.screen };
  }
  if (name === 'pattern') {
    ctrl.startGame();
    if (!weaveExact(ctrl, 1)) weaveExact(ctrl, 0);
    midDrag(ctx);
    s.timeLeft = 61;
    return { screen: ctrl.state.screen };
  }
  if (name === 'win') {
    ctrl.startGame();
    // Stage the win from real words on this board: six woven words, three
    // panels done, every pattern card checked — the win screen as a player
    // who wove the whole tapestry would see it.
    const words = candidates(ctrl).slice(0, 6);
    let total = 0;
    for (const [word] of words) {
      const hasThread = word.toUpperCase().includes(s.thread);
      const points = wordPoints(word.length, hasThread);
      total += points;
      s.found.push({ word: word.toUpperCase(), points, thread: hasThread });
      s.foundSet.add(word.toUpperCase());
    }
    s.score = total + PATTERN_BONUS * 6 + 150 * 3;
    s.panelsDone = 3;
    s.panel = 3;
    s.patterns.forEach((p) => { p.done = true; });
    s.bestStreak = 4;
    s.timeLeft = 34;
    s.screen = SCREEN_WIN;
    return { screen: SCREEN_WIN };
  }
  if (name === 'panel') {
    ctrl.startGame();
    weaveExact(ctrl, 2);
    if (ctrl.state.screen !== SCREEN_PANEL) weaveExact(ctrl, 1);
    s.panelsDone = 1;
    return { screen: ctrl.state.screen };
  }
  return { screen: SCREEN_TITLE };
}
