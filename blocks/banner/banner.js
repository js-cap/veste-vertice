/**
 * Banner: full-width promotional strip with eyebrow, heading and one call to action.
 * Content contract (Universal Editor model "banner"): row 1 = rich text, row 2 = link.
 * @param {Element} block The banner block element
 */
export default function decorate(block) {
  const rows = [...block.children];
  const textRow = rows.find((row) => row.querySelector('h1, h2, h3, h4, h5, h6, p:not(:has(a))'));
  const linkRows = rows.filter((row) => row !== textRow && row.querySelector('a[href]'));

  const content = document.createElement('div');
  content.className = 'banner-content';
  if (textRow) {
    const cell = textRow.firstElementChild || textRow;
    content.append(...cell.childNodes);
    const heading = content.querySelector('h1, h2, h3, h4, h5, h6');
    // in the Universal Editor the rich text is wrapped in a group, so look next to the heading
    const first = heading?.previousElementSibling;
    if (first && first.tagName === 'P') {
      first.classList.add('banner-eyebrow');
    }
  }

  const actions = document.createElement('div');
  actions.className = 'banner-actions';
  const variant = block.classList.contains('terracotta') ? 'primary' : 'accent';
  linkRows.forEach((row) => {
    row.querySelectorAll('a[href]').forEach((a) => {
      a.className = `button ${variant}`;
      const p = document.createElement('p');
      p.className = 'button-wrapper';
      p.append(a);
      actions.append(p);
    });
  });

  block.replaceChildren(content);
  if (actions.children.length) block.append(actions);
}
