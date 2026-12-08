import { millis, readDocument, type BusinessNote } from "./notes-model";
import { notePhotoOrderId } from "./order-photo-sync";
import type { Customer } from "./finance-model";
import type { Order } from "./order-model";
import { validateProductionChecklist, type ProductionChecklist } from "./production-checklist";
import { productionOrderDefaults } from "./production-order-defaults";
import {
  isChildShirt,
  poloPieces,
  shirtOrderPrice,
  suggestedShirtPrice,
} from "./order-pricing";

export function synchronizedOrderQuantities(
  orders: Order[],
  notes: BusinessNote[],
  customers: Pick<Customer, "id" | "name">[],
): Order[] {
  const counts = new Map<string, number>();
  const children = new Map<string, number>();
  const collars = new Map<string, ProductionChecklist>();
  const selected = new Set<string>();
  for (const note of [...notes].sort(
    (a, b) => millis(b.updatedAt) - millis(a.updatedAt),
  )) {
    const document = readDocument(note.content);
    if (document.status === "trash" || !document.productionChecklist) continue;
    const orderId = notePhotoOrderId(document, orders, customers);
    if (!orderId || selected.has(orderId)) continue;
    selected.add(orderId);
    if (!document.productionChecklist.rows?.length) continue;
    try {
      const validated = validateProductionChecklist(
        document.productionChecklist,
      );
      const checklist = validated.orderDefaults ? productionOrderDefaults(validated, orders.find(order => order.id === orderId)) : validated;
      const rows = checklist.rows;
      counts.set(orderId, rows.length);
      children.set(orderId, rows.filter(isChildShirt).length);
      if (checklist.defaultCollar || rows.some(row => row.collar)) collars.set(orderId, checklist);
    } catch {
      /* Invalid legacy checklists cannot replace the registered quantity. */
    }
  }
  return orders.map((order) => {
    if (order.orderKind === "collection") return order;
    const registered = { ...order };
    delete registered.checklistPoloQuantity;
    const checklist = collars.get(order.id);
    const manualQuantity = !!order.quantityOverride && order.quantityOverride.checklistQuantity === counts.get(order.id)
      && order.quantityOverride.checklistChildQuantity === children.get(order.id);
    const quantity = manualQuantity ? order.quantity : counts.get(order.id) ?? order.quantity;
    const fallbackPolos = poloPieces({ ...order, quantity: counts.get(order.id) ?? order.quantity });
    let checklistPoloQuantity = checklist?.rows.filter((row, index) =>
      (row.collar ?? checklist.defaultCollar ?? (index < fallbackPolos ? "polo" : "common")) === "polo").length;
    if (manualQuantity && checklistPoloQuantity !== undefined) {
      const extra = Math.max(0, quantity - checklist!.rows.length);
      const extraPolo = (checklist!.defaultCollar ?? (order.shirtType === "polo" ? "polo" : "common")) === "polo" ? extra : 0;
      checklistPoloQuantity = Math.min(quantity, checklistPoloQuantity + extraPolo);
    }
    const effective = counts.has(order.id)
      ? {
          ...registered,
          quantity,
          checklistQuantity: counts.get(order.id)!,
          childQuantity: manualQuantity ? Math.min(order.childQuantity ?? 0, quantity) : children.get(order.id)!,
          checklistChildQuantity: children.get(order.id)!,
          ...(checklistPoloQuantity !== undefined ? { checklistPoloQuantity } : {}),
        }
      : registered;
    if (effective.orderKind || effective.unitPrice === undefined) return effective;
    const unitPrice =
      effective.pricingMode === "quantity"
        ? suggestedShirtPrice(effective.quantity)
        : effective.unitPrice;
    return {
      ...effective,
      unitPrice,
      total: shirtOrderPrice({ ...effective, unitPrice, childQuantity: Math.min(effective.childQuantity || 0, effective.quantity) }).total,
    };
  });
}
