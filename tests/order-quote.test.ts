import test from 'node:test';
import assert from 'node:assert/strict';
import { orderQuoteText } from '../app/order-quote';
import type { Order } from '../app/order-model';
const order: Order = { id: 'test', customer: 'Ana', product: 'Camisas', quantity: 10, unitPrice: 40, childQuantity: 2, total: 390, paid: 100, dueDate: '2026-12-20', status: 'Produção', notes: 'Anotação interna', dtfCost: 77 };
test('formats registered adult/child prices, payment and date without internal data', () => {
  const text = orderQuoteText(order).replaceAll('\u00a0', ' ');
  assert.match(text, /Adultas: 8 × R\$ 40,00/);
  assert.match(text, /Infantis: 2 × R\$ 35,00/);
  assert.match(text, /\*Total: R\$ 390,00\*/);
  assert.match(text, /Saldo a pagar:\* R\$ 290,00/);
  assert.match(text, /20\/12\/2026/);
  assert.doesNotMatch(text, /Anotação interna|77,00/);
});
test('keeps manual totals and omits misleading unit prices', () => {
  const text = orderQuoteText({ ...order, pricingMode: 'manual', total: 350, paid: 0 });
  assert.doesNotMatch(text, /Adultas|Infantis|Valor pago|Saldo a pagar/);
  assert.match(text, /350,00/);
  assert.doesNotMatch(orderQuoteText({ ...order, total: 360 }), /Adultas/);
});
test('mixed collars include surcharge once and respect recorded receivable', () => {
  const text = orderQuoteText({ ...order, shirtType: 'mixed', poloQuantity: 3, total: 435, receivable: 300 }).replaceAll('\u00a0', ' ');
  assert.match(text, /gola polo: 3 × R\$ 15,00/);
  assert.match(text, /Total: R\$ 435,00/);
  assert.match(text, /Saldo a pagar:\* R\$ 300,00/);
});
test('all stages and legacy orders produce quotes without fabricated terms', () => {
  for (const status of ['Orçamento', 'Aguardando material', 'Produção', 'Pronto', 'Entregue'] as const) {
    const text = orderQuoteText({ ...order, status, unitPrice: undefined, dueDate: '' });
    assert.match(text, /Orçamento do pedido/);
    assert.doesNotMatch(text, /Adultas|Entrega prevista|50%|PIX/);
  }
});
