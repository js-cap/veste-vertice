/**
 * Breadcrumb: authored list of ancestor links; the last item is the current page.
 * @param {Element} block The breadcrumb block element
 */
export default function decorate(block) {
  const items = [];
  const listItems = block.querySelectorAll('li');
  if (listItems.length) {
    listItems.forEach((li) => {
      const a = li.querySelector('a[href]');
      items.push(a ? { text: a.textContent.trim(), href: a.getAttribute('href') } : { text: li.textContent.trim() });
    });
  } else {
    // fallback: links and text separated by "/" or ">"
    const cells = [...block.querySelectorAll(':scope > div > div')];
    const containers = cells.flatMap((cell) => {
      const paragraphs = [...cell.querySelectorAll(':scope > p')];
      return paragraphs.length ? paragraphs : [cell];
    });
    containers.forEach((el) => {
      el.childNodes.forEach((node) => {
        if (node.nodeType === Node.ELEMENT_NODE && node.matches('a[href]')) {
          items.push({ text: node.textContent.trim(), href: node.getAttribute('href') });
        } else {
          node.textContent.split(/[/>›]/).map((t) => t.trim()).filter(Boolean)
            .forEach((text) => items.push({ text }));
        }
      });
    });
  }

  const nav = document.createElement('nav');
  nav.setAttribute('aria-label', 'Breadcrumb');
  const ol = document.createElement('ol');
  items.filter((item) => item.text).forEach((item, i, all) => {
    const li = document.createElement('li');
    const isLast = i === all.length - 1;
    if (item.href && !isLast) {
      const a = document.createElement('a');
      a.href = item.href;
      a.textContent = item.text;
      li.append(a);
    } else {
      const span = document.createElement('span');
      span.textContent = item.text;
      if (isLast) span.setAttribute('aria-current', 'page');
      li.append(span);
    }
    ol.append(li);
  });
  nav.append(ol);
  block.replaceChildren(nav);
}
