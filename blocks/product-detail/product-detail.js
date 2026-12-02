import { fetchProduct, formatPrice } from '../../scripts/products.js';
import { pageUrl } from '../../scripts/aem-config.js';

/*
 * Product Detail: the product page template. One page serves every product: the product is
 * chosen by the ?p=<folder>/<fragment> parameter of the URL (e.g. ?p=masculino/polo-piquet)
 * and read from its Content Fragment through the same persisted queries as the product list.
 * Content contract (Universal Editor model "product-detail"):
 *   row 1 = campaign ("campanha:<variação>" = campaign price on the products that have the
 *   variation; empty = regular prices)
 */

const CAMPAIGN_FIELD = /^(campanha|somente):([a-z0-9-]+)$/;
const CAMPAIGN_LABELS = { blackfriday: 'Black Friday' };
const campaignLabel = (name) => CAMPAIGN_LABELS[name]
  || name.charAt(0).toUpperCase() + name.slice(1);

const DEPARTMENTS = {
  masculino: 'Masculino',
  feminino: 'Feminino',
  calcados: 'Calçados',
  acessorios: 'Acessórios',
};

const COLORS = {
  terracota: { label: 'Terracota', value: '#b4532f' },
  oliva: { label: 'Oliva', value: '#59604a' },
  preto: { label: 'Preto', value: '#1f1d1a' },
  areia: { label: 'Areia', value: '#ebe3d8' },
  branco: { label: 'Branco', value: '#fff' },
};

const SIZE_ORDER = ['PP', 'P', 'M', 'G', 'GG', 'XG', 'UN'];
const RELATED_COUNT = 4;

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== false) node.setAttribute(key, value);
  });
  children.flat().forEach((child) => {
    if (child !== undefined && child !== null && child !== false) {
      node.append(child instanceof Node ? child : document.createTextNode(child));
    }
  });
  return node;
}

/** Letter sizes in clothing order, numeric (shoe) sizes ascending */
function sortSizes(sizes) {
  return [...sizes].sort((a, b) => {
    const [ia, ib] = [SIZE_ORDER.indexOf(a), SIZE_ORDER.indexOf(b)];
    if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    return parseFloat(a) - parseFloat(b);
  });
}

function priceBlock(product, className) {
  if (Number.isNaN(product.price)) return null;
  const price = el('p', { class: className });
  if (product.oldPrice > product.price) {
    price.append(
      el('span', { class: 'product-detail-sr' }, 'De '),
      el('s', { class: 'product-detail-price-old' }, formatPrice(product.oldPrice)),
      el('span', { class: 'product-detail-sr' }, ' por '),
      el('span', { class: 'product-detail-price-now' }, formatPrice(product.price)),
    );
  } else {
    price.textContent = formatPrice(product.price);
  }
  return price;
}

function photo(product, alt) {
  if (!product.imgSrc) return el('span', { class: 'product-detail-placeholder' }, 'Foto do produto');
  const img = el('img', {
    src: product.imgSrc, alt, width: 800, height: 1000, loading: 'eager',
  });
  if (product.imgFallback && product.imgFallback !== product.imgSrc) {
    // rendition missing: fall back to the original asset
    img.addEventListener('error', () => { img.src = product.imgFallback; }, { once: true });
  }
  return el('picture', {}, img);
}

function breadcrumb(department, product) {
  const items = [
    el('li', {}, el('a', { href: pageUrl('/content/veste-vertice') }, 'Início')),
  ];
  if (DEPARTMENTS[department]) {
    const href = pageUrl(`/content/veste-vertice/${department}`);
    items.push(el('li', {}, el('a', { href }, DEPARTMENTS[department])));
  }
  items.push(el('li', { 'aria-current': 'page' }, product.name));
  return el('nav', { class: 'product-detail-breadcrumb', 'aria-label': 'Breadcrumb' }, el('ol', {}, items));
}

/** The header shows "Sacola (n)": keep the count in step with what was added here */
function bumpBag() {
  const link = [...document.querySelectorAll('header a')]
    .find((a) => /Sacola\s*\(\d+\)/.test(a.textContent));
  if (!link) return;
  link.textContent = link.textContent.replace(/\((\d+)\)/, (m, n) => `(${Number(n) + 1})`);
}

