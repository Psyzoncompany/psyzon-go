import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isChildShirt,
  poloPieces,
  readShirtMix,
  shirtOrderPrice,
  shirtTotal,
  validateShirtPrice,
  validateShirtOrderPrice,
} from "../app/order-pricing";
import { synchronizedOrderQuantities } from "../app/order-quantity-sync";
import { customerBalances, customerReceipt } from "../app/finance-model";
import { documentPrefix, type BusinessNote } from "../app/notes-model";
import type { Order } from "../app/order-model";
import { suggestedShirtPrice } from "../app/order-pricing";

test("negotiated totals retain adult and child prices, exact cents and linked quantity recalculation", () => {
  const input = { quantity: 39, childQuantity: 12, unitPrice: 40, childUnitPrice: 40, shirtType: "standard" as const, totalAdjustment: -10.01 };
  assert.equal(shirtOrderPrice(input).total, 1549.99);
  validateShirtOrderPrice(input);
  assert.equal(shirtOrderPrice({ ...input, quantity: 40 }).total, 1589.99);
  assert.equal(shirtOrderPrice({ ...input, childUnitPrice: 35 }).total, 1489.99);
  assert.equal(shirtOrderPrice({ ...input, totalAdjustment: 10.01 }).total, 1570.01);
  assert.equal(shirtOrderPrice({ ...input, totalAdjustment: -2000 }).total, 0);
  for (const totalAdjustment of [NaN, Infinity, -Infinity, 100000001, -100000001]) assert.throws(() => validateShirtOrderPrice({ ...input, totalAdjustment }));
});
import { sewingBalances, readSewing, sewingOrderBalances, sewingBills } from "../app/sewing-model";
import { productionOrderDefaults } from "../app/production-order-defaults";
test("custom child prices preserve the default discount and support free items", () => {
  assert.equal(shirtTotal(45, 17, 3), 750);
  assert.equal(shirtTotal(45, 17, 3, 35), 735);
  assert.equal(shirtTotal(60, 17, 3, 0), 840);
  assert.throws(() => validateShirtPrice(45, 17, 3, -1));
});
test("quantity brackets follow the price table and preserve manual overrides", () => {
  assert.deepEqual(
    [1, 2, 3, 5, 6, 20, 21].map(suggestedShirtPrice),
    [55, 55, 50, 50, 45, 45, 50],
  );
  const auto: Order = {
    id: "price",
    customer: "Ana",
    product: "Camisas",
    quantity: 21,
    total: 0,
    paid: 0,
    dueDate: "2026-11-20",
    status: "Produção",
    unitPrice: 45,
    pricingMode: "quantity",
  };
  assert.equal(synchronizedOrderQuantities([auto], [], [])[0].total, 1050);
  assert.equal(
    synchronizedOrderQuantities([{ ...auto, pricingMode: "manual" }], [], [])[0]
      .total,
    945,
  );
  const changed = synchronizedOrderQuantities(
    [{ ...auto, id: "a", quantity: 20 }],
    [note(Array(21).fill("M"))],
    [],
  )[0];
  assert.equal(changed.unitPrice, 50);
  assert.equal(changed.total, 1050);
});
const order: Order = {
  id: "a",
  customer: "Ana",
  product: "Camisa",
  quantity: 10,
  unitPrice: 30,
  childQuantity: 2,
  total: 290,
  paid: 100,
  dueDate: "2026-11-20",
  status: "Produção",
};
const note = (sizes: string[]): BusinessNote => ({
  id: "n",
  title: "Ana",
  category: "Produção",
  pinned: false,
  content:
    documentPrefix +
    JSON.stringify({
      version: 2,
      status: "active",
      orderId: "a",
      customerId: "",
      blocks: [],
      productionChecklist: {
        client: "Ana",
        deadline: "",
        notes: "",
        warnings: [],
        rows: sizes.map((size, i) => ({
          id: String(i),
          size,
          model: "A confirmar",
          name: "Sem nome",
          done: false,
        })),
      },
    }),
});
test("manual order quantities survive linked checklists and reload without deleting names", () => {
  const source: Order = { ...order, quantity: 12, childQuantity: 3, childUnitPrice: 20, quantityOverride: { checklistQuantity: 10, checklistChildQuantity: 2 } };
  const linked = note(["10anos", "12anos", ...Array(8).fill("M")]);
  const snapshot = linked.content;
  const effective = synchronizedOrderQuantities([source], [linked], [])[0];
  assert.equal(effective.quantity, 12);
  assert.equal(effective.childQuantity, 3);
  assert.equal(effective.checklistQuantity, 10);
  assert.equal(effective.checklistChildQuantity, 2);
  assert.equal(effective.total, 330);
  assert.equal(sewingBalances([effective], readSewing([]))[0].total, 48);
  assert.equal(customerBalances([], [effective])[0].pending, 230);
  assert.equal(linked.content, snapshot);
  const reloaded = synchronizedOrderQuantities(JSON.parse(JSON.stringify([source])), [linked], [])[0];
  assert.equal(reloaded.quantity, 12);
  const expanded = synchronizedOrderQuantities([source], [note(["10anos", "12anos", ...Array(9).fill("M")])], [])[0];
  assert.equal(expanded.quantity, 11);
  assert.equal(expanded.childQuantity, 2);
  const changedChildren = synchronizedOrderQuantities([source], [note(["10anos", ...Array(9).fill("M")])], [])[0];
  assert.equal(changedChildren.childQuantity, 1);
  assert.equal(synchronizedOrderQuantities([{ ...source, quantityOverride: null }], [linked], [])[0].quantity, 10);
  assert.equal(synchronizedOrderQuantities([source], [], [])[0].quantity, 12);
});

