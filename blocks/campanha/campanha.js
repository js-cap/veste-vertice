/**
 * Campanha: the global campaign switch. It lives alone on the "Campanha" page and only needs to
 * show its state to whoever edits it; the blocks that apply the campaign read this page's content
 * (see scripts/campaign.js), not this decoration.
 * Content contract (Universal Editor model "campanha"): row 1 = campaign name (empty = none).
 * @param {Element} block The campanha block element
 */
export default function decorate(block) {
  const name = block.textContent.trim();
  const status = document.createElement('p');
  status.className = 'campanha-status';
  status.textContent = name ? `Campanha ativa no site: ${name}` : 'Nenhuma campanha ativa no site';
  block.replaceChildren(status);
}
