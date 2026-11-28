import { MEALS, PLAN_MEALS, STORES } from './seed.js';
import {
  METRIC_LABEL, addDays, dateText, dayTotals, euros, linePrice, number, recipeTotals,
  summarizeExpenses, targets, today, weekDays, weekStart,
} from './core.js';
import { icon } from './icons.js';

export const NAV = {
  menu: { label: 'Menú y diario', short: 'Menú', icon: 'calendar', area: 'Planificación' },
  catalogo: { label: 'Productos y recetas', short: 'Catálogo', icon: 'book', area: 'Catálogo' },
  compra: { label: 'Lista de la compra', short: 'Compra', icon: 'basket', area: 'Compra' },
  gastos: { label: 'Gastos', short: 'Gastos', icon: 'chart', area: 'Gastos' },
  perfil: { label: 'Perfil', short: 'Perfil', icon: 'user', area: 'Configuración' },
};

export const mealIcon = { desayuno: 'coffee', comida: 'utensils', cena: 'night' };
export const html = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
export const normalize = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
export const capital = (text) => text[0].toUpperCase() + text.slice(1);
export const servingText = (quantity) => quantity === 1 ? '1 ración' : number(quantity, 2) + ' raciones';
export const packageText = (quantity) => quantity === 1 ? '1 envase' : number(quantity) + ' envases';
export const amountText = (amount, unit) => unit === 'ración' ? servingText(amount) : number(amount, 2) + ' ' + unit;
export const weekText = (week) => {
  const end = addDays(week, 6);
  const start = week.slice(0, 7) === end.slice(0, 7) ? Number(week.slice(-2)) : dateText(week, { day: 'numeric', month: 'short' });
  return start + '–' + dateText(end, { day: 'numeric', month: 'short' })
    .replace(/\.$/, '') + (week.slice(0, 4) !== today().slice(0, 4) ? ' ' + week.slice(0, 4) : '');
};
export const dayName = (day) => dateText(day, { weekday: 'long', day: 'numeric', month: 'long' });

function attrs(attributes) {
  return Object.entries(attributes).map(([name, value]) => value === true ? ' ' + name
    : value === false || value == null ? '' : ' ' + name + '="' + html(value) + '"').join('');
}
export function button(label, { action, iconName, variant = '', iconOnly = false, small = false, ...attributes } = {}) {
  return `<button type="button" class="button ${variant ? 'button-' + variant : ''} ${iconOnly ? 'button-icon' : ''} ${small ? 'button-small' : ''}"${attrs({
    'data-action': action, 'aria-label': iconOnly ? label : null, title: iconOnly ? label : null, ...attributes,
  })}>${iconName ? icon(iconName) : ''}${iconOnly ? '' : html(label)}</button>`;
}
export const input = (label, name, { value = '', type = 'text', ...attributes } = {}) =>
  `<label class="field"><span>${html(label)}</span><input type="${type}" name="${name}" value="${html(value)}"${attrs(attributes)}></label>`;
export function select(label, name, options, selected, attributes = {}) {
  return `<label class="field"><span>${html(label)}</span><select name="${name}"${attrs(attributes)}>${options.map((item) => {
    const [value, text] = Array.isArray(item) ? item : [item, item];
    return `<option value="${html(value)}"${value === selected ? ' selected' : ''}>${html(text)}</option>`;
  }).join('')}</select></label>`;
}
export const textarea = (label, name, value, attributes = {}) =>
  `<label class="field"><span>${html(label)}</span><textarea name="${name}"${attrs(attributes)}>${html(value)}</textarea></label>`;
export const formActions = (label = 'Guardar', { showCancel = true, extra = '' } = {}) =>
  `<div class="dialog-actions">${extra}${showCancel ? button('Cancelar', { action: 'close', variant: 'ghost' }) : ''}<button class="button button-primary" type="submit">${html(label)}</button></div>`;
export const formError = '<p class="form-error" data-form-error role="alert" hidden></p>';

export function nav(active, mobile) {
  return Object.entries(NAV).map(([key, value]) => `<a class="nav-link" href="#${key}" ${key === active ? 'aria-current="page"' : ''}>${icon(value.icon)}<span>${mobile ? value.short : value.label}</span></a>`).join('');
}

