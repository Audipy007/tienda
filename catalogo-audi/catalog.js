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
  categories: [...new Set([product.category, ...(product.otherCategories || []),
    ...([product.category, ...(product.otherCategories || [])].includes('Electrodomesticos') ? ['Electrodomésticos'] : []),
    ...([product.category, ...(product.otherCategories || [])].includes('Smartwacht') ? ['Smartwatch'] : [])
  ])],
  searchable: normalize([product.title, product.code, product.brand, product.category,
    ...(product.otherCategories || [])].join(' '))
}));
const byId = new Map(indexed.map(product => [product.id, product]));
const brandOrder = [...new Set(indexed.map(product => product.brand))].sort((a, b) =>
  a === 'Megastar' ? -1 : b === 'Megastar' ? 1 : a.localeCompare(b, 'es')
);
const order = new Map();
const PAGE_SIZE = 24;
let page = 1;
let browseAll = false;
let showMoreCategories = false;
const preferredCategories = ['Celulares','Notebooks','Tablets','Parlantes','Auriculares','Televisores','Electrodomésticos','Aire acondicionado','Informática','Accesorios','Smartwatch','Cámaras de seguridad','Drones','Gamer','Barbería','Forever','Igloo','Oficina y punto de venta'];
const categoryIcons = {'Celulares':'📱','Notebooks':'💻','Tablets':'📲','Parlantes':'🔊','Auriculares':'🎧','Televisores':'📺','Electrodomésticos':'🏠','Aire acondicionado':'❄️','Informática':'🖥️','Accesorios':'🔌','Smartwatch':'⌚','Cámaras de seguridad':'📹','Drones':'🚁','Gamer':'🎮','Barbería':'✂️','Forever':'🌿','Igloo':'🧊','Oficina y punto de venta':'🖨️'};
const categoryCounts = new Map();
for (const product of indexed) for (const category of product.categories) categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1);
const categoryAliases = new Set(['Electrodomesticos','Smartwacht']);
const allCategories = [...categoryCounts.keys()].filter(c => !categoryAliases.has(c)).sort((a,b) => a.localeCompare(b,'es'));
const featuredCategories = preferredCategories.filter(c => categoryCounts.has(c));
const remainingCategories = allCategories.filter(c => !featuredCategories.includes(c));
const navigation = get('quick');
const hero = document.querySelector('main .hero');
const shipping = document.querySelector('main section[aria-label="Envíos y medios de pago"]');
const shop = get('shop');
if (hero && navigation.parentElement === hero.parentElement) hero.before(navigation);
const categoryStyle = document.createElement('style');
categoryStyle.textContent = `
#quick.audi-category-menu{display:block;overflow:visible;margin:1rem 0;padding:0}
.audi-category-heading{margin:0 0 .25rem;font-size:clamp(1.3rem,3vw,1.8rem);color:#143c32}
.audi-category-intro{margin:0 0 .8rem;color:#506075;font-size:.95rem}
.audi-category-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr));gap:.6rem}
#quick .audi-category-tile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.25rem;white-space:normal;text-align:center;min-height:93px;background:#fff;border:1px solid #c8ded6;color:#163c32;border-radius:.85rem;padding:.65rem .35rem;box-shadow:0 2px 6px #173c3210}
#quick .audi-category-tile:hover{background:#e6f6ee;border-color:#176758}
.audi-category-icon{font-size:1.5rem;line-height:1.2}.audi-category-count{font-size:.72rem;font-weight:500;color:#506075}
.audi-category-actions,.audi-category-bar,.audi-pagination{display:flex;gap:.55rem;flex-wrap:wrap;align-items:center;margin-top:.8rem}
#quick .audi-category-actions button,#quick .audi-category-bar button,.audi-pagination button{white-space:normal;background:#176758;color:white;border:1px solid #176758}
.audi-category-bar strong{flex:1;min-width:110px;color:#143c32;font-size:1.05rem}
.audi-pagination{justify-content:center;margin:1rem 0 4.5rem}.audi-pagination button:disabled{opacity:.45;cursor:default}
@media(max-width:560px){.audi-category-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:.45rem}#quick .audi-category-tile{min-height:84px;font-size:.85rem}.audi-category-bar{margin-top:0}}
`;
document.head.append(categoryStyle);
navigation.classList.add('audi-category-menu');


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
  const categories = [...new Set(indexed.filter(p => !brand || p.brand === brand).flatMap(p => p.categories))].filter(c => !categoryAliases.has(c));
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

