/**
 * Hero: split layout with campaign text on one side and the campaign image on the other.
 * Content contract (Universal Editor model "hero"): row 1 = image; row 2 = eyebrow, heading,
 * description and button; row 3 (optional) = coupon code, which becomes a "copy coupon" button.
 * @param {Element} block The hero block element
 */
export default function decorate(block) {
  const couponRow = block.children[2];
  const coupon = couponRow?.textContent.trim();
  couponRow?.remove();

  const rows = [...block.children];
  rows.forEach((row) => {
    const cell = row.firstElementChild || row;
    const picture = cell.querySelector('picture');
    const hasText = [...cell.children].some((el) => !el.matches('picture') && !el.querySelector('picture'));
    if (picture && !hasText) {
      row.classList.add('hero-media');
      const img = picture.querySelector('img');
      if (img) {
        img.loading = 'eager';
        img.fetchPriority = 'high';
      }
    } else {
      row.classList.add('hero-content');
    }
  });

  // first paragraph placed before the heading is the eyebrow/overline
  const content = block.querySelector('.hero-content > div');
  const heading = content?.querySelector('h1, h2');
  const first = content?.firstElementChild;
  if (heading && first && first !== heading && first.tagName === 'P' && !first.querySelector('a')) {
    first.classList.add('hero-eyebrow');
  }

  if (coupon && content) {
    const wrapper = document.createElement('p');
    wrapper.className = 'button-wrapper';
    const link = document.createElement('a');
    link.className = 'button secondary';
    link.href = `#copiar-${encodeURIComponent(coupon)}`;
    link.textContent = `Copiar cupom ${coupon}`;
    wrapper.append(link);
    content.append(wrapper);
  }

  // "copy coupon" links: href="#copiar-CODE" copies CODE to the clipboard
  block.querySelectorAll('a[href^="#copiar-"]').forEach((a) => {
    const code = decodeURIComponent(a.getAttribute('href').replace('#copiar-', ''));
    const label = a.textContent;
    a.setAttribute('role', 'button');
    a.addEventListener('click', async (e) => {
      e.preventDefault();
      try {
        await navigator.clipboard.writeText(code);
        a.textContent = `Cupom ${code} copiado!`;
      } catch {
        a.textContent = `Use o cupom ${code}`;
      }
      setTimeout(() => { a.textContent = label; }, 2500);
    });
  });

  // group consecutive buttons into one row
  const buttons = content ? [...content.querySelectorAll(':scope > p.button-wrapper')] : [];
  if (buttons.length) {
    const group = document.createElement('div');
    group.className = 'hero-buttons';
    buttons[0].before(group);
    group.append(...buttons);
  }
}
