"use client";
/* eslint-disable jsx-a11y/no-autofocus -- Preserva o foco inicial dos formulários existentes. */
import { useState, type FormEvent } from "react";
import { Check, Plus, X } from "lucide-react";
import { orderStages, specialOrderLabels, type Order } from "../../order-model";
import { SpecialOrderFields } from "../../OrderKindFields";
import OrderPricingFields from "../../OrderPricingFields";
import { OrderDtfField, OrderPhotoField } from "./OrderFormFields";

export default function OrderEditModal({
  order,
  close,
  onSubmit,
  busy = false,
}: {
  busy?: boolean;
  order: Order;
  close: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const [photoBusy, setPhotoBusy] = useState(false);
  const [addingPayment, setAddingPayment] = useState(false);
  const special = order.orderKind;
  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- Preserva o fechamento ao clicar no fundo da janela.
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && close()}
    >
      <aside className="modal edit-order-modal">
        <header>
          <div>
            <span className="eyebrow">CORRIGIR PEDIDO</span>
            <h2>Editar pedido</h2>
            {special && <small>{specialOrderLabels[special]}</small>}
          </div>
          <button onClick={close} aria-label="Fechar">
            <X size={20} />
          </button>
        </header>
        <form onSubmit={onSubmit} aria-busy={busy}>
          <label className="full">
            Cliente
            <input
              name="customer"
              required
              autoFocus
              defaultValue={order.customer}
            />
          </label>
          <label className="full">
            WhatsApp
            <input
              name="phone"
              inputMode="tel"
              defaultValue={order.phone ?? ""}
            />
          </label>
          {special ? (
            <SpecialOrderFields kind={special} order={order} />
          ) : (
            <>
              <label className="full">
                Produto
                <input name="product" required defaultValue={order.product} />
              </label>
              <OrderPricingFields order={order} editChecklist />
              <div className="form-row">
                <label>
                  Prazo
                  <input
                    name="dueDate"
                    type="date"
                    required
                    defaultValue={order.dueDate}
                  />
                </label>
                <label>
                  Valor recebido
                  <input
                    name="paid"
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={order.paid}
                  />
                </label>
              </div>
            </>
          )}
          {order.status !== "Orçamento" && (
            <div className="full">
              {addingPayment ? (
                <label>
                  Novo pagamento
                  <input
                    name="partialPayment"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    autoFocus
                  />
                </label>
              ) : (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setAddingPayment(true)}
                >
                  <Plus size={16} /> Adicionar pagamento
                </button>
              )}
            </div>
          )}
          {special !== "collection" && (
            <label className="full">
              Status
              <select name="status" defaultValue={order.status}>
                {orderStages(order).map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>
          )}
          {!special && order.status !== "Orçamento" && (
            <label className="full">
              Data combinada para pagamento
              <input
                name="paymentDueDate"
                type="date"
                defaultValue={order.paymentDueDate ?? ""}
              />
            </label>
          )}
          {!special && <OrderDtfField value={order.dtfStatus} />}
          {!special && order.status !== "Orçamento" && (
            <div className="form-row">
              <label>
                Custo de DTF (R$)
                <input
                  name="dtfCost"
                  type="number"
                  min="0"
                  max="100000000"
                  step="0.01"
                  defaultValue={order.dtfCost ?? ""}
                />
              </label>
              <label>
                Outros custos avulsos (R$)
                <input
                  name="otherCost"
                  type="number"
                  min="0"
                  max="100000000"
                  step="0.01"
                  defaultValue={order.otherCost ?? ""}
                />
              </label>
            </div>
          )}
          {special !== "collection" && (
            <OrderPhotoField
              initialValue={order.photoData}
              onBusyChange={setPhotoBusy}
            />
          )}
          <label className="full">
            Observação
            <textarea name="notes" rows={3} defaultValue={order.notes ?? ""} />
          </label>
          <footer>
            <button type="button" className="secondary" onClick={close}>
              Cancelar
            </button>
            <button
              type="submit"
              className="primary"
              disabled={photoBusy || busy}
            >
              <Check size={17} /> {busy ? "Salvando…" : "Salvar alterações"}
            </button>
          </footer>
        </form>
      </aside>
    </div>
  );
}
