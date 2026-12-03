import type { ProductionChecklist, ProductionCollar } from "./production-checklist";
import type { Order } from "./order-model";

export type ProductionOrderSource = Pick<Order, "id" | "customer" | "product"> & Partial<Pick<Order, "dueDate" | "shirtType">>;

export function productionOrderDefaults(checklist: ProductionChecklist, order?: ProductionOrderSource): ProductionChecklist {
  if (!order) return checklist;
  const previous = checklist.orderDefaults?.orderId === order.id ? checklist.orderDefaults : undefined;
  const collar: ProductionCollar | undefined = order.shirtType === "mixed" ? undefined : order.shirtType === "polo" ? "polo" : order.shirtType === "v" ? "v" : !order.shirtType && /\bpolo\b/i.test(order.product) ? "polo" : !order.shirtType && /gola\s+(?:em\s+)?v\b/i.test(order.product) ? "v" : "common";
  const automaticClient = !previous || !checklist.client.trim() || /^(nova anota[çc][ãa]o|sem t[íi]tulo)$/i.test(checklist.client.trim()) || checklist.client === previous.client;
  const automaticDate = !previous || !checklist.deadline || checklist.deadline === previous.deadline;
  const automaticCollar = (!previous && !!order.shirtType) || !checklist.defaultCollar || checklist.defaultCollar === previous?.collar;
  return {
    ...checklist,
    client: automaticClient ? order.customer : checklist.client,
    deadline: automaticDate ? order.dueDate || "" : checklist.deadline,
    defaultCollar: automaticCollar ? collar : checklist.defaultCollar,
    orderDefaults: { orderId: order.id, client: order.customer, deadline: order.dueDate || "", ...(collar ? { collar } : {}) },
  };
}