test("manual quantity changes retain collar exceptions and scale sewing costs", () => {
  const linked = note(["M", "M", "G"]);
  const document = JSON.parse(linked.content.slice(documentPrefix.length));
  document.productionChecklist.defaultCollar = "polo";
  document.productionChecklist.rows[0].collar = "common";
  linked.content = documentPrefix + JSON.stringify(document);
  const source: Order = { ...order, quantity: 4, childQuantity: 0, shirtType: "polo", quantityOverride: { checklistQuantity: 3, checklistChildQuantity: 0 } };
  const effective = synchronizedOrderQuantities([source], [linked], [])[0];
  assert.equal(effective.checklistPoloQuantity, 3);
  assert.equal(sewingBalances([effective], readSewing([]))[0].total, 25);
});

test("child models and ages get the discount without treating adult numeric sizes as children", () => {
  assert.ok(isChildShirt({ model: "Infantil", size: "G" }));
  assert.ok(isChildShirt({ model: "A confirmar", size: "10anos" }));
  assert.equal(isChildShirt({ model: "Masculina", size: "42" }), false);
  assert.equal(shirtTotal(30, 10, 2), 290);
  assert.equal(shirtTotal(29.99, 3, 1), 84.97);
  assert.equal(shirtTotal(3, 1, 1), 0);
  assert.throws(() => validateShirtPrice(30, 2, 3));
});

test("adult baby look fits never add child pieces or child discounts", () => {
  for (const model of ["Baby look", "Modelo baby look*", "BABY-LOOK", "babylook", "Feminina baby look"]) {
    for (const size of ["P", "M", "G", "GG"]) assert.equal(isChildShirt({ model, size }), false);
  }
  for (const model of ["Infantil", "Criança", "Crianças", "Kids", "Bebê", "Baby", "Baby look infantil"]) assert.equal(isChildShirt({ model, size: "M" }), true);
  const linked = note(Array(39).fill("M"));
  const document = JSON.parse(linked.content.slice(documentPrefix.length));
  document.productionChecklist.rows.forEach((row: { model: string }, i: number) => { row.model = i < 27 ? "Modelo tradicional*" : "Modelo baby look*"; });
  linked.content = documentPrefix + JSON.stringify(document);
  const source: Order = { ...order, quantity: 39, unitPrice: 40, childUnitPrice: 35, childQuantity: 0, total: 1560 };
  const effective = synchronizedOrderQuantities([source], [linked], [])[0];
  assert.equal(effective.quantity, 39);
  assert.equal(effective.childQuantity, 0);
  assert.equal(effective.checklistChildQuantity, 0);
  assert.equal(effective.total, 1560);
  assert.equal(customerBalances([], [effective])[0].pending, 1460);
  assert.equal(document.productionChecklist.rows.length, 39);
});
test("adding adult or child pieces changes total and receivable, then removing the checklist restores registered quantities", () => {
  const adult = synchronizedOrderQuantities(
    [order],
    [note([...Array(10).fill("M"), "10anos", "12anos"])],
    [],
  )[0];
  assert.equal(adult.quantity, 12);
  assert.equal(adult.childQuantity, 2);
  assert.equal(adult.total, 350);
  const children = synchronizedOrderQuantities(
    [order],
    [note(["M", "M", "8anos"])],
    [],
  )[0];
  assert.equal(children.total, 85);
  assert.equal(synchronizedOrderQuantities([order], [], [])[0].total, 290);
  const customer = { id: "c", name: "Ana", phone: "" };
  assert.equal(customerBalances([customer], [adult])[0].pending, 250);
  assert.equal(customerReceipt(customer, [adult]).amount, 250);
});
test("legacy manual totals stay unchanged until a unit price is supplied", () => {
  const legacy = { ...order, unitPrice: undefined, total: 500 };
  assert.equal(
    synchronizedOrderQuantities([legacy], [note(["M", "M", "10anos"])], [])[0]
      .total,
    500,
  );
});
test("polo adds fifteen to adult and child prices and uses the seven-real sewing rate", () => {
  const polo = { ...order, unitPrice: 45, shirtType: "polo" as const };
  assert.equal(synchronizedOrderQuantities([polo], [], [])[0].total, 590);
  assert.equal(sewingBalances([polo], readSewing([]))[0].total, 70);
});

