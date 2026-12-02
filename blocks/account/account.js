import { formatPrice } from '../../scripts/products.js';
import { el } from '../../scripts/dom.js';

/*
 * Account (mock): "Minha conta". There is no login service: any e-mail enters, the name comes
 * from the address and only lives in this browser. The page is built to show the customer area.
 * shortcut: the orders below are fixed sample data, not read from any order system.
 */

const USER_KEY = 'vv-user';

const ORDERS = [
  {
    id: 'VV-10482', date: '27/11/2026', status: 'Em trânsito', items: ['Blazer slim Vértice (M)', 'Camisa de linho (G)'], total: 687.8,
  },
  {
    id: 'VV-10377', date: '14/10/2026', status: 'Entregue', items: ['Tênis urbano branco (41)'], total: 349.9,
  },
];

function getUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch (e) {
    return null;
  }
}

function setUser(user) {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  } catch (e) {
    // sem storage: a sessao vale so ate recarregar a pagina
  }
}

/** "maria.souza@exemplo.com" -> "Maria Souza" */
const nameFromEmail = (email) => email.split('@')[0].split(/[._-]+/).filter(Boolean)
  .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
  .join(' ');

function loginForm(onLogin) {
  const input = el('input', {
    id: 'account-email', name: 'email', type: 'email', required: true, autocomplete: 'email', placeholder: 'voce@exemplo.com',
  });
  const form = el(
    'form',
    { class: 'account-login' },
    el('h1', {}, 'Minha conta'),
    el('p', {}, 'Entre para ver seus pedidos e seus dados. Esta é uma demonstração: qualquer e-mail funciona e nenhuma senha é pedida.'),
    el('label', { for: 'account-email' }, 'E-mail'),
    input,
    el('button', { type: 'submit', class: 'button primary' }, 'Entrar'),
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = input.value.trim();
    onLogin({ email, name: nameFromEmail(email) || 'Cliente' });
  });
  return form;
}

function orderCard(order) {
  return el(
    'li',
    { class: 'account-order' },
    el(
      'div',
      { class: 'account-order-head' },
      el('strong', {}, `Pedido ${order.id}`),
      el('span', { class: 'account-order-status' }, order.status),
    ),
    el('p', { class: 'account-order-meta' }, `${order.date} · ${formatPrice(order.total)}`),
    el('ul', {}, order.items.map((item) => el('li', {}, item))),
  );
}

function panel(user, onLogout) {
  const logout = el('button', { type: 'button', class: 'button' }, 'Sair');
  logout.addEventListener('click', onLogout);
  return el(
    'div',
    { class: 'account-panel' },
    el('h1', {}, `Olá, ${user.name.split(' ')[0]}`),
    el(
      'section',
      { 'aria-labelledby': 'account-orders' },
      el('h2', { id: 'account-orders' }, 'Meus pedidos'),
      el('ul', { class: 'account-orders' }, ORDERS.map(orderCard)),
    ),
    el(
      'section',
      { 'aria-labelledby': 'account-data' },
      el('h2', { id: 'account-data' }, 'Meus dados'),
      el(
        'dl',
        { class: 'account-data' },
        el('dt', {}, 'Nome'),
        el('dd', {}, user.name),
        el('dt', {}, 'E-mail'),
        el('dd', {}, user.email),
      ),
    ),
    logout,
  );
}

export default function decorate(block) {
  const inner = el('div', { class: 'account-inner' });
  block.replaceChildren(inner);
  const render = () => {
    const user = getUser();
    inner.replaceChildren(user
      ? panel(user, () => { setUser(null); render(); })
      : loginForm((next) => { setUser(next); render(); }));
  };
  render();
}
