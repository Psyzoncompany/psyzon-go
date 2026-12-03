import assert from "node:assert/strict";
import { orderReceipt } from "../app/order-receipt";
import test from "node:test";
import { billDueDate, billIsSettled, billPaymentId, billReversal, billSettlementAfterEdit, currentBillExpense, customerAdjustments, customerBalances, customerReceipt, financialSummary, nextMonthPayables, orderReceivables, type Bill } from "../app/finance-model";
import { noteFromHash, viewFromHash } from "../app/useViewHistory";
import { dtfAlertDays, nextOrderStatus, normalizeOrderStatus, orderStatuses, type Order } from "../app/order-model";
import { changeDtfPrints, dtfForCustomer, dtfOverdue, dtfPending, dtfPhotos, dtfTitle, dtfTotal, packDtfPhotos, readDtfPrints, validateDtf, type DtfInput, type DtfPrint } from "../app/dtf-model";
import { dtfDeadline, dtfSourceOrderId, indexDtfCustomerLinks, missingProductionDtf } from "../app/dtf-links";
import { synchronizedOrderPhotos, notePhotoOrderId } from "../app/order-photo-sync";
import { synchronizedOrderQuantities } from "../app/order-quantity-sync";
import { customerRefund } from "../app/finance-model";
import { urgentOrder } from "../app/order-model";
import { forecastMaterial, extraFabricKg } from "../app/material-forecast";
import type { NoteMaterial } from "../app/notes-model";
import { queueFinanceIntent, readFinanceIntents, receiptOrderState, updateFinanceIntent, type FinanceIntent } from "../app/offline-finance";

test("direct order receipts add only the new payment and preserve other orders and customer adjustments", () => {
  const order: Order = { id: "first", customer: "Ana", product: "Camisas", quantity: 10, total: 500, paid: 100, status: "Produção", dueDate: "2026-12-20" };
  const other = { ...order, id: "second", paid: 0 };
  const customer = { id: "ana", name: "Ana", phone: "", pendingAdjustment: -50 };
  const input = { id: "receipt-1", amount: 75.25, date: "2026-12-02" };
  const result = orderReceipt([order, other], customer, order.id, input, "2026-12-03");
  assert.deepEqual(result, { amount: 75.25, paid: 175.25, total: 500, remaining: 324.75 });
  assert.equal(order.paid, 100);
  assert.equal(other.paid, 0);
  assert.equal(customer.pendingAdjustment, -50);
  assert.equal(customerBalances([customer], [{ ...order, paid: result.paid }, other])[0].pending, 774.75);
  assert.equal(orderReceipt([order], undefined, order.id, { ...input, amount: 400 }, "2026-12-03").remaining, 0);
  assert.throws(() => orderReceipt([order], { ...customer, pendingAdjustment: -380 }, order.id, { ...input, amount: 21 }, "2026-12-03"), /saldo/);
});

test("direct receipts reject overpayment, quotes, archived customers and invalid dates or values", () => {
  const order: Order = { id: "one", customer: "Ana", product: "Conserto", quantity: 1, total: 100, paid: 50, status: "Produção", dueDate: "2026-12-20" };
  const input = { id: "receipt-1", amount: 10, date: "2026-12-03" };
  const receive = (patch: Partial<typeof input>) => orderReceipt([order], undefined, order.id, { ...input, ...patch }, "2026-12-03");
  for (const amount of [0, -1, NaN, Infinity, 50.01, .001, 100000001]) assert.throws(() => receive({ amount }));
  for (const date of ["2026-12-04", "2026-02-30", "", "03/12/2026"]) assert.throws(() => receive({ date }));
  assert.throws(() => receive({ id: "../bad" }));
  assert.throws(() => orderReceipt([{ ...order, status: "Orçamento" }], undefined, order.id, input, "2026-12-03"), /Confirme/);
  assert.throws(() => orderReceipt([order], { id: "ana", name: "Ana", phone: "", archived: true }, order.id, input, "2026-12-03"));
  assert.throws(() => orderReceipt([{ ...order, paid: 100 }], undefined, order.id, input, "2026-12-03"));
  assert.throws(() => orderReceipt([], undefined, order.id, input, "2026-12-03"), /excluído/);
  assert.equal(orderReceipt([{ ...order, orderKind: "collection", quantity: 0, status: "Pronto", dueDate: "" }], undefined, order.id, input, "2026-12-03").paid, 60);
});

test("the offline financial queue survives reads, isolates accounts and keeps conflicts for review", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const records: Record<string, string> = Object.create(null);
  const storage = Object.defineProperties(records, {
    getItem: { value: (key: string) => records[key] ?? null },
    setItem: { value: (key: string, value: string) => { records[key] = value; } },
    removeItem: { value: (key: string) => { delete records[key]; } },
  });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  try {
    const order = { id: "a", total: 50, paid: 20, status: "Produção" } as Order;
    const intent: FinanceIntent = { id: "one", kind: "receipt", customerId: "client", amount: 30,
      date: "2026-11-18", label: "Recebimento", orderState: receiptOrderState([order]) };
    const duplicate = { ...intent, id: "two" };
    assert.equal(queueFinanceIntent("owner", intent), true);
    assert.equal(queueFinanceIntent("owner", duplicate), false);
    assert.deepEqual(readFinanceIntents("another-owner"), []);
    updateFinanceIntent("owner", duplicate);
    assert.deepEqual(readFinanceIntents("owner"), [intent]);
    const storedKey = Object.keys(records)[0];
    storage.setItem(storedKey, JSON.stringify({ ...intent, includeBalance: true }));
    assert.equal(readFinanceIntents("owner")[0].id, intent.id);
    assert.notEqual(intent.orderState, receiptOrderState([{ ...order, paid: 25 }]));
    updateFinanceIntent("owner", intent, "O saldo mudou.");
    assert.equal(readFinanceIntents("owner")[0].error, "O saldo mudou.");
    updateFinanceIntent("owner", intent);
    assert.deepEqual(readFinanceIntents("owner"), []);
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});

