import { createOptimizedPicture, loadCSS } from '../../scripts/aem.js';
import { moveInstrumentation } from '../../scripts/scripts.js';
import {
  fetchCampaignProducts, fetchFolderProducts, formatPrice, parsePrice,
} from '../../scripts/products.js';
import { isCampaignSetting, resolveCampaign } from '../../scripts/campaign.js';
import { COUPON } from '../../scripts/bag.js';

/*
 * Product List: authored product cards with client-side filters, sorting and pagination.
 * Content contract (Universal Editor models "product-list" and "product"):
 *   leading single-cell rows = block fields: title, products per page, products folder,
 *   campaign ("campanha:<variação>" = campaign prices on every product that has the variation,
 *   "somente:<variação>" = list only the products of the campaign)
 *   with a products folder (/content/dam/...), products are the Content Fragments
 *   (model "Produto") in that folder, read through the persisted query below;
 *   every other row = one product, 4 cells:
 *   image | name + price | link | category + sizes + color
 */

const isDesktop = window.matchMedia('(min-width: 900px)');

const COLORS = {
  terracota: { label: 'Terracota', value: '#b4532f' },
  oliva: { label: 'Oliva', value: '#59604a' },
  preto: { label: 'Preto', value: '#1f1d1a' },
  areia: { label: 'Areia', value: '#ebe3d8' },
  branco: { label: 'Branco', value: '#fff' },
};

const SIZE_ORDER = ['PP', 'P', 'M', 'G', 'GG', 'XG', 'UN'];

const CAMPAIGN_FIELD = /^(campanha|somente):([a-z0-9-]+)$/;
const CAMPAIGN_LABELS = { blackfriday: 'Black Friday' };
const campaignLabel = (name) => CAMPAIGN_LABELS[name]
  || name.charAt(0).toUpperCase() + name.slice(1);

const SORTS = [
  { value: 'relevance', label: 'Mais relevantes' },
  { value: 'price-asc', label: 'Menor preço' },
  { value: 'price-desc', label: 'Maior preço' },
  { value: 'name', label: 'Nome (A–Z)' },
];

const formatPriceShort = (value) => `R$ ${Math.round(value)}`;

const slug = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/(^-|-$)/g, '');

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([key, value]) => {
    if (value === undefined || value === null || value === false) return;
    if (key === 'class') node.className = value;
    else node.setAttribute(key, value === true ? '' : value);
  });
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
}

const PRICE_PATTERN = /^\D{0,4}\d[\d.,]*$/;
const isSizeList = (text) => text.split(/[,;/]/).map((s) => s.trim().toUpperCase())
  .filter(Boolean)
  .every((s) => SIZE_ORDER.includes(s) || /^\d{2}$/.test(s));

/**
 * Texts of a cell, one per grouped field: each paragraph, or else each text node / element
 * (grouped fields may be delivered without paragraph wrappers).
 */
function cellValues(cell) {
  if (!cell) return [];
  const paragraphs = [...cell.querySelectorAll('p')];
  const values = paragraphs.length
    ? paragraphs.map((p) => p.textContent)
    : [...cell.childNodes]
      .filter((n) => n.nodeType === Node.TEXT_NODE || n.nodeType === Node.ELEMENT_NODE)
      .map((n) => n.textContent);
  return values.map((v) => v.trim()).filter(Boolean);
}

function readProducts(rows) {
  return rows.map((row, index) => {
    const [mediaCell, infoCell, linkCell, filtersCell] = row.children;
    const img = mediaCell?.querySelector('picture img');

    // info group: name + price (price recognised by its format)
    const info = cellValues(infoCell);
    const priceText = info.find((v) => PRICE_PATTERN.test(v));
    const name = info.find((v) => v !== priceText) || '';

    const link = linkCell?.querySelector('a[href]')?.getAttribute('href') || cellValues(linkCell)[0] || '';

    // filters group: category, sizes, color (empty fields are omitted, so match by value)
    const product = {
      row, index, img, name, link, price: parsePrice(priceText), category: '', sizes: [], color: '',
    };
    cellValues(filtersCell).forEach((value) => {
      const lower = value.toLowerCase();
      if (COLORS[lower]) product.color = lower;
      else if (isSizeList(value)) {
        product.sizes = value.split(/[,;/]/).map((s) => s.trim().toUpperCase()).filter(Boolean);
      } else if (!product.category) product.category = value;
    });
    return product;
  }).filter((p) => p.name);
}

