import type { BusinessNote } from "./notes-model";
import type { Order } from "./order-model";
import { poloPieces } from "./order-pricing";
import type { Bill } from "./finance-model";
import { millis } from "./notes-model";
export const sewingNoteId = "psyzon-sewing-ledger";
export type SewingEntry = {
  id: string;
  person: string;
  kind: "print" | "payment" | "offset";
  quantity: number;
  amount: number;
  date: string;
  name?: string;
  orderId?: string;
};
export type SewingLedger = {
  defaultPerson?: string;
  people: string[];
  assignments: Record<string, string>;
  allocations?: Record<string, SewingShare[]>;
  rates: Record<string, number>;
  excludedOrderIds?: string[];
  hiddenOrderIds?: string[];
  entries: SewingEntry[];
  movements?: SewingMovement[];
};
export type SewingShare = { person: string; quantity: number; poloQuantity: number };
export type SewingLot = { from: string; poloQuantity: number; movement: SewingMovement };
export type SewingMovement = { id: string; orderId: string; person: string; kind: "sent" | "returned"; quantity: number; poloQuantity?: number; date: string; deadline?: string };

export function sewingInCustody(movements: SewingMovement[], orderId: string, person: string) {
  const items = movements.filter(item => item.orderId === orderId && item.person === person);
  const sent = items.filter(item => item.kind === "sent").reduce((sum, item) => sum + item.quantity, 0);
  const returned = items.filter(item => item.kind === "returned").reduce((sum, item) => sum + item.quantity, 0);
  return { sent, returned, remaining: sent - returned };
}

export function validateSewingMovement(ledger: SewingLedger, orders: Order[], movement: SewingMovement, today: string) {
  const order = orders.find(item => item.id === movement.orderId);
  if (!order || order.orderKind || order.status === "Orçamento" || !ledger.people.includes(movement.person) || !Number.isInteger(movement.quantity) || movement.quantity < 1 || !["sent", "returned"].includes(movement.kind) || !/^\d{4}-\d{2}-\d{2}$/.test(movement.date) || movement.date > today)
    throw new Error("Confira o pedido, a data e as peças.");
  if (movement.deadline && (!/^\d{4}-\d{2}-\d{2}$/.test(movement.deadline) || movement.deadline < movement.date)) throw new Error("Confira o prazo de retorno.");
  if (movement.poloQuantity !== undefined && (!Number.isInteger(movement.poloQuantity) || movement.poloQuantity < 0 || movement.poloQuantity > movement.quantity)) throw new Error("Confira as golas do lote.");
  const previous = ledger.movements ?? [];
  const custody = sewingInCustody(previous, order.id, movement.person);
  const share = sewingOrderShares(order, ledger).find(item => item.person === movement.person);
  if (movement.kind === "sent" && custody.sent + movement.quantity > (share?.quantity ?? 0))
    throw new Error("O envio ultrapassa a quantidade disponível do pedido.");
  if (movement.kind === "returned" && movement.quantity > custody.remaining) throw new Error("O retorno ultrapassa as peças com esta costureira.");
  if (previous.some(item => item.orderId === order.id && item.person === movement.person && item.date > movement.date))
    throw new Error("A data deve ser posterior aos movimentos já registrados.");
}
export function readSewing(
  notes: Pick<BusinessNote, "id" | "content">[],
): SewingLedger {
  const raw = notes.find((note) => note.id === sewingNoteId)?.content;
  if (!raw)
    return { people: ["Zefa"], assignments: {}, rates: {}, entries: [] };
  const value = JSON.parse(raw) as SewingLedger;
  return { ...value, people: [...new Set(value.people)] };
}
export function sewingPerson(ledger: SewingLedger, orderId: string) {
  return ledger.assignments[orderId] || ledger.defaultPerson || "Zefa";
}
export function confirmedEntries(orders: Order[], ledger: SewingLedger) {
  const quotes = new Set(orders.filter(order => order.status === "Orçamento").map(order => order.id));
  return ledger.entries.filter(entry => !entry.orderId || !quotes.has(entry.orderId));
}

