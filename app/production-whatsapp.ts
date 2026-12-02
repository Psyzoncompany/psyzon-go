import { productionCollarLabels, productionSummary, sortProductionRows, type ProductionChecklist, type ProductionRow } from "./production-checklist";

export function productionWhatsAppText(checklist: ProductionChecklist, fallback: { title?: string; deadline?: string } = {}) {
  const rows = sortProductionRows(checklist.rows);
  const client = checklist.client.trim() || fallback.title?.trim();
  const deadline = checklist.deadline || fallback.deadline;
  const lines = ["*LISTA DE CAMISAS*", ...(client ? [`*${client}*`] : [])];
  if (deadline) lines.push("Entrega: " + (/^\d{4}-\d{2}-\d{2}$/.test(deadline) ? deadline.split("-").reverse().join("/") : deadline));
  if (checklist.defaultCollar) lines.push("Padrão: " + productionCollarLabels[checklist.defaultCollar]);
  const models = new Map<string, Map<string, ProductionRow[]>>();
  for (const row of rows) {
    if (!models.has(row.model)) models.set(row.model, new Map());
    const sizes = models.get(row.model)!;
    if (!sizes.has(row.size)) sizes.set(row.size, []);
    sizes.get(row.size)!.push(row);
  }
  const collarSuffix = (row: ProductionRow) => row.collar && row.collar !== checklist.defaultCollar ? " · " + productionCollarLabels[row.collar] : "";
  for (const [model, sizes] of models) {
    lines.push("", `*${model}*`);
    for (const [size, pieces] of sizes) {
      lines.push("", `*Tamanho ${size} · ${pieces.length} ${pieces.length === 1 ? "peça" : "peças"}*`);
      const unnamed = new Map<string, number>();
      for (const row of pieces) {
        if (!row.name.trim() || /^sem nome$/i.test(row.name.trim())) {
          const suffix = collarSuffix(row);
          unnamed.set(suffix, (unnamed.get(suffix) ?? 0) + 1);
        } else lines.push("• " + row.name + collarSuffix(row));
      }
      for (const [suffix, quantity] of unnamed) lines.push(`• ${quantity} ${quantity === 1 ? "peça sem nome" : "peças sem nome"}${suffix}`);
    }
  }
  lines.push("", "*RESUMO POR TAMANHO*", ...productionSummary(rows).map(({ size, quantity }) => `${size}: ${quantity}`), "", `*TOTAL: ${rows.length} ${rows.length === 1 ? "peça" : "peças"}*`);
  if (checklist.notes.trim()) lines.push("", "*OBSERVAÇÕES*", checklist.notes.trim());
  return lines.join("\n");
}
