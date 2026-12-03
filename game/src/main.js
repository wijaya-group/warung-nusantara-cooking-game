// main.js — boot and game loop for Warung Nusantara 3D. Owns the HUD,
// wires input to the world, drains world events into sounds, and runs the
// deterministic screenshot staging when ?shot= is present.
import { createKitchen } from './render3d.js';
import {
  createWorld, startGame, startDay, selectOrder, addIngredient, finishCook,
  serveOrder, togglePause, tick, selectedOrder, plateDish, plateComplete,
  nextStep, endDay,
} from './world.js';
import {
  INGREDIENTS, INGREDIENT_BY_ID, DISHES, DISH_BY_ID, STATIONS,
  PERFECT_WINDOW, GOOD_WINDOW, formatRupiah, formatClock, MAX_LIVES,
} from './config.js';
import { bindInput, actionForPhase } from './input.js';
import { ensureAudio, setMuted, isMuted, playSound, startMusic, stopMusic } from './audio.js';
import { stageShot, SHOT_CLOCK } from './shots.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') || 1);

const canvas = document.getElementById('scene');
const kitchen = createKitchen(canvas);

let world = createWorld(SEED);
let clock = 0;
let bestScore = 0;
if (!SHOT) {
  try { bestScore = Number(localStorage.getItem('warung-best') || 0); } catch (e) { bestScore = 0; }
}

const $ = (id) => document.getElementById(id);

// ---------- HUD ----------
function updateChips() {
  $('day-chip').textContent = world.day;
  $('clock-chip').textContent = formatClock(world.dayTimeLeft);
  $('clock-chip').parentElement.classList.toggle('warn', world.dayTimeLeft <= 30 && world.phase === 'playing');
  $('target-chip').textContent = formatRupiah(world.dayTarget);
  $('lives-chip').innerHTML = '&hearts;'.repeat(world.lives) + '<span style="opacity:0.3">' + '&hearts;'.repeat(Math.max(0, MAX_LIVES - world.lives)) + '</span>';
  $('combo-chip').textContent = 'x' + (1 + Math.min(world.combo, 8));
  $('revenue-chip').textContent = formatRupiah(world.revenue);
  $('score-chip').textContent = world.score.toLocaleString('en-US');
  $('served-count').textContent = world.served;
  $('lost-count').textContent = world.lost;
  $('rush-banner').style.display = world.rushHour && world.phase === 'playing' ? 'block' : 'none';
}

let lastOrdersSig = '';
function renderOrders() {
  const dish = plateDish(world);
  const sig = world.orders.map((o) => o.id + ':' + o.dishId + ':' + (o.vip ? 1 : 0) + ':' + Math.ceil(o.patience)).join('|')
    + '#sel' + world.selectedOrderId + '#steps' + (dish ? world.plate.stepsDone.length : 0);
  const list = $('orders-list');
  if (sig !== lastOrdersSig) {
    lastOrdersSig = sig;
    list.innerHTML = '';
    world.orders.forEach((order, idx) => {
      const d = DISH_BY_ID[order.dishId];
      const ticket = document.createElement('div');
      ticket.className = 'ticket' + (order.id === world.selectedOrderId ? ' selected' : '') + (order.vip ? ' vip' : '');
      const stepsHtml = d.steps.map((step, i) => {
        const done = world.plate.orderId === order.id && i < world.plate.stepsDone.length;
        const perfect = done && world.plate.stepsDone[i].quality === 'perfect';
        const next = world.plate.orderId === order.id && i === world.plate.stepsDone.length;
        const ing = INGREDIENT_BY_ID[step.ing];
        return '<span class="step-dot' + (done ? ' done' + (perfect ? ' perfect' : '') : '') + (next ? ' next' : '')
          + '" style="' + (done ? '' : 'background:' + ing.chip + ';color:rgba(0,0,0,0.55)') + '" title="' + ing.name + '">'
          + (done ? '&#10003;' : (i + 1)) + '</span>';
      }).join('');
      const frac = Math.max(0, order.patience / order.patienceMax);
      const barClass = frac < 0.25 ? 'low' : frac < 0.5 ? 'mid' : '';
      ticket.innerHTML =
        '<div class="t-head"><span class="t-name">#' + (idx + 1) + ' ' + d.name.toUpperCase()
        + (order.vip ? ' <span class="vip-badge">VIP</span>' : '') + '</span>'
        + '<span class="t-price">' + formatRupiah(d.price) + '</span></div>'
        + '<div class="t-sub">' + d.sub + (d.steps.some((s) => s.cook) ? ' &bull; flame steps: cook at a station' : '') + '</div>'
        + '<div class="t-steps">' + stepsHtml + '</div>'
        + '<div class="t-patience ' + barClass + '"><div style="width:' + Math.round(frac * 100) + '%"></div></div>'
        + '<div class="t-timer">' + Math.ceil(order.patience) + 's left</div>';
      ticket.addEventListener('click', () => {
        ensureAudio();
        if (selectOrder(world, order.id)) playSound('click');
      });
      list.appendChild(ticket);
    });
    for (let i = world.orders.length; i < 3; i++) {
      const empty = document.createElement('div');
      empty.className = 'empty-slot';
      empty.textContent = 'Waiting for the next customer…';
      list.appendChild(empty);
    }
  } else {
    // Only the patience bars and timers move every frame.
    const tickets = list.querySelectorAll('.ticket');
    world.orders.forEach((order, i) => {
      const t = tickets[i];
      if (!t) return;
      const frac = Math.max(0, order.patience / order.patienceMax);
      const bar = t.querySelector('.t-patience');
      const fill = bar.querySelector('div');
      fill.style.width = Math.round(frac * 100) + '%';
      bar.className = 't-patience ' + (frac < 0.25 ? 'low' : frac < 0.5 ? 'mid' : '');
      t.querySelector('.t-timer').textContent = Math.ceil(order.patience) + 's left';
    });
  }
}

