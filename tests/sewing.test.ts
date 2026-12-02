import { test } from "node:test";
import assert from "node:assert/strict";
import {
  readSewing,
  sewingBalances,
  sewingOrderBalances,
  sewingBills,
  sewingEntriesForPeriod,
  sewingEntryTotals,
  sewingOrderShares,
  sewingInCustody,
  validateSewingMovement,
  sendSewingLot,
  mergeSewingShares,
  type SewingLedger,
} from "../app/sewing-model";
import type { Order } from "../app/order-model";
import { orderAlerts } from "../app/order-alerts";
import { operationCosts } from "../app/operations-data";

test("quotes create neither sewing charges nor production alerts until confirmed", () => {
  const quote: Order = {...orders[0],status:"Orçamento",dtfStatus:"pending"};
  const ledger=readSewing([]);
  assert.deepEqual(sewingBills([quote],ledger),[]);
  assert.deepEqual(orderAlerts([quote],[],[],[],ledger,String).get(quote.id),undefined);
  const confirmed: Order={...quote,status:"Aguardando material"};
  assert.equal(sewingBills([confirmed],ledger)[0].amount,64);
  assert.equal(orderAlerts([confirmed],[],[],[],ledger,String).get(quote.id)?.length,3);
});

test("excluded orders remain visible but do not contribute to sewing charges", () => {
  const ledger = {...readSewing([]), excludedOrderIds:["a"]};
  const rows = sewingOrderBalances(orders, ledger, "Zefa");
  assert.equal(rows.find(row => row.order.id === "a")?.excluded, true);
  assert.equal(rows.find(row => row.order.id === "a")?.remaining, 0);
  assert.equal(sewingBills(orders, ledger)[0].amount, 21);
  assert.equal(sewingBills(orders, {...ledger,excludedOrderIds:[]})[0].amount, 85);
});
const orders: Order[] = [
  {
    id: "a",
    customer: "Ana",
    product: "Camisa",
    quantity: 16,
    total: 100,
    paid: 0,
    status: "Produção",
    dueDate: "2026-11-20",
  },
  {
    id: "b",
    customer: "Bia",
    product: "Polo",
    quantity: 3,
    total: 100,
    paid: 0,
    status: "Produção",
    dueDate: "2026-11-20",
  },
];
test("only payments settle sewing orders and print credits are shown separately", () => {
  const ledger: SewingLedger = {
    people: ["Zefa"],
    assignments: {},
    rates: {},
    entries: [
      {
        id: "p",
        person: "Zefa",
        kind: "payment",
        amount: 10,
        quantity: 0,
        date: "2026-11-11",
      },
      {
        id: "s",
        person: "Zefa",
        kind: "print",
        amount: 8,
        quantity: 2,
        date: "2026-11-11",
        name: "Igreja",
      },
    ],
  };
  assert.deepEqual(
    sewingOrderBalances(orders, ledger, "Zefa").map((row) => row.remaining),
    [54, 21],
  );
  ledger.entries.push({
    id: "paid",
    person: "Zefa",
    kind: "payment",
    amount: 21,
    quantity: 0,
    date: "2026-11-11",
    orderId: "b",
  });
  assert.deepEqual(
    sewingOrderBalances(orders, ledger, "Zefa").map((row) => row.remaining),
    [54, 0],
  );
  assert.equal(sewingBills(orders, ledger)[0].amount, 54);
  assert.equal(sewingBalances(orders, ledger)[0].paid, 31);
  assert.equal(sewingBalances(orders, ledger)[0].printCredit, 8);
});
test("increasing a paid order quantity reopens just its difference", () => {
  const ledger: SewingLedger = {
    people: ["Zefa"],
    assignments: {},
    rates: {},
    entries: [
      {
        id: "paid",
        person: "Zefa",
        kind: "payment",
        amount: 64,
        quantity: 0,
        date: "2026-11-11",
        orderId: "a",
      },
    ],
  };
  assert.equal(sewingOrderBalances(orders, ledger, "Zefa")[0].remaining, 0);
  assert.equal(
    sewingOrderBalances(
      [{ ...orders[0], quantity: 17 }, orders[1]],
      ledger,
      "Zefa",
    )[0].remaining,
    4,
  );
});
test("printing greater than the amount due leaves all sewing charges pending", () => {
  const ledger: SewingLedger = {
    people: ["Zefa"],
    assignments: {},
    rates: {},
    entries: [
      {
        id: "print",
        person: "Zefa",
        kind: "print",
        amount: 100,
        quantity: 25,
        date: "2026-11-11",
      },
    ],
  };
  assert.equal(sewingBalances(orders, ledger)[0].balance, 85);
  assert.equal(sewingBalances(orders, ledger)[0].printCredit, 100);
  assert.equal(sewingBalances(orders, ledger)[0].paid, 0);
  assert.deepEqual(sewingOrderBalances(orders, ledger, "Zefa").map(row => row.remaining), [64, 21]);
  assert.equal(sewingBills(orders, ledger)[0].amount, 85);
  assert.equal(orderAlerts(orders, [], [], [], ledger, String).get("a")?.find(alert => alert.view === "costureiras")?.detail, "Zefa · 64 pendentes");
});

