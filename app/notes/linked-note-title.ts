import type { NoteDraft } from "../notes-model";

export function linkedNoteTitle(draft: NoteDraft, orders: readonly { id: string; customer: string }[], customers: readonly { id: string; name: string }[]): NoteDraft {
  if (!/^(?:nova anotação|sem título)?$/iu.test(draft.title.trim())) return draft;
  const name = (orders.find(order => order.id === draft.document.orderId)?.customer
    || customers.find(customer => customer.id === draft.document.customerId)?.name)?.trim();
  return name ? { ...draft, title: name.slice(0, 200) } : draft;
}
