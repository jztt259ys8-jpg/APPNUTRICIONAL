import { CATEGORIES, MEALS, PLAN_MEALS, STORES } from './seed.js';
import {
  METRIC_LABEL, addDays, addManualProduct, blankNutrition, checkout, createLog,
  generateWeek, linePrice, makeInitialState, plannedEntries, productTotals, recipeTotals, sumNutrition,
  syncShopping, suggest, targets, today, updateShopping, validateState, weekStart,
  dateText, euros, number,
} from './core.js';
import { icon } from './icons.js';
import {
  NAV, amountText, button, capital, catalogCards, catalogView, dayName, estimateText,
  expensesView, formActions, formError, html, input, menuView, nav, profileView, select,
  servingText, shoppingView, textarea, weekText,
} from './views.js';

const main = document.querySelector('#contenido');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
const locationScope = new URL('./', location.href).pathname;
const storageKey = 'a-punto:' + locationScope + ':datos';
const $ = (selector, parent = document) => parent.querySelector(selector);
const initialDay = today();
const ui = {
  page: 'menu', day: initialDay, month: initialDay.slice(0, 7), openMeals: new Set(),
  catalogTab: 'products', catalogSearch: '', catalogFilter: '', recipeFilter: '', shopStore: '',
};
const renderViews = { menu: menuView, catalogo: catalogView, compra: shoppingView, gastos: expensesView, perfil: profileView };
let state;
let toastTimer;
let opener;
let submitBusy = false;
let installPrompt;
let pendingBackup;
let storageProblem;

function readState() {
  const raw = localStorage.getItem(storageKey);
  return raw === null ? null : validateState(JSON.parse(raw));
}

try {
  state = readState() ?? makeInitialState(initialDay);
  if (localStorage.getItem(storageKey) === null) localStorage.setItem(storageKey, JSON.stringify(state));
} catch {
  state = makeInitialState(initialDay);
  storageProblem = true;
}

function notify(message, error = false) {
  toast.textContent = message;
  toast.hidden = false;
  toast.classList.toggle('error', error);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, error ? 8500 : 3800);
}

function applyTheme() {
  const theme = state.theme === 'system' ? (systemTheme.matches ? 'dark' : 'light') : state.theme;
  const toggle = $('#theme-toggle');
  document.documentElement.dataset.theme = theme;
  $('meta[name="theme-color"]').content = theme === 'dark' ? '#111c18' : '#f6f7f2';
  const toggleLabel = theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro';
  toggle.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
  toggle.setAttribute('aria-label', toggleLabel);
  toggle.title = toggleLabel;
  drawChart();
}

function render() {
  const desktopNav = $('#desktop-nav');
  const mobileNav = $('#mobile-nav');
  if (desktopNav.dataset.page !== ui.page) {
    [desktopNav, mobileNav].forEach((element, index) => {
      element.dataset.page = ui.page;
      element.innerHTML = nav(ui.page, Boolean(index));
    });
  }
  $('#top-label').textContent = NAV[ui.page].area;
  main.innerHTML = renderViews[ui.page](state, ui);
  drawChart();
}

function swapPage(shouldFocus = false) {
  const requested = location.hash.slice(1);
  if (requested === 'contenido') return;
  const page = Object.hasOwn(NAV, requested) ? requested : 'menu';
  const changed = page !== ui.page;
  ui.page = page;
  if (dialog.open) dialog.close();
  render();
  if (changed) window.scrollTo(0, 0);
  if (shouldFocus) main.focus({ preventScroll: true });
}

async function commit(change, { replace = false, refresh = true } = {}) {
  const transaction = () => {
    let latest = state;
    if (!replace) {
      try {
        latest = readState() ?? state;
      } catch {
        throw new Error('No se han podido leer tus datos. Importa una copia para restaurarlos.');
      }
    }
    const candidate = structuredClone(latest);
    const result = change(candidate);
    if (result === false) return false;
    const next = validateState(replace ? result : candidate);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      throw new Error('No se pudo guardar. El navegador puede haber bloqueado el almacenamiento o no tener espacio.');
    }
    state = next;
    return result;
  };
  const result = await (navigator.locks ? navigator.locks.request(storageKey, transaction) : transaction());
  if (refresh) render();
  applyTheme();
  return result;
}

function complete(form, message) {
  if (dialog.contains(form) && dialog.open) dialog.close();
  notify(message);
}
function reportError(error, form) {
  const message = error?.message || 'Ha ocurrido un error. Vuelve a intentarlo.';
  if (form?.isConnected && $('[data-form-error]', form)) {
    const warning = $('[data-form-error]', form);
    warning.textContent = message;
    warning.hidden = false;
  } else {
    notify(message, true);
  }
}

function showDialog(title, body, { form, attributes = '' } = {}) {
  if (!dialog.open) opener = document.activeElement;
  dialog.innerHTML = `<header class="dialog-head"><h2 id="dialog-title">${html(title)}</h2>${button('Cerrar', {
    action: 'close', iconName: 'close', iconOnly: true, small: true, variant: 'ghost',
  })}</header><div class="dialog-body">${form
    ? `<form class="form-stack" data-form="${form}" ${attributes}>${body}${formError}</form>`
    : body}</div>`;
  if (!dialog.open) dialog.showModal();
  if (matchMedia('(pointer: fine)').matches) {
    $('input:not([type=checkbox]):not([type=hidden]), select, textarea', $('.dialog-body'))?.focus({ preventScroll: true });
  } else {
    $('#dialog-title').setAttribute('tabindex', '-1');
    $('#dialog-title').focus({ preventScroll: true });
  }
}
dialog.addEventListener('close', () => {
  pendingBackup = undefined;
  if (opener?.isConnected) opener.focus({ preventScroll: true });
  else main.focus({ preventScroll: true });
});

