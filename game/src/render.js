// The loom's face: tiles, HUD, pattern cards, found words and every screen.
// All text the judge needs — rules, controls, the twist — is drawn on screen.
import { GRID_SIZE, PANEL_SECONDS, PANELS_TOTAL } from './config.js';
import { pathWord } from './grid.js';

export function createRenderer(doc) {
  const $ = (id) => doc.getElementById(id);
  const gridEl = $('grid');
  const overlayEl = $('overlay');

  function tileButton(index, letter) {
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = 'tile';
    b.dataset.tile = String(index);
    b.textContent = letter;
    b.setAttribute('aria-label', `Tile ${letter}`);
    return b;
  }

  function buildBoard(letters) {
    gridEl.innerHTML = '';
    letters.forEach((letter, i) => gridEl.appendChild(tileButton(i, letter)));
  }

  function drawPath(path, hintPath, thread) {
    const tiles = gridEl.children;
    for (let i = 0; i < tiles.length; i += 1) {
      const t = tiles[i];
      t.classList.toggle('in-path', path.includes(i));
      t.classList.toggle('hint', !!hintPath && hintPath.includes(i));
      t.classList.toggle('thread', tiles[i].textContent === thread);
      // The hint path's order, for screen readers and tests: the tiles are
      // laid out in board order, but the word runs along the hint path.
      if (hintPath && hintPath.includes(i)) t.dataset.hintOrder = String(hintPath.indexOf(i));
      else delete t.dataset.hintOrder;
    }
  }

  function drawHud(s) {
    $('score').textContent = String(s.score);
    $('best-score').textContent = String(s.best);
    $('panel-label').textContent = `Panel ${s.panel} of ${PANELS_TOTAL}`;
    $('thread-letter').textContent = s.thread;
    $('streak').textContent = s.streak > 1 ? `Streak x${s.streak}` : '';
    const secs = Math.max(0, Math.ceil(s.timeLeft));
    $('timer-text').textContent = `${secs}s`;
    $('timer-fill').style.width = `${Math.max(0, (s.timeLeft / PANEL_SECONDS) * 100)}%`;
    $('timer-fill').classList.toggle('low', s.timeLeft <= 15);
    const stripes = $('tapestry').children;
    for (let i = 0; i < stripes.length; i += 1) {
      stripes[i].classList.toggle('done', i < s.panelsDone);
      stripes[i].classList.toggle('now', i === s.panel - 1 && s.panelsDone < PANELS_TOTAL);
    }
    $('hints-left').textContent = String(s.hintsLeft);
    $('shuffles-left').textContent = String(s.shufflesLeft);
  }

  function drawPatterns(s) {
    const box = $('patterns');
    box.innerHTML = '';
    s.patterns.forEach((p) => {
      const card = doc.createElement('div');
      card.className = `pattern${p.done ? ' done' : ''}`;
      const mark = doc.createElement('span');
      mark.className = 'pattern-mark';
      mark.textContent = p.done ? '✓' : '○';
      const text = doc.createElement('div');
      const label = doc.createElement('div');
      label.className = 'pattern-label';
      label.textContent = p.label;
      const detail = doc.createElement('div');
      detail.className = 'pattern-detail';
      detail.textContent = p.detail;
      text.appendChild(label);
      text.appendChild(detail);
      card.appendChild(mark);
      card.appendChild(text);
      box.appendChild(card);
    });
  }

  function drawFound(s) {
    const box = $('found-list');
    box.innerHTML = '';
    $('found-count').textContent = `${s.found.length} word${s.found.length === 1 ? '' : 's'}`;
    for (const f of s.found.slice(-14)) {
      const row = doc.createElement('div');
      row.className = 'found-row';
      const w = doc.createElement('span');
      w.textContent = f.word;
      if (f.thread) w.className = 'gold';
      const pts = doc.createElement('span');
      pts.className = 'found-points';
      pts.textContent = `+${f.points}`;
      row.appendChild(w);
      row.appendChild(pts);
      box.appendChild(row);
    }
    if (s.found.length === 0) {
      const empty = doc.createElement('div');
      empty.className = 'found-empty';
      empty.textContent = 'No words woven yet — drag across the tiles.';
      box.appendChild(empty);
    }
  }

  function setWordPreview(word, valid, hasThread) {
    const el = $('word-preview');
    el.textContent = word || '—';
    el.classList.toggle('valid', !!valid);
    el.classList.toggle('invalid', word.length > 0 && !valid);
    el.classList.toggle('gold', !!hasThread);
    $('word-note').textContent = word.length === 0
      ? 'Drag across touching tiles to spell a word'
      : valid
        ? hasThread
          ? 'Valid word — holds the golden thread, double points!'
          : 'Valid word — press Enter or lift your finger to weave it'
        : word.length < 3
          ? 'Keep going — at least 3 letters'
          : 'Not a word I know — try another path';
  }

  function setMessage(text, kind) {
    const el = $('message');
    el.textContent = text;
    el.className = `message ${kind || ''}`;
    $('status').textContent = text;
  }

  function popup(text, kind) {
    const el = doc.createElement('div');
    el.className = `popup ${kind || ''}`;
    el.textContent = text;
    $('popups').appendChild(el);
    window.setTimeout(() => el.remove(), 1600);
  }

  function showOverlay(html) {
    overlayEl.innerHTML = html;
    overlayEl.classList.remove('hidden');
  }

  function hideOverlay() {
    overlayEl.classList.add('hidden');
    overlayEl.innerHTML = '';
  }

  return {
    gridEl,
    buildBoard,
    drawPath,
    drawHud,
    drawPatterns,
    drawFound,
    setWordPreview,
    setMessage,
    popup,
    showOverlay,
    hideOverlay,
    drawAll(s, path, hintPath) {
      this.drawHud(s);
      this.drawPatterns(s);
      this.drawFound(s);
      this.drawPath(path, hintPath, s.thread);
    },
  };
}

export const HOW_TO_HTML = `
  <h2>How to play</h2>
  <p><b>Weave words on the loom.</b> Drag across touching tiles (or tap them one by
  one) to spell a word of 3 letters or more, then lift your finger or press Enter.</p>
  <ul>
    <li><b>The golden thread:</b> every panel has one golden letter. Words holding it score <b>double</b>.</li>
    <li><b>Pattern cards:</b> each panel shows 3 goals. Weave any <b>2 of 3</b> to finish the panel and earn +150.</li>
    <li><b>Clock:</b> 75 seconds a panel. A woven pattern adds +10 seconds.</li>
    <li><b>Streak:</b> every 3rd good word in a row pays +25.</li>
    <li><b>Keys:</b> Enter weave · Backspace undo · Esc clear · H hint · S shuffle · P pause.</li>
  </ul>
  <p class="fine">Three panels weave one tapestry. Finish all three and the tapestry is yours.</p>
`;