export function buildCard(product) {
  const li = el('li', { class: 'product-card' });
  if (product.row) moveInstrumentation(product.row, li);
  if (product.cfPath) li.dataset.fragment = product.cfPath;

  const media = el('div', { class: 'product-card-image' });
  if (product.img) {
    const pic = createOptimizedPicture(product.img.src, product.img.alt || product.name, false, [{ width: '750' }]);
    moveInstrumentation(product.img, pic.querySelector('img'));
    media.append(pic);
  } else if (product.imgSrc) {
    const img = el('img', {
      src: product.imgSrc, alt: product.name, loading: 'lazy', width: 750, height: 943,
    });
    // rendition missing: fall back to the original asset
    if (product.imgFallback && product.imgFallback !== product.imgSrc) {
      img.addEventListener('error', () => { img.src = product.imgFallback; }, { once: true });
    }
    media.append(el('picture', {}, img));
  } else {
    media.append(el('span', { class: 'product-card-placeholder' }, 'Foto do produto'));
  }
  if (product.campaign) {
    media.append(el('span', { class: 'product-card-badge' }, campaignLabel(product.campaign)));
  }

  const name = el('p', { class: 'product-card-name' });
  if (product.link) {
    name.append(el('a', { href: product.link }, product.name));
    li.classList.add('product-card-linked');
  } else {
    name.textContent = product.name;
  }
  const body = el('div', { class: 'product-card-body' }, name);
  if (!Number.isNaN(product.price)) {
    const price = el('p', { class: 'product-card-price' });
    if (product.oldPrice > product.price) {
      // the campaign price only exists with the coupon, so the regular price stays on show
      price.append(
        formatPrice(product.oldPrice),
        el('span', { class: 'product-card-coupon' }, `${formatPrice(product.price)} com o cupom ${COUPON}`),
      );
    } else {
      price.textContent = formatPrice(product.price);
    }
    body.append(price);
  }
  li.append(media, body);
  return li;
}

function filterGroup(title, id, content) {
  return el(
    'fieldset',
    { class: `product-list-filter product-list-filter-${id}` },
    el('legend', {}, title),
    content,
  );
}

/**
 * Compatibility: pages saved with the former "Vitrine" style (class showcase) are rendered
 * as product cards by the cards block, which now reads Content Fragments itself.
 * @param {Element} block The product-list block element
 */
async function renderAsProductCards(block) {
  block.closest('.section')?.classList.replace('product-list-container', 'cards-container');
  block.parentElement?.classList.replace('product-list-wrapper', 'cards-wrapper');
  block.classList.remove('product-list', 'showcase');
  block.classList.add('cards', 'products');
  await loadCSS(`${window.hlx.codeBasePath}/blocks/cards/cards.css`);
  const { default: decorateCards } = await import('../cards/cards.js');
  await decorateCards(block);
}

