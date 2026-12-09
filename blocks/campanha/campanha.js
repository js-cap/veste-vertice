
import { isAemAuthor } from '../../scripts/aem-config.js';

/**
 * Campanha: the global campaign switch. It sits in its own section at the end of the Black
 * Friday page (/outlet). Visitors never see it. In the Universal Editor it is only a small
 * line (so it can still be selected on the canvas to pick the campaign); the blocks that
 * apply the campaign read the value from the index of that page (see scripts/campaign.js).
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
  status.textContent = name ? `Campanha global: ${name}` : 'Campanha global: nenhuma';
  block.replaceChildren(status);
}
