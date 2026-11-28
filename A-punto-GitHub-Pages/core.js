import { CATEGORIES, MEALS, PLAN_MEALS, SEED_PRODUCTS, SEED_RECIPES, STORES } from './seed.js';

export const METRICS = ['kcal', 'protein', 'carbs', 'fat'];
export const METRIC_LABEL = { kcal: 'Calorías', protein: 'Proteínas', carbs: 'Carbohidratos', fat: 'Grasas' };
export const TIME_ZONE = 'Europe/Madrid';
export const VERSION = 1;
export const DEFAULT_PROFILE = {
  mode: 'auto', weight: '', height: '', age: '', sex: '', activity: '1.2', goal: 'maintain',
  calories: '', protein: 30, carbs: 45, fat: 25,
};

const dayFormatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
});
export const dateText = (day, options) => new Intl.DateTimeFormat('es-ES', {
  ...options, timeZone: 'UTC',
}).format(new Date(day + 'T12:00:00Z'));
export const today = () => dayFormatter.format(new Date());
export const addDays = (day, count) => {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
};
export const weekStart = (day) => addDays(day, -((new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7));
export const weekDays = (week) => Array.from({ length: 7 }, (_, index) => addDays(week, index));
export const number = (value, digits = 0) => new Intl.NumberFormat('es-ES', {
  maximumFractionDigits: digits,
}).format(value);
export const euros = (cents) => new Intl.NumberFormat('es-ES', {
  style: 'currency', currency: 'EUR',
}).format(cents / 100);

const factors = { lose: 0.9, maintain: 1, gain: 1.05 };
const activities = ['1.2', '1.375', '1.55', '1.725', '1.9'];
const scale = { desayuno: 0.25, comida: 0.35, cena: 0.30 };
function toPackCount(quantity, pack) {
  if (quantity <= 1e-8) return 0;
  const ratio = quantity / pack;
  const nearest = Math.round(ratio);
  return nearest > 0 && Math.abs(nearest - ratio) < 1e-10 ? nearest : Math.ceil(ratio);
}
const uid = () => globalThis.crypto.randomUUID();

export const blankNutrition = () => ({ kcal: 0, protein: 0, carbs: 0, fat: 0, cost: 0 });
export function sumNutrition(left, right) {
  return {
    kcal: left.kcal + right.kcal, protein: left.protein + right.protein,
    carbs: left.carbs + right.carbs, fat: left.fat + right.fat, cost: left.cost + right.cost,
  };
}

export function productTotals(product, amount) {
  const { kcal, protein, carbs, fat } = product.nutrition;
  const adjustment = amount / 100;
  return {
    kcal: kcal * adjustment, protein: protein * adjustment, carbs: carbs * adjustment,
    fat: fat * adjustment, cost: product.price * amount / product.pack,
  };
}

export function recipeTotals(state, recipe, servings = 1) {
  return recipe.ingredients.reduce((total, ingredient) => {
    const product = state.products.find(({ id }) => id === ingredient.productId);
    return sumNutrition(total, productTotals(product, ingredient.amount * servings / recipe.servings));
  }, blankNutrition());
}

export function dayTotals(state, day) {
  return state.logs
    .filter((entry) => entry.day === day)
    .reduce((sum, entry) => sumNutrition(sum, entry.totals), blankNutrition());
}

const isNumber = (value, min, max) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const isInteger = (value, min, max) => isNumber(value, min, max) && Number.isInteger(value);
const hasValue = (value, min, max) => value !== '' && isNumber(Number(value), min, max);

export function targets(profile) {
  const { protein, carbs, fat } = profile;
  const manual = profile.mode === 'manual';
  let kcal;
  if (manual) {
    if (!hasValue(profile.calories, 500, 12000)) return null;
    kcal = Number(profile.calories);
  } else {
    if (!hasValue(profile.weight, 25, 400) || !hasValue(profile.height, 100, 250)
        || !hasValue(profile.age, 18, 120) || !profile.sex) return null;
    const base = 10 * Number(profile.weight) + 6.25 * Number(profile.height)
      - 5 * Number(profile.age) + (profile.sex === 'm' ? 5 : -161);
    kcal = base * Number(profile.activity) * factors[profile.goal];
  }
  kcal = Math.round(kcal);
  if (kcal <= 0) return null;
  return { kcal, protein: kcal * protein / 400, carbs: kcal * carbs / 400, fat: kcal * fat / 900 };
}

export function generateWeek(state, week, replace = false) {
  const goal = targets(state.profile);
  const last = {};
  PLAN_MEALS.forEach((meal, mealIndex) => {
    const pool = state.recipes.filter((recipe) => recipe.meal === meal);
    if (!pool.length) return;
    const used = new Map();
    weekDays(week).forEach((day, dayIndex) => {
      const existing = state.plans[day]?.[meal];
      if (existing && !replace) {
        last[meal] = existing.recipeId;
        used.set(existing.recipeId, (used.get(existing.recipeId) ?? 0) + 1);
        return;
      }
      const options = pool.length > 1 ? pool.filter(({ id }) => id !== last[meal]) : pool;
      const candidates = options.map((recipe) => {
        const totals = recipeTotals(state, recipe);
        const ideal = goal ? goal.kcal * scale[meal] : null;
        const servings = ideal && totals.kcal > 0 ? Math.min(2, Math.max(0.5, Math.round(2 * ideal / totals.kcal) / 2)) : 1;
        const delta = ideal ? Math.abs(totals.kcal * servings - ideal) / ideal : 0;
        const position = (pool.indexOf(recipe) - (dayIndex + mealIndex) % pool.length + pool.length) % pool.length;
        return { recipeId: recipe.id, servings, score: delta + (used.get(recipe.id) ?? 0) * 0.24 + position * 0.008 };
      }).sort((a, b) => a.score - b.score);
      const { recipeId, servings } = candidates[0];
      state.plans[day] ??= {};
      state.plans[day][meal] = { recipeId, servings };
      used.set(recipeId, (used.get(recipeId) ?? 0) + 1);
      last[meal] = recipeId;
    });
  });
}

export function makeInitialState(day = today()) {
  const state = {
    version: VERSION, profile: { ...DEFAULT_PROFILE }, theme: 'system',
    products: structuredClone(SEED_PRODUCTS), recipes: structuredClone(SEED_RECIPES),
    plans: {}, logs: [], shopping: [], receipts: [], selections: {},
  };
  generateWeek(state, weekStart(day));
  return state;
}

export function createLog(state, { day, meal, type, refId, amount, fromPlan = false }) {
  if (fromPlan && state.logs.some((entry) => entry.day === day && entry.meal === meal && entry.fromPlan)) {
    return false;
  }
  const source = (type === 'recipe' ? state.recipes : state.products).find(({ id }) => id === refId);
  if (!source || !isNumber(amount, 0.01, 100000) || !Object.hasOwn(MEALS, meal) || !isDate(day)) return false;
  state.logs.push({
    id: uid(), day, meal, type, refId, fromPlan, name: source.name, amount,
    unit: type === 'recipe' ? 'ración' : source.unit,
    totals: type === 'recipe' ? recipeTotals(state, source, amount) : productTotals(source, amount),
  });
  return true;
}

export const plannedKey = (day, meal) => day + ':' + meal;
export function plannedEntries(state, week) {
  return weekDays(week).flatMap((day) => PLAN_MEALS.flatMap((meal) => {
    const entry = state.plans[day]?.[meal];
    if (!entry) return [];
    const recipe = state.recipes.find(({ id }) => id === entry.recipeId);
    return [{ key: plannedKey(day, meal), day, meal, recipe, servings: entry.servings }];
  }));
}

export function addManualProduct(state, productId, quantity, store) {
  const product = state.products.find(({ id }) => id === productId);
  if (!product || !STORES.includes(store) || !isInteger(quantity, 1, 10000)) return false;
  const existing = state.shopping.find((item) => item.productId === productId && item.store === store && !item.week && !item.checked);
  if (existing) {
    if (existing.quantity + quantity > 10000) return false;
    existing.quantity += quantity;
  } else {
    state.shopping.push({
      id: uid(), productId, quantity, store, price: null, checked: false, week: null,
    });
  }
  return true;
}

export function syncShopping(state, week, keys) {
  const required = new Map();
  const keep = new Set(keys);
  for (const { key, recipe, servings } of plannedEntries(state, week)) {
    if (!keep.has(key)) continue;
    for (const { productId, amount } of recipe.ingredients) {
      required.set(productId, (required.get(productId) ?? 0) + amount * servings / recipe.servings);
    }
  }
  const previous = new Map();
  const paid = new Map();
  for (const receipt of state.receipts) {
    for (const line of receipt.lines) {
      if (line.week !== week) continue;
      paid.set(line.productId, (paid.get(line.productId) ?? 0) + line.pack * line.quantity);
    }
  }
  state.shopping = state.shopping.filter((item) => {
    if (item.week !== week) return true;
    if (item.checked) {
      const { pack } = state.products.find(({ id }) => id === item.productId);
      paid.set(item.productId, (paid.get(item.productId) ?? 0) + pack * item.quantity);
      return true;
    }
    previous.set(item.productId, item);
    return false;
  });
  let pending = 0;
  for (const [productId, amount] of required) {
    const product = state.products.find(({ id }) => id === productId);
    const quantity = Math.max(0, toPackCount(amount - (paid.get(productId) ?? 0), product.pack));
    if (!quantity) continue;
    if (!isInteger(quantity, 1, 10000)) throw new Error('Hay un ingrediente que supera los 10.000 envases. Revisa su formato o las raciones.');
    const old = previous.get(productId);
    state.shopping.push(old
      ? { ...old, quantity }
      : { id: uid(), productId, quantity, store: product.store, price: null, checked: false, week });
    pending += 1;
  }
  state.selections[week] = Array.from(keep);
  return pending;
}

export function linePrice(item, product) {
  return item.price ?? product.price;
}

export function updateShopping(state, id, { quantity, store, price }) {
  const item = state.shopping.find((line) => line.id === id);
  if (!item || !isInteger(quantity, 1, 10000) || !STORES.includes(store) || !isInteger(price, 0, 10000000)) return false;
  const product = state.products.find(({ id: productId }) => productId === item.productId);
  item.quantity = quantity;
  item.store = store;
  if (store === product.store) {
    product.price = price;
    item.price = null;
  } else {
    item.price = price;
  }
  return true;
}

export function checkout(state, store, day = today()) {
  const checked = state.shopping.filter((item) => item.checked && (!store || item.store === store));
  if (!checked.length) return [];
  const grouped = new Map();
  for (const item of checked) {
    const product = state.products.find(({ id }) => id === item.productId);
    const line = {
      productId: product.id, name: product.name, quantity: item.quantity,
      unit: product.unit, pack: product.pack, unitPrice: linePrice(item, product), week: item.week,
    };
    if (!grouped.has(item.store)) grouped.set(item.store, []);
    grouped.get(item.store).push(line);
  }
  const result = Array.from(grouped, ([storeName, lines]) => ({
    id: uid(), day, store: storeName, note: '',
    amount: lines.reduce((total, line) => total + line.quantity * line.unitPrice, 0), lines,
  }));
  state.receipts.push(...result);
  const finalized = new Set(checked.map(({ id }) => id));
  state.shopping = state.shopping.filter(({ id }) => !finalized.has(id));
  return result;
}

export function summarizeExpenses(state, month, currentDay = today()) {
  const start = month + '-01';
  const [year, monthNumber] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0, 12)).getUTCDate();
  const elapsedDays = month === currentDay.slice(0, 7) ? Number(currentDay.slice(-2)) : daysInMonth;
  const receipts = state.receipts.filter(({ day }) => day.startsWith(month))
    .slice().reverse().sort((a, b) => b.day.localeCompare(a.day));
  const groups = STORES.map((store) => ({ store, total: 0, count: 0 }));
  for (const receipt of receipts) {
    const group = groups.find(({ store }) => store === receipt.store);
    group.total += receipt.amount;
    group.count += 1;
  }
  const total = groups.reduce((sum, group) => sum + group.total, 0);
  const end = month === currentDay.slice(0, 7) ? currentDay : addDays(start, daysInMonth - 1);
  const firstWeek = weekStart(addDays(end, -49));
  const weeks = Array.from({ length: 8 }, (_, index) => {
    const day = addDays(firstWeek, index * 7);
    const next = addDays(day, 7);
    const total = state.receipts.reduce((sum, receipt) =>
      receipt.day >= day && receipt.day < next && receipt.day <= end ? sum + receipt.amount : sum, 0);
    return { day, total };
  });
  const byCount = groups.filter(({ count }) => count).sort((a, b) => b.count - a.count);
  const frequent = byCount.filter(({ count }) => count === byCount[0].count).map(({ store }) => store);
  return { total, daily: total / elapsedDays, weekly: total * 7 / elapsedDays, groups, weeks, receipts, frequent };
}

