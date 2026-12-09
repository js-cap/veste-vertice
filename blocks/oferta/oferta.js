import { buildBlock, decorateBlock, loadBlock } from '../../scripts/aem.js';
import { siteSettings } from '../../scripts/campaign.js';

/**
 * Oferta: the offer of the campaign (slim banner) on the pages that list products. It has no
 * content of its own: scripts.js adds it to those pages and the text is the banner of the
 * Black Friday page (/outlet), read from its index (see scripts/campaign.js). With no offer
 * written there, the block shows nothing.
 * @param {Element} block The oferta block element
 */
export default async function decorate(block) {
  const { eyebrow, heading } = await siteSettings();
  if (!heading) {
    const section = block.closest('.section');
    if (section) section.style.display = 'none';
    return;
  }

  const text = [];
  if (eyebrow) {
    const p = document.createElement('p');
    p.textContent = eyebrow;
    text.push(p);
  }
  const h2 = document.createElement('h2');
  h2.textContent = heading;
  text.push(h2);

  // the same banner block the page would have if the offer was authored on it
  const banner = buildBlock('banner', [[{ elems: text }]]);
  banner.classList.add('slim');
  block.replaceWith(banner);
  decorateBlock(banner);
  await loadBlock(banner);
}
