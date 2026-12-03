import type { Order } from "./order-model";
import { poloPieces, poloSurcharge, shirtOrderPrice } from "./order-pricing";

const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const date = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split("-").reverse().join("/") : "";

/** Customer-facing values only; never export production notes or internal costs. */
export function orderQuoteText(order: Order) {
  const lines = ["*PSYZON COMPANY*", "*Orçamento do pedido*", "", `*Cliente:* ${order.customer}`, `*Produto:* ${order.product}`];
  if (order.orderKind !== "collection") lines.push(`*Quantidade:* ${order.quantity} ${order.quantity === 1 ? "peça" : "peças"}`);
  if (order.shirtType === "v") lines.push("*Gola:* Gola V");
  const children = order.childQuantity ?? 0;
  if (!order.orderKind && order.pricingMode !== "manual" && order.unitPrice != null) {
    const pricing = shirtOrderPrice({ ...order, unitPrice: order.unitPrice });
    // A manually adjusted saved total is authoritative; do not invent a breakdown.
    if (Math.abs(pricing.total - order.total) < 0.01) {
      lines.push("", "*Valores*");
      if (order.quantity > children) lines.push(`• Adultas: ${order.quantity - children} × ${money(pricing.adult)}`);
      if (children > 0) lines.push(`• Infantis: ${children} × ${money(pricing.child)}`);
      if (order.shirtType === "mixed" && poloPieces(order) > 0) lines.push(`• Adicional de gola polo: ${poloPieces(order)} × ${money(poloSurcharge)}`);
    }
  }
  lines.push("", `*Total: ${money(order.total)}*`);
  if (order.paid > 0) lines.push(`*Valor pago:* ${money(order.paid)}`);
  if (order.paid > 0 || order.orderKind === "collection") lines.push(`*Saldo a pagar:* ${money(order.receivable ?? Math.max(0, order.total - order.paid))}`);
  if (date(order.dueDate)) lines.push("", `*${order.orderKind === "collection" ? "Vencimento" : "Entrega prevista"}:* ${date(order.dueDate)}`);
  if (order.paymentDueDate && date(order.paymentDueDate)) lines.push(`*Pagamento combinado:* ${date(order.paymentDueDate)}`);
  return lines.join("\n");
}