test("credit compensates new orders and refunds only unused funds", () => {
  const customer={id:"c",name:"Ana",phone:""};
  const reduced={id:"o",customer:"Ana",total:80,paid:100};
  assert.equal(customerBalances([customer],[reduced])[0].credit,20);
  const next={id:"n",customer:"Ana",total:10,paid:0};
  assert.equal(customerBalances([customer],[reduced,next])[0].credit,10);
  const refund=customerRefund(10,[reduced,next]);
  assert.deepEqual(refund,[{id:"o",paid:90,amount:10}]);
  assert.equal(customerBalances([customer],[{...reduced,paid:90},next])[0].credit,undefined);
  assert.equal(customerReceipt(customer,[reduced,{...next,total:30}]).amount,10);
});
test("material forecast scales without changing its saved purchase quantities", () => {
  const material={id:"m",fabricKg:2,fabricCost:80,ribanaKg:.1,ribanaCost:5,poloUnits:0,totalCost:85,orderQuantityBaseline:10} as NoteMaterial;
  assert.equal(forecastMaterial(material,15).totalCost,127.5);
  assert.equal(extraFabricKg(material,15),1);
  assert.equal(material.fabricKg,2);
});
test("orders due in two days or overdue are urgent", () => {
  assert.ok(urgentOrder({dueDate:"2026-11-13",status:"Produção"},"2026-11-11"));
  assert.ok(!urgentOrder({dueDate:"2026-11-14",status:"Produção"},"2026-11-11"));
  assert.ok(!urgentOrder({dueDate:"2026-11-11",status:"Entregue"},"2026-11-11"));
});
import { documentPrefix, type BusinessNote } from "../app/notes-model";
import { fabricHistoryEntry, historyDate, historyRows, historyTotals, legacyFabricPurchases, materialHistoryId, pendingFabric, type HistoryEntry } from "../app/history-model";

test("order photos share one source, recover legacy photos and keep removal and order identity", () => {
  const order: Order = { id: "one", customer: "ANA", product: "Camisa", quantity: 1, total: 0, paid: 0, dueDate: "2026-12-01", status: "Produção" };
  const customers = [{ id: "ana", name: "ANA" }];
  const note: BusinessNote = { id: "note", title: "Lista", category: "Produção", pinned: false, productionPhotoData: "legacy", content: documentPrefix + JSON.stringify({ version: 2, blocks: [], status: "active", orderId: "one", customerId: "ana" }) };
  assert.equal(synchronizedOrderPhotos([order], [note], [], customers)[0].photoData, "legacy");
  assert.equal(synchronizedOrderPhotos([{ ...order, photoData: "current" }], [note], [], customers)[0].photoData, "current");
  assert.equal(synchronizedOrderPhotos([{ ...order, photoData: "" }], [note], [], customers)[0].photoData, "");
  assert.equal(notePhotoOrderId({ orderId: "", customerId: "ana" }, [order], customers), "one");
  const two = { ...order, id: "two" };
  assert.equal(notePhotoOrderId({ orderId: "", customerId: "ana" }, [order, two], customers), undefined);
  assert.equal(indexDtfCustomerLinks(customers, [order, two], []).get("ana")?.orderId, undefined);
  assert.equal(synchronizedOrderPhotos([order, two], [note], [], customers)[1].photoData, "");
  assert.equal(indexDtfCustomerLinks(customers, [order, two], [note]).get("ana")?.orderId, "one");
});

test("checklist counts override displayed quantities without losing the registered fallback", () => {
  const order: Order = { id:"o",customer:"Ana",product:"Camisas",quantity:20,total:1000,paid:500,status:"Produção",dueDate:"2026-12-01" };
  const note: BusinessNote = {id:"n",title:"Lista",category:"Produção",pinned:false,content:documentPrefix+JSON.stringify({version:2,blocks:[],status:"active",orderId:"o",customerId:"",productionChecklist:{client:"",deadline:"",notes:"",warnings:[],rows:Array.from({length:3},(_,i)=>({id:String(i),model:"Masculina",size:"M",name:"Sem nome",done:false}))}})};
  assert.equal(synchronizedOrderQuantities([order],[],[])[0].quantity,20);
  const derived=synchronizedOrderQuantities([order],[note],[])[0];
  assert.equal(derived.quantity,3);assert.equal(derived.checklistQuantity,3);assert.equal(order.quantity,20);assert.equal(derived.total,1000);
  const doc=JSON.parse(note.content.slice(documentPrefix.length));doc.productionChecklist.rows.pop();
  assert.equal(synchronizedOrderQuantities([order],[{...note,content:documentPrefix+JSON.stringify(doc)}],[])[0].quantity,2);
  doc.productionChecklist=null;
  assert.equal(synchronizedOrderQuantities([order],[{...note,content:documentPrefix+JSON.stringify(doc)}],[])[0].quantity,20);
  doc.productionChecklist={rows:[]};
  assert.equal(synchronizedOrderQuantities([order],[{...note,content:documentPrefix+JSON.stringify(doc)}],[])[0].quantity,20);
});