export function suggest(state, day, meal) {
  const goal = targets(state.profile);
  if (!goal) return [];
  const consumed = dayTotals(state, day);
  const remaining = Object.fromEntries(METRICS.map((key) => [key, Math.max(0, goal[key] - consumed[key])]));
  if (remaining.kcal < 75) return [];
  const recipes = state.recipes.filter((recipe) => !meal || recipe.meal === meal).map((recipe) => ({
    name: recipe.name, type: 'recipe', refId: recipe.id, amount: 1, unit: 'ración', totals: recipeTotals(state, recipe),
  }));
  const products = state.products.filter((product) => product.portion > 0).map((product) => ({
    name: product.name, type: 'product', refId: product.id, amount: product.portion,
    unit: product.unit, totals: productTotals(product, product.portion),
  }));
  const distance = (totals) => {
    const ratios = METRICS.map((key) => {
      const delta = totals[key] - remaining[key];
      return Math.abs(delta) / Math.max(remaining[key], goal[key] * 0.2) * (delta > 0 ? 1.4 : 1);
    });
    return ratios[0] * 2 + ratios[1] * 1.25 + ratios[2] + ratios[3];
  };
  const ranked = (items) => items.sort((a, b) => distance(a.totals) - distance(b.totals)).slice(0, 12);
  const scoreable = [...ranked(recipes), ...ranked(products)];
  const options = scoreable.map((item) => ({ items: [item], totals: item.totals }));
  for (const recipe of scoreable.filter((item) => item.type === 'recipe')) {
    for (const product of scoreable.filter((item) => item.type === 'product')) {
      options.push({ items: [recipe, product], totals: sumNutrition(recipe.totals, product.totals) });
    }
  }
  return options.filter(({ totals }) => totals.kcal > 0 && totals.kcal <= remaining.kcal * 1.15)
    .sort((a, b) => distance(a.totals) - distance(b.totals))
    .slice(0, 3);
}

