import { AEM_SITE_ROOT, isAemAuthor } from './aem-config.js';

/*
 * Offer and campaign switch of the whole site. Both are written on one page, the campaign
 * page (/campanha): its banner is the offer and the "Campanha global" field of that banner says
 * which campaign is on (the field is the 3rd row of the banner: text, link, campaign).
 * The site reads them from the index of that page (/campanha/query-index.json, defined in
 * helix-query.yaml); AEM Author (Universal Editor) has no index and reads the page itself.
 *
 * Every block that shows campaign prices (product-list, product-detail, search) has its own
 * "Campanha" field that can follow the switch or override it for its page:
 *   ""  / "global"       follow the switch (prices of the campaign on the eligible products)
 *   "global-somente"     follow the switch, listing only the eligible products
 *   "campanha:<name>"    always on for this page
 *   "somente:<name>"     always on for this page, only the eligible products
 *   "off"                always off for this page
 * With the switch off and a block following it, the page behaves as if there was no campaign.
 */

const FIELD = /^(campanha|somente):([a-z0-9-]+)$/;
const MODES = new Set(['global', 'global-somente', 'off']);
const SOURCE_PAGE = '/campanha';
const INDEX = '/campanha/query-index.json';

let settings;
let loaded; // the same settings, for code that cannot wait (see campaignLabel)

/** Offer and campaign as authored on AEM Author (the page itself is served there). */
async function readFromAuthor() {
  const resp = await fetch(`${AEM_SITE_ROOT}${SOURCE_PAGE}.html`, { cache: 'no-cache' });
  if (!resp.ok) return {};
  const doc = new DOMParser().parseFromString(await resp.text(), 'text/html');
  const banner = doc.querySelector('.banner');
  return {
    eyebrow: banner?.querySelector('p')?.textContent,
    heading: banner?.querySelector('h1, h2, h3')?.textContent,
    campaign: banner?.children[2]?.textContent,
    title: doc.querySelector('.product-list')?.children[0]?.textContent,
  };
}

/** Offer and campaign from the index of the page. */
async function readFromIndex() {
  // always revalidate: the offer is changed live and must not wait for the browser cache
  const resp = await fetch(INDEX, { cache: 'no-cache' });
  if (!resp.ok) return {};
  const { data = [] } = await resp.json();
  return data.find((row) => row.path === SOURCE_PAGE) || {};
}

const clean = (text) => (text || '').replace(/\s+/g, ' ').trim();

async function readSettings() {
  try {
    const row = isAemAuthor() ? await readFromAuthor() : await readFromIndex();
    const campaign = clean(row.campaign);
    loaded = {
      eyebrow: clean(row.eyebrow),
      heading: clean(row.heading),
      campaign: /^[a-z0-9-]+$/.test(campaign) ? campaign : '',
      title: clean(row.title),
    };
  } catch (e) {
    loaded = { eyebrow: '', heading: '', campaign: '', title: '' };
  }
  return loaded;
}

/**
 * Offer (eyebrow and heading) and campaign on for the whole site, read once per page load.
 * @returns {Promise<{eyebrow: string, heading: string, campaign: string, title: string}>}
 */
export function siteSettings() {
  settings = settings || readSettings();
  return settings;
}

/** Name of the campaign that is on for the whole site, or "". */
export async function globalCampaign() {
  return (await siteSettings()).campaign;
}

/**
 * Name shown on the badge of the products in the campaign: the title of the product list of
 * the Black Friday page. Call it after resolveCampaign() (which loads the settings).
 * @param {string} name campaign (Content Fragment variation) of the product
 */
export function campaignLabel(name) {
  return loaded?.title || name.charAt(0).toUpperCase() + name.slice(1);
}

/** True when a block field value is one of the campaign settings above. */
export function isCampaignSetting(value) {
  return FIELD.test(value) || MODES.has(value);
}

/**
 * Turns the value of a block "Campanha" field into the campaign to apply on that page.
 * @param {string} [setting] field value
 * @returns {Promise<{name: string, only: boolean}|null>} null when there is no campaign
 */
export async function resolveCampaign(setting = '') {
  const value = setting.trim();
  await siteSettings(); // also loads the campaign title used by campaignLabel
  if (value === 'off') return null;
  const forced = value.match(FIELD);
  if (forced) return { only: forced[1] === 'somente', name: forced[2] };
  const name = await globalCampaign();
  return name ? { only: value === 'global-somente', name } : null;
}
