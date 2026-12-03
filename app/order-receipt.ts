import { customerBalances, customerNameKey, orderReceivables, roundMoney, type Customer } from "./finance-model";
import type { Order } from "./order-model";

export type OrderReceiptInput = { id: string; amount: number; date: string };

export function orderReceipt(orders: Order[], customer: Customer | undefined, orderId: string, input: OrderReceiptInput, today: string) {
  const order = orders.find(item => item.id === orderId);
  if (!order) throw new Error("Este pedido foi excluído.");
  if (order.status === "Orçamento") throw new Error("Confirme o pedido antes de registrar um pagamento.");
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(input.id) || !Number.isFinite(input.amount) || input.amount <= 0 || input.amount > 100000000 || input.amount !== roundMoney(input.amount)) throw new Error("Informe um valor válido com até duas casas decimais.");
  const date = /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? new Date(input.date + "T12:00:00Z") : null;
  if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== input.date || input.date > today) throw new Error("Confira a data do pagamento. Ela não pode estar no futuro.");
  const related = orders.filter(item => customerNameKey(item.customer) === customerNameKey(order.customer));
  const balance = customerBalances(customer ? [customer] : [], related);
  const pending = orderReceivables(balance, related).get(orderId) ?? 0;
  if (customer?.archived || input.amount > pending || pending <= 0) throw new Error("O valor ultrapassa o saldo disponível deste pedido. Confira o valor a receber.");
  return { amount: input.amount, paid: roundMoney(order.paid + input.amount), total: order.total, remaining: roundMoney(pending - input.amount) };
}