test("customer corrections preserve historical orders and include subsequent purchases", () => {
  const orders = [{ customer: "ANA", total: 880, paid: 520 }];
  const adjustments = customerAdjustments(1000, 200, orders);
  const customers = [{ id: "ana", name: "ANA", phone: "", ...adjustments }];
  assert.equal(customerBalances(customers, orders)[0].total, 1000);
  assert.equal(customerBalances(customers, orders)[0].pending, 200);
  const next = customerBalances(customers, [...orders, { customer: "ANA", total: 100, paid: 20 }])[0];
  assert.equal(next.total, 1100);
  assert.equal(next.pending, 280);
  assert.equal(orders[0].paid, 520);
});

test("zero adjustments are respected, invalid balances rejected, and deletion survives order derivation", () => {
  const orders = [{ customer: "CLIENTE / A", total: 880, paid: 520 }];
  const generated = customerBalances([], orders)[0];
  assert.ok(!generated.id.includes("/"));
  const customers = [{ ...generated, archived: true, ...customerAdjustments(0, 0, orders) }];
  const result = customerBalances(customers, orders);
  assert.equal(result[0].total, 0);
  assert.equal(result[0].pending, 0);
  assert.equal(result.filter((item) => !item.archived).length, 0);
  for (const [total, pending] of [[-1, 0], [100, 101], [NaN, 0], [10, Infinity]]) assert.throws(() => customerAdjustments(total, pending, orders));
});

const bill = (overrides: Partial<Bill> = {}): Bill => ({ id: "rent", description: "Aluguel", amount: 500, account: "business", billingType: "fixed", dueDay: 31, category: "Estrutura", ...overrides });

test("the next-month payable forecast rolls over the year and respects due dates and remaining installments", () => {
  const installment = bill({ billingType: "installment", totalInstallments: 3, paidInstallments: 2, amount: 100 });
  const once = bill({ billingType: "once", dueDate: "2027-01-10", amount: 40.25 });
  const result = nextMonthPayables([
    bill(),
    once,
    { ...once, dueDate: "2026-12-01" },
    { ...once, settled: true },
    { ...once, direction: "receivable" },
    installment,
    { ...installment, lastPaidMonth: "2026-12" },
    { ...installment, paidInstallments: 1 },
    { ...installment, paidInstallments: 3 },
    { ...installment, lastPaidMonth: "2027-01" },
  ], "2026-12");
  assert.deepEqual(result, { label: "janeiro de 2027", total: 740.25 });
  assert.equal(viewFromHash("#afazeres"), "afazeres");
  assert.equal(viewFromHash("#reposicao"), "reposicao");
});

test("history separates order dates in Bahia, open due dates, actual payments, and manual counts", () => {
  const order: Order = { id: "camisas", customer: "Ana", product: "Camisas", quantity: 16, total: 800, paid: 800, dueDate: "2026-11-09", status: "Entregue", createdAt: "2026-11-01T01:30:00Z" };
  assert.equal(historyDate(order.createdAt), "2026-10-31");
  const entries: HistoryEntry[] = [{ id: "old", source: "manual", kind: "orders", title: "Anotações", date: "2026-10-03", quantity: 4, amount: 0, supplier: "", notes: "" }];
  const bills = [bill(), bill({ id: "outubro", billingType: "once", dueDate: "2026-10-20", amount: 123 }), bill({ id: "cliente", direction: "receivable" })];
  const paid = { id: "paid", type: "expense", source: "bill", description: "Energia", amount: 249.50, transactionDate: "2026-10-21" };
  const rows = historyRows([order], bills, [paid, { ...paid, id: "recebido", type: "income" }], entries, "2026-11");
  assert.deepEqual(historyTotals(rows.filter(row => row.date.startsWith("2026-10"))), { orders: 5, payable: 123, payableCount: 1, paid: 249.50, fabric: 0, fabricAmount: 0 });
  assert.equal(historyTotals(rows.filter(row => row.date.startsWith("2026-11"))).payable, 500);
  assert.equal(historyTotals(historyRows([order], bills, [], entries, "2026-11")).paid, 0);
  assert.equal(viewFromHash("#historico"), "historico");
});

