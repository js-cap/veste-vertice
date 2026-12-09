import { AEM_SITE_ROOT, isAemAuthor } from './aem-config.js';

/*
 * Campaign switch. One page ("Campanha", block "campanha") says which campaign is on for the
 * whole site; every block that shows campaign prices (product-list, product-detail, search)
 * has its own "Campanha" field that can follow that switch or override it for its page:
 *   ""  / "global"       follow the switch (prices of the campaign on the eligible products)
 *   "global-somente"     follow the switch, listing only the eligible products
 *   "campanha:<name>"    always on for this page
 *   "somente:<name>"     always on for this page, only the eligible products
 *   "off"                always off for this page
 * With the switch off and a block following it, the page behaves as if there was no campaign.
 */

const FIELD = /^(campanha|somente):([a-z0-9-]+)$/;
const MODES = new Set(['global', 'global-somente', 'off']);

let globalName;

/** Reads the campaign name from the "Campanha" page (empty = no campaign). */
async function readGlobalCampaign() {
  // AEM Author (Universal Editor) serves the page itself; the site serves the plain content
  const url = isAemAuthor() ? `${AEM_SITE_ROOT}/campanha.html` : '/campanha.plain.html';
  try {
    // always revalidate: the switch is flipped live and must not wait for the browser cache
    const resp = await fetch(url, { cache: 'no-cache' });
    if (!resp.ok) return '';
    const doc = new DOMParser().parseFromString(await resp.text(), 'text/html');
    const name = doc.querySelector('.campanha')?.textContent.trim() || '';
    return /^[a-z0-9-]+$/.test(name) ? name : '';
  } catch (e) {
    return '';
  }
}

/** Name of the campaign that is on for the whole site, or "" (read once per page load). */
export function globalCampaign() {
  globalName = globalName || readGlobalCampaign();
  return globalName;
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
  if (value === 'off') return null;
  const forced = value.match(FIELD);
  if (forced) return { only: forced[1] === 'somente', name: forced[2] };
  const name = await globalCampaign();
  return name ? { only: value === 'global-somente', name } : null;
}
