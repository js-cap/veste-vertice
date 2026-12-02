import {
  COUPON, FREE_SHIPPING_FROM, applyCoupon, getBag, isEligible, removeCoupon, setQty, totals,
} from '../../scripts/bag.js';
import { formatPrice } from '../../scripts/products.js';
import { pageUrl } from '../../scripts/aem-config.js';
import { el } from '../../scripts/dom.js';

/*
 * Bag (mock): the shopping bag page. Reads the bag kept in the browser (scripts/bag.js), has no
 * authored content and no payment. The BLACK20 coupon only discounts the products that are in
 * the Black Friday campaign; on the others it says so, which is the point of the demo.
 */

const home = () => pageUrl('/content/veste-vertice');

function thumb(item) {
  if (!item.img) return el('span', { class: 'bag-thumb bag-thumb-empty' });
  return el('a', { class: 'bag-thumb', href: item.link, tabindex: '-1', 'aria-hidden': 'true' }, el('img', {
    src: item.img, alt: '', width: 96, height: 120, loading: 'lazy',
  }));
}

function priceLine(item, active) {
  const price = el('p', { class: 'bag-item-price' });
  if (active && isEligible(item)) {
    price.append(el('s', {}, formatPrice(item.listPrice)), ' ', el('strong', {}, formatPrice(item.price)));
  } else {
    price.append(el('strong', {}, formatPrice(item.listPrice)));
  }
  return price;
}

/** What the coupon means for this item, shown only once a coupon is on */
function couponNote(item, active) {
  if (isEligible(item)) {
    return el(
      'p',
      { class: `bag-item-note${active ? ' bag-item-note-ok' : ''}` },
      active ? `${COUPON} aplicado` : `Com o cupom ${COUPON}: ${formatPrice(item.price)}`,
    );
  }
  if (!active) return null;
  return el('p', { class: 'bag-item-note bag-item-note-warn' }, `O cupom ${COUPON} não vale para este produto: ele não participa da Black Friday.`);
}

export default function decorate(block) {
  let message = null; // {ok, text} of the last coupon attempt
  let focus = ''; // control to refocus after a re-render
  const inner = el('div', { class: 'bag-inner' });
  block.replaceChildren(inner);

  const stepper = (item) => {
    const button = (label, text, qty, id) => {
      const b = el('button', {
        type: 'button', class: 'bag-qty-button', 'aria-label': `${label} ${item.name}`, 'data-focus': id,
      }, text);
      b.addEventListener('click', () => { focus = id; setQty(item.id, qty); });
      return b;
    };
    return el(
      'div',
      { class: 'bag-qty' },
      button('Diminuir quantidade de', '−', item.qty - 1, `${item.id}:dec`),
      el('span', { 'aria-live': 'polite' }, String(item.qty)),
      button('Aumentar quantidade de', '+', item.qty + 1, `${item.id}:inc`),
    );
  };

  const itemRow = (item, active) => {
    const remove = el('button', { type: 'button', class: 'bag-remove', 'aria-label': `Remover ${item.name}` }, 'Remover');
    remove.addEventListener('click', () => setQty(item.id, 0));
    return el(
      'li',
      { class: 'bag-item' },
      thumb(item),
      el(
        'div',
        { class: 'bag-item-body' },
        el('p', { class: 'bag-item-name' }, el('a', { href: item.link }, item.name)),
        item.size && el('p', { class: 'bag-item-meta' }, `Tamanho ${item.size}`),
        priceLine(item, active),
        couponNote(item, active),
        el('div', { class: 'bag-item-actions' }, stepper(item), remove),
      ),
    );
  };

  const couponBox = (bag, t) => {
    if (t.active) {
      const off = el('button', { type: 'button', class: 'bag-coupon-off' }, 'Remover');
      off.addEventListener('click', () => { message = null; removeCoupon(); });
      return el('div', { class: 'bag-coupon-on' }, el('span', {}, `Cupom ${bag.coupon}`), off);
    }
    const input = el('input', {
      id: 'bag-coupon', name: 'cupom', type: 'text', autocomplete: 'off', placeholder: `Ex.: ${COUPON}`,
    });
    const form = el(
      'form',
      { class: 'bag-coupon-form' },
      el('label', { for: 'bag-coupon' }, 'Cupom de desconto'),
      el('div', {}, input, el('button', { type: 'submit', class: 'button' }, 'Aplicar')),
    );
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const result = applyCoupon(input.value);
      message = { ok: result.ok, text: result.message };
      focus = 'coupon';
      // the bag redrew itself (if the coupon applied) before the message was set: draw again
      render(); // eslint-disable-line no-use-before-define
    });
    input.dataset.focus = 'coupon';
    return form;
  };

  const summary = (bag, t) => {
    const status = el('p', { class: 'bag-checkout-status', role: 'status' });
    const checkout = el('button', { type: 'button', class: 'button primary bag-checkout' }, 'Finalizar compra');
    checkout.addEventListener('click', () => {
      status.textContent = 'Esta demonstração não inclui o pagamento, então o pedido não é enviado.';
    });
    const line = (label, value, cls = '') => [
      el('dt', {}, label),
      el('dd', { class: cls }, value),
    ];
    const toFree = FREE_SHIPPING_FROM - (t.subtotal - t.discount);
    return el(
      'aside',
      { class: 'bag-summary', 'aria-label': 'Resumo do pedido' },
      el('h2', {}, 'Resumo'),
      couponBox(bag, t),
      message && el('p', { class: `bag-coupon-message ${message.ok ? 'bag-coupon-message-ok' : 'bag-coupon-message-error'}`, role: 'status' }, message.text),
      el(
        'dl',
        { class: 'bag-lines' },
        line('Subtotal', formatPrice(t.subtotal)),
        t.discount > 0 && line(`Desconto ${COUPON}`, `− ${formatPrice(t.discount)}`, 'bag-line-discount'),
        line('Frete', t.shipping ? formatPrice(t.shipping) : 'Grátis'),
        line('Total', formatPrice(t.total), 'bag-line-total'),
      ),
      t.shipping > 0 && el('p', { class: 'bag-shipping-hint' }, `Faltam ${formatPrice(toFree)} para o frete grátis.`),
      checkout,
      status,
    );
  };

  function render() {
    const bag = getBag();
    const t = totals(bag);
    inner.replaceChildren(el('h1', {}, 'Sacola'));
    if (!bag.items.length) {
      inner.append(el(
        'div',
        { class: 'bag-empty' },
        el('p', {}, 'Sua sacola está vazia.'),
        el('a', { class: 'button primary', href: home() }, 'Continuar comprando'),
      ));
      return;
    }
    inner.append(el(
      'div',
      { class: 'bag-layout' },
      el('ul', { class: 'bag-items' }, bag.items.map((item) => itemRow(item, t.active))),
      summary(bag, t),
    ));
    if (focus) inner.querySelector(`[data-focus="${focus}"]`)?.focus();
  }

  render();
  document.addEventListener('bag:change', render);
}