export function header(title, description, actions = '') {
  return `<header class="page-head"><div><h1>${title}</h1><p>${description}</p></div>${actions ? `<div class="page-actions">${actions}</div>` : ''}</header>`;
}
const empty = (title, description, action = '') =>
  `<div class="empty"><h3>${title}</h3><p>${description}</p>${action}</div>`;
const percent = (current, goal) => goal > 0 ? Math.max(0, Math.round(current / goal * 100)) : 0;
const barPercent = (current, goal) => Math.min(100, percent(current, goal));

function weekToolbar(state, day) {
  const week = weekStart(day);
  return `<section class="card week-card" aria-label="Selector de semana">
    <div class="week-header">
      <div class="week-heading">${icon('calendar')} <span>Semana del ${weekText(week)}</span></div>
      <div class="week-actions">
        ${button('Semana anterior', { action: 'week', iconName: 'left', iconOnly: true, 'data-direction': -1 })}
        ${button('Hoy', { action: 'today', small: true })}
        ${button('Semana siguiente', { action: 'week', iconName: 'right', iconOnly: true, 'data-direction': 1 })}
        <label class="date-picker" title="Ir a una fecha">${icon('calendar')}<input type="date" aria-label="Ir a una fecha" id="pick-date" value="${day}" min="1900-01-01" max="2100-12-31"></label>
      </div>
    </div>
    <div class="week-days">${weekDays(week).map((date) => `
      <button type="button" class="day-tab ${Object.keys(state.plans[date] ?? {}).length ? 'has-plan' : ''}" data-action="day" data-day="${date}" aria-label="${capital(dayName(date))}" aria-pressed="${day === date}">
        <span class="weekday">${dateText(date, { weekday: 'short' }).replace(/\.$/, '')}</span>
        <span class="d-ordinal">${Number(date.slice(-2))}</span><span class="day-dot" aria-hidden="true"></span>
      </button>`).join('')}</div>
  </section>`;
}

function mealRow(state, day, meal) {
  const planned = state.plans[day]?.[meal];
  const recipe = planned && state.recipes.find(({ id }) => id === planned.recipeId);
  const logged = state.logs.some((entry) => entry.day === day && entry.meal === meal && entry.fromPlan);
  const total = recipe && recipeTotals(state, recipe, planned.servings);
  return `<article class="meal-row">
    <span class="meal-icon ${meal}">${icon(mealIcon[meal])}</span>
    <div>
      <div class="meal-label">${MEALS[meal]}</div>
      ${recipe ? `<button class="link-button meal-name" data-action="recipe-view" data-id="${html(recipe.id)}" data-servings="${planned.servings}">${html(recipe.name)}</button>
        <div class="meal-meta number">${servingText(planned.servings)} · ${number(total.kcal)} kcal${logged ? ' · Registrado' : ''}</div>`
      : '<span class="meal-name muted">Sin plato asignado</span>'}
    </div>
    <div class="meal-controls">
      ${button('Editar ' + MEALS[meal].toLowerCase(), {
        action: 'meal-edit', iconName: recipe ? 'pencil' : 'plus', iconOnly: true, small: true, 'data-meal': meal,
      })}
      ${recipe ? button(logged ? MEALS[meal] + ' registrado' : 'Registrar ' + MEALS[meal].toLowerCase() + ' como consumido', {
        action: 'meal-log', iconName: 'check', iconOnly: true, small: true, 'data-meal': meal,
        variant: logged ? 'secondary' : '', disabled: logged,
      }) : ''}
    </div>
  </article>`;
}