const types = [['product', 'Producto'], ['recipe', 'Receta']];
const mealOptions = Object.entries(MEALS);
const planOptions = PLAN_MEALS.map((meal) => [meal, MEALS[meal]]);
const productOptions = () => state.products.map(({ id, name, unit }) => [id, name + ' (' + unit + ')']);
const recipeOptions = (recipes = state.recipes) => recipes.map(({ id, name }) => [id, name]);
const getProduct = (id) => state.products.find((item) => item.id === id);
const getRecipe = (id) => state.recipes.find((item) => item.id === id);
const hiddenId = (id) => `<input name="id" type="hidden" value="${html(id)}">`;
const decimal = (label, name, value = '', min = 0.01, max = 100000) =>
  input(label, name, { type: 'number', value, min, max, step: 0.01, required: true });
const integer = (label, name, value, min, max) =>
  input(label, name, { type: 'number', value, min, max, step: 1, required: true });
const moneyInput = (label, name, cents = '') => decimal(label, name, cents === '' ? '' : (cents / 100).toFixed(2), 0, 100000);
const dateInput = (label, name, value = today()) => input(label, name, { type: 'date', value, min: '1900-01-01', max: today(), required: true });
const amountValue = (data, key) => {
  const raw = data.get(key);
  return raw === '' || raw === null ? '' : Number(raw);
};
const money = (data, key) => Math.round(Number(data.get(key)) * 100);
const formText = (data, key) => (data.get(key) || '').trim();
const newId = () => crypto.randomUUID();

function mealEdit(meal) {
  const planned = state.plans[ui.day]?.[meal];
  const recipes = state.recipes.filter((item) => item.meal === meal);
  if (!recipes.length) {
    notify('Primero crea una receta para esta toma desde el catálogo.', true);
    return;
  }
  showDialog('Editar ' + MEALS[meal].toLowerCase(), `
    <p class="muted small">${capital(dayName(ui.day))}</p>
    <input type="hidden" name="meal" value="${meal}"><input type="hidden" name="day" value="${ui.day}">
    ${select('Receta', 'recipeId', recipeOptions(recipes), planned?.recipeId ?? recipes[0].id)}
    ${decimal('Raciones', 'servings', planned?.servings ?? 1, 0.25, 100)}
    ${formActions('Guardar plato', { extra: planned ? button('Quitar plato', { action: 'meal-remove', variant: 'danger', 'data-meal': meal }) : '' })}
  `, { form: 'meal' });
}

function planDialog() {
  const week = weekStart(ui.day);
  showDialog('Proponer menú semanal', `
    <p>Semana del ${weekText(week)}. La propuesta combina tus recetas de desayuno, comida y cena.</p>
    <input name="week" type="hidden" value="${week}">
    ${select('Aplicar propuesta', 'replace', [['keep', 'Rellenar solo los huecos'], ['replace', 'Proponer de nuevo toda la semana']], 'keep')}
    <p class="muted small">Puedes cambiar después los platos y las raciones desde el menú.</p>
    ${formActions('Generar propuesta')}
  `, { form: 'plan' });
}

function intakeFields(type) {
  const recipes = type === 'recipe';
  const options = recipes ? recipeOptions() : productOptions();
  const source = recipes ? state.recipes[0] : state.products[0];
  return `${select(recipes ? 'Receta' : 'Producto', 'refId', options, source?.id, { required: true })}
    ${decimal(recipes ? 'Raciones' : 'Cantidad (' + (source?.unit ?? 'g') + ')',
      'amount', recipes ? 1 : source?.portion || 100, 0.01, recipes ? 100 : 100000)}
    <div class="estimate" data-intake-total></div>`;
}

function intakeDialog(meal) {
  if (state.products.length === 0 && state.recipes.length === 0) {
    notify('Añade un producto o receta al catálogo para comenzar.', true);
    return;
  }
  const type = state.products.length ? 'product' : 'recipe';
  showDialog('Añadir al diario', `
    <p class="muted small">${capital(dayName(ui.day))}</p><input type="hidden" name="day" value="${ui.day}">
    <div class="form-grid">
      ${select('Toma', 'meal', mealOptions, meal)}
      ${select('Tipo', 'type', types.filter(([key]) => key === 'product' ? state.products.length : state.recipes.length), type)}
    </div>
    <div class="form-stack" data-intake-fields>${intakeFields(type)}</div>
    ${formActions('Añadir al diario')}
  `, { form: 'intake' });
  refreshIntake($('form', dialog));
}

function compactTotals(totals) {
  return `${number(totals.kcal)} kcal · ${number(totals.protein, 1)} g prot. · ${number(totals.carbs, 1)} g carb. · ${number(totals.fat, 1)} g grasa`;
}

function refreshIntake(form, resetAmount = false) {
  const type = form.elements.type.value;
  const source = type === 'recipe' ? getRecipe(form.elements.refId.value) : getProduct(form.elements.refId.value);
  const preview = $('[data-intake-total]', form);
  if (!source) { preview.textContent = 'Selecciona un alimento o receta.'; return; }
  const amount = form.elements.amount;
  if (resetAmount) amount.value = type === 'recipe' ? 1 : source.portion || 100;
  amount.closest('label').firstElementChild.textContent = type === 'recipe' ? 'Raciones' : 'Cantidad (' + source.unit + ')';
  const qty = Number(amount.value);
  const total = type === 'recipe' ? recipeTotals(state, source, qty) : productTotals(source, qty);
  preview.innerHTML = `<strong>${euros(total.cost)}</strong><span>${compactTotals(total)}</span>`;
}