test("V neck survives order forms and keeps the common collar prices and sewing cost", () => {
  const form = new FormData();
  form.set("shirtType", "v");
  const mix = readShirtMix(form);
  assert.deepEqual(mix, { shirtType: "v", poloQuantity: null });
  const v = { ...order, ...mix, unitPrice: 45 };
  const common = { ...v, shirtType: "standard" as const };
  assert.deepEqual(shirtOrderPrice(v), shirtOrderPrice(common));
  assert.equal(poloPieces(v), 0);
  assert.doesNotThrow(() => validateShirtOrderPrice(v));
  const effective = synchronizedOrderQuantities([v], [], [])[0];
  assert.equal(effective.shirtType, "v");
  assert.equal(sewingBalances([effective], readSewing([]))[0].total, order.quantity * 4);
});

test("mixed orders price each polo separately and apply the matching sewing rates", () => {
  const form = new FormData();
  form.set("shirtType", "mixed");
  form.set("poloQuantity", "13");
  const pricing = { ...order, ...readShirtMix(form), unitPrice: 45, quantity: 14, childQuantity: 0 };
  validateShirtOrderPrice(pricing);
  assert.equal(shirtOrderPrice(pricing).total, 825);
  assert.equal(shirtOrderPrice({ ...pricing, childQuantity: 2, childUnitPrice: 35 }).total, 805);
  const effective = synchronizedOrderQuantities([pricing], [], [])[0];
  assert.equal(effective.total, 825);
  const ledger = readSewing([]);
  assert.equal(sewingBalances([effective], ledger)[0].total, 95);
  assert.equal(sewingOrderBalances([effective], ledger, "Zefa")[0].cost, 95);
  assert.equal(sewingBalances([effective], { ...ledger, rates: { [order.id]: 4 } })[0].total, 56);
  const smaller = synchronizedOrderQuantities([pricing], [note(Array(12).fill("M"))], [])[0];
  assert.equal(poloPieces(smaller), 12);
  assert.equal(smaller.total, 720);
  const expanded = synchronizedOrderQuantities([pricing], [note(Array(15).fill("M"))], [])[0];
  assert.equal(poloPieces(expanded), 13);
  assert.equal(expanded.total, 870);
  assert.throws(() => validateShirtOrderPrice({ ...pricing, poloQuantity: 15 }), /gola polo/);
  assert.throws(() => validateShirtOrderPrice({ ...pricing, poloQuantity: null }), /gola polo/);
});