export default async function decorate(block) {
  if (block.classList.contains('showcase')) {
    await renderAsProductCards(block);
    return;
  }
  const rows = [...block.children];
  const configRows = [];
  while (rows.length && rows[0].children.length <= 1) configRows.push(rows.shift());

  // block fields, recognised by value (empty fields may be omitted)
  let title = '';
  let pageSize = 9;
  let folder = '';
  let campaignSetting = '';
  configRows.forEach((row) => {
    const value = row.querySelector('a[href]')?.getAttribute('href') || row.textContent.trim();
    const campaignMatch = value.match(CAMPAIGN_FIELD);
    if (campaignMatch || isCampaignSetting(value)) campaignSetting = value;
    else if (value.startsWith('/content/dam/')) folder = value.replace(/\.html$/, '');
    else if (/^\d+$/.test(value)) pageSize = parseInt(value, 10) || 9;
    else if (value && !title) title = value;
  });

  const campaign = await resolveCampaign(campaignSetting);
  let products = readProducts(rows);
  let loadError = false;
  if (folder) {
    try {
      const fetched = campaign
        ? await fetchCampaignProducts(folder, campaign.name, { only: campaign.only })
        : await fetchFolderProducts(folder);
      products = [...fetched, ...products];
    } catch (e) {
      loadError = true;
      // eslint-disable-next-line no-console
      console.error('product-list: não foi possível carregar os produtos', e);
    }
  }
  products.forEach((p, i) => { p.index = i; });
  products.forEach((p) => { p.card = buildCard(p); });

  const uid = Math.random().toString(36).slice(2, 7);
  const prices = products.map((p) => p.price).filter((p) => !Number.isNaN(p));
  const priceFloor = prices.length ? Math.floor(Math.min(...prices) / 10) * 10 : 0;
  const priceCeil = prices.length ? Math.ceil(Math.max(...prices) / 10) * 10 : 0;

  const state = {
    categories: new Set(),
    sizes: new Set(),
    colors: new Set(),
    min: priceFloor,
    max: priceCeil,
    sort: 'relevance',
    page: 1,
  };

  /* ---------- header: title, count, sort ---------- */
  const count = el('p', { class: 'product-list-count', 'aria-live': 'polite' });
  const sortSelect = el('select', { id: `product-list-sort-${uid}` });
  SORTS.forEach((s) => sortSelect.append(el('option', { value: s.value }, s.label)));
  const sort = el(
    'div',
    { class: 'product-list-sort' },
    el('label', { for: sortSelect.id }, 'Ordenar por:'),
    sortSelect,
  );
  const headerTitle = el('div', { class: 'product-list-title' });
  if (title) headerTitle.append(el('h1', {}, title));
  headerTitle.append(count);
  const header = el(
    'div',
    { class: 'product-list-header' },
    el('div', { class: 'product-list-header-inner' }, headerTitle, sort),
  );

  /* ---------- filters ---------- */
  const categoryCounts = new Map();
  products.forEach((p) => {
    if (p.category) categoryCounts.set(p.category, (categoryCounts.get(p.category) || 0) + 1);
  });
  const categoryList = el('ul', { class: 'product-list-options' });
  const checkbox = (value, label, total) => {
    const id = `product-list-cat-${uid}-${slug(value) || 'todos'}`;
    return el(
      'li',
      {},
      el('input', {
        type: 'checkbox', id, value, name: `categoria-${uid}`,
      }),
      el('label', { for: id }, el('span', {}, label), el('span', { class: 'product-list-option-count' }, String(total))),
    );
  };
  categoryList.append(checkbox('', 'Todos', products.length));
  categoryCounts.forEach((total, category) => {
    categoryList.append(checkbox(category, category, total));
  });

  const allSizes = [...new Set(products.flatMap((p) => p.sizes))].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a);
    const ib = SIZE_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
  });
  const sizeList = el('div', { class: 'product-list-sizes' });
  allSizes.forEach((size) => sizeList.append(el('button', {
    type: 'button', class: 'product-list-size', 'aria-pressed': 'false', 'data-value': size,
  }, size)));

  const allColors = [...new Set(products.map((p) => p.color).filter(Boolean))];
  const colorList = el('div', { class: 'product-list-colors' });
  allColors.forEach((color) => {
    const info = COLORS[color] || { label: color, value: color };
    const swatch = el('button', {
      type: 'button',
      class: 'product-list-color',
      'aria-pressed': 'false',
      'aria-label': info.label,
      title: info.label,
      'data-value': color,
    });
    swatch.style.setProperty('--swatch-color', info.value);
    colorList.append(swatch);
  });

  const rangeMin = el('input', {
    type: 'range', class: 'product-list-range-input', min: priceFloor, max: priceCeil, step: 10, value: priceFloor, 'aria-label': 'Preço mínimo',
  });
  const rangeMax = el('input', {
    type: 'range', class: 'product-list-range-input', min: priceFloor, max: priceCeil, step: 10, value: priceCeil, 'aria-label': 'Preço máximo',
  });
  const rangeTrack = el('div', { class: 'product-list-range-track' });
  const rangeLabels = el(
    'div',
    { class: 'product-list-range-labels' },
    el('span', {}, formatPriceShort(priceFloor)),
    el('span', {}, formatPriceShort(priceCeil)),
  );
  const priceRange = el(
    'div',
    { class: 'product-list-range' },
    el('div', { class: 'product-list-range-inputs' }, rangeTrack, rangeMin, rangeMax),
    rangeLabels,
  );

  const filters = el('div', { class: 'product-list-filters-inner' });
  if (categoryCounts.size) filters.append(filterGroup('Categoria', 'category', categoryList));
  if (allSizes.length) filters.append(filterGroup('Tamanho', 'size', sizeList));
  if (allColors.length) filters.append(filterGroup('Cor', 'color', colorList));
  if (prices.length > 1 && priceFloor < priceCeil) filters.append(filterGroup('Preço', 'price', priceRange));

  const panelId = `product-list-filters-${uid}`;
  const aside = el('aside', { class: 'product-list-filters', id: panelId, 'aria-label': 'Filtros' }, filters);

  /* ---------- mobile toolbar ---------- */
  const toggle = el('button', {
    type: 'button', class: 'product-list-toggle', 'aria-expanded': 'false', 'aria-controls': panelId,
  }, 'Filtrar e ordenar');
  const chips = el('ul', { class: 'product-list-chips', 'aria-label': 'Filtros ativos' });
  const toolbar = el('div', { class: 'product-list-toolbar' }, toggle, chips);

  /* ---------- results ---------- */
  const grid = el('ul', { class: 'product-list-grid' });
  const emptyText = loadError
    ? 'Não foi possível carregar os produtos. Tente novamente mais tarde.'
    : 'Nenhum produto encontrado com os filtros selecionados.';
  const empty = el('p', { class: 'product-list-empty', hidden: true }, emptyText);
  const pagination = el('nav', { class: 'product-list-pagination', 'aria-label': 'Paginação' });
  const results = el('div', { class: 'product-list-results' }, grid, empty, pagination);
  const body = el('div', { class: 'product-list-body' }, aside, results);

  /* ---------- logic ---------- */
  const matches = (p) => {
    if (state.categories.size && !state.categories.has(p.category)) return false;
    if (state.sizes.size && !p.sizes.some((s) => state.sizes.has(s))) return false;
    if (state.colors.size && !state.colors.has(p.color)) return false;
    if (!Number.isNaN(p.price) && (p.price < state.min || p.price > state.max)) return false;
    return true;
  };

  const sorters = {
    relevance: (a, b) => a.index - b.index,
    'price-asc': (a, b) => (a.price || 0) - (b.price || 0),
    'price-desc': (a, b) => (b.price || 0) - (a.price || 0),
    name: (a, b) => a.name.localeCompare(b.name, 'pt-BR'),
  };

  let render;

  const pageButton = (label, page, { current = false, disabled = false, ariaLabel } = {}) => {
    const button = el('button', {
      type: 'button',
      class: 'product-list-page',
      'aria-current': current ? 'page' : null,
      'aria-label': ariaLabel || `Página ${page}`,
      disabled,
    }, label);
    button.addEventListener('click', () => {
      state.page = page;
      render();
      results.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return button;
  };

  const renderPagination = (pages) => {
    pagination.replaceChildren();
    if (pages <= 1) return;
    const list = [];
    for (let i = 1; i <= pages; i += 1) {
      const nearCurrent = Math.abs(i - state.page) <= 1 || (state.page <= 3 && i <= 3);
      if (i === 1 || i === pages || nearCurrent) list.push(i);
      else if (list[list.length - 1] !== '…') list.push('…');
    }
    pagination.append(pageButton('‹', state.page - 1, { disabled: state.page === 1, ariaLabel: 'Página anterior' }));
    list.forEach((item) => {
      if (item === '…') pagination.append(el('span', { class: 'product-list-ellipsis', 'aria-hidden': 'true' }, '…'));
      else pagination.append(pageButton(String(item), item, { current: item === state.page }));
    });
    pagination.append(pageButton('›', state.page + 1, { disabled: state.page === pages, ariaLabel: 'Próxima página' }));
  };

  const renderChips = () => {
    chips.replaceChildren();
    const chip = (label, onRemove) => {
      const button = el('button', { type: 'button', 'aria-label': `Remover filtro ${label}` }, label);
      button.addEventListener('click', () => { onRemove(); state.page = 1; render(); });
      chips.append(el('li', {}, button));
    };
    state.categories.forEach((c) => chip(c, () => state.categories.delete(c)));
    state.sizes.forEach((s) => chip(s, () => state.sizes.delete(s)));
    state.colors.forEach((c) => chip(COLORS[c]?.label || c, () => state.colors.delete(c)));
    if (state.min > priceFloor || state.max < priceCeil) {
      chip(`${formatPriceShort(state.min)} – ${formatPriceShort(state.max)}`, () => {
        state.min = priceFloor;
        state.max = priceCeil;
      });
    }
    chips.hidden = !chips.children.length;
  };

  const syncControls = () => {
    categoryList.querySelectorAll('input').forEach((input) => {
      input.checked = input.value ? state.categories.has(input.value) : !state.categories.size;
    });
    sizeList.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(state.sizes.has(b.dataset.value))));
    colorList.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(state.colors.has(b.dataset.value))));
    rangeMin.value = state.min;
    rangeMax.value = state.max;
    rangeLabels.children[0].textContent = formatPriceShort(state.min);
    rangeLabels.children[1].textContent = formatPriceShort(state.max);
    const span = priceCeil - priceFloor || 1;
    rangeTrack.style.setProperty('--range-start', `${((state.min - priceFloor) / span) * 100}%`);
    rangeTrack.style.setProperty('--range-end', `${((state.max - priceFloor) / span) * 100}%`);
  };

  render = () => {
    const visible = products.filter(matches).sort(sorters[state.sort]);
    const pages = Math.max(1, Math.ceil(visible.length / pageSize));
    state.page = Math.min(Math.max(1, state.page), pages);
    const start = (state.page - 1) * pageSize;
    grid.replaceChildren(...visible.slice(start, start + pageSize).map((p) => p.card));
    count.textContent = `${visible.length} ${visible.length === 1 ? 'produto' : 'produtos'}`;
    empty.hidden = visible.length > 0;
    renderPagination(pages);
    renderChips();
    syncControls();
  };

  /* ---------- events ---------- */
  categoryList.addEventListener('change', (e) => {
    const { value, checked } = e.target;
    if (!value) state.categories.clear();
    else if (checked) state.categories.add(value);
    else state.categories.delete(value);
    state.page = 1;
    render();
  });

  const toggleSet = (set) => (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    const { value } = button.dataset;
    if (set.has(value)) set.delete(value);
    else set.add(value);
    state.page = 1;
    render();
  };
  sizeList.addEventListener('click', toggleSet(state.sizes));
  colorList.addEventListener('click', toggleSet(state.colors));

  const onRange = () => {
    const a = Number(rangeMin.value);
    const b = Number(rangeMax.value);
    state.min = Math.min(a, b);
    state.max = Math.max(a, b);
    state.page = 1;
    render();
  };
  rangeMin.addEventListener('input', onRange);
  rangeMax.addEventListener('input', onRange);

  sortSelect.addEventListener('change', () => {
    state.sort = sortSelect.value;
    state.page = 1;
    render();
  });

  toggle.addEventListener('click', () => {
    const expanded = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!expanded));
  });

  // on mobile the sort control lives inside the "Filtrar e ordenar" panel
  const placeSort = () => {
    if (isDesktop.matches) {
      header.querySelector('.product-list-header-inner').append(sort);
      toggle.setAttribute('aria-expanded', 'false');
    } else {
      filters.prepend(sort);
    }
  };
  isDesktop.addEventListener('change', placeSort);

  block.replaceChildren(header, toolbar, body);
  placeSort();
  render();
}
