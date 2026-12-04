const get = id => document.getElementById(id);
const normalize = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const indexed = products.map(product => ({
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
const pageSize = 24;
let currentPage = 1;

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
  article.append(node('span', product.brand, 'product-brand'), node('h3', product.title), node('p', product.code, 'meta'), button);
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
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  currentPage = Math.min(currentPage, pages);
  const start = (currentPage - 1) * pageSize;
  const visible = filtered.slice(start, start + pageSize);
  const grid = node('div', '', 'grid');
  grid.append(...visible.map(card));
  get('catalog').replaceChildren(grid);
  get('results').textContent = filtered.length
    ? 'Mostrando ' + (start + 1) + '–' + (start + visible.length) + ' de ' + filtered.length.toLocaleString('es-PY') + ' productos'
    : 'No encontramos productos con esos filtros.';
  get('pagination').hidden = pages === 1;
  get('prev').disabled = currentPage === 1;
  get('next').disabled = currentPage === pages;
  get('page').textContent = currentPage + ' de ' + pages;
  for (const button of get('quick').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.category === category));
  }
}

function message() {
  return ['Hola AUDI, quisiera cotizar estos productos:', '',
    ...Array.from(order, ([id, quantity]) => {
      const {brand, code, title} = byId.get(id);
      return quantity + ' × ' + brand + ' · ' + code + ' · ' + title;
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
    const {title, code, brand} = byId.get(id);
    const row = node('div', '', 'row item');
    const name = node('div');
    name.append(node('strong', title), node('div', brand + ' · ' + code, 'meta'));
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

function startResults() { currentPage = 1; render(); }
get('search').oninput = startResults;
get('category').onchange = startResults;
get('sort').onchange = startResults;
get('brand').onchange = () => { updateCategories(); startResults(); };
get('clear').onclick = () => {
  get('search').value = '';
  get('brand').value = '';
  get('category').value = '';
  get('sort').value = '';
  updateCategories();
  startResults();
};
for (const button of get('quick').querySelectorAll('button')) {
  button.onclick = () => {
    get('brand').value = '';
    updateCategories();
    get('category').value = button.dataset.category;
    startResults();
  };
}
for (const [id, step] of [['prev', -1], ['next', 1]]) {
  get(id).onclick = () => {
    currentPage += step;
    render();
    get('shop').scrollIntoView({block: 'start'});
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