test("orders removed from the sewing list stay out of sewing bills and production alerts after reload", () => {
  const ledger = readSewing([{ id: "psyzon-sewing-ledger", content: JSON.stringify({ ...readSewing([]), hiddenOrderIds: ["a"] }) }]);
  assert.deepEqual(sewingOrderBalances(orders, ledger, "Zefa").map(row => row.order.id), ["b"]);
  assert.equal(sewingBills(orders, ledger)[0].amount, 21);
  assert.ok(!orderAlerts(orders, [], [], [], ledger, String).get("a")?.some(alert => alert.view === "costureiras"));
  assert.equal(orders[0].customer, "Ana");
});

test("historical totals filter by person, year and month and keep printing separate", () => {
  const base = { id: "entry", person: "Zefa", kind: "payment", quantity: 0, amount: 10, date: "2025-12-31" } as const;
  const entries: SewingLedger["entries"] = [
    base,
    { ...base, id: "feb", amount: 30, date: "2026-02-01" },
    { ...base, id: "nov", amount: 45, date: "2026-11-11" },
    { ...base, id: "print", kind: "print", amount: 8, date: "2026-11-11" },
    { ...base, id: "other", person: "Maria", amount: 100, date: "2026-11-11" },
  ];
  assert.deepEqual(sewingEntryTotals(sewingEntriesForPeriod(entries, "Zefa")), { paid: 85, printCredit: 8, offsets: 0 });
  assert.deepEqual(sewingEntryTotals(sewingEntriesForPeriod(entries, "Zefa", "2026")), { paid: 75, printCredit: 8, offsets: 0 });
  assert.deepEqual(sewingEntryTotals(sewingEntriesForPeriod(entries, "Zefa", "2026-11")), { paid: 45, printCredit: 8, offsets: 0 });
  assert.deepEqual(sewingEntryTotals(sewingEntriesForPeriod(entries, "Zefa", "2026-12")), { paid: 0, printCredit: 0, offsets: 0 });
  assert.deepEqual(sewingEntryTotals(sewingEntriesForPeriod(entries, undefined, "2026")), { paid: 175, printCredit: 8, offsets: 0 });
});
test("renaming the default seamstress survives reload and applies to new orders", () => {
  const ledger = readSewing([
    {
      id: "psyzon-sewing-ledger",
      content: JSON.stringify({
        people: ["Maria"],
        defaultPerson: "Maria",
        assignments: {},
        rates: {},
        entries: [],
      }),
    },
  ]);
  assert.deepEqual(ledger.people, ["Maria"]);
  assert.equal(sewingBalances(orders, ledger)[0].total, 85);
});

test("manual settlements consume print credit and debt without creating a cash payment", () => {
  const ledger: SewingLedger = { people: ["Zefa"], assignments: {}, rates: {}, entries: [
    { id: "print", person: "Zefa", kind: "print", quantity: 25, amount: 100, date: "2026-11-01" },
    { id: "offset", person: "Zefa", kind: "offset", quantity: 0, amount: 40, date: "2026-11-02" },
  ] };
  assert.equal(sewingBalances(orders, ledger)[0].printCredit, 60);
  assert.equal(sewingBalances(orders, ledger)[0].balance, 45);
  assert.equal(sewingBalances(orders, ledger)[0].paid, 0);
  assert.deepEqual(sewingOrderBalances(orders, ledger, "Zefa").map(row => [row.remaining, row.offset]), [[24,40],[21,0]]);
  ledger.entries = ledger.entries.filter(item => item.id !== "offset");
  assert.equal(sewingBalances(orders, ledger)[0].balance, 85);
  assert.equal(sewingBalances(orders, ledger)[0].printCredit, 100);
});

test("physical custody accepts partial returns and rejects returns or sends exceeding available pieces", async () => {
  const { validateSewingMovement, sewingInCustody } = await import("../app/sewing-model");
  const ledger = { ...readSewing([]), movements: [{ id: "sent", person: "Zefa", orderId: "a", kind: "sent" as const, quantity: 16, date: "2026-11-01", deadline: "2026-11-12" }] };
  const returned = { id: "returned", person: "Zefa", orderId: "a", kind: "returned" as const, quantity: 10, date: "2026-11-02" };
  assert.doesNotThrow(() => validateSewingMovement(ledger, orders, returned, "2026-11-12"));
  assert.throws(() => validateSewingMovement(ledger, orders, { ...returned, quantity: 17 }, "2026-11-12"));
  assert.throws(() => validateSewingMovement(ledger, orders, { ...returned, kind: "sent", quantity: 1 }, "2026-11-12"));
  ledger.movements.push(returned);
  assert.deepEqual(sewingInCustody(ledger.movements, "a", "Zefa"), { sent: 16, returned: 10, remaining: 6 });
});

