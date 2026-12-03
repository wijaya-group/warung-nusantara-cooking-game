// input.js — keyboard and mouse input for Warung Nusantara 3D.
// Keyboard: 1-0, -, =, Q, W pick ingredients; SPACE finishes cooking or
// serves; P pauses; R restarts; M mutes. Mouse: click ingredient buttons,
// order tickets, stations and the 3D bowls / wok / grill on the canvas.
import { INGREDIENT_BY_KEY } from './config.js';

export function bindInput(canvas, handlers) {
  const onKey = (e) => {
    if (e.repeat) return;
    const key = e.key.toLowerCase();
    if (key === ' ') { e.preventDefault(); handlers.onAction(); return; }
    if (key === 'enter') { handlers.onAction(); return; }
    if (key === 'p') { handlers.onPause(); return; }
    if (key === 'r') { handlers.onRestart(); return; }
    if (key === 'm') { handlers.onMute(); return; }
    const ing = INGREDIENT_BY_KEY[key];
    if (ing) { handlers.onIngredient(ing.id); return; }
  };
  window.addEventListener('keydown', onKey);

  const onPointer = (e) => {
    if (e.button !== 0) return;
    handlers.onCanvasPick(e.clientX, e.clientY);
  };
  canvas.addEventListener('pointerdown', onPointer);

  return function unbind() {
    window.removeEventListener('keydown', onKey);
    canvas.removeEventListener('pointerdown', onPointer);
  };
}

// Context action: what SPACE / ENTER does depends on the phase.
export function actionForPhase(world) {
  if (world.phase === 'title') return 'start';
  if (world.phase === 'playing' && world.cook) return 'finishCook';
  if (world.phase === 'playing' && world.plate.ready) return 'serve';
  if (world.phase === 'dayComplete') return 'nextDay';
  if (world.phase === 'gameover') return 'restart';
  if (world.phase === 'paused') return 'resume';
  return 'none';
}