function productDialog(id = '') {
  const product = getProduct(id);
  const current = product ?? {
    name: '', brand: '', store: STORES[0], category: CATEGORIES[0], pack: '', price: '', unit: 'g', portion: '',
    nutrition: {},
  };
  const lockedUnit = Boolean(product && (state.recipes.some(({ ingredients }) =>
    ingredients.some((item) => item.productId === id))
    || state.shopping.some((item) => item.productId === id)
    || state.receipts.some((receipt) => receipt.lines.some((line) => line.productId === id))));
  showDialog(product ? 'Editar producto' : 'Nuevo producto', `
    ${hiddenId(id)}
    ${input('Nombre del producto', 'name', { value: current.name, maxlength: 100, required: true })}
    <div class="form-grid">
      ${input('Marca (opcional)', 'brand', { value: current.brand, maxlength: 80 })}
      ${select('Categoría', 'category', CATEGORIES, current.category)}
      ${select('Supermercado', 'store', STORES, current.store)}
      ${select('Unidad', 'unit', [['g', 'Gramos (g)'], ['ml', 'Mililitros (ml)']], current.unit, { disabled: lockedUnit })}
      ${decimal('Contenido del envase', 'pack', current.pack)}
      ${moneyInput('Precio por envase (€)', 'price', current.price)}
      ${input('Ración habitual (opcional)', 'portion', { type: 'number', value: current.portion, min: 0, max: 100000, step: 0.01 })}
      <div class="estimate" data-unit-price></div>
    </div>
    ${lockedUnit ? '<p class="muted small">La unidad se conserva porque este producto ya está en una receta o compra.</p>' : ''}
    <fieldset class="fieldset"><legend data-nutrients-label>Valores por 100 ${current.unit}</legend><div class="form-grid">
      ${decimal('Calorías (kcal)', 'kcal', current.nutrition.kcal, 0, 1000)}
      ${['protein', 'carbs', 'fat'].map((key) => decimal(METRIC_LABEL[key] + ' (g)', key, current.nutrition[key], 0, 100)).join('')}
    </div></fieldset>
    <p class="muted small"><a data-off-link href="https://es.openfoodfacts.org/cgi/search.pl" target="_blank" rel="noopener noreferrer">Consultar Open Food Facts</a> y copiar los valores de la etiqueta.</p>
    ${formActions('Guardar producto')}
  `, { form: 'product' });
  refreshProduct($('form', dialog));
}

function refreshProduct(form) {
  const { unit, pack, price, name } = form.elements;
  $('[data-nutrients-label]', form).textContent = 'Valores por 100 ' + unit.value;
  const unitPrice = $('[data-unit-price]', form);
  unitPrice.textContent = Number(pack.value) > 0 && price.value !== ''
    ? euros(100000 * Number(price.value) / Number(pack.value)) + ' / ' + (unit.value === 'g' ? 'kg' : 'l')
    : 'Precio por ' + (unit.value === 'g' ? 'kg' : 'l');
  const link = new URL('https://es.openfoodfacts.org/cgi/search.pl');
  if (name.value.trim()) link.searchParams.set('search_terms', name.value.trim());
  $('[data-off-link]', form).href = link.href;
}

function ingredientRow(item = {}) {
  return `<div class="ingredient-row">
    ${select('Ingrediente', 'productId', productOptions(), item.productId ?? state.products[0]?.id, { required: true })}
    ${decimal('Cantidad', 'quantity', item.amount)}
    ${button('Quitar ingrediente', { action: 'ingredient-remove', iconName: 'trash', iconOnly: true })}
  </div>`;
}
function readIngredients(form) {
  const data = new FormData(form);
  const quantities = data.getAll('quantity');
  return data.getAll('productId').map((productId, index) => ({ productId, amount: Number(quantities[index]) }));
}

function recipeDialog(id = '') {
  if (state.products.length === 0) { notify('Crea primero un producto para usarlo como ingrediente.', true); return; }
  const recipe = getRecipe(id);
  showDialog(recipe ? 'Editar receta' : 'Nueva receta', `
    ${hiddenId(id)}
    ${input('Nombre de la receta', 'name', { value: recipe?.name ?? '', maxlength: 100, required: true })}
    <div class="form-grid three">
      ${select('Toma', 'meal', planOptions, recipe?.meal ?? 'comida')}
      ${integer('Minutos', 'minutes', recipe?.minutes ?? 20, 1, 1440)}
      ${decimal('Raciones', 'servings', recipe?.servings ?? 1, 0.25, 100)}
    </div>
    <fieldset class="fieldset"><legend>Ingredientes</legend>
      <div class="form-stack" data-ingredients>${(recipe?.ingredients ?? [{}]).map(ingredientRow).join('')}</div>
      <div class="make-space">${button('Añadir ingrediente', { action: 'ingredient-add', iconName: 'plus', small: true })}</div>
    </fieldset>
    ${textarea('Preparación (un paso por línea)', 'steps', recipe?.steps.join('\n') ?? '', { rows: 3, maxlength: 12000, required: true })}
    <div class="estimate" data-recipe-preview></div>
    ${formActions('Guardar receta')}
  `, { form: 'recipe' });
  refreshRecipe($('form', dialog));
}

