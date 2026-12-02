// Run with: node --test test/
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

// minimal browser stand-ins, enough for scripts/bag.js
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, v),
};
globalThis.document = { dispatchEvent: () => true };

const {
  addToBag, applyCoupon, getBag, setQty, totals,
} = await import('../scripts/bag.js');

const blazer = {
  cfPath: '/p/masculino/blazer', name: 'Blazer', price: 463.9, oldPrice: 579.9, campaign: 'blackfriday',
};
const polo = { cfPath: '/p/masculino/polo', name: 'Polo', price: 199.9 };

beforeEach(() => store.clear());

test('o cupom BLACK20 desconta so o item da campanha', () => {
  addToBag(blazer, 'M');
  addToBag(polo, 'G');
  assert.equal(applyCoupon('black20').ok, true);
  const t = totals(getBag());
  assert.equal(t.active, true);
  assert.equal(+t.discount.toFixed(2), 116); // 579,90 - 463,90, nada do polo
  assert.equal(+t.subtotal.toFixed(2), 779.8);
});

test('o cupom e recusado quando nenhum item participa da campanha', () => {
  addToBag(polo, 'G');
  const result = applyCoupon('BLACK20');
  assert.equal(result.ok, false);
  assert.equal(totals(getBag()).discount, 0);
});

test('codigo errado e recusado', () => {
  addToBag(blazer, 'M');
  assert.equal(applyCoupon('OUTRO').ok, false);
});

test('o cupom deixa de valer quando o item da campanha sai da sacola', () => {
  addToBag(blazer, 'M');
  addToBag(polo, 'G');
  applyCoupon('BLACK20');
  setQty(getBag().items[0].id, 0);
  assert.equal(totals(getBag()).active, false);
});

test('o desconto acompanha a quantidade e o frete fica gratis a partir de R$ 299', () => {
  addToBag(blazer, 'M');
  addToBag(blazer, 'M');
  applyCoupon('BLACK20');
  const t = totals(getBag());
  assert.equal(+t.discount.toFixed(2), 232);
  assert.equal(t.shipping, 0);
  assert.equal(getBag().items.length, 1); // mesmo produto e tamanho: soma a quantidade
});

test('abaixo de R$ 299 cobra o frete', () => {
  addToBag(polo, 'G');
  assert.equal(totals(getBag()).shipping, 29.9);
});