function summaryCard(state, day) {
  const actual = dayTotals(state, day);
  const goal = targets(state.profile);
  const progress = percent(actual.kcal, goal?.kcal);
  return `<section class="hero" aria-labelledby="summary-title">
    <div class="section-head"><div><h2 id="summary-title">Resumen nutricional</h2><p>${day === today() ? 'Hoy' : capital(dayName(day))}</p></div><span class="hero-icon">${icon('activity')}</span></div>
    <div class="energy">
      <div class="energy-ring" style="--angle:${Math.min(100, progress)}%" aria-hidden="true"><span>${goal ? number(progress) + ' %' : icon('activity')}</span></div>
      <div><div class="energy-number number">${number(actual.kcal)} <span>kcal</span></div>
        <p class="energy-caption">${goal ? `de ${number(goal.kcal)} kcal de objetivo` : 'Calorías registradas'}</p></div>
    </div>
    <div class="macro-bars">${['protein', 'carbs', 'fat'].map((key) => `
      <div><div class="macro-meta"><span>${METRIC_LABEL[key]}</span><span>${number(actual[key], 1)}${goal ? ' / ' + number(goal[key], 1) : ''} g</span></div>
        <div class="macro-track" aria-hidden="true"><i class="macro-fill ${key}" style="width:${barPercent(actual[key], goal?.[key])}%"></i></div></div>`).join('')}</div>
    <div class="hero-footer"><span>${icon('wallet')} Coste estimado de lo consumido</span><strong class="number">${euros(actual.cost)}</strong></div>
    ${goal ? '' : '<a class="hero-link" href="#perfil">Configurar objetivos</a>'}
  </section>`;
}

function journal(state, day, openMeals) {
  const logs = state.logs.filter((entry) => entry.day === day);
  return `<section class="journal" aria-labelledby="journal-title">
    <div class="section-head"><div><h2 id="journal-title">Diario de comidas</h2><p class="muted small">${logs.length === 0 ? 'Aún no has registrado alimentos para este día.' : logs.length === 1 ? '1 entrada registrada' : number(logs.length) + ' entradas registradas'}</p></div></div>
    <div class="card details-list">${Object.entries(MEALS).map(([meal, label]) => {
      const items = logs.filter((entry) => entry.meal === meal);
      const kcal = items.reduce((sum, entry) => sum + entry.totals.kcal, 0);
      return `<details data-journal="${meal}"${openMeals.has(meal) ? ' open' : ''}>
        <summary class="journal-summary"><span>${label}</span><span class="muted small number">${items.length ? number(kcal) + ' kcal' : 'Sin entradas'} ${icon('down', 'detail-chevron')}</span></summary>
        <div class="details-body">
          ${items.map((entry) => `<div class="log-row"><div><strong>${html(entry.name)}</strong><p class="muted small">${amountText(entry.amount, entry.unit)} · ${number(entry.totals.kcal)} kcal · ${euros(entry.totals.cost)}</p></div>
            ${button('Quitar ' + entry.name + ' del diario', { action: 'log-remove', iconName: 'trash', iconOnly: true, small: true, 'data-id': entry.id })}</div>`).join('')}
          ${button('Añadir alimento o receta', { action: 'log-add', iconName: 'plus', small: true, 'data-meal': meal })}
        </div></details>`;
    }).join('')}</div>
  </section>`;
}

export function menuView(state, ui) {
  const day = ui.day;
  const actions = button('Proponer menú', { action: 'plan-generate', iconName: 'sparkles', variant: 'primary' });
  return header('Menú semanal', 'Organiza tus comidas y registra lo que comes.', actions) + weekToolbar(state, day) + `
    <div class="dashboard-layout">
        <section class="dashboard-plan" aria-labelledby="meal-title">
          <div class="section-head"><div><h2 class="day-heading" id="meal-title">${capital(dayName(day))}</h2></div>
            ${button('Añadir al diario', { action: 'log-add', iconName: 'plus', small: true, 'data-meal': 'comida' })}</div>
          <div class="card meal-card">${PLAN_MEALS.map((meal) => mealRow(state, day, meal)).join('')}</div>
        </section>
      <aside class="stack dashboard-summary" aria-label="Resumen del día">
        ${summaryCard(state, day)}
        <div class="card suggest-card"><span class="group-icon">${icon('sparkles')}</span><div><h3>Sugerir comida</h3>
          <p class="muted">Ideas de tu catálogo según tus objetivos y lo que has registrado.</p>
          ${button('Ver sugerencias', { action: 'suggest', variant: 'secondary', small: true })}</div></div>
      </aside>
      ${journal(state, day, ui.openMeals)}
    </div>`;
}

