// world.js — the rules of Warung Nusantara 3D: orders, stations, cooking,
// patience, combo, days, rush hour and scoring. Pure logic, no rendering.
import {
  DISHES, DISH_BY_ID, MAX_LIVES, MAX_ORDERS, DAY_LENGTH_SECONDS,
  dayTarget, spawnIntervalSeconds, patienceSeconds, RUSH_AFTER_SECONDS,
  VIP_CHANCE, COMBO_MAX_MULTIPLIER, WRONG_INGREDIENT_PATIENCE_PENALTY,
  PERFECT_WINDOW, GOOD_WINDOW, COOK_TIMEOUT_SECONDS, TIP_FAST_FRACTION,
} from './config.js';
import { makeRng, pickRandom } from './random.js';

let nextOrderId = 1;

export function createWorld(seed) {
  const rng = makeRng(seed);
  return {
    seed,
    rng,
    phase: 'title', // title | playing | paused | dayComplete | gameover
    day: 1,
    score: 0,
    revenue: 0,
    lives: MAX_LIVES,
    combo: 0,
    bestCombo: 0,
    served: 0,
    lost: 0,
    dayTarget: dayTarget(1),
    dayTimeLeft: DAY_LENGTH_SECONDS,
    dayElapsed: 0,
    rushHour: false,
    orders: [],
    selectedOrderId: null,
    plate: { orderId: null, stepsDone: [], ready: false },
    cook: null, // { station, ing, orderId, needle, dir, speed, elapsed }
    spawnTimer: 4,
    toasts: [], // { text, kind, ttl }
    events: [], // sound / fx hooks, drained by main.js
    stats: { perfectCooks: 0, goodCooks: 0, burntCooks: 0, wrongPicks: 0, tips: 0 },
    daySummary: null,
    gameOverReason: '',
    lastServe: null, // { dishName, points, stars, tip, combo }
  };
}

export function unlockedDishes(day) {
  return DISHES.filter((d) => d.unlockDay <= day);
}

export function selectedOrder(world) {
  return world.orders.find((o) => o.id === world.selectedOrderId) || null;
}

export function plateDish(world) {
  const order = selectedOrder(world);
  return order ? DISH_BY_ID[order.dishId] : null;
}

export function plateComplete(world) {
  const dish = plateDish(world);
  return !!dish && world.plate.stepsDone.length >= dish.steps.length;
}

export function addToast(world, text, kind) {
  world.toasts.push({ text, kind: kind || 'info', ttl: 2.6 });
  if (world.toasts.length > 3) world.toasts.shift();
}

export function emit(world, type, detail) {
  world.events.push({ type, detail: detail || {} });
}

export function spawnOrder(world, dishId) {
  const pool = unlockedDishes(world.day);
  const dish = dishId ? DISH_BY_ID[dishId] : pickRandom(world.rng, pool);
  const vip = world.rng() < VIP_CHANCE;
  const patienceMax = patienceSeconds(world.day, world.rushHour, vip);
  const order = {
    id: nextOrderId++, dishId: dish.id, vip,
    patience: patienceMax, patienceMax,
  };
  world.orders.push(order);
  if (!world.selectedOrderId) selectOrder(world, order.id);
  emit(world, 'order', { dish: dish.name, vip });
  return order;
}

export function selectOrder(world, orderId) {
  const order = world.orders.find((o) => o.id === orderId);
  if (!order) return false;
  if (world.cook) return false; // cannot switch plates mid-cook
  world.selectedOrderId = orderId;
  world.plate = { orderId, stepsDone: [], ready: false };
  emit(world, 'select', { dish: DISH_BY_ID[order.dishId].name });
  return true;
}

export function startDay(world, day) {
  world.day = day;
  world.dayTarget = dayTarget(day);
  world.dayTimeLeft = DAY_LENGTH_SECONDS;
  world.dayElapsed = 0;
  world.rushHour = false;
  world.orders = [];
  world.selectedOrderId = null;
  world.plate = { orderId: null, stepsDone: [], ready: false };
  world.cook = null;
  world.spawnTimer = 3;
  world.daySummary = null;
  spawnOrder(world);
  spawnOrder(world);
  addToast(world, 'Day ' + day + ' — serve ' + 'Rp ' + world.dayTarget.toLocaleString('en-US') + ' to pass!', 'info');
}