const lotOrder: Order = { ...orders[0], id: "ana-103", customer: "ANA ATAIDE", quantity: 103, checklistPoloQuantity: 0 };
const lotLedger = (): SewingLedger => ({ ...readSewing([]), people: ["Zefa", "Nena"] });
const lot14 = { from: "Zefa", poloQuantity: 0, movement: { id: "lot-14", orderId: lotOrder.id, person: "Nena", kind: "sent" as const, quantity: 14, date: "2026-12-01", deadline: "2026-12-05" } };

test("sending 14 of 103 to Nena leaves 89 with Zefa and preserves total cost everywhere", () => {
  const before = lotLedger();
  const ledger = sendSewingLot(before, [lotOrder], lot14, "2026-12-02");
  assert.equal(before.allocations, undefined);
  assert.deepEqual(sewingOrderShares(lotOrder, ledger), [{ person: "Nena", quantity: 14, poloQuantity: 0 }, { person: "Zefa", quantity: 89, poloQuantity: 0 }]);
  assert.deepEqual(sewingBalances([lotOrder], ledger).map(row => [row.person, row.total, row.balance]), [["Zefa", 356, 356], ["Nena", 56, 56]]);
  assert.equal(sewingBills([lotOrder], ledger).reduce((sum, item) => sum + item.amount, 0), 412);
  assert.equal(operationCosts([lotOrder], [{ id: "psyzon-sewing-ledger", content: JSON.stringify(ledger) }] as Parameters<typeof operationCosts>[1], [], []).sewing.get(lotOrder.id), 412);
  assert.deepEqual(sewingInCustody(ledger.movements!, lotOrder.id, "Nena"), { sent: 14, returned: 0, remaining: 14 });
  assert.deepEqual(sewingInCustody(ledger.movements!, lotOrder.id, "Zefa"), { sent: 0, returned: 0, remaining: 0 });
  const reloaded = readSewing([{ id: "psyzon-sewing-ledger", content: JSON.stringify(ledger) }]);
  assert.deepEqual(sewingOrderShares(lotOrder, reloaded), sewingOrderShares(lotOrder, ledger));
  assert.equal(sewingOrderBalances([lotOrder], reloaded, "Nena")[0].quantity, 14);
  assert.deepEqual(sendSewingLot(reloaded, [lotOrder], lot14, "2026-12-02"), reloaded);
});

test("partial returns track remaining pieces without settling or recharging them", () => {
  let ledger = sendSewingLot(lotLedger(), [lotOrder], lot14, "2026-12-02");
  const returned = { ...lot14.movement, id: "returned-10", kind: "returned" as const, quantity: 10, date: "2026-12-02" };
  validateSewingMovement(ledger, [lotOrder], returned, "2026-12-02");
  ledger = { ...ledger, movements: [...ledger.movements!, returned] };
  assert.equal(sewingInCustody(ledger.movements!, lotOrder.id, "Nena").remaining, 4);
  assert.equal(sewingOrderBalances([lotOrder], ledger, "Nena")[0].remaining, 56);
  assert.deepEqual(ledger.entries, []);
  assert.throws(() => validateSewingMovement(ledger, [lotOrder], { ...returned, quantity: 5 }, "2026-12-02"), /retorno/);
  assert.throws(() => validateSewingMovement(ledger, [lotOrder], { ...returned, kind: "sent", quantity: 1 }, "2026-12-02"), /envio/);
  assert.throws(() => sendSewingLot(ledger, [lotOrder], { ...lot14, from: "Nena", movement: { ...lot14.movement, id: "reassign-return", person: "Zefa", quantity: 1 } }, "2026-12-02"), /disponíveis/);
});

test("additional lots accumulate once and recipient payments remain independent", () => {
  let ledger = sendSewingLot(lotLedger(), [lotOrder], lot14, "2026-12-02");
  ledger = sendSewingLot(ledger, [lotOrder], { ...lot14, movement: { ...lot14.movement, id: "next-6", quantity: 6 } }, "2026-12-02");
  ledger.entries.push({ id: "pay-nena", person: "Nena", orderId: lotOrder.id, kind: "payment", quantity: 0, amount: 80, date: "2026-12-02" });
  assert.deepEqual(sewingBalances([lotOrder], ledger).map(row => [row.person, row.balance]), [["Zefa", 332], ["Nena", 0]]);
  assert.equal(sewingOrderBalances([lotOrder], ledger, "Nena")[0].quantity, 20);
  assert.equal(sewingInCustody(ledger.movements!, lotOrder.id, "Nena").remaining, 20);
});