function refreshRecipe(form) {
  const servings = Number(form.elements.servings.value);
  const total = readIngredients(form).reduce((sum, item) => {
    const product = getProduct(item.productId);
    return product && servings > 0 ? sumNutrition(sum, productTotals(product, item.amount / servings)) : sum;
  }, blankNutrition());
  $('[data-recipe-preview]', form).innerHTML = `<strong>${euros(total.cost)} / ración</strong><span>${compactTotals(total)}</span>`;
}

function recipeView(id, servings = 1) {
  const recipe = getRecipe(id);
  if (!recipe) return;
  const total = recipeTotals(state, recipe, servings);
  showDialog(recipe.name, `<div class="form-stack">
    <p><span class="pill ${recipe.meal}">${MEALS[recipe.meal]}</span> <span class="muted small">${recipe.minutes} min · ${servingText(servings)}</span></p>
    <div class="estimate"><strong>${euros(total.cost)}</strong><span>${compactTotals(total)}</span></div>
    <div><h3>Ingredientes</h3><ul class="recipe-ingredients">${recipe.ingredients.map((item) => {
      const source = getProduct(item.productId);
      return `<li><span>${html(source.name)}</span><strong>${amountText(item.amount * servings / recipe.servings, source.unit)}</strong></li>`;
    }).join('')}</ul></div>
    <div><h3>Preparación</h3><ol class="recipe-steps">${recipe.steps.map((step) => `<li>${html(step)}</li>`).join('')}</ol></div>
    <div class="dialog-actions">${button('Editar receta', { action: 'recipe-edit', iconName: 'pencil', 'data-id': id })}</div>
  </div>`);
}

function shoppingProductDialog(id = '') {
  if (!state.products.length) { notify('Añade primero un producto al catálogo.', true); return; }
  const product = getProduct(id) ?? state.products[0];
  showDialog('Añadir producto a la compra', `
    ${select('Producto', 'productId', productOptions(), product.id, { required: true })}
    <div class="form-grid">
      ${integer('Número de envases', 'quantity', 1, 1, 10000)}
      ${select('Supermercado', 'store', STORES, (ui.page === 'compra' && ui.shopStore) || product.store)}
    </div>
    ${formActions('Añadir a la compra')}
  `, { form: 'shop-add' });
}

function shoppingEditDialog(id) {
  const item = state.shopping.find((line) => line.id === id);
  if (!item) return;
  const product = getProduct(item.productId);
  showDialog('Editar artículo', `${hiddenId(id)}
    <strong>${html(product.name)}</strong>
    <div class="form-grid">${integer('Número de envases', 'quantity', item.quantity, 1, 10000)}
      ${select('Supermercado', 'store', STORES, item.store)}
      ${moneyInput('Precio por envase (€)', 'price', linePrice(item, product))}</div>
    <p class="muted small">Si el supermercado coincide con el del producto, el precio se actualizará también en el catálogo.</p>
    ${formActions('Guardar artículo', { extra: button('Quitar de la lista', {
      action: 'shop-remove', variant: 'danger', 'data-id': id,
    }) })}
  `, { form: 'shop-edit' });
}

function shoppingGenerateDialog() {
  const week = weekStart(ui.day);
  const entries = plannedEntries(state, week);
  if (!entries.length) {
    showDialog('Generar la compra', `<p>La semana del ${weekText(week)} todavía no tiene platos.</p>
      <div class="dialog-actions"><a class="button button-primary" href="#menu" data-action="close">Ir al menú</a></div>`);
    return;
  }
  const chosen = new Set(state.selections[week] ?? entries.map(({ key }) => key));
  const days = [...new Set(entries.map(({ day }) => day))];
  showDialog('Generar la compra', `
    <p>Elige las recetas de la semana del ${weekText(week)} que quieres incluir.</p>
    <input name="week" type="hidden" value="${week}">
    <div class="meal-controls">${button('Marcar todas', { action: 'select-all', small: true })}${button('Desmarcar todas', { action: 'select-none', small: true })}</div>
    <div class="pick-list">${days.map((day) => `
      <div class="pick-day"><strong>${capital(dayName(day))}</strong>${entries.filter((entry) => entry.day === day).map(({ key, meal, recipe, servings }) => `
        <label class="checkbox-row"><input name="plan-entry" value="${key}" type="checkbox"${chosen.has(key) ? ' checked' : ''}>
          <span class="small">${MEALS[meal]} · ${html(recipe.name)} · ${servingText(servings)}</span>
        </label>`).join('')}</div>`).join('')}</div>
    <p class="muted small">Se conservan los artículos manuales, los marcados y los envases ya pagados para esta semana.</p>
    ${formActions('Actualizar lista')}
  `, { form: 'shop-generate' });
}

function checkoutDialog() {
  const checked = state.shopping.filter((item) => item.checked && (!ui.shopStore || item.store === ui.shopStore));
  if (!checked.length) return;
  const stores = STORES.filter((store) => checked.some((item) => item.store === store));
  showDialog('Finalizar compra', `
    <p>Se guardará ${stores.length === 1 ? 'un ticket' : 'un ticket por supermercado'} con los ${checked.length} ${checked.length === 1 ? 'artículo marcado' : 'artículos marcados'}.</p>
    <ul class="recipe-ingredients">${stores.map((store) => `<li><span>${html(store)}</span><strong>${euros(checked
      .filter((item) => item.store === store)
      .reduce((sum, item) => sum + item.quantity * linePrice(item, getProduct(item.productId)), 0))}</strong></li>`).join('')}</ul>
    ${formActions('Guardar tickets')}
  `, { form: 'checkout' });
}

