"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { X, PackageCheck, Send } from "lucide-react";
import Modal from "./Modal";
import MoneyText from "./MoneyText";
import type { Order } from "./order-model";
import type { SewingChange } from "./SewingWorkspace";
import { sendSewingLot, sewingInCustody, sewingOrderBalances, sewingOrderShares, type SewingLedger } from "./sewing-model";

export default function SewingLotDialog({ orders, order, person, ledger, returning, today, money, close, save }: {
  orders: Order[]; order: Order; person: string; ledger: SewingLedger; returning: boolean;
  today: string; money: (amount: number) => string; close: () => void; save: (change: SewingChange) => Promise<void>;
}) {
  const titleId = useId();
  const [id] = useState(() => crypto.randomUUID());
  const [recipient, setRecipient] = useState(person);
  const [quantity, setQuantity] = useState("");
  const [polo, setPolo] = useState("");
  const [date, setDate] = useState(today);
  const [deadline, setDeadline] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const share = sewingOrderShares(order, ledger).find(item => item.person === person);
  const custody = sewingInCustody(ledger.movements ?? [], order.id, person);
  const maximum = returning ? custody.remaining : Math.max(0, (share?.quantity ?? 0) - custody.sent);
  const count = Number(quantity);
  const mixed = !!share?.poloQuantity && share.poloQuantity !== share.quantity;
  const poloQuantity = mixed ? Number(polo) : share?.poloQuantity ? count : 0;
  const movement = { id, orderId: order.id, person: returning ? person : recipient, kind: returning ? "returned" as const : "sent" as const, quantity: count, date, ...(deadline && !returning ? { deadline } : {}) };
  let preview = ledger, previewError = "";
  if (!returning && quantity) {
    try { preview = sendSewingLot(ledger, orders, { from: person, poloQuantity, movement }, today); }
    catch (cause) { previewError = cause instanceof Error ? cause.message : "Confira o lote."; }
  }
  const distribution = sewingOrderShares(order, preview);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    if (previewError) { setError(previewError); return; }
    submitting.current = true; setBusy(true); setError("");
    try {
      await save(returning ? { type: "movement", movement } : { type: "send-lot", from: person, poloQuantity, movement });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível registrar o lote."); }
    finally { submitting.current = false; setBusy(false); }
  }
  return <Modal titleId={titleId} busy={busy} close={close}>
    <header className="modal-header"><div><h2 id={titleId}>{returning ? "Receber peças" : "Enviar lote"}</h2><p>{order.customer} · {order.quantity} camisas no pedido</p></div><button type="button" className="icon-button" aria-label="Fechar" disabled={busy} onClick={close}><X size={20} /></button></header>
    <form className="sewing-lot-form" onSubmit={submit}>
      <div className="sewing-lot-origin"><span>{person}</span><strong>{maximum} {returning ? "para receber" : "disponíveis para enviar"}</strong></div>
      <div className="sewing-lot-fields">
        {!returning && <label>Enviar para<select data-initial-focus value={recipient} disabled={busy} onChange={event => setRecipient(event.target.value)}>{ledger.people.map(name => <option key={name}>{name}</option>)}</select></label>}
        <label>Quantidade<input data-initial-focus={returning || undefined} type="number" inputMode="numeric" min={1} max={maximum} step={1} required value={quantity} disabled={busy} onChange={event => setQuantity(event.target.value)} /></label>
        {!returning && mixed && <label>Golas polo neste lote<input type="number" inputMode="numeric" min={0} max={Math.min(count, share?.poloQuantity ?? 0)} step={1} required value={polo} disabled={busy} onChange={event => setPolo(event.target.value)} /></label>}
        <label>Data {returning ? "do retorno" : "do envio"}<input type="date" required max={today} value={date} disabled={busy} onChange={event => setDate(event.target.value)} /></label>
        {!returning && <label>Prazo de retorno<input type="date" min={date} value={deadline} disabled={busy} onChange={event => setDeadline(event.target.value)} /></label>}
      </div>
      {!returning && <section className="sewing-lot-preview" aria-label="Divisão após o envio"><h3>Divisão do pedido</h3>{distribution.map(part => <div key={part.person}><span><b>{part.person}</b><small>{part.quantity} camisas{part.poloQuantity > 0 ? ` · ${part.poloQuantity} polo` : ""}</small></span><strong><MoneyText>{money(sewingOrderBalances(orders, preview, part.person).find(row => row.order.id === order.id)?.cost ?? 0)}</MoneyText></strong></div>)}</section>}
      {returning && count > 0 && count <= maximum && <p className="sewing-lot-return">Após o retorno: <strong>{maximum - count} peças com {person}</strong></p>}
      {(error || previewError) && <p className="form-error" role="alert">{error || previewError}</p>}
      <footer className="sewing-lot-actions"><button type="button" className="secondary" disabled={busy} onClick={close}>Cancelar</button><button className="primary" disabled={busy || !!previewError || maximum < 1}>{returning ? <PackageCheck size={17} /> : <Send size={17} />}{busy ? "Registrando…" : returning ? "Confirmar retorno" : "Confirmar envio"}</button></footer>
    </form>
  </Modal>;
}