export function startGame(world) {
  world.score = 0;
  world.revenue = 0;
  world.lives = MAX_LIVES;
  world.combo = 0;
  world.bestCombo = 0;
  world.served = 0;
  world.lost = 0;
  world.stats = { perfectCooks: 0, goodCooks: 0, burntCooks: 0, wrongPicks: 0, tips: 0 };
  world.lastServe = null;
  world.gameOverReason = '';
  world.phase = 'playing';
  startDay(world, 1);
  emit(world, 'start', {});
}

export function nextStep(world) {
  const dish = plateDish(world);
  if (!dish) return null;
  return dish.steps[world.plate.stepsDone.length] || null;
}

export function addIngredient(world, ingId) {
  if (world.phase !== 'playing') return false;
  if (world.cook) {
    addToast(world, 'Finish cooking first — press SPACE!', 'warn');
    return false;
  }
  const order = selectedOrder(world);
  if (!order) {
    addToast(world, 'Pick an order from the board first!', 'warn');
    return false;
  }
  const step = nextStep(world);
  if (!step) return false; // plate already complete
  if (step.ing !== ingId) {
    world.stats.wrongPicks++;
    world.combo = 0;
    order.patience = Math.max(0.5, order.patience - WRONG_INGREDIENT_PATIENCE_PENALTY);
    addToast(world, 'Wrong ingredient! Combo lost, -3s patience', 'bad');
    emit(world, 'wrong', { ing: ingId });
    return false;
  }
  if (step.cook) {
    world.cook = {
      station: step.cook, ing: ingId, orderId: order.id,
      needle: 0, dir: 1, speed: 0.85 + world.day * 0.07, elapsed: 0,
    };
    emit(world, 'cookStart', { station: step.cook, ing: ingId });
    return true;
  }
  world.plate.stepsDone.push({ ing: ingId, quality: 'done' });
  emit(world, 'add', { ing: ingId });
  if (plateComplete(world)) {
    world.plate.ready = true;
    emit(world, 'ready', { dish: plateDish(world).name });
    addToast(world, plateDish(world).name + ' is ready — SERVE!', 'good');
  }
  return true;
}

export function finishCook(world) {
  const cook = world.cook;
  if (!cook || world.phase !== 'playing') return null;
  const d = Math.abs(cook.needle - 0.5);
  const quality = d < PERFECT_WINDOW ? 'perfect' : d < GOOD_WINDOW ? 'good' : 'burnt';
  const order = world.orders.find((o) => o.id === cook.orderId);
  world.cook = null;
  if (quality === 'burnt' || !order) {
    world.stats.burntCooks++;
    world.combo = 0;
    if (order) order.patience = Math.max(0.5, order.patience - 2);
    addToast(world, 'Burnt! That step must be cooked again', 'bad');
    emit(world, 'burnt', { ing: cook.ing });
    return 'burnt';
  }
  if (quality === 'perfect') world.stats.perfectCooks++;
  else world.stats.goodCooks++;
  world.plate.stepsDone.push({ ing: cook.ing, quality });
  emit(world, 'cooked', { ing: cook.ing, quality });
  if (plateComplete(world)) {
    world.plate.ready = true;
    emit(world, 'ready', { dish: plateDish(world).name });
    addToast(world, plateDish(world).name + ' is ready — SERVE!', 'good');
  }
  return quality;
}

export function serveOrder(world) {
  if (world.phase !== 'playing') return null;
  const order = selectedOrder(world);
  if (!order || !plateComplete(world)) return null;
  const dish = DISH_BY_ID[order.dishId];
  const timeFraction = order.patience / order.patienceMax;
  const timeBonus = Math.round(timeFraction * 2000);
  const comboMult = Math.min(COMBO_MAX_MULTIPLIER, 1 + 0.25 * world.combo);
  const cookSteps = world.plate.stepsDone.filter((s) => s.quality !== 'done');
  const perfectCooks = cookSteps.filter((s) => s.quality === 'perfect').length;
  const qualityMult = cookSteps.length > 0 && perfectCooks === cookSteps.length ? 1.5
    : perfectCooks > 0 ? 1.25 : 1;
  const tip = timeFraction >= TIP_FAST_FRACTION ? 2000 : 0;
  if (tip) world.stats.tips++;
  const points = Math.round((dish.price + timeBonus) * comboMult * qualityMult) + tip;
  const stars = perfectCooks === cookSteps.length && timeFraction >= TIP_FAST_FRACTION ? 3
    : perfectCooks > 0 || timeFraction >= TIP_FAST_FRACTION ? 2 : 1;
  world.score += points;
  world.revenue += dish.price + tip;
  world.served++;
  world.combo++;
  world.bestCombo = Math.max(world.bestCombo, world.combo);
  world.lastServe = { dishName: dish.name, points, stars, tip, combo: world.combo };
  world.orders = world.orders.filter((o) => o.id !== order.id);
  world.plate = { orderId: null, stepsDone: [], ready: false };
  world.selectedOrderId = world.orders.length ? world.orders[0].id : null;
  if (world.selectedOrderId) {
    world.plate = { orderId: world.selectedOrderId, stepsDone: [], ready: false };
  }
  addToast(world, dish.name + ' served! +' + points + ' pts' + (tip ? ' (TIP Rp 2.000!)' : ''), 'good');
  emit(world, 'serve', { dish: dish.name, points, stars, tip });
  return world.lastServe;
}