test("fabric history freezes the purchased fabric weight and cost and identifies undated purchases", () => {
  const material = { id: "malha", fabricType: "PV", color: "Azul", supplier: "Loja", fabricKg: 2.5, fabricCost: 112.344, collarType: "common", ribanaKg: .2, ribanaCost: 10, ribanaPricePerKg: 50, poloUnits: 0, totalCost: 122.344 } as const;
  const note: BusinessNote = { id: "ana", title: "Camisas da Ana", content: "", category: "Compras", pinned: false, materials: [material], purchasedMaterialIds: ["malha"] };
  const entry = fabricHistoryEntry(note, material, "2026-10-31");
  assert.ok(entry);
  assert.equal(entry.quantity, 2.5);
  assert.equal(entry.amount, 112.34);
  assert.deepEqual(legacyFabricPurchases([note], []), [{ id: "ana", title: note.title, quantity: 2.5, materialIds: ["malha"] }]);
  assert.deepEqual(legacyFabricPurchases([note], [{ ...entry, id: materialHistoryId(note.id, material.id) }]), []);
  assert.equal(pendingFabric([note, { ...note, id: "pending", purchasedMaterialIds: [] }]), 2.5);
});

test("deleting a customer removes only their debt from all live totals and keeps historical orders", () => {
  const orders = [{ id: "old", customer: " JOÃO  SILVA ", total: 880, paid: 520 }, { id: "live", customer: "Ana", total: 200, paid: 100 }];
  const customers = [{ id: "joao", name: "João Silva", phone: "", archived: true }];
  const balances = customerBalances(customers, orders);
  const summary = financialSummary(balances, [bill({ direction: "receivable", amount: 75 })], "2026-11");
  assert.equal(summary.pending, 175);
  assert.deepEqual(summary.debtors.map(customer => customer.name), ["Ana"]);
  assert.equal(orderReceivables(balances, orders).get("old"), 0);
  assert.equal(orders[0].paid, 520);
});

test("receipts update orders and preserve the rest of the adjusted customer balance", () => {
  const orders = [{ id: "one", customer: "Ana", total: 200, paid: 100 }, { id: "two", customer: "Ana", total: 150, paid: 0 }];
  const customer = { id: "ana", name: "Ana", phone: "", pendingAdjustment: -125 };
  const receipt = customerReceipt(customer, orders);
  assert.equal(receipt.amount, 125);
  assert.deepEqual(receipt.payments, [{ orderId: "one", amount: 100, paid: 200 }, { orderId: "two", amount: 25, paid: 25 }]);
  const after = orders.map((order, index) => ({ ...order, paid: receipt.payments[index].paid }));
  const updatedCustomer = { ...customer, ...receipt.adjustments };
  assert.equal(financialSummary(customerBalances([updatedCustomer], after), []).pending, 0);
  assert.equal(financialSummary(customerBalances([updatedCustomer], [...after, { customer: "Ana", total: 150, paid: 0 }]), []).pending, 150);
  assert.throws(() => customerReceipt({ ...customer, archived: true }, orders));
});

test("changing recurrence keeps a bill settled for the period already paid", () => {
  const month = new Date().toLocaleDateString("sv-SE").slice(0, 7);
  const original = bill({ lastPaidMonth: month });
  const changed = { ...original, billingType: "once" as const, ...billSettlementAfterEdit(original, "once") };
  assert.equal(billIsSettled(changed, month), true);
});

test("monthly bills reopen next month and clamp due dates to short months", () => {
  const paid = bill({ lastPaidMonth: "2026-11" });
  assert.equal(billIsSettled(paid, "2026-11"), true);
  assert.equal(billIsSettled(paid, "2026-12"), false);
  assert.equal(billDueDate(paid, "2026-02"), "2026-02-28");
  assert.equal(billDueDate(paid, "2028-02"), "2028-02-29");
});

test("one-time bills stay settled and completed installments do not reopen", () => {
  const once = bill({ billingType: "once", dueDate: "2026-11-20", settled: true, direction: "receivable" });
  assert.equal(billIsSettled(once, "2027-01"), true);
  assert.equal(billDueDate(once, "2027-01"), "2026-11-20");
  assert.equal(billIsSettled(bill({ billingType: "installment", totalInstallments: 2, paidInstallments: 2 }), "2027-01"), true);
  assert.equal(billIsSettled(bill({ billingType: "installment", totalInstallments: 2, paidInstallments: 1, lastPaidMonth: "2026-11" }), "2026-12"), false);
});

test("undoing a bill payment finds only its own expense and restores the previous installment", () => {
  const paid = bill({ billingType: "installment", paidInstallments: 2, totalInstallments: 2, lastPaidMonth: "2026-11" });
  const payment = { id: billPaymentId(paid.id, "2026-11"), type: "expense", source: "bill", billId: paid.id, transactionDate: "2026-11-06" };
  const older = { ...payment, id: billPaymentId(paid.id, "2026-10"), transactionDate: "2026-10-06" };
  const unrelated = { ...payment, source: "pluggy" };
  assert.equal(currentBillExpense(paid, [unrelated, older, payment]), payment);
  assert.equal(currentBillExpense(paid, [unrelated, older]), undefined);
  const reversal = billReversal(paid, [unrelated, older, payment]);
  assert.deepEqual(reversal, { lastPaidMonth: "2026-10", settled: false, paidInstallments: 1 });
  assert.equal(financialSummary([], [{ ...paid, ...reversal }], "2026-11").toPay, paid.amount);
  const once = { ...payment, id: billPaymentId(paid.id, "once") };
  assert.equal(currentBillExpense(paid, [once]), once);
  assert.equal(currentBillExpense(paid, [{ ...once, transactionDate: "2026-10-06" }]), undefined);
  assert.equal(billIsSettled({ ...paid, billingType: "once", settled: true, ...billReversal({ ...paid, billingType: "once" }, [once]) }, "2026-11"), false);
});

