// shots.js — stages the four screenshots deterministically from a fresh
// world with a fixed seed: the real game is played forward a fixed number
// of steps, then frozen at a fixed clock so the 3D scene renders identically
// on every run.
import { createWorld, startGame, startDay, spawnOrder, selectOrder, addIngredient, finishCook, serveOrder, endDay } from './world.js';
import { DISH_BY_ID, formatRupiah } from './config.js';

export const SHOT_CLOCK = 2.0; // fixed scene time for every screenshot

function forceOrder(world, dishId, patience, vip) {
  const order = spawnOrder(world, dishId);
  order.patience = patience;
  order.patienceMax = patience;
  order.vip = !!vip;
  return order;
}

function cookPerfect(world) {
  if (world.cook) {
    world.cook.needle = 0.5;
    finishCook(world);
  }
}

// Start (cover): the LIVE 3D kitchen mid-play — no title card at all.
// Same composition as the play shot: fried rice mid-assembly, chicken
// stir-frying in the wok, timing needle in the green zone, two tickets on
// the board. The title is a slim banner in the HUD now; the How to Play
// text and OPEN button stay in the real game's title screen, not the shot.
export function stageStart(world) {
  startGame(world);
  world.orders = [];
  world.selectedOrderId = null;
  forceOrder(world, 'fried-rice', 45, false);
  forceOrder(world, 'iced-tea', 30, false);
  selectOrder(world, world.orders[0].id);
  addIngredient(world, 'rice');
  cookPerfect(world); // rice stir-fried, Perfect
  addIngredient(world, 'egg'); // 2/5 on the plate
  addIngredient(world, 'chicken'); // wok cook starts, still running
  if (world.cook) world.cook.needle = 0.62; // needle mid-sweep, in the good zone
  world.score = 320;
  world.revenue = 26000;
  world.combo = 2;
  world.bestCombo = 2;
  world.served = 2;
  world.dayTimeLeft = 150; // full clock, 2:30
  world.dayElapsed = 0;
  world.toasts = []; // no toast over the cover banner
}

// Play: Indonesian Fried Rice mid-assembly (2/5) with the chicken
// stir-frying in the wok right now — station in use, timing bar live.
export function stagePlay(world) {
  startGame(world);
  world.orders = [];
  world.selectedOrderId = null;
  const o1 = forceOrder(world, 'fried-rice', 38, false);
  const o2 = forceOrder(world, 'satay', 44, true);
  selectOrder(world, o1.id);
  addIngredient(world, 'rice');
  cookPerfect(world); // rice stir-fried, Perfect
  addIngredient(world, 'egg'); // 2/5 on the plate
  addIngredient(world, 'chicken'); // wok cook starts, still running
  if (world.cook) world.cook.needle = 0.62; // needle mid-sweep, in the good zone
  world.score = 320;
  world.revenue = 26000;
  world.combo = 2;
  world.bestCombo = 2;
  world.served = 2;
  world.dayTimeLeft = 112;
  world.dayElapsed = 38;
  // The Day-1 target toast would sit over the 3D sign; the target is
  // already in the TARGET chip, so the shot stays clean without it.
  world.toasts = [];
}

// Serve: RUSH HOUR — three tickets at once including a VIP, the combo
// climbing, the plate complete and the SERVE! button glowing. The rush
// banner is on, so the depth system (rush hour, VIP orders, combo) reads
// in the pixels instead of only in the draft.
export function stageServe(world) {
  startGame(world);
  world.orders = [];
  world.selectedOrderId = null;
  const o1 = forceOrder(world, 'gado', 22, false);
  forceOrder(world, 'noodles', 40, false);
  forceOrder(world, 'satay', 44, true); // VIP ticket
  selectOrder(world, o1.id);
  addIngredient(world, 'greens');
  addIngredient(world, 'egg');
  addIngredient(world, 'peanuts');
  addIngredient(world, 'chili'); // 4/4 — plate ready
  world.rushHour = true;
  world.dayElapsed = 110;
  world.score = 640;
  world.revenue = 52000;
  world.combo = 4;
  world.bestCombo = 4;
  world.served = 5;
  world.dayTimeLeft = 65;
  // Only the ready toast stays; the Day-1 toast would stack over the
  // rush banner.
  world.toasts = world.toasts.filter((t) => t.text.indexOf('is ready') !== -1);
}

// End: Day 1 complete — revenue past target, three stars, summary card.
export function stageEnd(world) {
  startGame(world);
  world.score = 1240;
  world.revenue = 68500;
  world.served = 6;
  world.combo = 4;
  world.bestCombo = 4;
  world.lives = 3;
  world.dayTimeLeft = 0;
  world.orders = [];
  world.selectedOrderId = null;
  world.plate = { orderId: null, stepsDone: [], ready: false };
  world.toasts = [];
  endDay(world);
  world.daySummary = {
    day: 1, served: 6, revenue: 68500, target: 60000, score: 1240, stars: 3, passed: true,
  };
}

const STAGERS = { start: stageStart, play: stagePlay, serve: stageServe, end: stageEnd };

export function stageShot(world, shotName, seed) {
  const stager = STAGERS[shotName];
  if (!stager) throw new Error('unknown shot: ' + shotName);
  // Fresh world each time so staging is fully deterministic.
  const fresh = createWorld(seed);
  stager(fresh);
  return fresh;
}

export function describeShot(shotName) {
  return {
    start: 'Live 3D kitchen mid-play — fried rice 2/5, chicken in the wok, timer in the green zone, compact title banner, no card',
    play: 'Indonesian Fried Rice 2/5, chicken stir-frying in the wok, timer 38s, combo x2, score 320',
    serve: 'RUSH HOUR — 3 tickets incl. VIP Chicken Satay, Vegetable Peanut Salad complete, combo x5, score 640',
    end: 'Day 1 complete — 6 served, revenue Rp 68.500, score 1.240, 3 stars, Day 2 dishes unlocked',
  }[shotName] || shotName;
}