function filterChip(label, active, action, value) {
  return `<button class="segment" type="button" data-action="${action}" data-value="${html(value)}" aria-pressed="${active}">${html(label)}</button>`;
}

export function catalogCards(state, ui) {
  const query = normalize(ui.catalogSearch);
  if (ui.catalogTab === 'products') {
    const products = state.products.filter((product) =>
      (!ui.catalogFilter || product.store === ui.catalogFilter)
      && normalize([product.name, product.brand, product.category].join(' ')).includes(query));
    if (!products.length) return empty('Sin productos', 'Prueba con otro nombre o supermercado.');
    return products.map((product) => {
      const { id, name, category, brand, store, price, pack, unit, nutrition } = product;
      return `<article class="card catalog-card"><div><span class="pill neutral">${html(store)}</span></div><h2>${html(name)}</h2>
        <p class="muted small">${html([brand, category].filter(Boolean).join(' · '))}</p>
        <div class="stats-strip"><span>${number(nutrition.kcal)} kcal / 100 ${unit}</span><span>${number(nutrition.protein, 1)} g prot.</span><span>${number(nutrition.carbs, 1)} g carb.</span><span>${number(nutrition.fat, 1)} g grasa</span></div>
        <div class="card-end">
          <div><strong>${euros(price)}</strong> <span class="muted small">/ ${number(pack, 2)} ${unit}</span><p class="muted small">${euros(price * 1000 / pack)} / ${unit === 'g' ? 'kg' : 'l'}</p></div>
          <div class="meal-controls">
            ${button('Editar ' + name, { action: 'product-edit', iconName: 'pencil', iconOnly: true, small: true, 'data-id': id })}
            ${button('Añadir ' + name + ' a la compra', { action: 'shop-add', iconName: 'basket', iconOnly: true, small: true, 'data-id': id })}
          </div>
        </div></article>`;
    }).join('');
  }
  const recipes = state.recipes.filter((recipe) => (!ui.recipeFilter || recipe.meal === ui.recipeFilter)
    && normalize(recipe.name).includes(query));
  if (!recipes.length) return empty('Sin recetas', 'Prueba con otro nombre o tipo de comida.');
  return recipes.map((recipe) => {
    const total = recipeTotals(state, recipe);
    return `<article class="card catalog-card">
      <div class="inline-between"><span class="pill ${recipe.meal}">${icon(mealIcon[recipe.meal])} ${MEALS[recipe.meal]}</span><span class="muted small">${icon('clock')} ${recipe.minutes} min</span></div>
      <h2>${html(recipe.name)}</h2>
      <div class="stats-strip"><span>${number(total.kcal)} kcal</span><span>${number(total.protein, 1)} g prot.</span><span>${number(total.carbs, 1)} g carb.</span><span>${number(total.fat, 1)} g grasa</span></div>
      <div class="card-end"><div><strong>${euros(total.cost)}</strong> <span class="muted small">/ ración</span></div><div class="meal-controls">
        ${button('Ver receta', { action: 'recipe-view', small: true, 'data-id': recipe.id })}
        ${button('Editar ' + recipe.name, { action: 'recipe-edit', iconName: 'pencil', iconOnly: true, small: true, 'data-id': recipe.id })}
      </div></div>
    </article>`;
  }).join('');
}