test("browser history restores available pages and ignores removed views", () => {
  for (const view of ["inicio", "producao", "notas", "clientes", "financeiro", "mais", "ai"]) assert.equal(viewFromHash(`#${view}`), view);
  for (const view of ["pedidos", "orcamentos"]) assert.equal(viewFromHash(`#${view}`), "producao");
  for (const view of ["pessoal", "unknown", ""]) assert.equal(viewFromHash(`#${view}`), "inicio");
});

test("linked notes keep their ID in browser history without affecting other views", () => {
  const hash = `#notas?nota=${encodeURIComponent("pedido #1")}`;
  assert.equal(viewFromHash(hash), "notas");
  assert.equal(noteFromHash(hash), "pedido #1");
  assert.equal(noteFromHash("#notas"), "");
  assert.equal(noteFromHash("#producao?nota=123"), "");
});

test("legacy order stages remain visible and the next action skips retired stages", () => {
  assert.deepEqual(orderStatuses, ["Orçamento", "Aguardando material", "Produção", "Pronto", "Entregue"]);
  assert.equal(normalizeOrderStatus("Aprovado"), "Aguardando material");
  assert.equal(normalizeOrderStatus("Finalização"), "Produção");
  assert.equal(nextOrderStatus("Orçamento"), "Aguardando material");
  assert.equal(nextOrderStatus("Produção"), "Pronto");
  assert.equal(nextOrderStatus("Pronto"), "Entregue");
  assert.equal(nextOrderStatus("Entregue"), undefined);
});

test("DTF orders round fractional meters in cents and retain customer identity", () => {
  const input: DtfInput = { title: "Estampas", customerId: "legacy-ana", customerName: "Ana", phone: "", lengthCm: 125, widthCm: 58, priceCents: 102, paidCents: 28, dueDate: "2026-11-04", stage: "Em impressão", artworkUrl: "https://example.com/arte", notes: "", photoData: "" };
  validateDtf(input);
  assert.equal(dtfTotal(input), 1.28);
  assert.equal(dtfPending(input), 1);
  assert.equal(dtfForCustomer(input, { id: "new-id", name: "Ána" }), true);
  assert.equal(dtfForCustomer({ ...input, customerId: "" }, { id: "new-id", name: "Ana" }), false);
  assert.equal(dtfOverdue(input, "2026-11-06"), true);
  assert.equal(dtfOverdue({ ...input, stage: "Entregue" }, "2026-11-06"), false);
  assert.throws(() => validateDtf({ ...input, paidCents: 129 }));
  assert.throws(() => validateDtf({ ...input, artworkUrl: "javascript:alert(1)" }));
});

test("confirmed production requests queue one DTF per order and leave existing DTF intact", () => {
  const customer = { id: "ana", name: "Ana", phone: "" };
  const order: Order = { id: "one", customer: "Ana", product: "Camisas gicana", quantity: 103, total: 4500, paid: 0, dueDate: "2026-11-30", status: "Produção", dtfStatus: "pending" };
  const quote = { ...order, id: "quote", status: "Orçamento" as const };
  const delivered = { ...order, id: "delivered", status: "Entregue" as const };
  const [queued] = missingProductionDtf([order, quote, delivered], [customer], [], []);
  assert.deepEqual([dtfSourceOrderId(queued.id), queued.customerId, queued.quantity, queued.dueDate, queued.stage], ["one", "ana", 103, "2026-11-23", "Aguardando arte"]);
  validateDtf(queued);
  assert.deepEqual(missingProductionDtf([order], [customer], [], [queued]), []);
  const manual = { ...queued, id: "manual", title: "Estampa já aberta" };
  assert.deepEqual(missingProductionDtf([order], [customer], [], [manual]), []);
  const old = { ...manual, stage: "Entregue" as const };
  assert.equal(missingProductionDtf([order], [customer], [], [old]).length, 1);
  const second = { ...order, id: "two", product: "Camisas escolares" };
  assert.deepEqual(missingProductionDtf([order, second], [customer], [], [queued]).map(dtf => dtfSourceOrderId(dtf.id)), ["two"]);
});

test("quick DTF orders support blank inputs and multiple photos alongside legacy covers", () => {
  const empty: DtfInput = { title: "", customerId: "", customerName: "", phone: "", lengthCm: 0, widthCm: 0, priceCents: 0, paidCents: 0, dueDate: "", stage: "Aguardando arte", artworkUrl: "", notes: "", photoData: "", quantity: 0 };
  validateDtf(empty);
  assert.equal(dtfTitle({ ...empty, id: "123456789" }), "Pedido DTF");
  assert.throws(() => validateDtf({ ...empty, quantity: 1.5 }));
  const cover = "data:image/jpeg;base64,AA==";
  const extra = "data:image/jpeg;base64,BB==";
  assert.deepEqual(dtfPhotos({ photoData: cover }), [cover]);
  assert.deepEqual(dtfPhotos(packDtfPhotos([cover, extra])), [cover, extra]);
  assert.deepEqual(dtfPhotos({ photoData: cover, referencePhotos: '["https://example.com/photo"]' }), [cover]);
  assert.throws(() => packDtfPhotos(Array(9).fill(cover)));
});