function receiptDialog(id = '') {
  const receipt = state.receipts.find((entry) => entry.id === id);
  showDialog(receipt ? 'Editar ticket' : 'Añadir ticket', `${hiddenId(id)}
    <div class="form-grid">
      ${dateInput('Fecha', 'day', receipt?.day)}
      ${select('Supermercado', 'store', STORES, receipt?.store ?? STORES[0])}
      ${moneyInput('Importe total (€)', 'amount', receipt?.amount)}
    </div>
    ${textarea('Nota o detalle (opcional)', 'note', receipt?.note ?? '', { rows: 3, maxlength: 500 })}
    ${formActions('Guardar ticket', { extra: receipt ? button('Eliminar ticket', { action: 'receipt-remove', variant: 'danger', 'data-id': id }) : '' })}
  `, { form: 'receipt' });
}

function suggestionDialog(meal = '') {
  const options = suggest(state, ui.day, meal);
  const goal = targets(state.profile);
  const detail = goal ? (options.length
    ? `<div>${options.map(({ items, totals }) => `<article class="suggestion">
        <h3>${html(items.map(({ name }) => name).join(' + '))}</h3>
        <p class="muted small">${html(items.map(({ amount, unit }) => amountText(amount, unit)).join(' + '))} · ${euros(totals.cost)}</p>
        <p class="muted small">${compactTotals(totals)}</p></article>`).join('')}</div>`
    : '<p>No hay una sugerencia adecuada con las raciones del catálogo para lo que resta de este día.</p>')
    : '<p>Configura tus objetivos diarios para recibir sugerencias calculadas con los productos y recetas del catálogo.</p><a class="button button-primary" href="#perfil" data-action="close">Configurar objetivos</a>';
  showDialog('Sugerir comida', `<div class="form-stack">${goal ? select('Toma', 'suggest-meal',
    [['', 'Cualquiera'], ...planOptions], meal, { id: 'suggest-meal' }) : ''}${detail}</div>`);
  if (meal) $('#suggest-meal')?.focus({ preventScroll: true });
}

async function install() {
  if (installPrompt) {
    await installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = undefined;
    return;
  }
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  showDialog('Instalar en el móvil', installed
    ? '<p>Estás usando A punto desde la pantalla de inicio.</p>'
    : `<div class="form-stack">
        <p><strong>iPhone.</strong> Abre el enlace en Safari, toca Compartir y elige Añadir a pantalla de inicio. Activa Abrir como app web si aparece.</p>
        <p><strong>Android.</strong> Abre el enlace en Chrome. En el menú ⋮, elige Instalar aplicación o Añadir a pantalla de inicio.</p>
        <p class="muted small">Después, abre la app desde su icono una vez con conexión para preparar el uso sin cobertura.</p>
      </div>`);
}