let lastMenuDay = 0;
function renderMenu() {
  if (world.day === lastMenuDay) return;
  lastMenuDay = world.day;
  const list = $('menu-list');
  list.innerHTML = '';
  DISHES.forEach((d) => {
    const locked = d.unlockDay > world.day;
    const row = document.createElement('div');
    row.className = 'menu-row' + (locked ? ' locked' : '');
    const steps = d.steps.map((s) => {
      const ing = INGREDIENT_BY_ID[s.ing];
      return (s.cook ? '<span class="cook">&#9832; ' + ing.name + '</span>' : ing.name);
    }).join(' &rsaquo; ');
    row.innerHTML = '<div class="m-head"><span>' + d.name + (locked ? ' &#128274; Day ' + d.unlockDay : '')
      + '</span></div>'
      + '<div class="m-sub">' + d.sub + ' &bull; <span class="m-price">' + formatRupiah(d.price) + '</span></div>'
      + '<div class="m-steps">' + steps + '</div>';
    list.appendChild(row);
  });
}

let lastIngSig = '';
function renderIngredients() {
  const step = nextStep(world);
  const nextId = step ? step.ing : '';
  const sig = nextId + '#' + world.phase + '#' + (world.cook ? world.cook.station : '');
  const grid = $('ing-grid');
  if (sig !== lastIngSig) {
    lastIngSig = sig;
    grid.innerHTML = '';
    INGREDIENTS.forEach((ing) => {
      const btn = document.createElement('button');
      btn.className = 'ing-btn' + (ing.id === nextId ? ' next-step' : '');
      btn.innerHTML = '<span class="dot" style="background:' + ing.chip + '"></span>'
        + '<span class="ing-name">' + ing.name + '</span>'
        + '<span class="ing-key">' + ing.key.toUpperCase() + '</span>';
      btn.addEventListener('click', () => {
        ensureAudio();
        if (addIngredient(world, ing.id)) playSound('add');
        else if (world.phase === 'playing') playSound('wrong');
      });
      grid.appendChild(btn);
    });
  }
}

function renderStation() {
  const panel = $('station-panel');
  if (!world.cook) { panel.style.display = 'none'; return; }
  panel.style.display = 'block';
  const station = STATIONS[world.cook.station];
  $('station-name').textContent = station.name.toUpperCase() + ' — ' + station.verb.toUpperCase()
    + ' THE ' + INGREDIENT_BY_ID[world.cook.ing].name.toUpperCase();
  const perfectLeft = (0.5 - PERFECT_WINDOW) * 100;
  const perfectWidth = PERFECT_WINDOW * 2 * 100;
  const goodLeft = (0.5 - GOOD_WINDOW) * 100;
  const goodWidth = GOOD_WINDOW * 2 * 100;
  $('station-perfect').style.left = perfectLeft + '%';
  $('station-perfect').style.width = perfectWidth + '%';
  $('station-good').style.left = goodLeft + '%';
  $('station-good').style.width = goodWidth + '%';
  $('station-needle').style.left = 'calc(' + (world.cook.needle * 100) + '% - 2px)';
}

