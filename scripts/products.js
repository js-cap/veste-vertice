/*
 * Products from Content Fragments (model "Produto Veste Vertice"), shared by the
 * product-list and cards blocks. Read through the AEM persisted queries
 * capgemini/produtos-por-pasta-v2 and capgemini/produtos-com-campanha-v2 (AEM Author in the
 * Universal Editor, AEM Publish on the site, sample data in the local preview).
 */
import {
  isLocalPreview, isAemAuthor, pageUrl, persistedQueryUrl,
} from './aem-config.js';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const formatPrice = (value) => currency.format(value);

export function parsePrice(text) {
  const clean = (text || '').replace(/[^\d,.]/g, '');
  if (!clean) return NaN;
  // pt-BR: "1.289,90" -> 1289.90 ; also accept "289.90"
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
  return parseFloat(normalized);
}

// the name is versioned on purpose: CDN entries of the former "produtos-por-pasta" (2 h cache) could
// still serve a stale list without photos; a new name starts clean and has the short cache
const PERSISTED_QUERY = 'produtos-por-pasta-v2';

/** DAM folder with one subfolder per department, each holding the product Content Fragments */
const PRODUCTS_ROOT = '/content/dam/veste-vertice/produtos/';

/** Product page template: one page for every product, chosen by ?p=<folder>/<fragment> */
const PRODUCT_PAGE = '/content/veste-vertice/produto';

/**
 * One request for a folder with a campaign. "base" has the products of the folder (master) and
 * "camp" has the same products read with the campaign variation: _variation is the campaign name
 * for the products that have it and "master" for the others (AEM falls back to the master).
 * Only the price is taken from the variation, so everything else (name, sizes, photo) keeps
 * following the master, even though a variation starts as a copy of it. Short CDN cache.
 */
const CAMPAIGN_QUERY = 'produtos-com-campanha-v2';

/** AEM web rendition generated for every image asset (much lighter than the original) */
const WEB_RENDITION = 'jcr:content/renditions/cq5dam.web.1280.1280.jpeg';

/**
 * Prefers the AEM web rendition of a DAM image; local sample paths are used as they are.
 * @param {string} url image URL from GraphQL
 */
export function webRendition(url) {
  return /^https?:\/\//.test(url) && /\.(png|jpe?g|webp|tiff?)$/i.test(url) ? `${url}/${WEB_RENDITION}` : url;
}

/**
 * URL of the product page of a Content Fragment (the page template with ?p=<folder>/<name>).
 * @param {string} cfPath e.g. /content/dam/veste-vertice/produtos/masculino/polo-piquet
 * @returns {string} empty when the fragment is not under the products folder
 */
export function productUrl(cfPath) {
  if (!cfPath || !cfPath.startsWith(PRODUCTS_ROOT)) return '';
  return `${pageUrl(PRODUCT_PAGE)}?p=${cfPath.slice(PRODUCTS_ROOT.length)}`;
}

/**
 * Maps GraphQL items of the "Produto" model to the shape used by the blocks.
 * @param {Array} items items of produtoVesteVerticeList
 * @returns {Array} products in the same shape as authored items
 */
function mapItems(items) {
  /* eslint-disable no-underscore-dangle -- AEM GraphQL system fields */
  return items.map((cf, index) => {
    const foto = cf.foto || {};
    const original = (isAemAuthor() ? foto._authorUrl : foto._publishUrl) || foto._path || '';
    const tamanhos = Array.isArray(cf.tamanhos) ? cf.tamanhos : [cf.tamanhos].filter(Boolean);
    return {
      index,
      cfPath: cf._path,
      name: cf.nome || '',
      price: typeof cf.preco === 'number' ? cf.preco : parsePrice(String(cf.preco ?? '')),
      // the authored link wins; otherwise every product opens the product page template
      link: pageUrl(cf.link?._path || '') || productUrl(cf._path),
      category: cf.categoria || '',
      sizes: tamanhos.map((t) => String(t).toUpperCase()),
      color: (cf.cor || '').toLowerCase(),
      imgSrc: original ? webRendition(original) : '',
      imgFallback: original,
    };
  }).filter((p) => p.name);
  /* eslint-enable no-underscore-dangle */
}