test("DTF customer links prefer the names checklist and follow the linked production delivery", () => {
  const customers = [{ id: "ana", name: "ANA", phone: "" }, { id: "jef", name: "Jefersson", phone: "" }];
  const base: Order = { id: "one", customer: "Ana", product: "Camisas", dueDate: "2026-12-04", quantity: 16, total: 0, paid: 0, status: "Produção" };
  const notes: BusinessNote[] = [
    { id: "plain", title: "Nota geral", category: "Clientes", pinned: false, updatedAt: 100, content: documentPrefix + JSON.stringify({ version: 2, status: "active", customerId: "ana", blocks: [] }) },
    { id: "names", title: "Nomes", category: "Produção", pinned: false, updatedAt: 10, content: documentPrefix + JSON.stringify({ version: 2, status: "archive", orderId: "one", blocks: [], productionChecklist: { deadline: "2026-11-20", rows: [{ name: "João" }] } }) },
  ];
  const links = indexDtfCustomerLinks(customers, [base, { ...base, id: "two", dueDate: "2026-11-20" }, { ...base, id: "jef-1", customer: " JEFERSSON ", dueDate: "2026-11-15" }], notes);
  assert.equal(dtfDeadline("2026-01-03"), "2025-12-27");
  assert.deepEqual(links.get("ana"), { noteId: "names", deadline: "2026-11-27", orderId: "one" });
  assert.deepEqual(links.get("jef"), { deadline: "2026-11-08", orderId: "jef-1" });
  assert.equal(indexDtfCustomerLinks(customers, [{ ...base, dueDate: "2026-12-05" }], notes).get("ana")?.deadline, "2026-11-28");
});

test("the DTF deadline alert starts seven days out and stops when requested or delivered", () => {
  const order: Pick<Order, "dtfStatus" | "dueDate" | "status"> = { dtfStatus: "pending", dueDate: "2026-11-13", status: "Produção" };
  assert.equal(dtfAlertDays(order, "2026-11-05"), undefined);
  assert.equal(dtfAlertDays(order, "2026-11-06"), 7);
  assert.equal(dtfAlertDays(order, "2026-11-13"), 0);
  assert.equal(dtfAlertDays(order, "2026-11-14"), -1);
  assert.equal(dtfAlertDays({ ...order, dtfStatus: "requested" }, "2026-11-06"), undefined);
  assert.equal(dtfAlertDays({ ...order, status: "Entregue" }, "2026-11-06"), undefined);
  assert.equal(dtfAlertDays({ ...order, dtfStatus: undefined }, "2026-11-06"), undefined);
});

test("DTF prints preserve separation when their details are edited", () => {
  const print: DtfPrint = { id: "logo-a", title: "Logo", customerId: "", customerName: "Avulso", quantity: 3, photoData: "", separated: false };
  const first = changeDtfPrints(undefined, { type: "add", print });
  const separated = changeDtfPrints(first, { type: "separate", id: print.id, separated: true });
  const edited = changeDtfPrints(separated, { type: "edit", print: { ...print, quantity: 4 } });
  assert.deepEqual(readDtfPrints(edited), [{ ...print, quantity: 4, separated: true }]);
  assert.deepEqual(readDtfPrints(changeDtfPrints(edited, { type: "delete", id: print.id })), []);
  assert.throws(() => changeDtfPrints(undefined, { type: "add", print: { ...print, photoData: "https://example.com/invalid.svg" } }));
});

test("premium finance statuses use actual dates, paid state and monthly recurrence", async () => {
  const { financeStatus, recurrenceLabel, sortedBills } = await import("../app/finance/presentation");
  const make = (date: string) => bill({ id: date, billingType: "once", dueDate: date, settled: false });
  assert.equal(financeStatus(make("2026-11-07"), "2026-11-08", "2026-11").tone, "late");
  assert.equal(financeStatus(make("2026-11-08"), "2026-11-08", "2026-11").label, "Vence hoje");
  assert.equal(financeStatus(make("2026-11-09"), "2026-11-08", "2026-11").label, "Vence amanhã");
  assert.equal(financeStatus(make("2026-11-11"), "2026-11-08", "2026-11").tone, "soon");
  assert.equal(financeStatus(make("2026-11-12"), "2026-11-08", "2026-11").tone, "open");
  assert.equal(financeStatus({ ...make("2026-11-01"), settled: true }, "2026-11-08", "2026-11").tone, "paid");
  assert.equal(financeStatus(make("2026-11-01"), "2026-11-08", "2026-11", true).tone, "open");
  const monthly = bill({ dueDay: 2, lastPaidMonth: "2026-11" });
  assert.equal(financeStatus(monthly, "2026-11-08", "2026-11").tone, "paid");
  assert.equal(financeStatus(monthly, "2026-12-08", "2026-12").tone, "late");
  const installment = bill({ billingType: "installment", totalInstallments: 5, paidInstallments: 1, lastPaidMonth: "2026-11" });
  assert.equal(recurrenceLabel(installment, "2026-11"), "Parcela 1/5");
  assert.equal(recurrenceLabel(installment, "2026-12"), "Parcela 2/5");
  const list = [make("2026-12-01"), make("2026-11-09"), make("2026-11-07")];
  assert.deepEqual(sortedBills(list, "2026-11").map(item => item.id), ["2026-11-07", "2026-11-09", "2026-12-01"]);
  assert.equal(list[0].id, "2026-12-01");
  assert.equal(sortedBills(list, "2026-11", new Set(["2026-11-07"])).at(-1)?.id, "2026-11-07");
});

