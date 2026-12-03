// config.js — Warung Nusantara 3D: menu, recipes, stations, days, tuning.
// All player-facing names are professional English; the Indonesian name is
// kept only as a small subtitle on the dish itself.
export const GAME_TITLE = 'WARUNG NUSANTARA';
export const GAME_SUBTITLE = 'Indonesian Street Kitchen — Since 1968';

export const INGREDIENTS = [
  { id: 'rice',     name: 'Rice',       key: '1', color: 0xf5f0dc, chip: '#f5f0dc', desc: 'Steamed rice' },
  { id: 'noodles',  name: 'Noodles',    key: '2', color: 0xf2c94c, chip: '#f2c94c', desc: 'Egg noodles' },
  { id: 'chicken',  name: 'Chicken',    key: '3', color: 0xd98a4b, chip: '#d98a4b', desc: 'Chicken thigh' },
  { id: 'egg',      name: 'Egg',        key: '4', color: 0xffd23f, chip: '#ffd23f', desc: 'Fried egg' },
  { id: 'greens',   name: 'Greens',     key: '5', color: 0x4caf50, chip: '#4caf50', desc: 'Fresh greens' },
  { id: 'soy',      name: 'Soy Sauce',  key: '6', color: 0x3a2314, chip: '#3a2314', desc: 'Sweet soy sauce' },
  { id: 'chili',    name: 'Chili',      key: '7', color: 0xe53935, chip: '#e53935', desc: 'Red chili' },
  { id: 'shallots', name: 'Shallots',   key: '8', color: 0xba68c8, chip: '#ba68c8', desc: 'Crispy shallots' },
  { id: 'crackers', name: 'Crackers',   key: '9', color: 0xf8bbd0, chip: '#f8bbd0', desc: 'Prawn crackers' },
  { id: 'tea',      name: 'Tea',        key: '0', color: 0x8d5524, chip: '#8d5524', desc: 'Brewed tea' },
  { id: 'sugar',    name: 'Sugar',      key: '-', color: 0xffffff, chip: '#ffffff', desc: 'Palm sugar' },
  { id: 'ice',      name: 'Ice',        key: '=', color: 0x9fd8ef, chip: '#9fd8ef', desc: 'Crushed ice' },
  { id: 'peanuts',  name: 'Peanuts',    key: 'q', color: 0xc89b6d, chip: '#c89b6d', desc: 'Peanut sauce' },
  { id: 'corn',     name: 'Corn',       key: 'w', color: 0xffeb3b, chip: '#ffeb3b', desc: 'Sweet corn' },
];
export const INGREDIENT_BY_ID = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));
export const INGREDIENT_BY_KEY = Object.fromEntries(INGREDIENTS.map((i) => [i.key.toLowerCase(), i]));

// A step is { ing, cook } — cook is null for a cold step or one of the
// station ids ('wok' | 'grill' | 'drinks') when the ingredient must be
// cooked at a station before it lands on the plate.
export const DISHES = [
  {
    id: 'fried-rice', name: 'Indonesian Fried Rice', sub: 'Nasi Goreng',
    price: 15000, unlockDay: 1,
    steps: [
      { ing: 'rice', cook: 'wok' }, { ing: 'egg', cook: null },
      { ing: 'chicken', cook: 'wok' }, { ing: 'soy', cook: null }, { ing: 'shallots', cook: null },
    ],
  },
  {
    id: 'noodles', name: 'Stir-Fried Noodles', sub: 'Mie Goreng',
    price: 14000, unlockDay: 1,
    steps: [
      { ing: 'noodles', cook: 'wok' }, { ing: 'egg', cook: null },
      { ing: 'greens', cook: null }, { ing: 'soy', cook: null }, { ing: 'chicken', cook: null },
    ],
  },
  {
    id: 'iced-tea', name: 'Sweet Iced Tea', sub: 'Es Teh Manis',
    price: 5000, unlockDay: 1,
    steps: [
      { ing: 'tea', cook: 'drinks' }, { ing: 'sugar', cook: null }, { ing: 'ice', cook: null },
    ],
  },
  {
    id: 'satay', name: 'Chicken Satay', sub: 'Sate Ayam',
    price: 18000, unlockDay: 2,
    steps: [
      { ing: 'chicken', cook: 'grill' }, { ing: 'soy', cook: null },
      { ing: 'chili', cook: null }, { ing: 'shallots', cook: null },
    ],
  },
  {
    id: 'gado', name: 'Vegetable Peanut Salad', sub: 'Gado-Gado',
    price: 12000, unlockDay: 2,
    steps: [
      { ing: 'greens', cook: null }, { ing: 'egg', cook: null },
      { ing: 'peanuts', cook: null }, { ing: 'chili', cook: null },
    ],
  },
  {
    id: 'soto', name: 'Chicken Soup', sub: 'Soto Ayam',
    price: 16000, unlockDay: 3,
    steps: [
      { ing: 'chicken', cook: 'wok' }, { ing: 'noodles', cook: null },
      { ing: 'egg', cook: null }, { ing: 'shallots', cook: null },
    ],
  },
  {
    id: 'corn', name: 'Grilled Corn', sub: 'Jagung Bakar',
    price: 8000, unlockDay: 3,
    steps: [
      { ing: 'corn', cook: 'grill' }, { ing: 'soy', cook: null }, { ing: 'chili', cook: null },
    ],
  },
];
export const DISH_BY_ID = Object.fromEntries(DISHES.map((d) => [d.id, d]));

export const STATIONS = {
  wok: { id: 'wok', name: 'Wok Station', verb: 'Stir-Fry', key: 'z', color: '#ff7043' },
  grill: { id: 'grill', name: 'Charcoal Grill', verb: 'Grill', key: 'x', color: '#e53935' },
  drinks: { id: 'drinks', name: 'Drinks Station', verb: 'Brew & Pour', key: 'c', color: '#42a5f5' },
};

// Day tuning: each day has a revenue target, a day length, and an order
// spawn interval. Days beyond the table keep scaling up.
export const DAY_LENGTH_SECONDS = 150;
export function dayTarget(day) { return 60000 + (day - 1) * 30000; }
export function spawnIntervalSeconds(day, rush) {
  const base = Math.max(6, 15 - day);
  return rush ? base * 0.55 : base;
}
export function patienceSeconds(day, rush, vip) {
  let p = Math.max(30, 48 - day * 2);
  if (rush) p *= 0.8;
  if (vip) p *= 1.35;
  return p;
}

export const MAX_LIVES = 3;
export const MAX_ORDERS = 3;
export const RUSH_AFTER_SECONDS = 105; // rush hour starts this far into a day
export const VIP_CHANCE = 0.18;
export const COMBO_MAX_MULTIPLIER = 3;
export const WRONG_INGREDIENT_PATIENCE_PENALTY = 3;
export const PERFECT_WINDOW = 0.13; // |needle - 0.5| < this => Perfect
export const GOOD_WINDOW = 0.30; // |needle - 0.5| < this => Good, else Burnt
export const COOK_TIMEOUT_SECONDS = 6; // needle left running burns the food
export const TIP_FAST_FRACTION = 0.5; // serve with >50% patience left => tip

export function formatRupiah(n) {
  return 'Rp ' + Math.round(n).toLocaleString('en-US').replace(/,/g, '.');
}
export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