test("mixed polo lots preserve collars, automatic tariffs and total costs after checklist changes", () => {
  const order = { ...lotOrder, quantity: 14, checklistPoloQuantity: 13 };
  const ledger = sendSewingLot(lotLedger(), [order], { ...lot14, poloQuantity: 4, movement: { ...lot14.movement, quantity: 5 } }, "2026-12-02");
  assert.deepEqual(sewingBalances([order], ledger).map(row => row.total), [63, 32]);
  assert.equal(sewingOrderShares(order, ledger).reduce((sum, share) => sum + share.poloQuantity, 0), 13);
  const changed = { ...order, checklistPoloQuantity: 12 };
  assert.equal(sewingBills([changed], ledger).reduce((sum, row) => sum + row.amount, 0), 92);
  const reduced = { ...order, quantity: 3, checklistPoloQuantity: 2 };
  assert.equal(sewingOrderShares(reduced, ledger).reduce((sum, share) => sum + share.quantity, 0), 3);
  assert.equal(sewingBalances([reduced], ledger).reduce((sum, row) => sum + row.total, 0), 18);
});

test("lot validation rejects invalid, stale, excluded, quoted or already paid transfers", () => {
  for (const quantity of [0, -1, 104, 1.5]) assert.throws(() => sendSewingLot(lotLedger(), [lotOrder], { ...lot14, movement: { ...lot14.movement, quantity } }, "2026-12-02"));
  for (const source of [{ ...lotOrder, status: "Orçamento" }, { ...lotOrder, orderKind: "repair" }] as Order[]) assert.throws(() => sendSewingLot(lotLedger(), [source], lot14, "2026-12-02"));
  for (const ledger of [{ ...lotLedger(), hiddenOrderIds: [lotOrder.id] }, { ...lotLedger(), excludedOrderIds: [lotOrder.id] }]) assert.throws(() => sendSewingLot(ledger, [lotOrder], lot14, "2026-12-02"));
  assert.throws(() => sendSewingLot(lotLedger(), [lotOrder], { ...lot14, movement: { ...lot14.movement, date: "2026-12-03" } }, "2026-12-02"));
  const paid = { ...lotLedger(), entries: [{ id: "paid", kind: "payment" as const, person: "Zefa", quantity: 0, amount: 400, date: "2026-12-01", orderId: lotOrder.id }] };
  assert.throws(() => sendSewingLot(paid, [lotOrder], lot14, "2026-12-02"), /pagamento ou acerto/);
  assert.throws(() => sendSewingLot(lotLedger(), [{ ...lotOrder, quantity: 10 }], lot14, "2026-12-02"), /disponíveis/);
});

test("merging seamstresses combines allocations while preserving main assignment and manual rates", () => {
  const ledger = sendSewingLot({ ...lotLedger(), rates: { [lotOrder.id]: 7 } }, [{ ...lotOrder, checklistPoloQuantity: undefined }], lot14, "2026-12-02");
  assert.equal(sewingBills([{ ...lotOrder, checklistPoloQuantity: undefined }], ledger).reduce((sum, row) => sum + row.amount, 0), 721);
  const allocations = mergeSewingShares(ledger.allocations![lotOrder.id], "Nena", "Zefa");
  assert.deepEqual(sewingOrderShares(lotOrder, { ...ledger, people: ["Zefa"], allocations: { [lotOrder.id]: allocations } }), [{ person: "Zefa", quantity: 103, poloQuantity: 0 }]);
});

test("already shipped polos cannot be assigned again in a new lot", () => {
  const order = { ...lotOrder, quantity: 10, checklistPoloQuantity: 5 };
  const sent = sendSewingLot(lotLedger(), [order], { from: "Zefa", poloQuantity: 5, movement: { ...lot14.movement, person: "Zefa", quantity: 5 } }, "2026-12-02");
  assert.throws(() => sendSewingLot(sent, [order], { ...lot14, poloQuantity: 1, movement: { ...lot14.movement, id: "another", quantity: 1 } }, "2026-12-02"), /já foram enviadas/);
  const normal = sendSewingLot(sent, [order], { ...lot14, movement: { ...lot14.movement, id: "normals", quantity: 5 } }, "2026-12-02");
  assert.deepEqual(sewingOrderShares(order, normal), [{ person: "Nena", quantity: 5, poloQuantity: 0 }, { person: "Zefa", quantity: 5, poloQuantity: 5 }]);
});