const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const list = (value, max = 15000) => Array.isArray(value) && value.length <= max;
const string = (value, max, optional = false) =>
  typeof value === 'string' && value.length <= max && (optional || value.trim().length > 0);
const idString = (value) => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(value);
const unitCheck = (value) => ['g', 'ml'].includes(value);
const isDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const isWeek = (value) => isDate(value) && weekStart(value) === value;
const validNutrition = (value, cap) => object(value) && METRICS.every((key) => isNumber(value[key], 0, cap));
const unique = (items) => new Set(items.map(({ id }) => id)).size === items.length;
const validProduct = (part) => object(part) && idString(part.id) && string(part.name, 100)
  && string(part.brand, 80, true) && STORES.includes(part.store) && CATEGORIES.includes(part.category)
  && unitCheck(part.unit) && isNumber(part.pack, 0.01, 100000) && isNumber(part.portion, 0, 100000)
  && isInteger(part.price, 0, 10000000) && validNutrition(part.nutrition, 1000)
  && ['protein', 'carbs', 'fat'].every((key) => part.nutrition[key] <= 100);
const validProfile = (profile) => object(profile) && ['auto', 'manual'].includes(profile.mode)
  && (profile.weight === '' || isNumber(profile.weight, 25, 400))
  && (profile.height === '' || isNumber(profile.height, 100, 250))
  && (profile.age === '' || isInteger(profile.age, 18, 120))
  && (profile.calories === '' || isInteger(profile.calories, 500, 12000))
  && ['', 'm', 'f'].includes(profile.sex) && activities.includes(profile.activity)
  && Object.hasOwn(factors, profile.goal)
  && ['protein', 'carbs', 'fat'].every((key) => isInteger(profile[key], 0, 100))
  && profile.protein + profile.carbs + profile.fat === 100;

