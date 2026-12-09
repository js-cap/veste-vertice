import { isAemAuthor } from '../../scripts/aem-config.js';

/**
 * Campanha: the global campaign switch. It sits on the Black Friday page (/outlet) and only
 * needs to show its state to whoever edits it; the blocks that apply the campaign read the
 * value from the index of that page (see scripts/campaign.js), not from this decoration.
 * Visitors of the site never see it.
 * Content contract (Universal Editor model "campanha"): row 1 = campaign name (empty = none).
 * @param {Element} block The campanha block element
 */
export default function decorate(block) {
  if (!isAemAuthor()) {
    block.replaceChildren();
    block.hidden = true;
    return;
  }
  const name = block.textContent.trim();
  const status = document.createElement('p');
  status.className = 'campanha-status';
  status.textContent = name ? `Campanha ativa no site: ${name}` : 'Nenhuma campanha ativa no site';
  block.replaceChildren(status);
}
