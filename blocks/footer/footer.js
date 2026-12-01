import { getMetadata } from '../../scripts/aem.js';
import { loadFragment } from '../fragment/fragment.js';

const isDesktop = window.matchMedia('(min-width: 900px)');

/**
 * In the local preview, workspace pages live under /content/, so their nav and footer
 * fragments do too. Everywhere else the fragments sit at the site root.
 * @returns {string} path prefix for default fragments
 */
function localContentPrefix() {
  const { hostname, pathname } = window.location;
  return hostname === 'localhost' && pathname.startsWith('/content/') ? '/content' : '';
}

/**
 * Groups every heading + following list in a section into an accordion-capable column.
 * Columns are always open on desktop and collapsible on mobile.
 * @param {Element} wrapper The default content wrapper of the links section
 */
function buildLinkColumns(wrapper) {
  const headings = [...wrapper.querySelectorAll(':scope > :is(h2, h3, h4)')];
  if (!headings.length) return;

  const columns = headings.map((heading, i) => {
    const column = document.createElement('div');
    column.className = 'footer-column';
    const panel = document.createElement('div');
    panel.className = 'footer-column-links';
    panel.id = `footer-links-${i + 1}`;

    let next = heading.nextElementSibling;
    while (next && !headings.includes(next)) {
      const current = next;
      next = next.nextElementSibling;
      panel.append(current);
    }

    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-controls', panel.id);
    button.append(...heading.childNodes);
    heading.append(button);
    button.addEventListener('click', () => {
      const expanded = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', expanded ? 'false' : 'true');
    });

    column.append(heading, panel);
    return column;
  });

  const setState = () => {
    columns.forEach((column) => {
      const button = column.querySelector('button');
      button.setAttribute('aria-expanded', isDesktop.matches ? 'true' : 'false');
      button.disabled = isDesktop.matches;
    });
  };
  setState();
  isDesktop.addEventListener('change', setState);

  wrapper.replaceChildren(...columns);
  wrapper.classList.add('footer-columns');
}

/**
 * loads and decorates the footer
 * Footer fragment sections, in order: brand, link columns, legal.
 * @param {Element} block The footer block element
 */
export default async function decorate(block) {
  // load footer as fragment
  const footerMeta = getMetadata('footer');
  const footerPath = footerMeta ? new URL(footerMeta, window.location).pathname : `${localContentPrefix()}/footer`;
  const fragment = await loadFragment(footerPath);
  if (!fragment) return;

  // decorate footer DOM
  block.textContent = '';
  const footer = document.createElement('div');
  footer.className = 'footer-inner';
  const sections = [...fragment.children];
  ['brand', 'links', 'legal'].forEach((name, i) => {
    if (sections[i]) sections[i].classList.add(`footer-${name}`);
  });
  while (fragment.firstElementChild) footer.append(fragment.firstElementChild);

  // plain links only: no button styling in the footer
  footer.querySelectorAll('a.button').forEach((a) => {
    a.className = '';
    const wrapper = a.closest('.button-wrapper, .button-container');
    if (wrapper) wrapper.className = '';
  });

  footer.querySelector('.footer-brand p')?.classList.add('footer-brand-name');

  const links = footer.querySelector('.footer-links .default-content-wrapper');
  if (links) buildLinkColumns(links);

  block.append(footer);
}