export function catalogView(state, ui) {
  const products = ui.catalogTab === 'products';
  const actions = button(products ? 'Nuevo producto' : 'Nueva receta', {
    action: products ? 'product-edit' : 'recipe-edit', iconName: 'plus', variant: 'primary',
  });
  return header('Productos y recetas', 'Tu catálogo de alimentos, precios y platos.', actions) + `
    <div class="segmented" aria-label="Tipo de catálogo">
      ${filterChip('Productos', products, 'catalog-tab', 'products')}
      ${filterChip('Recetas', !products, 'catalog-tab', 'recipes')}
    </div>
    <div class="controls">
      <label class="search-field">${icon('search')}<input id="catalog-search" type="search" value="${html(ui.catalogSearch)}" placeholder="${products ? 'Buscar por producto o marca' : 'Buscar una receta'}" aria-label="Buscar en el catálogo" maxlength="120"></label>
      <select id="catalog-filter" aria-label="${products ? 'Filtrar por supermercado' : 'Filtrar por tipo de comida'}">
        <option value="">${products ? 'Todos los supermercados' : 'Todas las comidas'}</option>
        ${(products ? STORES : PLAN_MEALS).map((key) => `<option value="${html(key)}"${(products ? ui.catalogFilter : ui.recipeFilter) === key ? ' selected' : ''}>${html(products ? key : MEALS[key])}</option>`).join('')}
      </select>
    </div>
    <div class="catalog-grid" id="catalog-cards">${catalogCards(state, ui)}</div>`;
}

export function shoppingView(state, ui) {
  const selectedWeek = weekStart(ui.day);
  const all = state.shopping.map((item) => {
    const product = state.products.find(({ id }) => id === item.productId);
    return { ...item, product, subtotal: item.quantity * linePrice(item, product) };
  });
  const visible = all.filter((item) => !ui.shopStore || item.store === ui.shopStore);
  const total = visible.reduce((sum, item) => sum + item.subtotal, 0);
  const checked = visible.filter((item) => item.checked);
  const actions = button('Generar desde el menú', { action: 'shop-generate', iconName: 'sparkles', variant: 'primary' })
    + button('Añadir producto', { action: 'shop-add', iconName: 'plus' });
  return header('Lista de la compra', 'Semana del ' + weekText(selectedWeek) + ' · Marca los productos al comprarlos.', actions) + `
    <div class="filters" aria-label="Filtrar compra por supermercado">
      ${filterChip('Todos · ' + all.length, !ui.shopStore, 'shop-filter', '')}
      ${STORES.map((store) => filterChip(store + ' · ' + all.filter((item) => item.store === store).length,
        ui.shopStore === store, 'shop-filter', store)).join('')}
    </div>
    <div class="stack make-space">${visible.length ? STORES.map((store) => {
      const items = visible.filter((item) => item.store === store);
      if (!items.length) return '';
      return `<section class="card shop-group">
        <header><span class="group-icon">${icon('store')}</span><div><h2>${html(store)}</h2><p class="muted small">${items.length} ${items.length === 1 ? 'artículo' : 'artículos'}</p></div>
          <strong class="number">${euros(items.reduce((sum, item) => sum + item.subtotal, 0))}</strong></header>
        ${items.map((item) => `<div class="shop-row ${item.checked ? 'checked' : ''}">
          <label class="check-wrap"><input type="checkbox" data-shop-check="${item.id}" aria-label="Comprado: ${html(item.product.name)}"${item.checked ? ' checked' : ''}></label>
          <div><strong>${html(item.product.name)}</strong>
            <p class="muted small">${packageText(item.quantity)} × ${number(item.product.pack, 2)} ${item.product.unit} · ${euros(linePrice(item, item.product))} / envase</p>
            ${item.week ? '' : '<span class="muted small">Añadido a mano</span>'}</div>
          <div class="meal-controls"><span class="small number">${euros(item.subtotal)}</span>
            ${button('Editar compra de ' + item.product.name, { action: 'shop-edit', iconName: 'pencil', iconOnly: true, small: true, 'data-id': item.id })}</div>
        </div>`).join('')}
      </section>`;
    }).join('') : empty('Lista vacía', ui.shopStore
      ? 'Aún no tienes artículos en ' + html(ui.shopStore) + '.' : 'Genera la compra con los ingredientes del menú o añade productos del catálogo.')}
    ${visible.length ? `<div class="card shop-footer"><div><span class="muted small">Estimación · ${checked.length} de ${visible.length} marcados</span><strong>${euros(total)}</strong></div>
      ${button('Finalizar compra', { action: 'checkout', iconName: 'check', variant: 'primary', disabled: !checked.length })}</div>` : ''}</div>`;
}

