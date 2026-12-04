import { currency, decimal, toDraft, type BusinessNote, type NoteDraft, type NoteMaterial } from "../notes-model";
import { extraFabricKg, forecastMaterial } from "../material-forecast";
import { notePhotoOrderId } from "../order-photo-sync";
import { customerNameKey, roundMoney, type Bill } from "../finance-model";

export type MaterialOrder = {
  id: string;
  productionOrderId?: string;
  purchaseDueDate?: string;
  title: string;
  client: string;
  materials: NoteMaterial[];
  purchasedIds?: string[];
  extraFabricKg?: number;
  additionalFabric?: Array<{ supplier: string; fabric: string; color: string; kg: number }>;
};

export type MaterialLine = {
  orderId: string;
  order: string;
  client: string;
  supplier: string;
  material: string;
  color: string;
  quantity: number;
  unit: "kg" | "conj.";
  price: number;
  cost: number;
};

export type MaterialPurchaseInput = NonNullable<NoteMaterial["actualQuantities"]> & {
  id: string;
  expected: string;
  amount: number;
};

export function materialPurchaseSnapshot(material: NoteMaterial) {
  return JSON.stringify([material.supplier, material.fabricType, material.color, material.collarType,
    material.collarColor || material.color, material.fabricKg, material.ribanaKg, material.poloUnits, material.totalCost]);
}

export function confirmMaterialPurchase(material: NoteMaterial, input: MaterialPurchaseInput, date: string): NoteMaterial {
  if (materialPurchaseSnapshot(material) !== input.expected) throw new Error("O planejamento mudou. Reabra a compra para conferir as quantidades.");
  const { fabricKg, collarQuantity, amount } = input;
  const validQuantity = (quantity: number) => Number.isFinite(quantity) && quantity >= 0 && quantity <= 1000000;
  if (!validQuantity(fabricKg) || !validQuantity(collarQuantity) || fabricKg + collarQuantity <= 0
    || (material.collarType === "polo" && !Number.isInteger(collarQuantity))) throw new Error("Confira as quantidades compradas.");
  if (!Number.isFinite(amount) || amount < 0 || amount > 100000000) throw new Error("Confira o valor real da compra.");
  return { ...material, actualQuantities: { fabricKg, collarQuantity }, actualCost: roundMoney(amount), purchaseDate: date };
}

type MaterialNote = { id: string; draft: NoteDraft; purchasedIds?: string[] };
type LinkedOrder = { orderKind?: "repair" | "collection"; id: string; customer: string; quantity?: number; dueDate?: string; status?: string; customerMaterial?: boolean };
type LinkedCustomer = { id: string; name: string };

export function materialOrdersFromNotes(notes: MaterialNote[], orders: LinkedOrder[], customers: LinkedCustomer[]): MaterialOrder[] {
  const ordersById = new Map(orders.map(order => [order.id, order]));
  const customersById = new Map(customers.map(customer => [customer.id, customer.name]));
  return notes.filter(({ draft }) => draft.materials.length && draft.document.status !== "trash").map(({ id, draft, purchasedIds }) => {
    const { document, materials, title } = draft;
    const linkedId = notePhotoOrderId(document, orders, customers);
    const linkedOrder = linkedId ? ordersById.get(linkedId) : undefined;
    const quantity = linkedOrder?.orderKind ? undefined : linkedOrder?.quantity;
    const purchased = new Set(purchasedIds);
    return {
      id,
      productionOrderId: linkedId,
      purchaseDueDate: materialPurchaseDeadline(linkedId ? ordersById.get(linkedId)?.dueDate : undefined),
      title: title || "Anotação sem título",
      client: ordersById.get(document.orderId)?.customer || customersById.get(document.customerId) || "",
      materials: materials.map(material => purchased.has(material.id) ? material : forecastMaterial(material, quantity)),
      purchasedIds,
      extraFabricKg: materials.filter(material => purchased.has(material.id)).reduce((sum, material) => sum + extraFabricKg(material, quantity), 0),
      additionalFabric: materials.filter(material => purchased.has(material.id)).flatMap(material => {
        const kg = extraFabricKg(material, quantity);
        return kg >= .005 ? [{ supplier: material.supplier || "Costa Rica", fabric: material.fabricType, color: material.color, kg }] : [];
      }),
    };
  });
}