function drawChart() {
  const canvas = $('#expense-chart');
  if (!canvas) return;
  const data = JSON.parse(canvas.dataset.values);
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  const colors = getComputedStyle(document.documentElement);
  ctx.scale(dpr, dpr);
  ctx.font = '11px system-ui';
  const topValue = Math.max(100, ...data.map(({ total }) => total));
  const margin = Math.max(46, ctx.measureText(euros(topValue)).width + 9);
  const chartHeight = height - 26;
  const chartWidth = width - margin - 12;
  ctx.lineWidth = 1;
  [1, 0.5, 0].forEach((ratio) => {
    const y = 9 + chartHeight * (1 - ratio);
    ctx.strokeStyle = colors.getPropertyValue('--line').trim();
    ctx.fillStyle = colors.getPropertyValue('--muted').trim();
    ctx.beginPath();
    ctx.moveTo(margin, y);
    ctx.lineTo(width - 3, y);
    ctx.stroke();
    ctx.fillText(euros(topValue * ratio), 0, y + 4);
  });
  const points = data.map(({ day, total }, index) => ({
    day, x: margin + index * chartWidth / (data.length - 1), y: 9 + chartHeight * (1 - total / topValue),
  }));
  const accent = colors.getPropertyValue('--accent').trim();
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  points.forEach(({ x, y }, index) => { if (index) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
  ctx.stroke();
  points.forEach(({ x, y, day }, index) => {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, 2 * Math.PI);
    ctx.fill();
    if (index === 0 || index === 3 || index === points.length - 1) {
      ctx.textAlign = index === 0 ? 'left' : index === points.length - 1 ? 'right' : 'center';
      ctx.fillStyle = colors.getPropertyValue('--muted').trim();
      ctx.fillText(dateText(day, { day: 'numeric', month: 'short' }), x, height - 3);
    }
  });
}

function profileFields(form) {
  const get = (key) => form.elements.namedItem(key).value;
  const numeric = (key) => get(key) === '' ? '' : Number(get(key));
  return {
    mode: get('mode'), weight: numeric('weight'), height: numeric('height'), age: numeric('age'),
    sex: get('sex'), activity: get('activity'), goal: get('goal'), calories: numeric('calories'),
    protein: numeric('protein'), carbs: numeric('carbs'), fat: numeric('fat'),
  };
}

function showProfilePreview(form) {
  const profile = profileFields(form);
  const manual = profile.mode === 'manual';
  const autoFields = $('#auto-profile');
  const manualFields = $('#manual-profile');
  autoFields.disabled = autoFields.hidden = manual;
  manualFields.disabled = manualFields.hidden = !manual;
  const validMacros = ['protein', 'carbs', 'fat'].every((key) => profile[key] !== '')
    && profile.protein + profile.carbs + profile.fat === 100;
  $('#profile-estimate').innerHTML = validMacros ? estimateText(profile) : 'Los tres porcentajes deben sumar 100 %.';
}

function exportBackup() {
  const payload = JSON.stringify(state, null, 2);
  const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'a-punto-copia-' + today() + '.json';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  notify('Copia de seguridad exportada.');
}

async function prepareBackup(file) {
  if (!file) return;
  if (file.size > 10_000_000) throw new Error('La copia supera el tamaño máximo de 10 MB.');
  let decoded;
  try {
    decoded = JSON.parse(await file.text());
  } catch {
    throw new Error('El archivo no contiene una copia JSON válida.');
  }
  pendingBackup = validateState(decoded);
  showDialog('Restaurar copia de seguridad', `
    <p>Se reemplazarán los datos de este dispositivo por los del archivo seleccionado.</p>
    <p class="muted small">${pendingBackup.products.length} ${pendingBackup.products.length === 1 ? 'producto' : 'productos'} · ${pendingBackup.recipes.length} ${pendingBackup.recipes.length === 1 ? 'receta' : 'recetas'} · ${pendingBackup.logs.length} ${pendingBackup.logs.length === 1 ? 'entrada' : 'entradas'} de diario · ${pendingBackup.receipts.length} ${pendingBackup.receipts.length === 1 ? 'ticket' : 'tickets'}</p>
    ${formActions('Restaurar copia')}
  `, { form: 'backup' });
}

function setDay(day) {
  if (day === ui.day || day < '1900-01-01' || day > '2100-12-31') return;
  ui.day = day;
  ui.openMeals.clear();
  render();
}

async function removeFrom(collection, id, message) {
  const result = await commit((next) => {
    const index = next[collection].findIndex((item) => item.id === id);
    if (index === -1) return false;
    next[collection].splice(index, 1);
    return true;
  });
  if (result) {
    if (dialog.open) dialog.close();
    notify(message);
  }
}

const actions = {
  day: (element) => {
    setDay(element.dataset.day);
    $('.day-tab[aria-pressed="true"]')?.focus({ preventScroll: true });
  },
  week: (element) => {
    setDay(addDays(ui.day, Number(element.dataset.direction) * 7));
    $('button[data-action=week][data-direction="' + element.dataset.direction + '"]')?.focus({ preventScroll: true });
  },
  today: () => setDay(today()),
  theme: () => commit((next) => { next.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; }),
  install,
  close: () => { if (dialog.open) dialog.close(); },
  'meal-edit': (element) => mealEdit(element.dataset.meal),
  'meal-remove': async (element) => {
    const { meal } = element.dataset;
    const day = $('form', dialog).elements.day.value;
    await commit((next) => {
      if (next.plans[day]) delete next.plans[day][meal];
    });
    dialog.close();
    notify('Plato quitado del menú.');
  },
  'plan-generate': planDialog,
  'meal-log': async (element) => {
    const day = ui.day;
    const { meal } = element.dataset;
    const result = await commit((next) => {
      const entry = next.plans[day]?.[meal];
      if (!entry) return false;
      return createLog(next, { day, meal, type: 'recipe', refId: entry.recipeId, amount: entry.servings, fromPlan: true });
    });
    if (result) notify('Plato registrado en el diario.');
  },
  'log-add': (element) => intakeDialog(element.dataset.meal),
  'log-remove': (element) => removeFrom('logs', element.dataset.id, 'Entrada quitada del diario.'),
  'catalog-tab': (element) => { ui.catalogTab = element.dataset.value; ui.catalogSearch = ''; render(); },
  'product-edit': (element) => productDialog(element.dataset.id),
  'recipe-view': (element) => recipeView(element.dataset.id, Number(element.dataset.servings ?? 1)),
  'recipe-edit': (element) => recipeDialog(element.dataset.id),
  'ingredient-add': (element) => {
    const form = element.closest('form');
    const group = $('[data-ingredients]', form);
    if (group.children.length >= 80) { reportError(new Error('Una receta puede tener hasta 80 ingredientes.'), form); return; }
    group.insertAdjacentHTML('beforeend', ingredientRow());
    $('select', group.lastElementChild).focus();
  },
  'ingredient-remove': (element) => {
    const form = element.closest('form');
    element.closest('.ingredient-row').remove();
    $('button[data-action="ingredient-add"]', form).focus();
    refreshRecipe(form);
  },
  'shop-filter': (element) => { ui.shopStore = element.dataset.value; render(); },
  'shop-add': (element) => shoppingProductDialog(element.dataset.id),
  'shop-edit': (element) => shoppingEditDialog(element.dataset.id),
  'shop-remove': (element) => removeFrom('shopping', element.dataset.id, 'Artículo quitado de la lista.'),
  'shop-generate': shoppingGenerateDialog,
  'select-all': () => dialog.querySelectorAll('input[name=plan-entry]').forEach((box) => { box.checked = true; }),
  'select-none': () => dialog.querySelectorAll('input[name=plan-entry]').forEach((box) => { box.checked = false; }),
  checkout: checkoutDialog,
  'receipt-add': (element) => receiptDialog(element.dataset.id),
  'receipt-remove': (element) => removeFrom('receipts', element.dataset.id, 'Ticket eliminado.'),
  suggest: () => suggestionDialog(),
  'backup-export': exportBackup,
  'backup-import': () => $('#backup-picker').click(),
};

const forms = {
  meal: async (data) => {
    const day = data.get('day');
    const meal = data.get('meal');
    await commit((next) => {
      next.plans[day] ??= {};
      next.plans[day][meal] = { recipeId: data.get('recipeId'), servings: amountValue(data, 'servings') };
    });
    return 'Plato actualizado.';
  },
  plan: async (data) => {
    const replace = data.get('replace') === 'replace';
    await commit((next) => generateWeek(next, data.get('week'), replace));
    return replace ? 'Menú semanal actualizado.' : 'Propuesta aplicada a los huecos del menú.';
  },
  intake: async (data) => {
    const meal = data.get('meal');
    ui.openMeals.add(meal);
    const result = await commit((next) => createLog(next, {
      day: data.get('day'), meal, type: data.get('type'), refId: data.get('refId'), amount: amountValue(data, 'amount'),
    }));
    if (!result) throw new Error('Selecciona un producto o receta y una cantidad válida.');
    return 'Añadido al diario.';
  },
  product: async (data) => {
    const id = data.get('id');
    const name = formText(data, 'name');
    if (!name) throw new Error('Introduce un nombre para el producto.');
    await commit((next) => {
      const existing = next.products.find((item) => item.id === id);
      if (id && !existing) throw new Error('Ese producto ya no está en el catálogo.');
      const nutrition = Object.fromEntries(['kcal', 'protein', 'carbs', 'fat'].map((key) => [key, amountValue(data, key)]));
      const product = {
        id: existing?.id ?? newId(), name, brand: formText(data, 'brand'), store: data.get('store'),
        category: data.get('category'), pack: amountValue(data, 'pack'),
        unit: data.get('unit') ?? existing?.unit, price: money(data, 'price'),
        portion: amountValue(data, 'portion') || 0, nutrition,
      };
      if (existing) Object.assign(existing, product);
      else next.products.push(product);
    });
    return id ? 'Producto actualizado en el catálogo.' : 'Producto añadido al catálogo.';
  },
  recipe: async (data, form) => {
    const id = data.get('id');
    const name = formText(data, 'name');
    const steps = formText(data, 'steps').split(/\r?\n/).map((step) => step.trim()).filter(Boolean);
    const ingredients = readIngredients(form);
    if (!name || !steps.length || !ingredients.length) throw new Error('Introduce un nombre, al menos un ingrediente y un paso de preparación.');
    await commit((next) => {
      const existing = next.recipes.find((item) => item.id === id);
      const meal = data.get('meal');
      if (id && !existing) throw new Error('Esa receta ya no está en el catálogo.');
      if (existing && meal !== existing.meal && Object.values(next.plans).some((day) =>
        Object.values(day).some((item) => item.recipeId === id))) {
        throw new Error('Quita esta receta de los menús que la usan antes de cambiar su toma.');
      }
      const recipe = {
        id: existing?.id ?? newId(), name, meal, minutes: amountValue(data, 'minutes'),
        servings: amountValue(data, 'servings'), ingredients, steps,
      };
      if (existing) Object.assign(existing, recipe);
      else next.recipes.push(recipe);
    });
    return id ? 'Receta actualizada.' : 'Receta añadida al catálogo.';
  },
  'shop-add': async (data) => {
    const result = await commit((next) => addManualProduct(next, data.get('productId'), amountValue(data, 'quantity'), data.get('store')));
    if (!result) throw new Error('Selecciona un producto y un número válido de envases.');
    return 'Producto añadido a la compra.';
  },
  'shop-edit': async (data) => {
    const result = await commit((next) => updateShopping(next, data.get('id'), {
      quantity: amountValue(data, 'quantity'), store: data.get('store'), price: money(data, 'price'),
    }));
    if (!result) throw new Error('No se pudo actualizar el artículo.');
    return 'Artículo actualizado.';
  },
  'shop-generate': async (data) => {
    ui.shopStore = '';
    await commit((next) => syncShopping(next, data.get('week'), data.getAll('plan-entry')));
    return 'Lista actualizada con la selección del menú.';
  },
  checkout: async () => {
    const receipts = await commit((next) => {
      const result = checkout(next, ui.shopStore);
      return result.length ? result : false;
    });
    if (!receipts) return 'La compra ya está finalizada o no quedan artículos marcados.';
    return receipts.length === 1 ? 'Compra finalizada. Se guardó 1 ticket.' : 'Compra finalizada. Se guardaron ' + receipts.length + ' tickets.';
  },
  receipt: async (data) => {
    const id = data.get('id');
    const day = data.get('day');
    await commit((next) => {
      const receipt = next.receipts.find((item) => item.id === id);
      if (id && (!receipt || receipt.lines.length)) throw new Error('Este ticket ya no se puede editar desde el formulario manual.');
      const value = { id: id || newId(), day, store: data.get('store'), amount: money(data, 'amount'), note: formText(data, 'note'), lines: [] };
      if (receipt) Object.assign(receipt, value);
      else next.receipts.push(value);
    }, { refresh: false });
    ui.month = day.slice(0, 7);
    render();
    return 'Ticket guardado.';
  },
  profile: async (_data, form) => {
    const profile = profileFields(form);
    if (['protein', 'carbs', 'fat'].some((key) => profile[key] === '')
        || profile.protein + profile.carbs + profile.fat !== 100) {
      throw new Error('La suma de proteínas, carbohidratos y grasas debe ser 100 %.');
    }
    if (!targets(profile)) {
      throw new Error(profile.mode === 'auto'
        ? 'Completa el peso, la altura, la edad y la referencia de la fórmula, o elige un objetivo manual.'
        : 'Introduce un objetivo diario válido.');
    }
    await commit((next) => { next.profile = profile; });
    return 'Objetivos guardados.';
  },
  backup: async () => {
    if (!pendingBackup) throw new Error('Selecciona otra vez el archivo de copia.');
    await commit(() => pendingBackup, { replace: true });
    return 'Copia de seguridad restaurada.';
  },
};

document.addEventListener('click', async (event) => {
  const element = event.target.closest('[data-action]');
  if (!element || element.disabled) return;
  const action = actions[element.dataset.action];
  if (!action) return;
  if (element.tagName !== 'A') event.preventDefault();
  try { await action(element); }
  catch (error) { reportError(error, element.closest('form')); }
});

document.addEventListener('submit', async (event) => {
  const form = event.target;
  const handler = forms[form.dataset.form];
  if (!handler) return;
  event.preventDefault();
  if (submitBusy) return;
  submitBusy = true;
  const submit = event.submitter;
  const data = new FormData(form);
  const error = $('[data-form-error]', form);
  if (error) error.hidden = true;
  if (submit) submit.disabled = true;
  try {
    const message = await handler(data, form);
    complete(form, message);
  } catch (failure) {
    reportError(failure, form);
  } finally {
    if (submit) submit.disabled = false;
    submitBusy = false;
  }
});

document.addEventListener('input', (event) => {
  const element = event.target;
  if (element.id === 'catalog-search') {
    ui.catalogSearch = element.value;
    $('#catalog-cards').innerHTML = catalogCards(state, ui);
  }
  const form = element.closest('form');
  switch (form?.dataset.form) {
    case 'product': refreshProduct(form); break;
    case 'recipe': refreshRecipe(form); break;
    case 'profile': showProfilePreview(form); break;
    case 'intake': if (element.name === 'amount') refreshIntake(form); break;
  }
});

document.addEventListener('change', async (event) => {
  const element = event.target;
  const form = element.closest('form');
  try {
    if (element.id === 'catalog-filter') {
      if (ui.catalogTab === 'products') ui.catalogFilter = element.value;
      else ui.recipeFilter = element.value;
      $('#catalog-cards').innerHTML = catalogCards(state, ui);
    } else if (element.id === 'pick-date' && element.value && element.validity.valid) {
      setDay(element.value);
    } else if (element.id === 'suggest-meal') {
      suggestionDialog(element.value);
    } else if (element.id === 'theme-select') {
      await commit((next) => { next.theme = element.value; }, { refresh: false });
    } else if (element.id === 'backup-picker') {
      const file = element.files[0];
      element.value = '';
      await prepareBackup(file);
    } else if (element.name === 'expense-month' && /^(19[0-9]{2}|[2-9][0-9]{3})-(0[1-9]|1[0-2])$/.test(element.value)
        && element.value <= today().slice(0, 7)) {
      ui.month = element.value;
      render();
    } else if (element.hasAttribute('data-shop-check')) {
      const id = element.dataset.shopCheck;
      const checked = element.checked;
      await commit((next) => {
        const item = next.shopping.find((entry) => entry.id === id);
        if (item) item.checked = checked;
      });
      $('[data-shop-check="' + CSS.escape(id) + '"]')?.focus({ preventScroll: true });
    } else if (form?.dataset.form === 'intake' && element.name === 'type') {
      $('[data-intake-fields]', form).innerHTML = intakeFields(element.value);
      refreshIntake(form);
    } else if (form?.dataset.form === 'intake' && element.name === 'refId') {
      refreshIntake(form, true);
    } else if (form?.dataset.form === 'shop-add' && element.name === 'productId') {
      form.elements.store.value = (ui.page === 'compra' && ui.shopStore) || getProduct(element.value).store;
    }
  } catch (error) {
    if (element.hasAttribute('data-shop-check')) element.checked = !element.checked;
    reportError(error, form);
  }
});

document.addEventListener('toggle', (event) => {
  const key = event.target.dataset?.journal;
  if (!key || !event.target.isConnected) return;
  if (event.target.open) ui.openMeals.add(key);
  else ui.openMeals.delete(key);
}, true);

const setNetworkStatus = () => { $('#offline-badge').hidden = navigator.onLine; };
window.addEventListener('online', setNetworkStatus);
window.addEventListener('offline', setNetworkStatus);
window.addEventListener('hashchange', () => swapPage(true));
window.addEventListener('resize', drawChart);
window.addEventListener('storage', (event) => {
  if (event.key !== storageKey) return;
  try {
    const latest = readState();
    if (!latest) return;
    state = latest;
    if (ui.page !== 'perfil' || !main.contains(document.activeElement)) render();
    applyTheme();
  } catch {
    notify('Los datos cambiaron en otra pestaña y no se pudieron leer.', true);
  }
});
systemTheme.addEventListener('change', applyTheme);
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
});
window.addEventListener('appinstalled', () => { installPrompt = undefined; });

$('#install-link').insertAdjacentHTML('afterbegin', icon('phone'));
$('.mobile-install').innerHTML = icon('phone');
setNetworkStatus();
swapPage();
applyTheme();
if (storageProblem) notify('No se han podido leer los datos guardados. Puedes restaurarlos desde una copia JSON.', true);

if ('serviceWorker' in navigator && isSecureContext) {
  let controlled = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (controlled) notify('Hay una versión nueva. Vuelve a abrir la app para actualizarla.');
    controlled = true;
  });
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
    notify('El uso sin conexión aún no está listo. Vuelve a abrir la página con conexión.', true);
  });
}