test("open quotes do not create receivables or receive customer payments until confirmed", () => {
  const customer = { id: "c", name: "Ana", phone: "" };
  const quote = { id: "quote", customer: "Ana", total: 800, paid: 0, status: "Orçamento" };
  const order = { id: "order", customer: "Ana", total: 200, paid: 50, status: "Produção" };
  const orders = [quote, order];
  const balances = customerBalances([customer], orders);
  assert.equal(balances[0].pending, 150);
  assert.deepEqual([...orderReceivables(balances, orders)], [["order", 150]]);
  assert.deepEqual(customerReceipt(customer, orders).payments, [{ orderId: "order", amount: 150, paid: 200 }]);
  assert.equal(customerBalances([customer], [{ ...quote, status: "Aguardando material" }, order])[0].pending, 950);
});

test("order payment history keeps partial payments, dates and refunds for each order", async () => {
  const { indexOrderPayments } = await import("../app/order-follow-up");
  const entries = indexOrderPayments([
    { id: "first", orderId: "a", type: "income", amount: 100, transactionDate: "2026-11-03" },
    { id: "second", orderId: "a", type: "income", amount: 50, transactionDate: "2026-11-11" },
    { id: "refund", orderId: "a", type: "expense", source: "customer_refund", amount: 10, transactionDate: "2026-11-12" },
    { id: "material", orderId: "a", type: "expense", amount: 30 },
    { id: "unlinked", type: "income", amount: 90 },
  ]);
  assert.deepEqual(entries.get("a")?.map(({ id, date, refund }) => [id, date, refund]), [
    ["refund", "2026-11-12", true], ["second", "2026-11-11", false], ["first", "2026-11-03", false],
  ]);
});

test("next action reuses production blockers and linked tasks before collecting a ready order", async () => {
  const { nextOrderAction } = await import("../app/order-follow-up");
  const order: Order = { id: "a", customer: "Cliente", product: "Camiseta", quantity: 1, total: 55, paid: 20, dueDate: "2026-11-12", status: "Pronto" };
  const dtf = { title: "Separar estampa DTF", view: "dtf", detail: "Pronta para separar" } as const;
  const material = { title: "Pedir material", view: "materiais", detail: "Uma compra pendente" } as const;
  const task = { id: "task", title: "Conferir embalagem", completed: false };
  assert.equal(nextOrderAction(order, [dtf, material], [task]), material);
  assert.equal(nextOrderAction(order, [dtf], [task]), dtf);
  assert.equal(nextOrderAction(order, [], [task])?.title, task.title);
  assert.deepEqual(nextOrderAction(order, [], [{ ...task, completed: true }]), { title: "Cobrar saldo", view: "financeiro", pending: 35 });
  assert.equal(nextOrderAction({ ...order, status: "Entregue", receivable: 0 }, [], []), undefined);
});

test("order result separates purchased and planned material, receipts and refunds", async () => {
  const { indexOrderCosts, orderResult } = await import("../app/order-result");
  const note = { id: "n", productionOrderId: "a", title: "Pedido", client: "Ana", purchasedIds: ["bought"], materials: [{ id: "bought", totalCost: 100 }, { id: "pending", totalCost: 20 }] } as Parameters<typeof indexOrderCosts>[0][number];
  const costs = indexOrderCosts([note], [
    { orderId: "a", type: "expense", amount: 15 },
    { orderId: "a", type: "expense", amount: 50, source: "customer_refund" },
  ]);
  const order = { id: "a", total: 500, paid: 200, dtfCost: 30, otherCost: 5 } as Order;
  const result = orderResult(order, costs.get("a"), 40);
  assert.equal(result.plannedMaterial, 20);
  assert.equal(result.total, 190);
  assert.equal(result.result, 310);
  assert.equal(result.receivedAfterCosts, 10);
  assert.equal(result.margin, 62);
});

test("actual material costs replace the plan, absorb linked payments, and invalidate review on changes", async () => {
  const { indexOrderCosts, orderResult } = await import("../app/order-result");
  const material = { id: "m", totalCost: 200, actualCost: 120, purchaseFreight: 10, linkedExpenseIds: ["expense"], linkedExpenseAmount: 130 };
  const note = { id: "n", productionOrderId: "a", title: "Compra", client: "Ana", materials: [material], purchasedIds: ["m"] } as Parameters<typeof indexOrderCosts>[0][number];
  const expense = { id: "expense", orderId: "a", type: "expense", amount: 130 };
  const order = { id: "a", quantity: 10, total: 500, paid: 200, dtfStatus: "none" } as Order;
  const costs = indexOrderCosts([note],[expense]).get("a");
  const result = orderResult(order, costs, 40);
  assert.equal(result.total, 170);
  assert.deepEqual(result.missing, []);
  const reviewed = { ...order, costsConfirmedAt: "2026-11-12", costsFingerprint: result.fingerprint };
  assert.equal(orderResult(reviewed, costs, 40).confirmed, true);
  assert.equal(orderResult(reviewed, costs, 44).confirmed, false);
  assert.equal(orderResult(reviewed, indexOrderCosts([note], [{...expense, amount: 125}]).get("a"), 40).missing.includes("Pagamento de material alterado após a conferência"), true);
  const moved = indexOrderCosts([note], [{...expense, orderId: "another"}]);
  assert.equal(orderResult(reviewed, moved.get("a"), 40).confirmed, false);
  assert.equal(moved.get("another")?.otherExpenses, 130);
});

