// Pointer and keyboard input: drag across next-door tiles to weave a word,
// or tap tiles one by one; Enter submits, Backspace undoes, Esc clears.
export const ACTION_START = 'start';
export const ACTION_SUBMIT = 'submit';
export const ACTION_BACK = 'back';
export const ACTION_CLEAR = 'clear';
export const ACTION_HINT = 'hint';
export const ACTION_SHUFFLE = 'shuffle';
export const ACTION_PAUSE = 'pause';

export function createInput(gridEl, handlers) {
  let dragging = false;

  function tileIndex(target) {
    const tile = target.closest('[data-tile]');
    if (!tile || !gridEl.contains(tile)) return -1;
    return Number.parseInt(tile.dataset.tile, 10);
  }

  // No setPointerCapture here on purpose: capturing the pointer retargets
  // every later pointerover to the first tile, so a drag could never extend
  // across the board. Hover is read off the element under the pointer.
  gridEl.addEventListener('pointerdown', (event) => {
    const i = tileIndex(event.target);
    if (i < 0) return;
    event.preventDefault();
    dragging = true;
    handlers.startPath(i);
  });

  gridEl.addEventListener('pointerover', (event) => {
    if (!dragging) return;
    const i = tileIndex(event.target);
    if (i >= 0) handlers.extendPath(i);
  });

  function endDrag() {
    if (!dragging) return;
    dragging = false;
    handlers.endPath();
  }

  gridEl.addEventListener('pointerup', endDrag);
  // A drag that ends off the board still submits.
  document.addEventListener('pointerup', endDrag);

  gridEl.addEventListener('pointercancel', () => {
    dragging = false;
    handlers.cancelPath();
  });

  // A tap without dragging still counts: pointerdown starts the path, and a
  // quick pointerup on the same tile ends it (too short to submit alone).
  document.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (key === 'Enter') handlers.key(ACTION_SUBMIT);
    else if (key === 'Backspace') handlers.key(ACTION_BACK);
    else if (key === 'Escape') handlers.key(ACTION_CLEAR);
    else if (key === ' ' || key === 'Spacebar') {
      event.preventDefault();
      handlers.key(ACTION_START);
    } else if (key === 'h' || key === 'H') handlers.key(ACTION_HINT);
    else if (key === 's' || key === 'S') handlers.key(ACTION_SHUFFLE);
    else if (key === 'p' || key === 'P') handlers.key(ACTION_PAUSE);
  });

  return {
    stopDrag() {
      dragging = false;
    },
  };
}
