import { getMetadata } from '../../scripts/aem.js';
import { loadFragment } from '../fragment/fragment.js';
import { bindHeaderCount } from '../../scripts/bag.js';

// media query match that indicates mobile/tablet width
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
 * Toggles the entire nav (mobile menu)
 * @param {Element} nav The container element
 * @param {*} forceExpanded Optional param to force nav expand behavior when not null
 */
function toggleMenu(nav, forceExpanded = null) {
  const expanded = forceExpanded !== null ? !forceExpanded : nav.getAttribute('aria-expanded') === 'true';
  const button = nav.querySelector('.nav-hamburger button');
  document.body.style.overflowY = (expanded || isDesktop.matches) ? '' : 'hidden';
  nav.setAttribute('aria-expanded', expanded ? 'false' : 'true');
  button.setAttribute('aria-expanded', expanded ? 'false' : 'true');
  button.setAttribute('aria-label', expanded ? 'Abrir menu' : 'Fechar menu');
}

function closeOnEscape(e) {
  if (e.code !== 'Escape' || isDesktop.matches) return;
  const nav = document.getElementById('nav');
  if (nav?.getAttribute('aria-expanded') === 'true') {
    toggleMenu(nav, false);
    nav.querySelector('.nav-hamburger button').focus();
  }
}

/**
 * Removes button styling that authoring may add to plain nav links.
 * @param {Element} section A nav section
 */
function unbuttonize(section) {
  section.querySelectorAll('.button').forEach((a) => {
    a.className = '';
    const wrapper = a.closest('.button-wrapper, .button-container');
    if (wrapper) wrapper.className = '';
  });
}

/**
 * loads and decorates the header, mainly the nav
 * Nav fragment sections, in order: announcement (optional), brand, sections, tools.
 * @param {Element} block The header block element
 */
export default async function decorate(block) {
  // load nav as fragment
  const navMeta = getMetadata('nav');
  const navPath = navMeta ? new URL(navMeta, window.location).pathname : `${localContentPrefix()}/nav`;
  const fragment = await loadFragment(navPath);
  if (!fragment) return;

  block.textContent = '';
  const sections = [...fragment.children];

  // a 4th section means the first one is the announcement bar
  let announcement = null;
  if (sections.length >= 4) announcement = sections.shift();

  const nav = document.createElement('nav');
  nav.id = 'nav';
  nav.setAttribute('aria-label', 'Principal');
  ['brand', 'sections', 'tools'].forEach((name, i) => {
    const section = sections[i];
    if (!section) return;
    section.classList.add(`nav-${name}`);
    unbuttonize(section);
    nav.append(section);
  });

  const navBrand = nav.querySelector('.nav-brand');
  const brandLink = navBrand?.querySelector('a');
  if (brandLink) brandLink.setAttribute('aria-label', `${brandLink.textContent.trim()} – página inicial`);

  // mark the current page in the main navigation
  nav.querySelectorAll('.nav-sections a[href]').forEach((a) => {
    if (new URL(a.href, window.location).pathname === window.location.pathname) {
      a.setAttribute('aria-current', 'page');
    }
  });

  // hamburger for mobile
  const hamburger = document.createElement('div');
  hamburger.classList.add('nav-hamburger');
  hamburger.innerHTML = `<button type="button" aria-controls="nav" aria-expanded="false" aria-label="Abrir menu">
      <span class="nav-hamburger-icon"></span>
    </button>`;
  hamburger.addEventListener('click', () => toggleMenu(nav));
  nav.prepend(hamburger);
  nav.setAttribute('aria-expanded', 'false');
  toggleMenu(nav, isDesktop.matches);
  isDesktop.addEventListener('change', () => toggleMenu(nav, isDesktop.matches));
  window.addEventListener('keydown', closeOnEscape);

  if (announcement) {
    announcement.className = 'nav-announcement';
    unbuttonize(announcement);
    block.append(announcement);
  }

  const navWrapper = document.createElement('div');
  navWrapper.className = 'nav-wrapper';
  navWrapper.append(nav);
  bindHeaderCount(nav);
  block.append(navWrapper);
}