export function expireOrder(world, order) {
  world.orders = world.orders.filter((o) => o.id !== order.id);
  world.lost++;
  world.lives--;
  world.combo = 0;
  if (world.plate.orderId === order.id) {
    world.plate = { orderId: null, stepsDone: [], ready: false };
  }
  if (world.cook && world.cook.orderId === order.id) world.cook = null;
  world.selectedOrderId = world.orders.length ? world.orders[0].id : null;
  if (world.selectedOrderId) {
    world.plate = { orderId: world.selectedOrderId, stepsDone: [], ready: false };
  }
  addToast(world, 'Order walked out! A customer left angry', 'bad');
  emit(world, 'expire', { dish: DISH_BY_ID[order.dishId].name });
  if (world.lives <= 0) endGame(world, 'Out of lives — the warung lost its crowd.');
}

export function endDay(world) {
  const passed = world.revenue >= world.dayTarget;
  const stars = world.lives === MAX_LIVES ? 3 : world.lives === 2 ? 2 : 1;
  world.daySummary = {
    day: world.day, served: world.served, revenue: world.revenue,
    target: world.dayTarget, score: world.score, stars, passed,
  };
  world.phase = passed ? 'dayComplete' : 'gameover';
  if (!passed) world.gameOverReason = 'Day target missed — revenue fell short.';
  emit(world, passed ? 'dayComplete' : 'gameover', { day: world.day, passed });
}

export function endGame(world, reason) {
  world.phase = 'gameover';
  world.gameOverReason = reason;
  emit(world, 'gameover', { reason });
}

export function togglePause(world) {
  if (world.phase === 'playing') { world.phase = 'paused'; return true; }
  if (world.phase === 'paused') { world.phase = 'playing'; return true; }
  return false;
}

export function tick(world, dt) {
  // Toasts always decay.
  for (const t of world.toasts) t.ttl -= dt;
  world.toasts = world.toasts.filter((t) => t.ttl > 0);
  if (world.phase !== 'playing') return;
  world.dayElapsed += dt;
  world.dayTimeLeft -= dt;
  world.rushHour = world.dayElapsed >= RUSH_AFTER_SECONDS;
  // Cooking needle sweeps back and forth; left too long it burns.
  if (world.cook) {
    const c = world.cook;
    c.elapsed += dt;
    c.needle += c.dir * c.speed * dt;
    if (c.needle >= 1) { c.needle = 1; c.dir = -1; }
    if (c.needle <= 0) { c.needle = 0; c.dir = 1; }
    if (c.elapsed >= COOK_TIMEOUT_SECONDS) {
      addToast(world, 'Left on the heat too long — burnt!', 'bad');
      finishCook(world); // needle is at an edge: counts as burnt
    }
  }
  // Orders lose patience.
  for (const order of world.orders.slice()) {
    order.patience -= dt;
    if (order.patience <= 0) expireOrder(world, order);
  }
  if (world.phase !== 'playing') return;
  // Spawn new orders.
  world.spawnTimer -= dt;
  if (world.spawnTimer <= 0 && world.orders.length < MAX_ORDERS) {
    spawnOrder(world);
    world.spawnTimer = spawnIntervalSeconds(world.day, world.rushHour);
  }
  // Day ends when the clock runs out.
  if (world.dayTimeLeft <= 0) endDay(world);
}