function buySection(product) {
  let selected = '';
  const status = el('p', { class: 'product-detail-status', role: 'status' });

  const sizes = sortSizes(product.sizes);
  const sizeButtons = sizes.map((size) => el('button', {
    type: 'button', class: 'product-detail-size', 'aria-pressed': 'false',
  }, size));
  sizeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      selected = button.textContent;
      sizeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      status.textContent = '';
    });
  });

  const add = el('button', { type: 'button', class: 'button primary product-detail-add' }, 'Adicionar à sacola');
  add.addEventListener('click', () => {
    if (sizes.length && !selected) {
      status.textContent = 'Selecione um tamanho para continuar.';
      return;
    }
    bumpBag();
    const size = selected ? ` (tamanho ${selected})` : '';
    status.textContent = `${product.name}${size} foi adicionado à sacola.`;
  });

  const color = COLORS[product.color];
  return [
    color && el(
      'div',
      { class: 'product-detail-field' },
      el('p', { class: 'product-detail-label' }, 'Cor: ', el('span', {}, color.label)),
      el('span', { class: 'product-detail-color', style: `--swatch-color: ${color.value}`, title: color.label }),
    ),
    sizes.length ? el(
      'div',
      { class: 'product-detail-field' },
      el('p', { class: 'product-detail-label' }, 'Tamanho'),
      el('div', { class: 'product-detail-sizes', role: 'group', 'aria-label': 'Tamanho' }, sizeButtons),
    ) : null,
    add,
    status,
  ];
}

function relatedCard(product) {
  const media = el('div', { class: 'product-detail-related-image' }, photo(product, ''));
  if (product.campaign) {
    media.append(el('span', { class: 'product-detail-badge' }, campaignLabel(product.campaign)));
  }
  return el(
    'li',
    { class: 'product-detail-related-card' },
    media,
    el(
      'div',
      { class: 'product-detail-related-body' },
      el('p', { class: 'product-detail-related-name' }, el('a', { href: product.link }, product.name)),
      priceBlock(product, 'product-detail-related-price'),
    ),
  );
}

function related(product, others) {
  // same category first, then the rest of the folder
  const ranked = [
    ...others.filter((p) => p.category === product.category),
    ...others.filter((p) => p.category !== product.category),
  ].filter((p) => p.link).slice(0, RELATED_COUNT);
  if (!ranked.length) return null;
  return el(
    'section',
    { class: 'product-detail-related', 'aria-labelledby': 'product-detail-related-title' },
    el('h2', { id: 'product-detail-related-title' }, 'Você também pode gostar'),
    el('ul', {}, ranked.map(relatedCard)),
  );
}

function notFound() {
  document.title = 'Produto não encontrado | Veste Vértice';
  return el(
    'div',
    { class: 'product-detail-empty' },
    el('h1', {}, 'Produto não encontrado'),
    el('p', {}, 'Não encontramos este produto. Ele pode ter saído de linha ou o endereço está incompleto.'),
    el('a', { class: 'button primary', href: pageUrl('/content/veste-vertice') }, 'Voltar para a loja'),
  );
}

function setMeta(product) {
  document.title = `${product.name} | Veste Vértice`;
  const text = [product.name, product.category].filter(Boolean).join(' – ');
  const description = document.head.querySelector('meta[name="description"]');
  if (description) description.setAttribute('content', `${text}. Veste Vértice.`);
}

/**
 * @param {Element} block The product-detail block element
 */
export default async function decorate(block) {
  const configured = block.textContent.trim();
  const campaign = configured.match(CAMPAIGN_FIELD)?.[2];
  block.textContent = '';
  block.setAttribute('aria-busy', 'true');

  const inner = el('div', { class: 'product-detail-inner' });
  block.append(inner);

  let result = null;
  try {
    result = await fetchProduct(new URLSearchParams(window.location.search).get('p'), campaign);
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('product-detail: produto indisponível', e);
  }
  block.removeAttribute('aria-busy');
  if (!result) {
    inner.append(notFound());
    return;
  }

  const { product, folder, others } = result;
  setMeta(product);

  const media = el('div', { class: 'product-detail-media' }, photo(product, product.name));
  if (product.campaign) {
    media.append(el('span', { class: 'product-detail-badge' }, campaignLabel(product.campaign)));
  }
  const info = el(
    'div',
    { class: 'product-detail-info' },
    product.category && el('p', { class: 'product-detail-eyebrow' }, product.category),
    el('h1', {}, product.name),
    priceBlock(product, 'product-detail-price'),
    buySection(product),
    el(
      'ul',
      { class: 'product-detail-perks' },
      el('li', {}, 'Frete grátis em compras acima de R$ 299'),
      el('li', {}, 'Troca em até 30 dias'),
    ),
  );

  inner.append(
    breadcrumb(folder, product),
    el('div', { class: 'product-detail-main' }, media, info),
    related(product, others),
  );
}
