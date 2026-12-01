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
 * Reads the "Produto" Content Fragments of a DAM folder.
 * @param {string} folder DAM folder path, e.g. /content/dam/veste-vertice/produtos/feminino
 * @returns {Promise<Array>} products in the same shape as authored items
 */
export async function fetchFolderProducts(folder) {
  let url;
  const options = {};
  if (isLocalPreview()) {
    // local preview: sample data shaped like the GraphQL response
    url = `/content/data/${folder.split('/').filter(Boolean).pop()}.json`;
  } else {
    url = persistedQueryUrl(PERSISTED_QUERY, { pasta: folder.replace(/\/?$/, '/') });
    if (isAemAuthor()) options.credentials = 'include';
  }
  const resp = await fetch(url, options);
  if (!resp.ok) throw new Error(`${resp.status} ${url}`);
  const json = await resp.json();
  const items = json?.data?.produtoVesteVerticeList?.items || [];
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
      imgSrc: webRendition(original),
      imgFallback: original,
    };
  }).filter((p) => p.name);
  /* eslint-enable no-underscore-dangle */
}