export function sewingEntriesForPeriod(entries: SewingEntry[], person?: string, period = "") {
  return entries.filter(entry => (!person || entry.person === person) && (!period || entry.date.startsWith(period + "-")))
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function sewingEntryTotals(entries: SewingEntry[]) {
  let paid = 0;
  let printCredit = 0, offsets = 0;
  for (const entry of entries) {
    if (entry.kind === "payment") paid += entry.amount;
    else if (entry.kind === "print") printCredit += entry.amount;
    else offsets += entry.amount;
  }
  return { paid: Math.round(paid * 100) / 100, printCredit: Math.round((printCredit - offsets) * 100) / 100, offsets: Math.round(offsets * 100) / 100 };
}
export function sewingPoloPieces(order: Order) {
  return order.checklistPoloQuantity === undefined ? poloPieces(order)
    : Math.min(order.quantity, Math.max(0, order.checklistPoloQuantity));
}

/** Explicit shares go to other seamstresses; the rest follows the main assignment. */
export function sewingOrderShares(order: Order, ledger: SewingLedger): SewingShare[] {
  const shares = new Map<string, SewingShare>();
  let remaining = Math.max(0, order.quantity), polos = sewingPoloPieces(order), normals = remaining - polos;
  const add = (person: string, quantity: number, poloQuantity: number) => {
    if (quantity <= 0) return;
    const old = shares.get(person);
    shares.set(person, { person, quantity: quantity + (old?.quantity ?? 0), poloQuantity: poloQuantity + (old?.poloQuantity ?? 0) });
  };
  for (const part of ledger.allocations?.[order.id] ?? []) {
    if (!ledger.people.includes(part.person) || !Number.isInteger(part.quantity) || part.quantity < 1) continue;
    const quantity = Math.min(remaining, part.quantity);
    let p = Math.min(polos, quantity, Math.max(0, Math.floor(part.poloQuantity || 0)));
    const n = Math.min(normals, quantity - p);
    p += Math.min(polos - p, quantity - p - n);
    add(part.person, n + p, p);
    remaining -= n + p; normals -= n; polos -= p;
  }
  add(sewingPerson(ledger, order.id), remaining, polos);
  return [...shares.values()];
}

function sewingShareCost(order: Order, ledger: SewingLedger, share: SewingShare) {
  if (ledger.excludedOrderIds?.includes(order.id)) return 0;
  const rate = ledger.rates[order.id];
  return order.checklistPoloQuantity !== undefined || rate == null
    ? share.quantity * 4 + share.poloQuantity * 3 : share.quantity * rate;
}

export function sendSewingLot(ledger: SewingLedger, orders: Order[], lot: SewingLot, today: string): SewingLedger {
  if (ledger.movements?.some(item => item.id === lot.movement.id)) return ledger;
  const order = orders.find(item => item.id === lot.movement.orderId);
  const { from, poloQuantity } = lot;
  const movement = { ...lot.movement, poloQuantity };
  if (!order || order.orderKind || order.status === "Orçamento" || ledger.hiddenOrderIds?.includes(order.id) || ledger.excludedOrderIds?.includes(order.id) || movement.kind !== "sent" || !ledger.people.includes(from) || !ledger.people.includes(movement.person)) throw new Error("Confira o pedido e as costureiras do lote.");
  const parts = sewingOrderShares(order, ledger).map(item => ({ ...item }));
  const source = parts.find(item => item.person === from);
  const alreadySent = sewingInCustody(ledger.movements ?? [], order.id, from).sent;
  if (!source || !Number.isInteger(movement.quantity) || movement.quantity < 1 || movement.quantity > source.quantity - alreadySent || !Number.isInteger(poloQuantity) || poloQuantity < 0 || poloQuantity > source.poloQuantity || movement.quantity - poloQuantity > source.quantity - source.poloQuantity) throw new Error("O lote ultrapassa as peças disponíveis. Confira a quantidade e as golas.");
  const knownSent = (ledger.movements ?? []).filter(item => item.orderId === order.id && item.person === from && item.kind === "sent" && item.poloQuantity !== undefined);
  const sentPolos = knownSent.reduce((sum, item) => sum + item.poloQuantity!, 0);
  const sentNormal = knownSent.reduce((sum, item) => sum + item.quantity - item.poloQuantity!, 0);
  if (source.poloQuantity - poloQuantity < sentPolos || source.quantity - source.poloQuantity - movement.quantity + poloQuantity < sentNormal) throw new Error("Algumas golas deste tipo já foram enviadas. Confira as peças disponíveis.");
  if (from !== movement.person) {
    source.quantity -= movement.quantity; source.poloQuantity -= poloQuantity;
    const destination = parts.find(item => item.person === movement.person);
    if (destination) { destination.quantity += movement.quantity; destination.poloQuantity += poloQuantity; }
    else parts.push({ person: movement.person, quantity: movement.quantity, poloQuantity });
    const paid = sewingOrderBalances(orders, ledger, from).find(item => item.order.id === order.id);
    if (paid && sewingShareCost(order, ledger, source) < paid.paid + paid.offset) throw new Error("Este lote já está coberto por um pagamento ou acerto. Confira o lançamento antes de dividir.");
  }
  const main = sewingPerson(ledger, order.id);
  const next = { ...ledger, allocations: { ...ledger.allocations, [order.id]: parts.filter(item => item.person !== main && item.quantity > 0) } };
  validateSewingMovement(next, orders, movement, today);
  return { ...next, movements: [...(ledger.movements ?? []), movement] };
}

export function mergeSewingShares(shares: SewingShare[], from: string, to: string) {
  const merged = new Map<string, SewingShare>();
  for (const share of shares) {
    const person = share.person === from ? to : share.person, old = merged.get(person);
    merged.set(person, { person, quantity: share.quantity + (old?.quantity ?? 0), poloQuantity: share.poloQuantity + (old?.poloQuantity ?? 0) });
  }
  return [...merged.values()];
}
export function sewingBalances(orders: Order[], ledger: SewingLedger) {
  const confirmed = confirmedEntries(orders, ledger);
  const hidden = new Set(ledger.hiddenOrderIds);
  return ledger.people.map((person) => {
    const rows = orders.filter(
      (order) => !order.orderKind && order.status !== "Orçamento" && !hidden.has(order.id) && sewingOrderShares(order, ledger).some(part => part.person === person),
    );
    const total = rows.reduce((sum, order) => sum + sewingShareCost(order, ledger, sewingOrderShares(order, ledger).find(part => part.person === person)!), 0);
    const entries = confirmed.filter((entry) => entry.person === person);
    const { paid, printCredit, offsets } = sewingEntryTotals(entries);
    return {
      person,
      rows,
      total,
      printCredit,
      paid,
      offsets,
      balance: Math.round((total - paid - offsets) * 100) / 100,
    };
  });
}

export function sewingOrderBalances(
  orders: Order[],
  ledger: SewingLedger,
  person: string,
) {
  const hidden = new Set(ledger.hiddenOrderIds);
  const rows = orders
    .filter((order) => !order.orderKind && order.status !== "Orçamento" && !hidden.has(order.id) && sewingOrderShares(order, ledger).some(part => part.person === person))
    .sort(
      (a, b) =>
        millis(a.createdAt) - millis(b.createdAt) || a.id.localeCompare(b.id),
    )
    .map((order) => ({
      order,
      ...sewingOrderShares(order, ledger).find(part => part.person === person)!,
      excluded: ledger.excludedOrderIds?.includes(order.id) ?? false,
      cost: sewingShareCost(order, ledger, sewingOrderShares(order, ledger).find(part => part.person === person)!),
      paid: 0,
      offset: 0,
    }));
  let unallocated = 0, credit = 0;
  const apply = (row: (typeof rows)[number], amount: number, offset = false) => {
    const used = Math.min(Math.max(0, row.cost - row.paid - row.offset), amount);
    if (offset) row.offset += used;
    else row.paid += used;
    return amount - used;
  };
  for (const entry of confirmedEntries(orders, ledger).filter(
    (entry) => entry.person === person && (entry.kind === "payment" || entry.kind === "offset"),
  )) {
    const target = entry.orderId
      ? rows.find((row) => row.order.id === entry.orderId)
      : undefined;
    const rest = target ? apply(target, entry.amount, entry.kind === "offset") : entry.amount;
    if (entry.kind === "offset") credit += rest;
    else unallocated += rest;
  }
  for (const row of rows) {
    unallocated = apply(row, unallocated);
    credit = apply(row, credit, true);
  }
  return rows.map((row) => ({
    ...row,
    remaining: Math.round((row.cost - row.paid - row.offset) * 100) / 100,
  }));
}
export function sewingBills(orders: Order[], ledger: SewingLedger): Bill[] {
  return sewingBalances(orders, ledger)
    .filter((item) => item.balance > 0)
    .map((item) => ({
      id: "sewing-" + encodeURIComponent(item.person),
      description: "Costura · " + item.person,
      amount: item.balance,
      account: "business",
      billingType: "once",
      dueDay: 1,
      category: "Costura",
    }));
}
