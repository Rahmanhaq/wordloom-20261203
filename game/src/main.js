// Boot and the one loop: input is read as it happens, the clock ticks while
// the game is on the play screen, and the renderer paints what is there.
// ?seed=N fixes the board. ?shot=title|play|pattern|win|panel (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { PANEL_SECONDS } from './config.js';
import { createGame, SCREEN_OVER, SCREEN_PANEL, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './game.js';
import { createRenderer, HOW_TO_HTML } from './render.js';
import { createInput } from './input.js';
import { isAdjacent, pathIsWord, pathWord } from './grid.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const ctrl = createGame(seed);
const s = ctrl.state;
const renderer = createRenderer(document);
let path = [];

ctrl.readBest();

function currentWord() {
  return path.length > 0 ? pathWord(s.letters, path) : '';
}

function refreshWord() {
  const word = currentWord();
  const valid = path.length >= 3 && pathIsWord(s.letters, path);
  renderer.setWordPreview(word, valid, valid && word.includes(s.thread));
}

function repaint() {
  renderer.drawAll(s, path, s.hintPath);
  refreshWord();
}

function setPath(next) {
  path = next;
  repaint();
}

function clearPath() {
  path = [];
  repaint();
}

function submitCurrent() {
  if (path.length === 0) return;
  const word = currentWord();
  const res = ctrl.submitPath(path);
  if (res.ok) {
    renderer.popup(`+${res.points}`, 'good');
    if (res.done > 0) renderer.popup(`Pattern woven! +${res.done * 100}`, 'gold');
  }
  renderer.setMessage(s.message, s.messageKind);
  path = [];
  repaint();
  if (s.screen === SCREEN_PANEL) showPanel();
  else if (s.screen === SCREEN_WIN) showWin();
  else if (s.screen === SCREEN_OVER) showOver();
}

function showTitle() {
  renderer.showOverlay(`
    <div class="overlay-card">
      <h1>WORDLOOM</h1>
      <p class="tagline">Weave the golden thread.</p>
      ${HOW_TO_HTML}
      <div class="overlay-actions">
        <button class="btn primary" data-action="start">Start weaving</button>
      </div>
      <p class="fine">Best score: <b>${s.best}</b> · 3 panels · 75 seconds each</p>
    </div>`);
}

function showPause() {
  renderer.showOverlay(`
    <div class="overlay-card">
      <h2>Paused</h2>
      <p>The loom waits. Your panel, score and clock are kept.</p>
      ${HOW_TO_HTML}
      <div class="overlay-actions">
        <button class="btn primary" data-action="resume">Keep weaving</button>
        <button class="btn" data-action="restart">Restart game</button>
      </div>
    </div>`);
}

function showPanel() {
  renderer.showOverlay(`
    <div class="overlay-card">
      <h2>Panel ${s.panel} woven!</h2>
      <p>Panel bonus <b>+150</b>. The tapestry grows — ${s.panelsDone} of 3 panels done.</p>
      <p>Score so far: <b>${s.score}</b> · Best: <b>${s.best}</b></p>
      <div class="overlay-actions">
        <button class="btn primary" data-action="next">Weave panel ${s.panel + 1}</button>
      </div>
    </div>`);
}

function showOver() {
  renderer.showOverlay(`
    <div class="overlay-card">
      <h2>Time's up!</h2>
      <p>The panel ran out of thread. You wove <b>${s.found.length}</b> word${s.found.length === 1 ? '' : 's'}
      for <b>${s.score}</b> points across ${s.panelsDone} panel${s.panelsDone === 1 ? '' : 's'}.</p>
      <p>Best: <b>${s.best}</b></p>
      <div class="overlay-actions">
        <button class="btn primary" data-action="restart">Weave again</button>
      </div>
    </div>`);
}

function showWin() {
  const words = s.found.map((f) => f.word).join(', ');
  renderer.showOverlay(`
    <div class="overlay-card">
      <h2>Tapestry complete!</h2>
      <p>Three panels woven into one tapestry. Final score: <b>${s.score}</b> · Best: <b>${s.best}</b></p>
      <p>Best streak: <b>${s.bestStreak}</b> · Words woven: <b>${s.found.length}</b></p>
      <p class="fine">${words}</p>
      <div class="overlay-actions">
        <button class="btn primary" data-action="restart">Weave another</button>
      </div>
    </div>`);
}

function startGame() {
  ctrl.startGame();
  path = [];
  renderer.hideOverlay();
  renderer.buildBoard(s.letters);
  renderer.setMessage('Drag across touching tiles to spell a word.', '');
  repaint();
}

// ---- input wiring ----
const input = createInput(renderer.gridEl, {
  startPath(i) {
    if (s.screen !== SCREEN_PLAY) return;
    ctrl.clearHint();
    path = [i];
    repaint();
  },
  extendPath(i) {
    if (s.screen !== SCREEN_PLAY || path.length === 0) return;
    const last = path[path.length - 1];
    if (i === last) return;
    // Tapping back along the path unwinds it.
    const backAt = path.indexOf(i);
    if (backAt >= 0) {
      path = path.slice(0, backAt + 1);
      repaint();
      return;
    }
    if (isAdjacent(last, i) && !path.includes(i)) {
      path.push(i);
      repaint();
    }
  },
  endPath() {
    if (path.length >= 3) submitCurrent();
    else if (path.length > 0) {
      renderer.setMessage('Too short — weave at least 3 letters.', 'bad');
      path = [];
      repaint();
    }
  },
  cancelPath() {
    path = [];
    repaint();
  },
  key(action) {
    if (action === 'start') {
      if (s.screen === SCREEN_TITLE || s.screen === SCREEN_OVER || s.screen === SCREEN_WIN) startGame();
      else if (s.screen === SCREEN_PANEL) {
        ctrl.nextPanel();
        path = [];
        renderer.hideOverlay();
        renderer.buildBoard(s.letters);
        repaint();
      }
      return;
    }
    if (s.screen === SCREEN_PLAY) {
      if (action === 'submit') submitCurrent();
      else if (action === 'back') {
        path = path.slice(0, -1);
        repaint();
      } else if (action === 'clear') {
        path = [];
        repaint();
      } else if (action === 'hint') {
        const hint = ctrl.hint();
        if (hint) {
          renderer.setMessage(s.message, s.messageKind);
          repaint();
        } else renderer.setMessage('No hints left.', 'bad');
      } else if (action === 'shuffle') {
        if (ctrl.shuffle()) {
          path = [];
          renderer.buildBoard(s.letters);
          renderer.setMessage(s.message, s.messageKind);
          repaint();
        } else renderer.setMessage('No shuffles left this panel.', 'bad');
      } else if (action === 'pause') {
        ctrl.pause();
        showPause();
      }
    } else if (action === 'pause' && s.screen === SCREEN_PAUSED) {
      ctrl.resume();
      renderer.hideOverlay();
    }
  },
});

// Overlay + toolbar buttons (event delegation, one listener for all).
document.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  if (action === 'start' || action === 'restart') startGame();
  else if (action === 'resume') {
    ctrl.resume();
    renderer.hideOverlay();
  } else if (action === 'next') {
    ctrl.nextPanel();
    path = [];
    renderer.hideOverlay();
    renderer.buildBoard(s.letters);
    renderer.setMessage('New panel — new thread, new patterns.', '');
    repaint();
  } else if (action === 'help') {
    if (s.screen === SCREEN_PLAY) {
      ctrl.pause();
      showPause();
    }
  } else if (action === 'submit') submitCurrent();
  else if (action === 'clear') {
    path = [];
    repaint();
  } else if (action === 'hint') {
    if (s.screen === SCREEN_PLAY) {
      const hint = ctrl.hint();
      if (hint) {
        renderer.setMessage(s.message, s.messageKind);
        repaint();
      } else renderer.setMessage('No hints left.', 'bad');
    }
  } else if (action === 'shuffle') {
    if (s.screen === SCREEN_PLAY) {
      if (ctrl.shuffle()) {
        path = [];
        renderer.buildBoard(s.letters);
        renderer.setMessage(s.message, s.messageKind);
        repaint();
      } else renderer.setMessage('No shuffles left this panel.', 'bad');
    }
  } else if (action === 'pause') {
    if (s.screen === SCREEN_PLAY) {
      ctrl.pause();
      showPause();
    }
  }
});

// ---- boot ----
function runShot(name) {
  const scene = stageShot(name, { ctrl, renderer, setPath });
  renderer.buildBoard(s.letters);
  repaint();
  if (scene.screen === SCREEN_TITLE) showTitle();
  else if (scene.screen === SCREEN_WIN) showWin();
  else if (scene.screen === SCREEN_PANEL) showPanel();
  let painted = 0;
  function paint() {
    repaint();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  ctrl.startGame();
  renderer.buildBoard(s.letters);
  showTitle();
  repaint();
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    const before = s.screen;
    ctrl.tick(dt);
    if (s.screen !== before) {
      if (s.screen === SCREEN_OVER) showOver();
      else if (s.screen === SCREEN_WIN) showWin();
      repaint();
    } else if (s.screen === SCREEN_PLAY) {
      // The clock bar moves every frame; the rest repaints on change.
      const secs = Math.max(0, Math.ceil(s.timeLeft));
      document.getElementById('timer-text').textContent = `${secs}s`;
      document.getElementById('timer-fill').style.width = `${Math.max(0, (s.timeLeft / PANEL_SECONDS) * 100)}%`;
      document.getElementById('timer-fill').classList.toggle('low', s.timeLeft <= 15);
    }
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