export function expensesView(state, ui) {
  const data = summarizeExpenses(state, ui.month);
  const buckets = data.groups.filter(({ count }) => count);
  const top = Math.max(1, ...buckets.map(({ total }) => total));
  const cards = [
    ['Total del mes', euros(data.total)], ['Media diaria', euros(data.daily)], ['Media semanal', euros(data.weekly)],
    ['Más frecuente', data.frequent.length > 1 ? 'Empate' : data.frequent[0] ?? '—'],
  ];
  const action = button('Añadir ticket', { action: 'receipt-add', iconName: 'plus', variant: 'primary' });
  return header('Gastos de alimentación', 'Consulta lo que has pagado por mes y supermercado.', action) + `
    <div class="controls">${input('Mes', 'expense-month', { type: 'month', value: ui.month, max: today().slice(0, 7), min: '1900-01', pattern: '[0-9]{4}-[0-9]{2}' })}</div>
    <div class="metric-grid">${cards.map(([label, value]) => `<div class="card metric-card"><span>${label}</span><strong class="number">${html(value)}</strong>${label === 'Más frecuente' && data.frequent.length > 1 ? `<p class="muted small">${html(data.frequent.join(', '))}</p>` : ''}</div>`).join('')}</div>
    <div class="equal-col">
      <section class="card chart-card"><h2>Gasto por supermercado</h2>
        <div class="chart-rows">${buckets.length ? buckets.map(({ store, total }) => `
          <div class="chart-row"><span>${html(store)}</span><span class="chart-track" aria-hidden="true"><i style="width:${barPercent(total, top)}%"></i></span><span class="number">${euros(total)}</span></div>`).join('')
          : '<p class="muted small">Todavía no hay tickets para este mes.</p>'}</div>
      </section>
      <section class="card chart-card"><h2>Evolución semanal</h2>
        <p class="muted small">Ocho semanas hasta el final del periodo seleccionado.</p>
        <canvas class="spark-line" id="expense-chart" aria-hidden="true" data-values="${html(JSON.stringify(data.weeks))}"></canvas>
        <details class="chart-data"><summary>${icon('down', 'detail-chevron')} Ver importes semanales</summary>
          ${data.weeks.map(({ day, total }) => `<div class="inline-between"><span>${weekText(day)}</span><span>${euros(total)}</span></div>`).join('')}</details>
      </section>
    </div>
    <section class="journal"><div class="section-head"><h2>Historial de tickets</h2></div>
      ${data.receipts.length ? `<div class="card details-list">${data.receipts.map((receipt) => `
        <details><summary class="ticket-summary"><span><strong>${html(receipt.store)}</strong><br><span class="muted small">${dateText(receipt.day, { dateStyle: 'medium' })}</span></span>
          <span><strong>${euros(receipt.amount)}</strong> ${icon('down', 'detail-chevron')}</span></summary>
          <div class="details-body">
            ${receipt.lines.length ? receipt.lines.map((line) => `<div class="ticket-line"><span>${html(line.name)} <span class="muted small">· ${packageText(line.quantity)} × ${euros(line.unitPrice)}</span></span><span>${euros(line.quantity * line.unitPrice)}</span></div>`).join('')
              : `<p class="muted small">${html(receipt.note || 'Ticket introducido manualmente.')}</p>`}
            ${!receipt.lines.length ? `<div class="make-space">${button('Editar ticket', { action: 'receipt-add', small: true, 'data-id': receipt.id })}</div>` : ''}
          </div></details>`).join('')}</div>` : empty('Sin tickets este mes', 'Finaliza una compra o añade un ticket manual.')}</section>`;
}

export const ACTIVITY_OPTIONS = [
  ['1.2', 'Sedentaria'], ['1.375', 'Ligera'], ['1.55', 'Moderada'], ['1.725', 'Intensa'], ['1.9', 'Muy intensa'],
];
export const GOAL_OPTIONS = [
  ['lose', 'Perder grasa'], ['maintain', 'Mantenimiento o recomposición'], ['gain', 'Ganar masa muscular'],
];

export function estimateText(profile) {
  const result = targets(profile);
  if (!result) return '<span>Completa los campos del objetivo para ver la estimación.</span>';
  return `<strong>${number(result.kcal)} kcal / día</strong><span>${number(result.protein, 1)} g proteínas · ${number(result.carbs, 1)} g carbohidratos · ${number(result.fat, 1)} g grasas</span>`;
}

