/*
 * Products from Content Fragments (model "Produto Veste Vertice"), shared by the
 * product-list and cards blocks. Read through the AEM persisted query
 * capgemini/produtos-por-pasta (AEM Author in the Universal Editor, AEM Publish on the
 * site, sample data in the local preview).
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

const PERSISTED_QUERY = 'produtos-por-pasta';

/** Same fields, restricted to products that have the campaign variation (e.g. "blackfriday") */
const CAMPAIGN_QUERY = 'produtos-por-campanha';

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
      link: pageUrl(cf.link?._path || ''),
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
 * Runs a persisted query and returns the items of produtoVesteVerticeList.
 * @param {string} query persisted query name
 * @param {Object<string, string>} params query variables
 */
async function fetchItems(query, params) {
  const options = {};
  if (isAemAuthor()) options.credentials = 'include';
  const url = persistedQueryUrl(query, params);
  const resp = await fetch(url, options);
  if (!resp.ok) throw new Error(`${resp.status} ${url}`);
  const json = await resp.json();
  return json?.data?.produtoVesteVerticeList?.items || [];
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
  return mapItems(await fetchItems(PERSISTED_QUERY, { pasta: folderParam(folder) }));
}

/**
 * Reads the products of a DAM folder applying a campaign (Content Fragment variation).
 * Products that have the variation get the campaign price (and photo, if the variation has
 * one) and keep the regular price in oldPrice; every other field comes from the master, so
 * later edits to name, sizes or photos are not lost. If the campaign cannot be read, the
 * regular products are returned.
 * @param {string} folder DAM folder path
 * @param {string} campaign variation name, e.g. "blackfriday"
 * @param {{only?: boolean}} options only: keep just the products that are in the campaign
 * @returns {Promise<Array>}
 */
export async function fetchCampaignProducts(folder, campaign, { only = false } = {}) {
  const products = await fetchFolderProducts(folder);
  if (isLocalPreview()) return products;
  let overrides;
  try {
    overrides = mapItems(await fetchItems(CAMPAIGN_QUERY, {
      pasta: folderParam(folder),
      campanha: campaign,
    }));
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(`products: campanha "${campaign}" indisponível`, e);
    return only ? [] : products;
  }
  const byPath = new Map(overrides.map((p) => [p.cfPath, p]));
  const merged = products.map((product) => {
    const override = byPath.get(product.cfPath);
    if (!override) return product;
    const hasPrice = !Number.isNaN(override.price);
    const discounted = hasPrice && override.price < product.price;
    return {
      ...product,
      campaign,
      price: hasPrice ? override.price : product.price,
      oldPrice: discounted ? product.price : undefined,
      ...(override.imgSrc ? { imgSrc: override.imgSrc, imgFallback: override.imgFallback } : {}),
    };
  });
  return only ? merged.filter((p) => p.campaign) : merged;
}
