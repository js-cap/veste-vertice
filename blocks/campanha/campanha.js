
/**
 * Campanha: the global campaign switch. It sits in its own section on the Black Friday page
 * (/outlet) and is only edited from the content tree / properties panel of the Universal
 * Editor. It is never rendered, neither for visitors nor for authors: the blocks that apply
 * the campaign read the value from the index of that page (see scripts/campaign.js).
 * Content contract (Universal Editor model "campanha"): row 1 = campaign name (empty = none).
 * @param {Element} block The campanha block element
 */
export default function decorate(block) {
  block.replaceChildren();
  block.hidden = true;
}
