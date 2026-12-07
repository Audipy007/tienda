const get = id => document.getElementById(id);
const normalize = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const retiredProductIds = new Set([
  "mayorista|AUD-0354C5EF",
  "mayorista|AUD-C1CE668D",
  "mayorista|AUD-13478CCF",
  "mayorista|AUD-F9AD5B1A",
  "mayorista|AUD-8C1BB785",
  "mayorista|AUD-398534FD",
  "mayorista|AUD-F61E2997",
  "Mondial|7898578154330",
  "Megastar|CG522"
]);
const indexed = products.filter(product => !retiredProductIds.has(product.id)).map(product => ({
  ...product,
  categories: [product.category, ...(product.otherCategories || [])],
  searchable: normalize([product.title, product.code, product.brand, product.category,
    ...(product.otherCategories || [])].join(' '))
}));
const byId = new Map(indexed.map(product => [product.id, product]));
const brandOrder = [...new Set(indexed.map(product => product.brand))].sort((a, b) =>
  a === 'Megastar' ? -1 : b === 'Megastar' ? 1 : a.localeCompare(b, 'es')
);
const order = new Map();

function node(tag, value, className) {
  const element = document.createElement(tag);
  if (value) element.textContent = value;
  if (className) element.className = className;
  if (tag === 'button') element.type = 'button';
  return element;
}

for (const brand of brandOrder) get('brand').add(new Option(brand, brand));

function updateCategories() {
  const select = get('category');
  const current = select.value;
  const brand = get('brand').value;
  const categories = [...new Set(indexed.filter(p => !brand || p.brand === brand).flatMap(p => p.categories))];
  select.replaceChildren(new Option('Todas las categorías', ''));
  for (const value of categories.sort((a, b) => a.localeCompare(b, 'es'))) select.add(new Option(value, value));
  if (categories.includes(current)) select.value = current;
}

const formatPYG = price => 'Gs. ' + String(price).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// Cotizaciones manuales de Forever: guaraníes por unidad de moneda.
const foreverFX = { USD: 6250, ARS: 3.4 };
const isForever = p => p.brand === 'Forever' && Number.isFinite(p.pricePYG);
const formatUSD = p => 'US$ ' + (p / foreverFX.USD).toLocaleString('es-PY', {minimumFractionDigits:2, maximumFractionDigits:2});
const formatARS = p => 'AR$ ' + Math.round(p / foreverFX.ARS).toLocaleString('es-AR');
function card(product) {
  const article = node('article', '', 'product');
  if (product.photo) {
    const image = node('img');
    image.src = product.photo;
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    if (Number.isInteger(product.photoTile)) {
      const frame = node('div', '', 'product-photo-tile');
      image.style.left = (-100 * (product.photoTile % 8)) + '%';
      image.style.top = (-100 * Math.floor(product.photoTile / 8)) + '%';
      frame.append(image);
      article.append(frame);
    } else {
      article.append(image);
    }
  }
  const button = node('button', 'Agregar al carrito');
  button.setAttribute('aria-label', 'Agregar al carrito: ' + product.title + ' ' + product.code);
  let timer;
  button.onclick = () => {
    change(product.id, 1);
    button.textContent = 'Agregado ✓';
    button.dataset.added = '';
    clearTimeout(timer);
    timer = setTimeout(() => {
      button.textContent = 'Agregar al carrito';
      delete button.dataset.added;
    }, 900);
  };
  article.append(node('span', product.brand, 'product-brand'), node('h3', product.title), node('p', product.code, 'meta'));
  if (Number.isFinite(product.pricePYG)) {
    const price = node('strong', formatPYG(product.pricePYG), 'forever-price');
    price.style.cssText = 'color:#166534;font-size:1.15rem;display:block;margin:.4rem 0';
    article.append(price);
    if (isForever(product)) {
      const converted = node('div', '', 'forever-converted');
      converted.style.cssText = 'font-size:.95rem;color:#334155;line-height:1.5;margin:0 0 .55rem';
      converted.append(node('div', '🇦🇷 ' + formatARS(product.pricePYG)), node('div', '🇺🇸 ' + formatUSD(product.pricePYG)));
      article.append(converted);
    }
  }
  article.append(button);
  return article;
}

