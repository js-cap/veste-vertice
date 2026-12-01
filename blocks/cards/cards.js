import { createOptimizedPicture } from '../../scripts/aem.js';
import { moveInstrumentation } from '../../scripts/scripts.js';
import { fetchFolderProducts, formatPrice } from '../../scripts/products.js';

/*
 * Cards. Content contract (Universal Editor models "cards" and "card"):
 *   optional leading single-cell rows = block fields: products folder, number of cards
 *   every other row = one card: image | rich text
 * With a products folder (/content/dam/...), the first N "Produto" Content Fragments of
 * that folder are rendered as cards (same markup as authored cards), before any
 * authored card.
 */

/**
 * Builds a row in the authored card shape from a Content Fragment product.
 * @param {Object} product product from fetchFolderProducts
 * @returns {Element}
 */
function productRow(product) {
  const row = document.createElement('div');
  row.dataset.fragment = product.cfPath;

  const media = document.createElement('div');
  if (product.imgSrc) {
    const img = document.createElement('img');
    img.src = product.imgSrc;
    img.alt = product.name;
    img.loading = 'lazy';
    img.width = 750;
    img.height = 943;
    img.dataset.remote = 'true';
    if (product.imgFallback && product.imgFallback !== product.imgSrc) {
      img.addEventListener('error', () => { img.src = product.imgFallback; }, { once: true });
    }
    const picture = document.createElement('picture');
    picture.append(img);
    media.append(picture);
  }

  const body = document.createElement('div');
  const name = document.createElement('p');
  if (product.link) {
    const a = document.createElement('a');
    a.href = product.link;
    a.textContent = product.name;
    name.append(a);
  } else {
    name.textContent = product.name;
  }
  body.append(name);
  if (!Number.isNaN(product.price)) {
    const price = document.createElement('p');
    price.textContent = formatPrice(product.price);
    body.append(price);
  }

  row.append(media, body);
  return row;
}

/**
 * Reads the block fields (leading single-cell rows), recognised by value.
 * @param {Element[]} rows block rows; config rows are removed from the array
 */
function readConfig(rows) {
  const config = { folder: '', limit: 4 };
  while (rows.length && rows[0].children.length <= 1) {
    const row = rows.shift();
    const value = row.querySelector('a[href]')?.getAttribute('href') || row.textContent.trim();
    if (value.startsWith('/content/dam/')) config.folder = value.replace(/\.html$/, '');
    else if (/^\d+$/.test(value)) config.limit = parseInt(value, 10) || 4;
    row.remove();
  }
  return config;
}

export default async function decorate(block) {
  const rows = [...block.children];
  const { folder, limit } = readConfig(rows);

  if (folder) {
    try {
      const products = await fetchFolderProducts(folder);
      const productRows = products.slice(0, limit).map(productRow);
      rows.unshift(...productRows);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('cards: não foi possível carregar os produtos', e);
    }
  }

  /* change to ul, li */
  const ul = document.createElement('ul');
  ul.className = 'cards-list';
  rows.forEach((row) => {
    const li = document.createElement('li');
    moveInstrumentation(row, li);
    if (row.dataset.fragment) li.dataset.fragment = row.dataset.fragment;
    while (row.firstElementChild) li.append(row.firstElementChild);
    [...li.children].forEach((div) => {
      if (div.children.length === 1 && div.querySelector('picture')) div.className = 'cards-card-image';
      else div.className = 'cards-card-body';
    });

    // a card whose body has a single link becomes fully clickable (stretched link)
    const links = li.querySelectorAll('.cards-card-body a[href]');
    if (links.length === 1) {
      li.classList.add('cards-card-linked');
      links[0].classList.add('cards-card-link');
    }

    // product cards: second paragraph is the price
    if (block.classList.contains('products')) {
      const paragraphs = li.querySelectorAll('.cards-card-body > p');
      if (paragraphs.length > 1) paragraphs[paragraphs.length - 1].classList.add('cards-card-price');
    }
    ul.append(li);
  });
  // authored images are optimized by Edge Delivery; AEM asset URLs are used as they are
  ul.querySelectorAll('picture > img:not([data-remote])').forEach((img) => {
    const optimizedPic = createOptimizedPicture(img.src, img.alt, false, [{ width: '750' }]);
    moveInstrumentation(img, optimizedPic.querySelector('img'));
    img.closest('picture').replaceWith(optimizedPic);
  });
  block.replaceChildren(ul);
}