export function validateState(state) {
  const check = (condition, field) => {
    if (!condition) throw new Error('La copia contiene datos no válidos en ' + field + '.');
  };
  check(object(state) && state.version === VERSION, 'la versión');
  check(validProfile(state.profile) && ['system', 'light', 'dark'].includes(state.theme), 'el perfil');
  check(list(state.products, 2000) && state.products.every(validProduct) && unique(state.products), 'los productos');
  const products = new Set(state.products.map(({ id }) => id));
  check(list(state.recipes, 2000) && state.recipes.every((recipe) => object(recipe) && idString(recipe.id)
    && string(recipe.name, 100) && PLAN_MEALS.includes(recipe.meal) && isInteger(recipe.minutes, 1, 1440)
    && isNumber(recipe.servings, 0.25, 100) && list(recipe.steps, 60) && recipe.steps.length > 0
    && recipe.steps.every((step) => string(step, 1000)) && list(recipe.ingredients, 80) && recipe.ingredients.length > 0
    && recipe.ingredients.every((item) => object(item) && products.has(item.productId)
      && isNumber(item.amount, 0.01, 100000))) && unique(state.recipes), 'las recetas');
  const recipes = new Map(state.recipes.map((recipe) => [recipe.id, recipe.meal]));
  check(object(state.plans) && Object.entries(state.plans).every(([day, meals]) => isDate(day) && object(meals)
    && Object.entries(meals).every(([meal, item]) => PLAN_MEALS.includes(meal) && object(item)
      && recipes.get(item.recipeId) === meal && isNumber(item.servings, 0.25, 100))), 'el menú');
  check(list(state.logs) && state.logs.every((entry) => object(entry) && idString(entry.id) && isDate(entry.day)
    && Object.hasOwn(MEALS, entry.meal) && ['recipe', 'product'].includes(entry.type)
    && idString(entry.refId) && typeof entry.fromPlan === 'boolean' && string(entry.name, 100)
    && isNumber(entry.amount, 0.01, 100000) && ['ración', 'g', 'ml'].includes(entry.unit)
    && validNutrition(entry.totals, 1e10) && isNumber(entry.totals.cost, 0, 1e17)) && unique(state.logs), 'el diario');
  const fromPlan = state.logs.filter((entry) => entry.fromPlan);
  check(fromPlan.every((entry) => entry.type === 'recipe' && PLAN_MEALS.includes(entry.meal))
    && new Set(fromPlan.map(({ day, meal }) => plannedKey(day, meal))).size === fromPlan.length, 'el diario');
  check(list(state.shopping) && state.shopping.every((row) => object(row) && idString(row.id)
    && products.has(row.productId) && STORES.includes(row.store) && isInteger(row.quantity, 1, 10000)
    && typeof row.checked === 'boolean' && (row.week === null || isWeek(row.week))
    && (row.price === null || isInteger(row.price, 0, 10000000))) && unique(state.shopping), 'la lista de la compra');
  check(list(state.receipts) && state.receipts.every((receipt) => object(receipt) && idString(receipt.id)
    && isDate(receipt.day) && STORES.includes(receipt.store) && isInteger(receipt.amount, 0, 1e15)
    && string(receipt.note, 500, true) && list(receipt.lines, 2000)
    && receipt.lines.every((line) => object(line) && idString(line.productId) && string(line.name, 100)
      && isInteger(line.quantity, 1, 10000) && isInteger(line.unitPrice, 0, 10000000)
      && unitCheck(line.unit) && isNumber(line.pack, 0.01, 100000) && (line.week === null || isWeek(line.week)))
    && (!receipt.lines.length || receipt.lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0)
      === receipt.amount)) && unique(state.receipts), 'los gastos');
  check(object(state.selections) && Object.entries(state.selections).every(([week, keys]) => isWeek(week)
    && list(keys, 21) && keys.every((key) => typeof key === 'string'
      && weekDays(week).includes(key.split(':')[0]) && PLAN_MEALS.includes(key.split(':')[1])
      && key.split(':').length === 2)), 'la selección de compra');
  return state;
}
