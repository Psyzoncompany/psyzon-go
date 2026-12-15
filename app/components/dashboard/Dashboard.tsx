"use client";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  Boxes,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  NotebookPen,
  Plus,
  Spool,
  UsersRound,
  WalletCards,
} from "lucide-react";
import { CountUp, ProgressBar } from "../../MotionValue";
import { TypedHeading } from "../../Typewriter";
import {
  urgentOrder,
  dueLabel,
  dueTone,
  type Order,
  type OrderStatus,
} from "../../order-model";
import type { View } from "../../useViewHistory";
import type { OrderAlert } from "../../order-alerts";
import type { Task } from "../../notes/task-model";
import { nextOrderAction } from "../../order-follow-up";
import Metric from "./Metric";
type Props = {
  consoleHome?: ReactNode;
  alerts: ReadonlyMap<string, OrderAlert[]>;
  orderTasks: ReadonlyMap<string, Task[]>;
  today: string;
  sewingTotal: number;
  userName: string;
  orders: Order[];
  deliveredReceivables: Order[];
  pending: number;
  payable: number;
  nextPayables: { label: string; total: number };
  debtorsCount: number;
  overdue: Order[];
  urgent: Order[];
  dtfAlertCount: number;
  openDtfAlerts: () => void;
  displayMoney: (value: number) => string;
  displayTotal: (value: number) => string;
  setModal: (kind: "pedido" | "cliente") => void;
  setView: (view: View, id?: string) => void;
  statusProgress: Record<OrderStatus, number>;
};