export function profileView(state) {
  const p = state.profile;
  const manual = p.mode === 'manual';
  return header('Perfil nutricional', 'Configura tus objetivos y cómo prefieres usar la app.') + `
    <div class="two-col">
      <section class="card pad">
        <div class="section-head"><h2>Objetivos diarios</h2></div>
        <form class="form-stack" data-form="profile">
          ${select('Cálculo de calorías', 'mode', [['auto', 'Estimación para adultos'], ['manual', 'Objetivo manual']], p.mode)}
          <fieldset class="fieldset" id="auto-profile"${manual ? ' hidden disabled' : ''}>
            <legend>Datos para la estimación</legend>
            <div class="form-grid">
              ${input('Peso (kg)', 'weight', { type: 'number', value: p.weight, min: 25, max: 400, step: 0.1 })}
              ${input('Altura (cm)', 'height', { type: 'number', value: p.height, min: 100, max: 250, step: 0.1 })}
              ${input('Edad (años)', 'age', { type: 'number', value: p.age, min: 18, max: 120, step: 1 })}
              ${select('Referencia de la fórmula', 'sex', [['', 'Seleccionar…'], ['f', 'Femenina'], ['m', 'Masculina']], p.sex)}
              ${select('Nivel de actividad', 'activity', ACTIVITY_OPTIONS, p.activity)}
              ${select('Objetivo', 'goal', GOAL_OPTIONS, p.goal)}
            </div>
            <p class="muted small make-space">La estimación parte de Mifflin–St Jeor. Aplica un ajuste de −10 % para perder grasa o +5 % para ganar masa.</p>
          </fieldset>
          <fieldset class="fieldset" id="manual-profile"${manual ? '' : ' hidden disabled'}>
            ${input('Objetivo diario (kcal)', 'calories', { type: 'number', value: p.calories, min: 500, max: 12000, step: 1, required: true })}
          </fieldset>
          <fieldset class="fieldset"><legend>Reparto de macronutrientes</legend><div class="form-grid three">
            ${input('Proteínas (%)', 'protein', { type: 'number', value: p.protein, min: 0, max: 100, step: 1, required: true })}
            ${input('Carbohidratos (%)', 'carbs', { type: 'number', value: p.carbs, min: 0, max: 100, step: 1, required: true })}
            ${input('Grasas (%)', 'fat', { type: 'number', value: p.fat, min: 0, max: 100, step: 1, required: true })}
          </div><p class="muted small make-space">Los tres porcentajes deben sumar 100 %.</p></fieldset>
          <div class="estimate" id="profile-estimate" aria-live="polite">${estimateText(p)}</div>
          ${formError}${formActions('Guardar objetivos', { showCancel: false })}
        </form>
      </section>
      <aside class="stack">
        <section class="card pad"><div class="section-head"><h2>Apariencia</h2></div>
          ${select('Tema', 'theme', [['system', 'Según el dispositivo'], ['light', 'Claro'], ['dark', 'Oscuro']], state.theme, { id: 'theme-select' })}</section>
        <section class="card pad"><div class="section-head"><h2>Copia de seguridad</h2></div>
          <p class="muted small">Exporta tus datos en JSON para recuperarlos más tarde o trasladarlos a otro dispositivo.</p>
          <div class="controls">
            ${button('Exportar JSON', { action: 'backup-export', iconName: 'download' })}
            ${button('Importar JSON', { action: 'backup-import', iconName: 'upload' })}
          </div><input type="file" id="backup-picker" accept=".json,application/json" aria-label="Archivo JSON de copia de seguridad" hidden>
        </section>
        <section class="card pad"><div class="section-head"><h2>Instalación</h2></div>
          <p class="muted small">Añade la app a tu pantalla de inicio. Una vez abierta allí con conexión, podrás usarla sin cobertura.</p>
          <div class="make-space">${button('Instalar en el móvil', { action: 'install', iconName: 'phone' })}</div>
        </section>
      </aside>
    </div>`;
}

