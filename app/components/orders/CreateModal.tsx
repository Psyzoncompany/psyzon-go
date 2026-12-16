"use client";
/* eslint-disable jsx-a11y/no-autofocus -- Preserva o foco inicial dos formulários existentes. */
import { useState, useRef, type FormEvent } from "react";
import { Check, X } from "lucide-react";
import type { Customer } from "../../finance-model";
import type { SpecialOrderKind } from "../../order-model";
import { OrderKindPicker, SpecialOrderFields } from "../../OrderKindFields";
import OrderPricingFields from "../../OrderPricingFields";
import { OrderDtfField, OrderPhotoField } from "./OrderFormFields";
export type CreateKind = "pedido" | "cliente" | "orcamento";

function isoOffset(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export default function CreateModalV2({
  customers,
  kind,
  setKind,
  close,
  onSubmit,
}: {
  customers: Customer[];
  kind: CreateKind;
  setKind: (kind: CreateKind) => void;
  close: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  const [photoBusy, setPhotoBusy] = useState(false);
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const dismiss = () => {
    if (!saving.current) close();
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      await onSubmit(event);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };
  const [orderKind, setOrderKind] = useState<SpecialOrderKind>();
  const special = kind === "pedido" ? orderKind : undefined;
  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- Preserva o fechamento ao clicar no fundo da janela.
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && dismiss()}
    >
      <aside
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-busy={busy}
        aria-labelledby="create-title"
      >
        <header>
          <h2 id="create-title">
            {kind === "orcamento"
              ? "Novo orçamento"
              : kind === "pedido"
                ? "Novo pedido"
                : "Novo cliente"}
          </h2>
          <button onClick={dismiss} disabled={busy} aria-label="Fechar">
            <X size={20} />
          </button>
        </header>
        <div className="create-tabs">
          <button
            className={kind === "pedido" ? "active" : ""}
            disabled={busy}
            onClick={() => setKind("pedido")}
          >
            Pedido
          </button>
          <button
            className={kind === "orcamento" ? "active" : ""}
            disabled={busy}
            onClick={() => setKind("orcamento")}
          >
            Orçamento
          </button>
          <button
            className={kind === "cliente" ? "active" : ""}
            disabled={busy}
            onClick={() => setKind("cliente")}
          >
            Cliente
          </button>
        </div>
        <form key={kind} onSubmit={submit} aria-busy={busy}>
          {kind !== "cliente" ? (
            <>
              <label className="full">
                Cliente
                <input
                  name="customer"
                  required
                  autoFocus
                  maxLength={120}
                  list="order-customers"
                />
              </label>
              <datalist id="order-customers">
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.name} />
                ))}
              </datalist>
              <label className="full">
                WhatsApp
                <input name="phone" inputMode="tel" maxLength={40} />
              </label>
              {kind === "pedido" && (
                <OrderKindPicker kind={special} change={setOrderKind} />
              )}
              {special ? (
                <>
                  <input type="hidden" name="orderKind" value={special} />
                  <SpecialOrderFields
                    key={special}
                    kind={special}
                    defaultDeadline={isoOffset(7)}
                  />
                </>
              ) : (
                <>
                  <label className="full">
                    Produto
                    <input name="product" required maxLength={160} />
                  </label>
                  <OrderPricingFields />
                  <div className="form-row">
                    <label>
                      Prazo
                      <input
                        name="dueDate"
                        type="date"
                        defaultValue={isoOffset(7)}
                        required
                      />
                    </label>
                    {kind !== "orcamento" && (
                      <label>
                        Valor recebido
                        <input
                          name="paid"
                          type="number"
                          min="0"
                          step="0.01"
                          defaultValue="0"
                        />
                      </label>
                    )}
                  </div>
                  <OrderDtfField />
                </>
              )}
              {special !== "collection" && (
                <OrderPhotoField onBusyChange={setPhotoBusy} />
              )}
              <label className="full">
                Observação
                <textarea name="notes" rows={3} />
              </label>
            </>
          ) : (
            <>
              <label className="full">
                Nome
                <input name="name" required autoFocus maxLength={120} />
              </label>
              <label className="full">
                WhatsApp
                <input name="phone" inputMode="tel" maxLength={40} />
              </label>
              <label className="full">
                Empresa (opcional)
                <input name="company" maxLength={160} />
              </label>
            </>
          )}
          <footer>
            <button
              type="button"
              className="secondary"
              onClick={dismiss}
              disabled={busy}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="primary"
              disabled={photoBusy || busy}
            >
              <Check size={17} /> {busy ? "Salvando…" : "Salvar"}
            </button>
          </footer>
        </form>
      </aside>
    </div>
  );
}