test("monthly closing excludes unreviewed profit and counts receipts, sewing and reviewed purchases once", async () => {
  const { monthlyClosing } = await import("../app/monthly-closing");
  const order = { id: "a", customer: "Ana", product: "Camisa", quantity: 10, total: 500, paid: 150, status: "Entregue", deliveredAt: "2026-11-11", dueDate: "2026-11-11", dtfStatus: "none", customerMaterial: true } as Order;
  const data = { orders: [order], customers: [], notes: [], bills: [], transactions: [{ id: "income", description: "Parcela", type: "income", account: "business", amount: 150, orderId: "a", transactionDate: "2026-11-02" }] };
  const report = monthlyClosing(data, "2026-11", "2026-11-12");
  assert.equal(report.totals.received, 150);
  assert.equal(report.totals.delivered, 1);
  assert.equal(report.totals.verifiedResult, 0);
  assert.equal(report.totals.unverifiedOrders, 1);
  assert.equal(report.pending[0].detail, "Conferência de custos não confirmada");
  const earlier = monthlyClosing(data, "2026-10", "2026-11-12");
  assert.equal(earlier.totals.received, 0);
  assert.equal(earlier.totals.delivered, 0);
});

test("payables exclude future months and carry only open earlier bills across month and year boundaries", () => {
  const make=(id:string,dueDate:string,settled=false)=>bill({id,billingType:"once",dueDate,amount:100,settled});
  const bills=[make("old","2026-10-20"),make("current","2026-11-20"),make("future","2026-12-20"),make("paid-old","2026-10-10",true),make("next-year","2027-01-02")];
  assert.deepEqual(financialSummary([],bills,"2026-11").payable.map(item=>item.id),["old","current"]);
  assert.equal(financialSummary([],bills,"2026-11").toPay,200);
  assert.deepEqual(financialSummary([],bills,"2026-12").payable.map(item=>item.id),["old","current","future"]);
  const paid=bills.map(item=>({...item,settled:true}));
  assert.equal(financialSummary([],paid,"2027-01").toPay,0);
  assert.equal(financialSummary([], [bill({id:"monthly",billingType:"fixed",amount:80,lastPaidMonth:"2026-11"})], "2026-11").toPay,0);
  assert.equal(financialSummary([], [bill({id:"monthly",billingType:"fixed",amount:80,lastPaidMonth:"2026-11"})], "2026-12").toPay,80);
});

test("legacy bill payments resolve by exact bill link and timestamp without touching unrelated expenses", () => {
  const old=bill({id:"internet",billingType:"fixed",lastPaidMonth:"2026-08"});
  const expenses=[{id:"random-old",billId:"internet",source:"bill",type:"expense",createdAt:{seconds:Date.parse("2026-08-12T15:00:00Z")/1000}}, {id:"prior",billId:"internet",source:"bill",type:"expense",transactionDate:"2026-07-12"}, {id:"other",billId:"different",source:"bill",type:"expense",transactionDate:"2026-08-12"}];
  assert.equal(currentBillExpense(old,expenses)?.id,"random-old");
  assert.equal(billReversal(old,expenses).lastPaidMonth,"2026-07");
  assert.equal(currentBillExpense({...old,lastPaidMonth:"2026-09"},expenses),undefined);
});

test("material purchase deadline stays fifteen days before delivery across months and years", async () => {
  const { materialPurchaseDeadline } = await import("../app/notes/materials-model");
  assert.equal(materialPurchaseDeadline("2026-11-21"), "2026-11-06");
  assert.equal(materialPurchaseDeadline("2027-01-03"), "2026-12-19");
  assert.equal(materialPurchaseDeadline("2028-03-03"), "2028-02-17");
  assert.equal(materialPurchaseDeadline("2026-02-30"), undefined);
  assert.equal(materialPurchaseDeadline(), undefined);
});

test("future months exclude earlier debts and count only installments still scheduled", async () => {
  const { futurePayables } = await import("../app/finance-model");
  const records = [
    bill({ billingType: "once", dueDate: "2026-11-15", amount: 100 }),
    bill({ billingType: "once", dueDate: "2026-12-15", amount: 200 }),
    bill({ billingType: "once", dueDate: "2027-01-15", amount: 300 }),
    bill({ billingType: "installment", totalInstallments: 2, paidInstallments: 0, amount: 25 }),
    bill({ billingType: "fixed", amount: 45 }),
  ];
  assert.equal(futurePayables(records, "2026-11", "2026-12").total, 270);
  assert.equal(futurePayables(records, "2026-11", "2027-01").total, 345);
});