function resetFilters() {
  get('search').value = '';
  get('brand').value = '';
  get('category').value = '';
  get('sort').value = '';
  browseAll = false;
  showMoreCategories = false;
  page = 1;
  updateCategories();
}
function selectCategory(category, all = false) {
  resetFilters();
  get('category').value = category;
  browseAll = all;
  render();
  if (shop && !shop.hidden) navigation.scrollIntoView({block:'start'});
}
function categoryButton(category) {
  const button = node('button', '', 'audi-category-tile');
  button.dataset.category = category;
  button.append(node('span', categoryIcons[category] || '📦', 'audi-category-icon'),
    node('span', category), node('span', categoryCounts.get(category).toLocaleString('es-PY') + ' productos', 'audi-category-count'));
  button.onclick = () => selectCategory(category);
  return button;
}
function renderNavigation(home, category, query, brand) {
  navigation.replaceChildren();
  if (home) {
    navigation.append(node('h2','Comprá por categoría','audi-category-heading'),
      node('p','Elegí un rubro para ver solo los productos que te interesan.','audi-category-intro'));
    const grid = node('div','','audi-category-grid');
    for (const name of [...featuredCategories, ...(showMoreCategories ? remainingCategories : [])]) grid.append(categoryButton(name));
    navigation.append(grid);
    const actions = node('div','','audi-category-actions');
    if (remainingCategories.length) {
      const more = node('button', showMoreCategories ? 'Mostrar menos categorías' : 'Más categorías (' + remainingCategories.length + ')');
      more.setAttribute('aria-expanded',String(showMoreCategories));
      more.onclick = () => {showMoreCategories = !showMoreCategories; renderNavigation(true,'',[],''); navigation.querySelector('.audi-category-actions button')?.focus();};
      actions.append(more);
    }
    const all = node('button','Ver todos los productos');
    all.dataset.category = '';
    all.onclick = () => selectCategory('', true);
    actions.append(all);
    navigation.append(actions);
  } else {
    const bar = node('div','','audi-category-bar');
    const back = node('button','← Categorías');
    back.onclick = () => { resetFilters(); render(); navigation.scrollIntoView({block:'start'}); navigation.querySelector('button')?.focus(); };
    bar.append(back,node('strong',category || (query.length ? 'Resultados de búsqueda' : brand || 'Todos los productos')));
    navigation.append(bar);
  }
}
function render() {
  const query = normalize(get('search').value.trim()).split(/\s+/).filter(Boolean);
  const brand = get('brand').value;
  const category = get('category').value;
  const home = !browseAll && !query.length && !brand && !category;
  renderNavigation(home, category, query, brand);
  if (shop) shop.hidden = home;
  if (hero) hero.hidden = !home;
  if (shipping) shipping.hidden = !home;
  if (home) { get('catalog').replaceChildren(); get('results').textContent = ''; return; }
  const filtered = indexed.filter(p => (!brand || p.brand === brand)
    && (!category || p.categories.includes(category))
    && query.every(word => p.searchable.includes(word)));
  const sort = get('sort').value;
  if (sort) filtered.sort((a,b) => sort === 'az'
    ? a.title.localeCompare(b.title, 'es')
    : b.title.localeCompare(a.title, 'es'));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  page = Math.min(pages, Math.max(1,page));
  const first = (page-1)*PAGE_SIZE;
  const grid = node('div', '', 'grid');
  for (const product of filtered.slice(first, first+PAGE_SIZE)) grid.append(card(product));
  const catalog = get('catalog');
  catalog.replaceChildren(grid);
  get('results').textContent = filtered.length
    ? (first+1) + '–' + Math.min(first+PAGE_SIZE,filtered.length) + ' de ' + filtered.length.toLocaleString('es-PY') + ' productos'
    : 'No encontramos productos con esos filtros.';
  if (pages > 1) {
    const controls = node('nav','','audi-pagination');
    controls.setAttribute('aria-label','Páginas de productos');
    const previous = node('button','← Anterior');
    const next = node('button','Siguiente →');
    previous.disabled = page === 1; next.disabled = page === pages;
    const go = direction => {page += direction; render(); get('results').scrollIntoView({block:'start'});};
    previous.onclick = () => go(-1); next.onclick = () => go(1);
    controls.append(previous,node('span','Página '+page+' de '+pages),next);
    catalog.append(controls);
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

const resetPageAndRender = () => { page = 1; render(); };
get('search').oninput = resetPageAndRender;
get('category').onchange = () => { browseAll = true; resetPageAndRender(); };
get('sort').onchange = resetPageAndRender;
get('brand').onchange = () => { updateCategories(); resetPageAndRender(); };
get('clear').onclick = () => { resetFilters(); render(); navigation.scrollIntoView({block:'start'}); };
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