test("checklist collars update sewing debt across default, individual and paid pieces", () => {
  const source = { ...order, quantity: 14, childQuantity: 0, unitPrice: 45, shirtType: "polo" as const };
  const linked = note(Array(14).fill("M"));
  const document = JSON.parse(linked.content.slice(documentPrefix.length));
  const snapshot = () => ({ ...linked, content: documentPrefix + JSON.stringify(document) });
  document.productionChecklist.defaultCollar = "polo";
  document.productionChecklist.rows[9].collar = "common";
  const ledger = { ...readSewing([]), rates: { a: 4 }, entries: [{ id: "paid", person: "Zefa", kind: "payment" as const, amount: 50, quantity: 0, date: "2026-11-28", orderId: "a" }] };
  const synchronize = () => synchronizedOrderQuantities([source], [snapshot()], []);
  const initial = synchronize();
  assert.equal(initial[0].checklistPoloQuantity, 13);
  assert.equal(initial[0].shirtType, source.shirtType);
  assert.equal(initial[0].total, 840);
  assert.equal(sewingOrderBalances(initial, ledger, "Zefa")[0].cost, 95);
  assert.equal(sewingOrderBalances(initial, ledger, "Zefa")[0].remaining, 45);
  assert.equal(sewingBills(initial, ledger)[0].amount, 45);
  document.productionChecklist.rows[0].collar = "common";
  assert.equal(sewingBills(synchronize(), ledger)[0].amount, 42);
  document.productionChecklist.defaultCollar = "common";
  assert.equal(synchronize()[0].checklistPoloQuantity, 0);
  assert.equal(sewingBills(synchronize(), ledger)[0].amount, 6);
  document.productionChecklist.rows[1].collar = "polo";
  assert.equal(sewingBills(synchronize(), ledger)[0].amount, 9);
  assert.equal(sewingBills(synchronize(), { ...ledger, excludedOrderIds: ["a"] }).length, 0);
  delete document.productionChecklist.defaultCollar;
  for (const row of document.productionChecklist.rows) delete row.collar;
  const legacy = synchronizedOrderQuantities(initial, [snapshot()], []);
  assert.equal(legacy[0].checklistPoloQuantity, undefined);
  assert.equal(sewingOrderBalances(legacy, ledger, "Zefa")[0].cost, 56);
  assert.equal(synchronizedOrderQuantities(initial, [], [])[0].checklistPoloQuantity, undefined);
});

test("V neck checklist pieces use the normal sewing rate and keep only actual polos at seven", () => {
  const linked = note(Array(3).fill("M"));
  const document = JSON.parse(linked.content.slice(documentPrefix.length));
  document.productionChecklist.defaultCollar = "v";
  document.productionChecklist.rows[1].collar = "polo";
  const [effective] = synchronizedOrderQuantities([{ ...order, quantity: 3, childQuantity: 0, unitPrice: 45 }], [{ ...linked, content: documentPrefix + JSON.stringify(document) }], []);
  assert.equal(effective.checklistPoloQuantity, 1);
  assert.equal(sewingBills([effective], readSewing([]))[0].amount, 15);
});

test("automatic Kanban collar changes use the same defaults in sewing calculations and preserve per-piece exceptions", () => {
  const source = { ...order, quantity: 3, childQuantity: 0, unitPrice: 45, shirtType: "v" as const };
  const linked = note(Array(3).fill("M"));
  const document = JSON.parse(linked.content.slice(documentPrefix.length));
  document.productionChecklist = productionOrderDefaults(document.productionChecklist, source);
  document.productionChecklist.rows[0].collar = "common";
  const saved = { ...linked, content: documentPrefix + JSON.stringify(document) };
  const initial = synchronizedOrderQuantities([source], [saved], []);
  assert.equal(initial[0].checklistPoloQuantity, 0);
  assert.equal(sewingBills(initial, readSewing([]))[0].amount, 12);
  const changed = synchronizedOrderQuantities([{ ...source, shirtType: "polo" }], [saved], []);
  assert.equal(changed[0].checklistPoloQuantity, 2);
  assert.equal(sewingBills(changed, readSewing([]))[0].amount, 18);
});

test("repair fees stay manual and collection orders affect receivables without adding sewing costs", async () => {
  const { readSpecialOrder } = await import("../app/special-order");
  const { customerBalances } = await import("../app/finance-model");
  const { sewingBills } = await import("../app/sewing-model");
  const form = new FormData();
  form.set("product", "Conserto");
  form.set("quantity", "3");
  form.set("total", "24.50");
  form.set("dueDate", "2026-12-10");
  const repair = { ...readSpecialOrder(form, "repair"), customer: "Ana", id: "r", status: "Produção" as const, paid: 0 };
  form.set("product", "Cobrança");
  form.set("total", "100");
  const collection = { ...readSpecialOrder(form, "collection"), customer: "Ana", id: "c", status: "Pronto" as const, paid: 25 };
  const orders = [repair, collection];
  assert.equal(collection.quantity, 0);
  assert.equal(collection.dueDate, "");
  assert.equal(customerBalances([{ id: "ana", name: "Ana", phone: "" }], orders)[0].pending, 99.50);
  assert.deepEqual(sewingBills(orders, { people: ["Zefa"], entries: [], assignments: {}, rates: {} }), []);
});