function render() {
  const query = normalize(get('search').value.trim()).split(/\s+/).filter(Boolean);
  const brand = get('brand').value;
  const category = get('category').value;
  const filtered = indexed.filter(p => (!brand || p.brand === brand)
    && (!category || p.categories.includes(category))
    && query.every(word => p.searchable.includes(word)));
  const sort = get('sort').value;
  if (sort) filtered.sort((a,b) => sort === 'az'
    ? a.title.localeCompare(b.title, 'es')
    : b.title.localeCompare(a.title, 'es'));
  const grid = node('div', '', 'grid');
  for (const product of filtered) grid.append(card(product));
  get('catalog').replaceChildren(grid);
  get('results').textContent = filtered.length
    ? filtered.length.toLocaleString('es-PY') + (filtered.length === 1 ? ' producto' : ' productos')
    : 'No encontramos productos con esos filtros.';
  for (const button of get('quick').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.category === category));
  }
}

function message() {
  return ['Hola AUDI, quisiera cotizar estos productos:', '',
    ...Array.from(order, ([id, quantity]) => {
      const {brand, code, title, pricePYG} = byId.get(id);
      return quantity + ' × ' + brand + ' · ' + code + ' · ' + title + (Number.isFinite(pricePYG) ? ' · ' + formatPYG(pricePYG) + ' c/u' : '');
    }), '', '¿Me confirmás precios y disponibilidad? Gracias.'].join('\n');
}

function change(id, amount, focusAction) {
  const quantity = Math.max(0, Math.min(999, (order.get(id) || 0) + amount));
  if (quantity) order.set(id, quantity);
  else order.delete(id);
  updateCart(id, focusAction);
}

function updateCart(focusId, focusAction) {
  const units = Array.from(order.values()).reduce((total, quantity) => total + quantity, 0);
  get('count').textContent = units;
  get('items').replaceChildren();
  get('feedback').textContent = '';
  let nextFocus;
  for (const [id, quantity] of order) {
    const {title, code, brand, pricePYG} = byId.get(id);
    const row = node('div', '', 'row item');
    const name = node('div');
    name.append(node('strong', title), node('div', brand + ' · ' + code, 'meta'));
    if (Number.isFinite(pricePYG)) name.append(node('div', formatPYG(pricePYG) + ' c/u · Subtotal: ' + formatPYG(pricePYG * quantity), 'meta'));
    if (isForever(byId.get(id))) name.append(node('div', formatARS(pricePYG) + ' · ' + formatUSD(pricePYG) + ' c/u', 'meta'));
    const controls = node('div', '', 'qty');
    const minus = node('button', '−');
    const plus = node('button', '+');
    minus.setAttribute('aria-label', 'Quitar una unidad de ' + title);
    plus.setAttribute('aria-label', 'Añadir una unidad de ' + title);
    minus.onclick = () => change(id, -1, 'minus');
    plus.onclick = () => change(id, 1, 'plus');
    if (id === focusId) nextFocus = focusAction === 'minus' ? minus : plus;
    controls.append(minus, node('span', String(quantity)), plus);
    row.append(name, controls);
    get('items').append(row);
  }
  if (!units) get('items').append(node('p', 'Tu carrito está vacío.'));
  get('total').textContent = units ? units + (units === 1 ? ' unidad' : ' unidades') : '';
  const url = 'https://wa.me/595975300600?text=' + encodeURIComponent(message());
  const send = get('send');
  send.hidden = !units || url.length > 7500;
  send.href = url;
  get('copy').hidden = !units;
  if (units && send.hidden) get('feedback').textContent = 'El pedido es largo. Copialo para pegarlo en WhatsApp.';
  if (focusAction) (nextFocus || get('items').querySelector('button') || get('close')).focus();
}

get('search').oninput = render;
get('category').onchange = render;
get('sort').onchange = render;
get('brand').onchange = () => { updateCategories(); render(); };
get('clear').onclick = () => {
  get('search').value = '';
  get('brand').value = '';
  get('category').value = '';
  get('sort').value = '';
  updateCategories();
  render();
};
for (const button of get('quick').querySelectorAll('button')) {
  button.onclick = () => {
    get('brand').value = '';
    updateCategories();
    get('category').value = button.dataset.category;
    render();
  };
}
get('open').onclick = () => get('cart').showModal();
get('close').onclick = () => get('cart').close();
get('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(message());
    get('feedback').textContent = 'Pedido copiado.';
  } catch {
    get('feedback').textContent = 'El navegador no permitió copiar el pedido.';
  }
};
updateCategories();
render();
updateCart();