function renderServe() {
  const btn = $('serve-btn');
  const label = $('serve-label');
  const sub = $('serve-sub');
  if (world.phase !== 'playing') {
    btn.classList.remove('ready');
    label.textContent = 'WARUNG NUSANTARA';
    sub.textContent = 'The kitchen is waiting';
    return;
  }
  const dish = plateDish(world);
  if (!dish) {
    btn.classList.remove('ready');
    label.textContent = 'PICK AN ORDER';
    sub.textContent = 'Click a ticket on the order board';
    return;
  }
  if (world.plate.ready) {
    btn.classList.add('ready');
    label.textContent = 'SERVE!  ' + dish.name.toUpperCase();
    sub.textContent = 'Plate complete — press SPACE or click to serve';
  } else {
    btn.classList.remove('ready');
    const step = nextStep(world);
    label.textContent = dish.name.toUpperCase() + '  ' + world.plate.stepsDone.length + '/' + dish.steps.length;
    sub.textContent = step
      ? 'Next: ' + INGREDIENT_BY_ID[step.ing].name + (step.cook ? '  (cook at the ' + step.cook + ')' : '')
      : 'Add the next ingredient';
  }
}

let lastToastSig = '';
function renderToasts() {
  const sig = world.toasts.map((t) => t.text).join('|');
  if (sig === lastToastSig) return;
  lastToastSig = sig;
  const wrap = $('toast-wrap');
  wrap.innerHTML = '';
  world.toasts.forEach((t) => {
    const div = document.createElement('div');
    div.className = 'toast ' + (t.kind === 'good' ? 'good' : t.kind === 'bad' ? 'bad' : '');
    div.textContent = t.text;
    wrap.appendChild(div);
  });
}

let lastPhase = '';
function renderOverlays() {
  if (world.phase === lastPhase) return;
  const prev = lastPhase;
  lastPhase = world.phase;
  $('title-overlay').classList.toggle('hidden', world.phase !== 'title');
  $('day-overlay').classList.toggle('hidden', world.phase !== 'dayComplete');
  $('over-overlay').classList.toggle('hidden', world.phase !== 'gameover');
  $('pause-overlay').classList.toggle('hidden', world.phase !== 'paused');
  if (world.phase === 'dayComplete' && world.daySummary) {
    const s = world.daySummary;
    $('day-title').textContent = 'DAY ' + s.day + ' COMPLETE!';
    $('day-stars').innerHTML = '&#9733;'.repeat(s.stars) + '<span style="opacity:0.25">' + '&#9733;'.repeat(3 - s.stars) + '</span>';
    // Show the next day's unlocks in the pixels: the depth system (new
    // dishes each day) is visible on the results card itself.
    const unlocks = DISHES.filter((d) => d.unlockDay === s.day + 1);
    $('day-unlocks').innerHTML = unlocks.length
      ? '&#127881; NEW ON DAY ' + (s.day + 1) + ': <span>' + unlocks.map((d) => d.name.toUpperCase()).join(' &bull; ') + '</span>'
      : '';
    $('day-summary').innerHTML =
      stat('SERVED', s.served) + stat('REVENUE', formatRupiah(s.revenue))
      + stat('TARGET', formatRupiah(s.target)) + stat('SCORE', s.score.toLocaleString('en-US'));
    $('next-day-btn').textContent = 'START DAY ' + (s.day + 1) + ' \u25B6';
    $('day-note').textContent = 'Day ' + (s.day + 1) + ' brings new dishes and a bigger target. Keep the wok hot!';
  }
  if (world.phase === 'gameover') {
    $('over-title').textContent = world.lives <= 0 ? 'WARUNG CLOSED' : 'DAY TARGET MISSED';
    $('over-reason').textContent = world.gameOverReason || 'The crowd has gone home.';
    $('over-summary').innerHTML =
      stat('SCORE', world.score.toLocaleString('en-US')) + stat('SERVED', world.served)
      + stat('REVENUE', formatRupiah(world.revenue)) + stat('BEST COMBO', 'x' + Math.max(1, world.bestCombo));
  }
  if (world.phase === 'title') {
    $('best-line').textContent = 'Best score: ' + bestScore.toLocaleString('en-US')
      + ' \u2022 3 lives \u2022 Serve the daily target to pass each day';
  }
  function stat(lbl, val) {
    return '<div class="stat"><div class="lbl">' + lbl + '</div><div class="val">' + val + '</div></div>';
  }
}

function renderHUD() {
  updateChips();
  renderOrders();
  renderMenu();
  renderIngredients();
  renderStation();
  renderServe();
  renderToasts();
  renderOverlays();
}

// ---------- events -> sounds ----------
function drainEvents() {
  for (const ev of world.events) {
    switch (ev.type) {
      case 'add': playSound('add'); break;
      case 'wrong': playSound('wrong'); break;
      case 'cookStart': playSound('cookStart'); break;
      case 'cooked': playSound(ev.detail.quality === 'perfect' ? 'cookedPerfect' : 'cookedGood'); break;
      case 'burnt': playSound('burnt'); break;
      case 'ready': playSound('ready'); break;
      case 'serve': playSound('serve'); break;
      case 'order': playSound('order'); break;
      case 'expire': playSound('expire'); break;
      case 'dayComplete': playSound('dayComplete'); break;
      case 'gameover': playSound('gameOver'); break;
      default: break;
    }
  }
  world.events.length = 0;
}

