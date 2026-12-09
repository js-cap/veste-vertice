import { loadCSS } from '../../scripts/aem.js';
import { fetchAllProducts } from '../../scripts/products.js';
import { resolveCampaign } from '../../scripts/campaign.js';
import { buildCard } from '../product-list/product-list.js';
import { el } from '../../scripts/dom.js';

/*
 * Search: the "Buscar" page. Reads every department once (same persisted queries as the product
 * lists) and filters in the browser as the customer types; the term lives in the URL (?q=).
 * The product cards are the ones of the product list, so they look and behave the same.
 * Content contract (Universal Editor model "search"):
 *   row 1 = campaign ("campanha:<variação>" = campaign prices on the products that have it)
 */

const SUGGESTIONS = ['Camisa', 'Blazer', 'Tênis', 'Bolsa'];

const normalize = (text) => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Name, category, color and department of a product, ready to compare with the typed words */
const haystack = (p) => normalize([p.name, p.category, p.color, p.cfPath.split('/').slice(-2)[0]].join(' '));

export default async function decorate(block) {
  const campaign = (await resolveCampaign(block.textContent))?.name;
  block.classList.add('product-list'); // reuse the product-list card styles
  await loadCSS(`${window.hlx.codeBasePath}/blocks/product-list/product-list.css`);

  const input = el('input', {
    id: 'search-input', name: 'q', type: 'search', autocomplete: 'off', placeholder: 'O que você procura?',
  });
  const form = el(
    'form',
    { class: 'search-form', role: 'search' },
    el('label', { for: 'search-input' }, 'Buscar'),
    el('div', {}, input, el('button', { type: 'submit', class: 'button primary' }, 'Buscar')),
  );
  const status = el('p', { class: 'search-status', role: 'status' });
  const chips = el('ul', { class: 'search-suggestions', 'aria-label': 'Sugestões de busca' });
  const grid = el('ul', { class: 'product-list-grid' });
  block.replaceChildren(
    el('div', { class: 'search-inner' }, el('h1', {}, 'Buscar'), form, status, chips),
    el('div', { class: 'search-results product-list-results' }, grid),
  );

  let products = [];
  let loadError = false;
  try {
    products = await fetchAllProducts(campaign);
  } catch (e) {
    loadError = true;
    // eslint-disable-next-line no-console
    console.error('search: não foi possível carregar os produtos', e);
  }
  products.forEach((p) => { p.card = buildCard(p); p.text = haystack(p); });

  const update = () => {
    const words = normalize(input.value).split(/\s+/).filter(Boolean);
    const url = new URL(window.location);
    if (input.value.trim()) url.searchParams.set('q', input.value.trim());
    else url.searchParams.delete('q');
    window.history.replaceState(null, '', url);

    chips.hidden = words.length > 0;
    if (loadError) {
      status.textContent = 'Não foi possível carregar os produtos. Tente novamente mais tarde.';
      grid.replaceChildren();
      return;
    }
    if (!words.length) {
      status.textContent = 'Digite o nome de um produto, uma categoria ou uma cor.';
      grid.replaceChildren();
      return;
    }
    const found = products.filter((p) => words.every((w) => p.text.includes(w)));
    status.textContent = found.length
      ? `${found.length} ${found.length === 1 ? 'produto encontrado' : 'produtos encontrados'}.`
      : `Nenhum produto encontrado para "${input.value.trim()}". Tente outro termo.`;
    grid.replaceChildren(...found.map((p) => p.card));
  };

  SUGGESTIONS.forEach((term) => {
    const button = el('button', { type: 'button' }, term);
    button.addEventListener('click', () => { input.value = term; update(); input.focus(); });
    chips.append(el('li', {}, button));
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); update(); });
  input.addEventListener('input', update);

  input.value = new URLSearchParams(window.location.search).get('q') || '';
  update();
}