export default function Dashboard({
  consoleHome,
  alerts,
  orderTasks,
  today,
  sewingTotal,
  userName,
  orders,
  deliveredReceivables,
  pending,
  payable,
  nextPayables,
  debtorsCount,
  overdue,
  urgent,
  dtfAlertCount,
  openDtfAlerts,
  displayMoney,
  displayTotal,
  setModal,
  setView,
  statusProgress,
}: Props) {
  const byDeadline = (a: Order, b: Order) =>
    (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
  const priorityOrders = [
    ...orders
      .filter((order: Order) => order.status !== "Orçamento")
      .sort(byDeadline),
    ...[...deliveredReceivables].sort(byDeadline),
  ].slice(0, 3);
  const date = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(new Date());
  return (
    <>
      {consoleHome || (
        <div className="page-heading">
          <div>
            <span className="eyebrow">VISÃO DE HOJE</span>
            <div className="greeting-row">
              <TypedHeading>
                {userName ? `Bom dia, ${userName}.` : "Bom dia."}
              </TypedHeading>
              <button
                className="notes-entry-button"
                onClick={() => setView("notas")}
              >
                <NotebookPen size={16} /> Bloco de notas
              </button>
            </div>
            <p>
              {date.charAt(0).toUpperCase() + date.slice(1)} · Tudo sob
              controle.
            </p>
          </div>
          <button className="primary" onClick={() => setModal("pedido")}>
            <Plus size={18} /> Novo pedido <kbd>N</kbd>
          </button>
        </div>
      )}
      {dtfAlertCount > 0 && (
        <button
          type="button"
          className="dashboard-dtf-alert"
          onClick={openDtfAlerts}
        >
          <AlertTriangle size={18} />
          <span>
            <b>DTF a pedir</b>
            <small>
              {dtfAlertCount}{" "}
              {dtfAlertCount === 1
                ? "pedido próximo do prazo ou atrasado"
                : "pedidos próximos do prazo ou atrasados"}
            </small>
          </span>
          <ChevronRight size={17} />
        </button>
      )}
      <div className="metric-grid sewing-metrics">
        <Metric
          icon={WalletCards}
          label="A pagar"
          value={<CountUp value={payable} format={displayTotal} />}
          detail={<span>Contas pendentes</span>}
          onClick={() => setView("financeiro")}
        />
        <Metric
          icon={CircleDollarSign}
          label="A receber"
          value={<CountUp value={pending} format={displayTotal} />}
          detail={
            <span className="metric-detail-stack">
              <span>
                {debtorsCount}{" "}
                {debtorsCount === 1 ? "cliente pendente" : "clientes pendentes"}
              </span>
              <span className="next-payables">
                <span>A pagar em {nextPayables.label}</span>
                <b>
                  <CountUp value={nextPayables.total} format={displayTotal} />
                </b>
              </span>
            </span>
          }
          onClick={() => setView("financeiro")}
        />
        <Metric
          icon={Boxes}
          label="Produção"
          value={
            <>
              <CountUp value={orders.length} />{" "}
              {orders.length === 1 ? "pedido" : "pedidos"}
            </>
          }
          detail={
            <>
              <span>
                {urgent.length}{" "}
                {urgent.length === 1 ? "entrega próxima" : "entregas próximas"}
              </span>
              {overdue.length > 0 && (
                <b className="negative">{overdue.length} atrasado</b>
              )}
            </>
          }
          onClick={() => setView("producao")}
        />
        <Metric
          icon={Spool}
          label="Costureiras · A pagar"
          value={<CountUp value={sewingTotal} format={displayTotal} />}
          detail={<span>Saldo e descontos</span>}
          onClick={() => setView("costureiras")}
        />
      </div>

      <div className="dashboard-grid">
        <div className="main-column">
          {overdue.length > 0 && (
            <section className="attention-card">
              <div className="section-title">
                <div>
                  <span className="alert-dot" />
                  <h2>Precisa da sua atenção</h2>
                </div>
                <span>{overdue.length + debtorsCount} pendências</span>
              </div>
              {overdue.slice(0, 1).map((order: Order) => (
                <button key={order.id} onClick={() => setView("producao")}>
                  <span className="attention-icon">
                    <Clock3 size={18} />
                  </span>
                  <span>
                    <b>Pedido de {order.customer} está atrasado</b>
                    <small>
                      {order.customer} · {order.product}
                    </small>
                  </span>
                  <strong>{dueLabel(order.dueDate, order.status)}</strong>
                  <ChevronRight size={17} />
                </button>
              ))}
            </section>
          )}
          <section className="panel">
            <div className="section-title">
              <div>
                <h2>Hoje</h2>
                <span className="count">{priorityOrders.length}</span>
              </div>
              <button onClick={() => setView("producao")}>
                Ver produção <ChevronRight size={16} />
              </button>
            </div>
            <div className="today-list">
              {priorityOrders.map((order: Order) => {
                const items = alerts.get(order.id) ?? [];
                const action = nextOrderAction(
                  order,
                  items,
                  orderTasks.get(order.id) ?? [],
                );
                const urgent = urgentOrder(order, today);
                return (
                  <div
                    className="today-row"
                    data-urgent={urgent}
                    key={order.id}
                  >
                    <div>
                      <b>{order.customer}</b>
                      <small>
                        {order.product}
                        {order.orderKind !== "collection" &&
                          ` · ${order.quantity} un.`}
                      </small>
                      {action && (
                        <div className="today-alerts">
                          <button
                            type="button"
                            title={
                              "detail" in action ? action.detail : undefined
                            }
                            onClick={() =>
                              setView(
                                action.view,
                                "id" in action ? action.id : undefined,
                              )
                            }
                          >
                            {action.title}
                            {"pending" in action &&
                              " · " + displayTotal(action.pending!)}{" "}
                            <ChevronRight size={13} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                    <span
                      className={`due ${urgent ? "danger" : dueTone(order.dueDate, order.status)}`}
                    >
                      {order.orderKind === "collection"
                        ? "Só cobrança"
                        : dueLabel(order.dueDate, order.status)}
                    </span>
                  </div>
                );
              })}
              {!priorityOrders.length && (
                <p className="finance-empty">Nenhuma próxima ação.</p>
              )}
            </div>
          </section>
          <section className="panel">
            <div className="section-title">
              <div>
                <h2>Próximas entregas</h2>
              </div>
              <button onClick={() => setView("producao")}>
                Ver todas <ChevronRight size={16} />
              </button>
            </div>
            <div className="delivery-list">
              {[...orders]
                .sort((a: Order, b: Order) =>
                  (a.dueDate || "9999").localeCompare(b.dueDate || "9999"),
                )
                .slice(0, 4)
                .map((order: Order) => (
                  <div
                    className="delivery-row"
                    data-urgent={urgentOrder(order, today)}
                    key={order.id}
                  >
                    <div className="avatar">
                      {order.customer
                        .split(" ")
                        .map((part) => part[0])
                        .slice(0, 2)
                        .join("")}
                    </div>
                    <div className="delivery-customer">
                      <b>{order.customer}</b>
                      <small>
                        {order.quantity} {order.product.toLowerCase()}
                      </small>
                    </div>
                    <div className="delivery-date">
                      <small>PRAZO</small>
                      <b>
                        {new Intl.DateTimeFormat("pt-BR", {
                          day: "2-digit",
                          month: "short",
                        }).format(new Date(`${order.dueDate}T00:00:00`))}
                      </b>
                    </div>
                    <div className="progress-cell">
                      <ProgressBar
                        value={statusProgress[order.status]}
                        label={`Produção de ${order.customer}`}
                      />
                      <small>
                        {order.status} ·{" "}
                        <CountUp value={statusProgress[order.status]} />%
                      </small>
                    </div>
                    <div className="pending-cell">
                      <small>PENDENTE</small>
                      <b>
                        {displayMoney(
                          order.receivable ??
                            Math.max(0, order.total - order.paid),
                        )}
                      </b>
                    </div>
                    <ChevronRight size={17} />
                  </div>
                ))}
            </div>
          </section>
        </div>
        <aside className="side-column">
          <section className="panel quick-panel">
            <div className="section-title">
              <h2>Ações rápidas</h2>
            </div>
            <button onClick={() => setModal("pedido")}>
              <Boxes size={18} />
              <span>
                <b>Novo pedido</b>
                <small>Produção e prazo</small>
              </span>
              <Plus size={17} />
            </button>
            <button onClick={() => setModal("cliente")}>
              <UsersRound size={18} />
              <span>
                <b>Novo cliente</b>
                <small>Cadastro essencial</small>
              </span>
              <Plus size={17} />
            </button>
            <button onClick={() => setView("financeiro")}>
              <WalletCards size={18} />
              <span>
                <b>Contas a pagar e receber</b>
                <small>Despesas mensais</small>
              </span>
              <ChevronRight size={17} />
            </button>
          </section>
        </aside>
      </div>
    </>
  );
}
