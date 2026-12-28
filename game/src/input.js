// Keyboard, mouse and touch, translated into game intentions:
// aim the broom, charge the weight, release, sweep, call a shot, pause.
// The main module decides what each intention means in the current phase.

import { VIEW, screenToWorld } from './sheet-render.js';
import { layoutButtons, buttonAt } from './hud.js';

export function attachInput(canvas, state, actions) {
  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = VIEW.width / rect.width, scaleY = VIEW.height / rect.height;
    const src = event.touches ? event.touches[0] : event;
    return { x: (src.clientX - rect.left) * scaleX, y: (src.clientY - rect.top) * scaleY };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toCanvas(event);
    state.pointer = p;
    const hover = buttonAt(layoutButtons(state), p.x, p.y);
    state.hoverButton = hover ? hover.id : null;
    canvas.style.cursor = hover ? 'pointer' : 'crosshair';
    if (state.phase === 'aim' && !state.overlay) {
      const world = screenToWorld(p.x, p.y);
      // The broom lives down-sheet: clamp the aim to sane curling lines.
      if (world.x > 6) {
        state.aim.targetX = Math.max(10, Math.min(21, world.x));
        state.aim.targetY = Math.max(-3.1, Math.min(3.1, world.y));
        state.aim.freeAim = true;
      }
    }
    if (state.phase === 'sliding' && state.pointerDown) {
      // Wiggling adds a touch of extra sweeping, like real brush work.
      state.sweep.intensity = Math.min(1, state.sweep.intensity + 0.012);
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.focus();
    actions.unlockAudio();
    const p = toCanvas(event);
    state.pointer = p; state.pointerDown = true;
    const hit = buttonAt(layoutButtons(state), p.x, p.y);
    if (hit) { actions.button(hit.id); return; }
    if (state.overlay) return;
    if (state.phase === 'aim' && state.throwingTeam === 0) actions.beginCharge();
    else if (state.phase === 'sliding' && state.throwingTeam === 0) state.sweep.held = true;
  });

  function releasePointer() {
    state.pointerDown = false;
    state.sweep.held = false;
    if (state.phase === 'charge') actions.releaseDelivery();
  }
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('pointerleave', () => { state.hoverButton = null; });

  window.addEventListener('keydown', (event) => {
    if (event.repeat && event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') return;
    actions.unlockAudio();
    switch (event.code) {
      case 'Space':
        event.preventDefault();
        if (state.overlay === 'title') actions.button('play');
        else if (state.phase === 'aim' && state.throwingTeam === 0) actions.beginCharge();
        else if (state.phase === 'sliding' && state.throwingTeam === 0) state.sweep.held = true;
        break;
      case 'ArrowLeft': actions.nudgeAim(-0.05); break;
      case 'ArrowRight': actions.nudgeAim(0.05); break;
      case 'ArrowUp': actions.nudgeAim(0, -0.12); break;
      case 'ArrowDown': actions.nudgeAim(0, 0.12); break;
      case 'KeyA': case 'KeyD': actions.flipSpin(); break;
      case 'Digit1': actions.callShot('draw'); break;
      case 'Digit2': actions.callShot('guard'); break;
      case 'Digit3': actions.callShot('freeze'); break;
      case 'Digit4': actions.callShot('takeout'); break;
      case 'KeyT': actions.button('guide'); break;
      case 'KeyM': actions.button('sound'); break;
      case 'KeyH': actions.button('help'); break;
      case 'KeyP': case 'Escape':
        if (state.overlay) actions.button('closeOverlay');
        else actions.button('pause');
        break;
      case 'Enter':
        if (state.overlay === 'title') actions.button('play');
        else if (state.overlay === 'result') actions.button('rematch');
        break;
    }
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') {
      state.sweep.held = false;
      if (state.phase === 'charge') actions.releaseDelivery();
    }
  });

  // Fit the 1280x800 stage into the window, keeping the aspect.
  function fitCanvas() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
    canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  }
  window.addEventListener('resize', fitCanvas);
  fitCanvas();
}