/**
 * Runs a persisted query and returns the "data" of the response.
 * @param {string} query persisted query name
 * @param {Object<string, string>} params query variables
 */
async function fetchData(query, params) {
  const options = {};
  if (isAemAuthor()) options.credentials = 'include';
  const url = persistedQueryUrl(query, params);
  const resp = await fetch(url, options);
  if (!resp.ok) throw new Error(`${resp.status} ${url}`);
  const json = await resp.json();
  return json?.data || {};
}

const folderParam = (folder) => folder.replace(/\/?$/, '/');

/**
 * Reads the "Produto" Content Fragments of a DAM folder.
 * @param {string} folder DAM folder path, e.g. /content/dam/veste-vertice/produtos/feminino
 * @returns {Promise<Array>} products in the same shape as authored items
 */
export async function fetchFolderProducts(folder) {
  if (isLocalPreview()) {
    // local preview: sample data shaped like the GraphQL response
    const url = `/content/data/${folder.split('/').filter(Boolean).pop()}.json`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`${resp.status} ${url}`);
    const json = await resp.json();
    return mapItems(json?.data?.produtoVesteVerticeList?.items || []);
  }
  const data = await fetchData(PERSISTED_QUERY, { pasta: folderParam(folder) });
  return mapItems(data.produtoVesteVerticeList?.items || []);
}

/**
 * Reads the products of a DAM folder applying a campaign (Content Fragment variation) in a
 * single request. Products that have the variation get the campaign price and keep the regular
 * price in oldPrice; the others are the regular products. If the campaign cannot be read, the
 * regular products are returned.
 * @param {string} folder DAM folder path
 * @param {string} campaign variation name, e.g. "blackfriday"
 * @param {{only?: boolean}} options only: keep just the products that are in the campaign
 * @returns {Promise<Array>}
 */
export async function fetchCampaignProducts(folder, campaign, { only = false } = {}) {
  if (isLocalPreview()) return fetchFolderProducts(folder);
  let data;
  try {
    data = await fetchData(CAMPAIGN_QUERY, { pasta: folderParam(folder), campanha: campaign });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(`products: campanha "${campaign}" indisponível`, e);
    return only ? [] : fetchFolderProducts(folder);
  }
  /* eslint-disable no-underscore-dangle -- AEM GraphQL system fields */
  const prices = new Map((data.camp?.items || [])
    .filter((cf) => cf._variation === campaign && typeof cf.preco === 'number')
    .map((cf) => [cf._path, cf.preco]));
  /* eslint-enable no-underscore-dangle */
  const products = mapItems(data.base?.items || []).map((product) => {
    if (!prices.has(product.cfPath)) return product;
    const price = prices.get(product.cfPath);
    return {
      ...product,
      campaign,
      price,
      oldPrice: price < product.price ? product.price : undefined,
    };
  });
  return only ? products.filter((p) => p.campaign) : products;
}

/**
 * Reads the products of every department (used by the search).
 * shortcut: the department folders are fixed here; a new department needs a line here.
 * @param {string} [campaign] variation name, e.g. "blackfriday"
 * @returns {Promise<Array>}
 */
export async function fetchAllProducts(campaign) {
  const lists = await Promise.all(['feminino', 'masculino', 'calcados', 'acessorios'].map((d) => {
    const folder = `${PRODUCTS_ROOT}${d}`;
    return campaign ? fetchCampaignProducts(folder, campaign) : fetchFolderProducts(folder);
  }));
  return lists.flat();
}

/**
 * Reads one product (and the others of its folder) for the product page.
 * @param {string} key "<folder>/<fragment>" from the ?p= parameter, e.g. masculino/polo-piquet
 * @param {string} [campaign] variation name, e.g. "blackfriday"
 * @returns {Promise<{product: Object, folder: string, others: Array}|null>} null when the key
 *   is not valid or the product does not exist
 */
export async function fetchProduct(key, campaign) {
  if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(key || '')) return null;
  const [department, name] = key.split('/');
  const folder = `${PRODUCTS_ROOT}${department}`;
  const products = campaign
    ? await fetchCampaignProducts(folder, campaign)
    : await fetchFolderProducts(folder);
  const product = products.find((p) => p.cfPath === `${folder}/${name}`);
  if (!product) return null;
  return { product, folder: department, others: products.filter((p) => p !== product) };
}