// ---------- actions ----------
function doAction() {
  ensureAudio();
  const action = actionForPhase(world);
  if (action === 'start') {
    startGame(world);
    playSound('serve');
    startMusic();
  } else if (action === 'finishCook') {
    const q = finishCook(world);
    if (q === 'perfect') playSound('cookedPerfect');
    else if (q === 'good') playSound('cookedGood');
    else if (q) playSound('burnt');
  } else if (action === 'serve') {
    serveOrder(world);
  } else if (action === 'nextDay') {
    startDay(world, world.day + 1);
    world.phase = 'playing';
    playSound('serve');
  } else if (action === 'restart') {
    startGame(world);
    playSound('serve');
  } else if (action === 'resume') {
    togglePause(world);
    playSound('click');
  }
}

function doPause() {
  if (world.phase === 'playing' || world.phase === 'paused') {
    togglePause(world);
    playSound('click');
    if (world.phase === 'paused') stopMusic(); else startMusic();
  }
}

function doRestart() {
  ensureAudio();
  startGame(world);
  playSound('serve');
  startMusic();
}

function doMute() {
  setMuted(!isMuted());
  $('mute-btn').innerHTML = isMuted() ? '&#128263;' : '&#128266;';
}

// ---------- wiring ----------
$('start-btn').addEventListener('click', doAction);
$('next-day-btn').addEventListener('click', doAction);
$('restart-btn').addEventListener('click', doRestart);
$('resume-btn').addEventListener('click', doPause);
$('mute-btn').addEventListener('click', doMute);
$('serve-btn').addEventListener('click', () => {
  ensureAudio();
  if (world.phase === 'playing' && world.cook) { doAction(); return; }
  if (world.phase === 'playing' && world.plate.ready) serveOrder(world);
});
bindInput(canvas, {
  onAction: doAction,
  onPause: doPause,
  onRestart: doRestart,
  onMute: doMute,
  onIngredient: (id) => {
    ensureAudio();
    if (addIngredient(world, id)) playSound('add');
    else if (world.phase === 'playing') playSound('wrong');
  },
  onCanvasPick: (x, y) => {
    ensureAudio();
    const pick = kitchen.pickAt(x, y);
    if (!pick) return;
    if (pick.type === 'ingredient') {
      if (addIngredient(world, pick.id)) playSound('add');
      else if (world.phase === 'playing') playSound('wrong');
    } else if (pick.type === 'station') {
      if (world.cook && world.cook.station === pick.id) doAction();
    } else if (pick.type === 'plate') {
      if (world.phase === 'playing' && world.plate.ready) serveOrder(world);
    }
  },
});

function onResize() {
  kitchen.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);
onResize();

// ---------- test / debug hooks ----------
window.__warung = {
  get world() { return world; },
  get phase() { return world.phase; },
  get score() { return world.score; },
  step(dt) {
    tick(world, dt);
    clock += dt;
    kitchen.update(world, clock, true);
    renderHUD();
    drainEvents();
  },
  addIngredient(id) { return addIngredient(world, id); },
  finishCook() { return finishCook(world); },
  serve() { return serveOrder(world); },
  start() { startGame(world); },
  select(id) { return selectOrder(world, id); },
  errors() { return window.__errs || []; },
};

// ---------- boot ----------
if (SHOT) {
  // Deterministic screenshot staging: fresh world, fixed clock, one render.
  world = stageShot(world, SHOT, SEED);
  kitchen.forcePlateRebuild(world);
  // The cover shot hides the 3D fascia sign before the frozen render, so
  // it never collides with the title ribbon; the serve shot hides it too,
  // so the ready toast and the rush banner never cut its text in half.
  if (SHOT === 'start' || SHOT === 'serve') kitchen.setSignVisible(false);
  kitchen.update(world, SHOT_CLOCK, true);
  renderHUD();
  drainEvents();
  // The cover shot shows the live game with a slim title ribbon instead
  // of the title card; the other shots keep the ribbon hidden. The 3D
  // fascia sign hides on the cover too (see above), so it never collides
  // with the ribbon — the ribbon is the cover's title.
  $('cover-banner').style.display = SHOT === 'start' ? 'block' : 'none';
  window.__shotReady = true;
} else {
  // Title screen over the live kitchen: spawn two orders for the board.
  startDay(world, 1);
  world.phase = 'title';
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;
    tick(world, dt);
    kitchen.update(world, clock, false);
    renderHUD();
    drainEvents();
    if (world.score > bestScore) {
      bestScore = world.score;
      try { localStorage.setItem('warung-best', String(bestScore)); } catch (e) { /* ignore */ }
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
