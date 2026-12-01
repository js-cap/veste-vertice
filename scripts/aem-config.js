/*
 * AEM endpoints used by blocks that read Content Fragments.
 * The published site reads from AEM Publish; the Universal Editor (on AEM Author)
 * reads from the author it runs on; the local preview reads sample data.
 */

export const AEM_PUBLISH_ORIGIN = 'https://publish-p189557-e2157057.adobeaemcloud.com';

/** GraphQL configuration (= /conf/capgemini) holding the Produto model and persisted queries */
export const GRAPHQL_CONFIGURATION = 'capgemini';

/** Sites root of this project in AEM, removed from page paths on Edge Delivery */
export const AEM_SITE_ROOT = '/content/veste-vertice';

/** True when the page runs inside AEM Author (Universal Editor) */
export function isAemAuthor() {
  const { hostname } = window.location;
  return hostname.startsWith('author-') && hostname.endsWith('.adobeaemcloud.com');
}

/** True in the local workspace preview */
export function isLocalPreview() {
  const { hostname, pathname } = window.location;
  return hostname === 'localhost' && pathname.startsWith('/content/');
}

/**
 * Builds the URL of a persisted query for the current environment.
 * @param {string} query persisted query name
 * @param {Object<string, string>} params query variables
 * @returns {string}
 */
export function persistedQueryUrl(query, params = {}) {
  const origin = isAemAuthor() ? window.location.origin : AEM_PUBLISH_ORIGIN;
  // On AEM Publish, add the site host to the cache key: the CDN caches responses without
  // varying on Origin, so a request made without an Origin header (curl, crawlers) would
  // otherwise be served to browsers without CORS headers. AEM ignores unknown variables.
  const all = isAemAuthor() ? params : { ...params, site: window.location.hostname };
  // AEM expects the whole ";name=value" segment URL-encoded
  const vars = Object.entries(all)
    .map(([key, value]) => encodeURIComponent(`;${key}=${value}`))
    .join('');
  return `${origin}/graphql/execute.json/${GRAPHQL_CONFIGURATION}/${query}${vars}`;
}

/**
 * Maps an AEM page path to the URL used in the current environment.
 * @param {string} path e.g. /content/veste-vertice/feminino
 * @returns {string}
 */
export function pageUrl(path) {
  if (!path || !path.startsWith('/content/')) return path || '';
  if (isAemAuthor()) return `${path}.html`;
  const short = path.startsWith(AEM_SITE_ROOT) ? path.slice(AEM_SITE_ROOT.length) : path;
  return short || '/';
}
