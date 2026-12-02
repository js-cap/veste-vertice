/*
 * Sacola (mock): fica no localStorage do navegador, sem backend e sem pagamento.
 *
 * Regra do cupom: BLACK20 so desconta os itens da campanha (os que tem a variacao
 * "blackfriday" no Content Fragment). O desconto de cada item e a diferenca entre o preco
 * normal e o preco da campanha, entao nao existe percentual escrito aqui: quem manda e o AEM.
 *
 * shortcut: a sacola guarda um "retrato" do produto (nome, precos, foto). Se o preco mudar
 * no AEM, o item so atualiza quando for adicionado de novo.
 */

const KEY = 'vv-bag';

export const COUPON = 'BLACK20';
export const FREE_SHIPPING_FROM = 299;
// shortcut: frete fixo, sem calculo por CEP
export const SHIPPING_FEE = 29.9;

/** @returns {{items: Array, coupon: string}} */
export function getBag() {
  try {
    return { items: [], coupon: '', ...JSON.parse(localStorage.getItem(KEY)) };
  } catch (e) {
    return { items: [], coupon: '' };
  }
}

function save(bag) {
  try {
    localStorage.setItem(KEY, JSON.stringify(bag));
  } catch (e) {
    // sem storage (modo privado): a sacola vale so ate recarregar a pagina
  }
  document.dispatchEvent(new CustomEvent('bag:change'));
}

/** Item that is in the campaign, so BLACK20 applies to it */
export const isEligible = (item) => Boolean(item.campaign);

export const bagCount = () => getBag().items.reduce((total, item) => total + item.qty, 0);

/**
 * Adds one unit of a product (as returned by scripts/products.js) in a size.
 * @param {Object} product product with price, oldPrice (campaign) and campaign
 * @param {string} [size] chosen size, empty for one-size products
 */
export function addToBag(product, size = '') {
  const bag = getBag();
  const id = `${product.cfPath}|${size}`;
  const found = bag.items.find((item) => item.id === id);
  if (found) found.qty += 1;
  else {
    bag.items.push({
      id,
      name: product.name,
      size,
      qty: 1,
      link: product.link,
      img: product.imgSrc,
      listPrice: product.oldPrice ?? product.price,
      price: product.price,
      campaign: product.campaign || '',
    });
  }
  save(bag);
}

export function setQty(id, qty) {
  const bag = getBag();
  const item = bag.items.find((i) => i.id === id);
  if (!item) return;
  if (qty < 1) bag.items = bag.items.filter((i) => i !== item);
  else item.qty = qty;
  // without an eligible item the coupon is gone, so it does not come back by surprise later
  if (!bag.items.some(isEligible)) bag.coupon = '';
  save(bag);
}

export function removeCoupon() {
  const bag = getBag();
  bag.coupon = '';
  save(bag);
}

/**
 * Tries a coupon code on the current bag.
 * @param {string} code typed by the customer
 * @returns {{ok: boolean, message: string}}
 */
export function applyCoupon(code) {
  const bag = getBag();
  if (String(code).trim().toUpperCase() !== COUPON) {
    return { ok: false, message: 'Cupom inválido.' };
  }
  const eligible = bag.items.filter(isEligible);
  if (!eligible.length) {
    return {
      ok: false,
      message: `O cupom ${COUPON} vale só para produtos selecionados da Black Friday, e nenhum item da sua sacola participa.`,
    };
  }
  bag.coupon = COUPON;
  save(bag);
  const others = bag.items.length - eligible.length;
  return {
    ok: true,
    message: `Cupom ${COUPON} aplicado em ${eligible.length} ${eligible.length === 1 ? 'item' : 'itens'}.${others ? ` ${others === 1 ? 'Outro item não participa' : `Outros ${others} itens não participam`} da Black Friday e ${others === 1 ? 'fica' : 'ficam'} com o preço normal.` : ''}`,
  };
}

/**
 * Values of the bag. The coupon only counts while the bag still has an eligible item.
 * @param {{items: Array, coupon: string}} bag
 */
export function totals({ items, coupon }) {
  const active = coupon === COUPON && items.some(isEligible);
  const subtotal = items.reduce((sum, i) => sum + i.listPrice * i.qty, 0);
  const discount = active
    ? items.filter(isEligible).reduce((sum, i) => sum + (i.listPrice - i.price) * i.qty, 0)
    : 0;
  const net = subtotal - discount;
  const shipping = items.length && net < FREE_SHIPPING_FROM ? SHIPPING_FEE : 0;
  return {
    active, subtotal, discount, shipping, total: net + shipping,
  };
}

/**
 * Keeps the "Sacola (n)" link of the header in step with the bag (also across tabs).
 * @param {Element} root the header nav
 */
export function bindHeaderCount(root) {
  const link = [...root.querySelectorAll('a')].find((a) => /^\s*Sacola/.test(a.textContent));
  if (!link) return;
  const update = () => { link.textContent = `Sacola (${bagCount()})`; };
  update();
  document.addEventListener('bag:change', update);
  window.addEventListener('storage', (e) => { if (e.key === KEY) update(); });
}