export function materialPurchaseDeadline(delivery?: string) {
  if (!delivery || !/^\d{4}-\d{2}-\d{2}$/.test(delivery)) return undefined;
  const date = new Date(delivery + "T12:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== delivery) return undefined;
  date.setUTCDate(date.getUTCDate() - 15);
  return date.toISOString().slice(0, 10);
}

// Derive commitments from the same pending materials shown in the shopping list.
// No bill documents or cash movements are created by a forecast.
export function materialPurchaseBills(notes: BusinessNote[], orders: LinkedOrder[], customers: LinkedCustomer[]): Bill[] {
  const linkedOrders = new Map(orders.map(order => [order.id, order]));
  const materials = materialOrdersFromNotes(notes.filter(note => note.materials?.length).map(note => ({
    id: note.id, draft: toDraft(note), purchasedIds: note.purchasedMaterialIds,
  })), orders, customers);
  return splitMaterialOrders(materials, false).flatMap(note => {
    const order = linkedOrders.get(note.productionOrderId ?? "");
    if (order?.orderKind === "collection" || order?.status === "Orçamento" || order?.customerMaterial) return [];
    const amount = roundMoney(materialTotals(materialLines(note)).cost);
    if (!Number.isFinite(amount) || amount <= 0) return [];
    return [{ id: `material-purchase-${note.id}`, description: `Materiais · ${note.client || note.title}`,
      amount, account: "business", billingType: "once", direction: "payable", settled: false,
      dueDay: Number(note.purchaseDueDate?.slice(-2)) || 1,
      ...(note.purchaseDueDate ? { dueDate: note.purchaseDueDate } : {}), category: "Materiais dos pedidos" }];
  });
}

export function fabricShoppingList(orders: MaterialOrder[], productionOrders: Array<{ id: string; customer: string; product: string; status?: string }>) {
  const active = new Map(productionOrders.filter(order => order.status && !["Orçamento", "Pronto", "Entregue"].includes(order.status)).map(order => [order.id, order]));
  const groups = new Map<string, { supplier: string; fabric: string; color: string; kg: number; orders: Map<string, { noteId: string; label: string; kg: number }> }>();
  for (const note of orders) {
    const order = active.get(note.productionOrderId ?? "");
    if (!order) continue;
    const purchased = new Set(note.purchasedIds);
    const needs = [
      ...note.materials.filter(material => !purchased.has(material.id)).map(material => ({
        supplier: material.supplier || "Costa Rica", fabric: material.fabricType, color: material.color, kg: material.fabricKg,
      })),
      ...(note.additionalFabric ?? []),
    ];
    for (const { supplier, fabric, color, kg } of needs) {
      if (!(kg > 0)) continue;
      const key = JSON.stringify([supplier, fabric, color].map(customerNameKey));
      const group = groups.get(key) ?? { supplier, fabric, color, kg: 0, orders: new Map() };
      group.kg += kg;
      const previous = group.orders.get(order.id);
      group.orders.set(order.id, { noteId: previous?.noteId ?? note.id, label: `${order.customer} · ${order.product}`, kg: (previous?.kg ?? 0) + kg });
      groups.set(key, group);
    }
  }
  return [...groups.values()].sort((a, b) => a.supplier.localeCompare(b.supplier, "pt-BR") || a.fabric.localeCompare(b.fabric, "pt-BR") || a.color.localeCompare(b.color, "pt-BR"));
}

export function splitMaterialOrders(orders: MaterialOrder[], completed: boolean) {
  return orders.flatMap(order => {
    const purchased = new Set(order.purchasedIds);
    const materials = order.materials.filter(material => purchased.has(material.id) === completed);
    return materials.length ? [{ ...order, materials }] : [];
  });
}

export function materialPurchaseMonth(material: Pick<NoteMaterial, "purchaseDate">): string {
  const date = material.purchaseDate;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  const parsed = new Date(`${date}T12:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date.slice(0, 7) : "";
}

// An order can contain purchases from different months. Filter individual items,
// keeping its original ID so reviews and reopening still update the right note.
export function completedMaterialsInMonth(orders: MaterialOrder[], month: string): MaterialOrder[] {
  const latestDate = (order: MaterialOrder) => order.materials.reduce((latest, material) => materialPurchaseMonth(material) && material.purchaseDate! > latest ? material.purchaseDate! : latest, "");
  return splitMaterialOrders(orders, true).flatMap(order => {
    const materials = order.materials.filter(material => materialPurchaseMonth(material) === month);
    return materials.length ? [{ ...order, materials: [...materials].sort((a, b) => (b.purchaseDate ?? "").localeCompare(a.purchaseDate ?? "")) }] : [];
  }).sort((a, b) => latestDate(b).localeCompare(latestDate(a)) || a.title.localeCompare(b.title, "pt-BR"));
}

export function updatePurchasedMaterials(materials: Pick<NoteMaterial, "id">[], previous: string[] | undefined, ids: string[], completed: boolean) {
  const selected = new Set(ids);
  const purchased = new Set(previous);
  return [...new Set(materials.map(material => material.id))].filter(id => selected.has(id) ? completed : purchased.has(id));
}

export function materialLines(order: MaterialOrder, useActualQuantities = true): MaterialLine[] {
  return order.materials.flatMap(item => {
    const actual = useActualQuantities ? item.actualQuantities : undefined;
    const base = { orderId: order.id, order: order.title, client: order.client, supplier: item.supplier || "Costa Rica" };
    const fabric: MaterialLine = { ...base, material: `Malha ${item.fabricType}`, color: item.color, quantity: actual?.fabricKg ?? item.fabricKg, unit: "kg", price: item.fabricPricePerKg ?? (item.fabricKg ? item.fabricCost / item.fabricKg : 0), cost: item.fabricCost };
    const collar: MaterialLine = item.collarType === "polo"
      ? { ...base, material: "Gola polo + punho", color: item.collarColor || item.color, quantity: actual?.collarQuantity ?? item.poloUnits, unit: "conj.", price: item.poloPricePerUnit ?? (item.poloUnits ? (item.poloCost ?? item.totalCost - item.fabricCost) / item.poloUnits : 0), cost: item.poloCost ?? item.totalCost - item.fabricCost }
      : { ...base, material: "Ribana", color: item.collarColor || item.color, quantity: actual?.collarQuantity ?? item.ribanaKg, unit: "kg", price: item.ribanaPricePerKg, cost: item.ribanaCost };
    return [fabric, collar].filter(line => line.quantity > 0 || (line === fabric && !actual));
  });
}

export function materialTotals(lines: MaterialLine[]) {
  return lines.reduce((totals, line) => {
    totals[line.unit === "kg" ? "kg" : "sets"] += line.quantity;
    totals.cost += line.cost;
    return totals;
  }, { kg: 0, sets: 0, cost: 0 });
}

export const materialQuantity = (line: MaterialLine) => `${line.unit === "kg" ? decimal(line.quantity) : line.quantity} ${line.unit}`;

export function groupMaterialLines(lines: MaterialLine[]) {
  const groups = new Map<string, MaterialLine[]>();
  for (const line of lines) {
    const group = groups.get(line.supplier);
    if (group) group.push(line);
    else groups.set(line.supplier, [line]);
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b, "pt-BR"));
}

export function materialsText(lines: MaterialLine[], title: string, prices: boolean) {
  const groups = groupMaterialLines(lines);
  return [title.toLocaleUpperCase("pt-BR"), ...groups.flatMap(([supplier, items]) => [
    "", supplier,
    ...items.map(item => `• ${item.material} · ${item.color} · ${materialQuantity(item)}${prices ? ` · ${currency(item.price)}/${item.unit} · ${currency(item.cost)}` : ""} (${item.order}${item.client ? ` / ${item.client}` : ""})`),
    ...(prices ? [`Subtotal: ${currency(materialTotals(items).cost)}`] : []),
  ]), ...(prices ? ["", `TOTAL: ${currency(materialTotals(lines).cost)}`] : [])].join("\n");
}

export function supplierMaterialQuote(lines: MaterialLine[]) {
  return ["Olá! Gostaria de confirmar este orçamento:", ...groupMaterialLines(lines).flatMap(([supplier, items]) => [
    "", `*${supplier}*`,
    ...items.flatMap(item => [
      `• ${item.material} · ${item.color} — ${materialQuantity(item)}`,
      `  ${currency(item.price)}/${item.unit} · Subtotal: ${currency(item.cost)}`,
    ]),
    `*Total estimado: ${currency(materialTotals(items).cost)}*`,
  ]), "", "Pode confirmar os valores e a disponibilidade dos materiais?"].join("\n");
}

export function materialsCsv(lines: MaterialLine[], prices: boolean) {
  const cell = (value: string) => `"${(/^\s*[=+@-]|^[\t\r\n]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`;
  const number = (value: number) => value.toFixed(2).replace(".", ",");
  const rows = [["Pedido", "Cliente", "Fornecedor", "Material", "Cor", "Quantidade", "Unidade", ...(prices ? ["Valor unitário (R$)", "Subtotal (R$)"] : [])],
    ...lines.map(line => [line.order, line.client, line.supplier, line.material, line.color, number(line.quantity), line.unit, ...(prices ? [number(line.price), number(line.cost)] : [])])];
  return "\uFEFF" + rows.map(row => row.map(cell).join(";")).join("\r\n");
}
