"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import type { OrderReceiptInput } from "./order-receipt";
import MoneyText from "./MoneyText";
import { roundMoney } from "./finance-model";

export default function OrderReceiptForm({ pending, today, displayMoney, save, close, onBusy }: {
  pending: number; today: string; displayMoney: (amount: number) => string;
  save: (input: OrderReceiptInput) => Promise<void>; close: () => void; onBusy: (busy: boolean) => void;
}) {
  const [id] = useState(() => crypto.randomUUID());
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const working = useRef(false);
  const amountInput = useRef<HTMLInputElement>(null);
  useEffect(() => { amountInput.current?.focus(); }, []);
  const value = Number(amount);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working.current) return;
    working.current = true; setBusy(true); onBusy(true); setError("");
    try { await save({ id, amount: value, date }); close(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível registrar o pagamento."); }
    finally { working.current = false; setBusy(false); onBusy(false); }
  }
  return <form className="order-receipt-form" aria-label="Adicionar pagamento ao pedido" aria-busy={busy} onSubmit={submit}>
    <header><h4>Adicionar pagamento</h4><span>A receber <MoneyText>{displayMoney(pending)}</MoneyText></span></header>
    <div className="order-receipt-fields"><label>Valor recebido agora<input ref={amountInput} aria-label="Valor recebido agora" type="number" inputMode="decimal" min="0.01" max={pending} step="0.01" required disabled={busy} value={amount} onChange={event => setAmount(event.target.value)} /></label><label>Data do pagamento<input aria-label="Data do pagamento" type="date" required max={today} disabled={busy} value={date} onChange={event => setDate(event.target.value)} /></label></div>
    {value > 0 && value <= pending && <p className="order-receipt-preview">Após o pagamento: <strong><MoneyText>{displayMoney(roundMoney(pending - value))}</MoneyText> a receber</strong></p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <footer><button className="secondary" type="button" disabled={busy} onClick={close}>Cancelar</button><button className="primary" type="submit" disabled={busy || pending <= 0}><Check size={16} />{busy ? "Registrando…" : "Registrar pagamento"}</button></footer>
  </form>;
}
