import { expandProductionShorthand } from "./production-shorthand";
import { productionHeadingSize, productionSizeHeadingPattern as sizeHeadingPattern } from "./production-size-heading";
export const productionCollarLabels = { common: "Gola normal", polo: "Gola polo", v: "Gola V" } as const;
export type ProductionCollar = keyof typeof productionCollarLabels;
export type ProductionRow = { id: string; model: string; size: string; name: string; done: boolean; collar?: ProductionCollar };
export type ProductionChecklist = { client: string; deadline: string; notes: string; rows: ProductionRow[]; warnings: string[]; defaultCollar?: ProductionCollar; orderDefaults?: { orderId: string; client: string; deadline: string; collar?: ProductionCollar } };
export const productionCollar = (value: unknown): ProductionCollar | undefined => value === "common" || value === "polo" || value === "v" ? value : undefined;

const sizeCollator = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });
const standardSizes = ["PP", "P", "M", "G", "GG", "XGG"];
const productionNotesPattern = /^(observa[çc][õo]es?|aten[çc][ãa]o(?: na produ[çc][ãa]o)?|cor(?: d[ao]s? [^:]+)?|malha|tecido|estampa)\s*:/i;
const normalizeProductionText = (line: string) => line.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
const cleanProductionLine = (line: string) => line.trim().replace(/^#{1,6}\s+/, "").replace(/^[•\-*]+\s*/, "").replace(/\*\*/g, "").trim();

export function productionInputText(text: string) {
  let section: "prices" | "summary" | undefined;
  return text.split(/\r?\n/).map(cleanProductionLine).filter(line => {
    const key = normalizeProductionText(line);
    if (/^valores\s*:?$/.test(key)) { section = "prices"; return false; }
    if (/^resumo(?:\s+(?:por tamanho|financeiro|do pedido|geral))?\s*:?$/.test(key)) { section = "summary"; return false; }
    if (!line || /^[-–—_*\s]{3,}$/.test(line) || /^\|.*\|$/.test(line)) return false;
    if (/^(lista (?:original|adicional)|(?:camisas|camisetas|pecas) (?:adicionadas|adicionais))(?:\s*[-–—:]\s*\d+\s*(?:camis(?:a|eta)s?|pecas?|unidades?|un\.?))?\s*:?$/.test(key)) {
      section = undefined;
      return false;
    }
    if (/^(?:psyzon\s*[-–—]\s*)?orcamento (?:de|para) camis(?:a|eta)s\s*:?$/.test(key) ||
        /^(?:subtotal[^:]*|(?:valor )?total(?: geral| do pedido)?|lista original|camisas adicionais)\s*:/.test(key) ||
        /^(?:(?:valor|preco)\s+(?:unitario|por (?:peca|camisa|camiseta))|camis(?:a|eta) [^:]+):\s*r\s*\$/.test(key)) return false;
    if (/^(?:observacoes?|atencao(?: na producao)?)\s*:/.test(key) || (section === "prices" && namedProductionPiece(line))) section = undefined;
    return !section || /^(cliente|pedido|prazo|entrega)\s*:/i.test(line);
  }).join("\n");
}

function namedProductionPiece(line: string) {
  const [name, size, ...details] = line.replace(/^\d+[.)]\s*/, "").split(/\s*[–—]\s*|\s+[-|]\s+/).map(part => part.trim());
  if (!name || !size || !/\p{L}/u.test(name)) return;
  const match = size.match(sizeHeadingPattern);
  if (!match || match[2] || match[3]) return;
  const collar = details.map(normalizeProductionText).find(part => /^(?:polo|gola (?:polo|normal|comum|(?:em )?v))$/.test(part));
  const model = details.find(part => /^(?:masculin[ao]s?|feminin[ao]s?|infantil|unissex|baby\s*look)$/i.test(part));
  const collarType: ProductionCollar | undefined = collar ? (collar.endsWith("polo") ? "polo" : collar.endsWith("v") ? "v" : "common") : undefined;
  return { name, size: productionHeadingSize(match[1]), model, collar: collarType };
}

function sizeOrder(size: string): [number, number, string] {
  const label = size.trim().toLocaleUpperCase("pt-BR").replace(/^TAMANHO\s+/, "").replace(/\s+/g, " ");
  const numeric = label.match(/^(\d+)(?:\s*ANOS?)?$/);
  if (numeric) return [0, Number(numeric[1]), label];
  const standard = standardSizes.indexOf(label);
  if (standard !== -1) return [1, standard, label];
  const extended = label.match(/^G(\d+)$/);
  if (extended) return [1, 5 + Number(extended[1]), label];
  if (label === "ÚNICO" || label === "UNICO") return [2, 0, label];
  if (label === "SOB MEDIDA") return [3, 0, label];
  if (!label || /^(?:PENDENTE|A CONFIRMAR|A DEFINIR|SEM TAMANHO)$/.test(label)) return [5, 0, label];
  return [4, 0, label];
}

function compareSizes(first: string, second: string) {
  const a = sizeOrder(first);
  const b = sizeOrder(second);
  return a[0] - b[0] || a[1] - b[1] || sizeCollator.compare(a[2], b[2]);
}

export function sortProductionRows(rows: ProductionRow[]) {
  const models = new Map<string, number>();
  rows.forEach(row => { if (!models.has(row.model)) models.set(row.model, models.size); });
  return [...rows].sort((a, b) => models.get(a.model)! - models.get(b.model)! || compareSizes(a.size, b.size));
}
export const sampleProductionOrder = `MASCULINA — 8 UNIDADES
Tamanho P (2)
- Enzo
- João Vítor
Tamanho M (3)
- Jeferson
- Vinícius
- Wandres
Tamanho G (1)
- João Pedro
Tamanho GG (2)
- Edivan
- Lucas
FEMININA — 8 UNIDADES
Tamanho P (5)
- Vitória
- Graziele
- Lara
- Jemina
- 1 unidade sem nome
Tamanho M (1)
- Eluisa
Tamanho G (2)
- Viviane
- Sabrina`;

export function parseProductionOrder(text: string): ProductionChecklist {
  if (!text.trim() || text.length > 30000) throw new Error("Cole uma lista de até 30 mil caracteres.");
  const rows: ProductionRow[] = []; const warnings: string[] = []; const notes: string[] = [];
  let model = "Masculina"; let size = "A confirmar"; let client = ""; let deadline = "";
  const expected: Array<{ label: string; count: number; start: number; end?: number; level: "model" | "size" }> = [];
  const close = (level: "model" | "size") => expected.filter((item) => item.end === undefined && (level === "model" || item.level === "size")).forEach((item) => { item.end = rows.length; });
  for (const raw of expandProductionShorthand(productionInputText(text)).split(/\r?\n/)) {
    const line = cleanProductionLine(raw);
    if (!line) continue;
    if (/^(cliente|pedido)\s*:/i.test(line)) { client = line.split(":").slice(1).join(":").trim(); continue; }
    if (/^(prazo|entrega)\s*:/i.test(line)) { const value = line.split(":").slice(1).join(":").trim(); if (/^\d{4}-\d{2}-\d{2}$/.test(value)) deadline = value; else notes.push(line); continue; }
    const heading = line.replace(/:\s*$/, "").match(/^(masculin[ao]s?|feminin[ao]s?|infantil|unissex|manga curta(?:\s*[-–—]\s*padrão)?|manga comprida|sob medida|modelo\s+.+?)(?:\s*[-–—:]\s*(\d+)\s*(?:unidades?|un\.?))?$/i);
    if (heading) { close("model"); model = heading[1]; size = "A confirmar"; if (heading[2]) expected.push({ label: model, count: Number(heading[2]), start: rows.length, level: "model" }); continue; }
    const sizeHeading = line.match(sizeHeadingPattern);
    if (sizeHeading) { close("size"); size = productionHeadingSize(sizeHeading[1]); const count = sizeHeading[2] ?? sizeHeading[3]; if (count !== undefined) expected.push({ label: `${model} / ${size}`, count: Number(count), start: rows.length, level: "size" }); continue; }
    if (productionNotesPattern.test(line)) { notes.push(line); continue; }
    const piece = namedProductionPiece(line);
    if (piece) {
      if (rows.length >= 500) throw new Error("A lista deve ter entre 1 e 500 peças.");
      rows.push({ id: `piece-${rows.length + 1}`, ...piece, model: piece.model ?? model, done: false });
      continue;
    }
    if (size === "A confirmar") { notes.push(line); continue; }
    const unnamed = line.match(/^(\d+)\s*(?:unidades?|un\.?)?\s*sem nome$/i);
    const quantity = unnamed ? Number(unnamed[1]) : 1;
    if (!quantity || rows.length + quantity > 500) throw new Error("A lista deve ter entre 1 e 500 peças.");
    for (let index = 0; index < quantity; index++) rows.push({ id: `piece-${rows.length + 1}`, model, size, name: unnamed ? "Sem nome" : line.replace(/^\d+[.)]\s*/, ""), done: false });
  }
  close("model");
  for (const item of expected) { const actual = (item.end ?? rows.length) - item.start; if (actual !== item.count) warnings.push(`${item.label}: informado ${item.count}, encontrados ${actual}. Confira a lista.`); }
  if (!rows.length) throw new Error("Não encontrei nomes por tamanho. Use o exemplo ou tente organizar com IA.");
  const counts = new Map<string, number>();
  rows.filter((row) => row.name.toLocaleLowerCase("pt-BR") !== "sem nome").forEach((row) => counts.set(row.name, (counts.get(row.name) ?? 0) + 1));
  counts.forEach((count, name) => { if (count > 1) warnings.push(`${name} aparece ${count} vezes. Confira se são peças diferentes.`); });
  return validateProductionChecklist({ client, deadline, notes: notes.join("\n"), rows, warnings });
}

// Model selection comes from the supplied list, never from a person's name.
export function applyProductionSourceModels(checklist: ProductionChecklist, text: string): ProductionChecklist {
  const normalize = normalizeProductionText;
  let currentModel = "Masculina";
  const lines = text.split(/\r?\n/).map(raw => {
    const line = raw.trim().replace(/^[•\-*]+\s*/, "").replace(/\*\*/g, "");
    const heading = line.replace(/:\s*$/, "").match(/^(masculin[ao]s?|feminin[ao]s?|infantil|unissex|manga curta(?:\s*[-–—]\s*padrão)?|manga comprida|sob medida|modelo\s+.+?)(?:\s*[-–—:]\s*\d+\s*(?:unidades?|un\.?))?$/i);
    if (heading) currentModel = heading[1];
    return { line: normalize(line), model: currentModel, heading: !!heading };
  });
  const containsName = (line: string, name: string) => {
    const start = line.indexOf(name);
    if (start < 0) return false;
    const letter = /[\p{L}\p{N}]/u;
    return (start === 0 || !letter.test(line[start - 1])) && (start + name.length === line.length || !letter.test(line[start + name.length]));
  };
  const used = new Set<number>();
  // Anonymous pieces cannot be matched by a person's name. Match their explicit
  // source sizes/models instead, so AI reordering cannot swap masculine/feminine.
  let anonymous: ProductionRow[] = [];
  try { anonymous = parseProductionOrder(text).rows.filter(row => row.name.toLocaleLowerCase("pt-BR") === "sem nome"); } catch { /* Unstructured lists still use the source-line rules below. */ }
  const rows = checklist.rows.map(row => {
    const name = normalize(row.name);
    if (name === "sem nome") {
      let index = anonymous.findIndex(piece => normalize(piece.size) === normalize(row.size) && normalize(piece.model) === normalize(row.model));
      if (index < 0) index = anonymous.findIndex(piece => normalize(piece.size) === normalize(row.size));
      if (index >= 0) return { ...row, model: anonymous.splice(index, 1)[0].model };
    }
    const matches = lines.map((entry, index) => ({ ...entry, index })).filter(entry => !entry.heading && (name === "sem nome" ? /\bsem nome\b/.test(entry.line) : containsName(entry.line, name)));
    const source = matches.find(entry => !used.has(entry.index)) ?? matches[0];
    if (source) used.add(source.index);
    // Inline specifications apply to this piece; headings apply to their section.
    const details = source?.line.replace(name, " ");
    const explicitModel = normalize(row.model).trim();
    const customModel = explicitModel && !/^(geral|a confirmar)$/.test(explicitModel) && details && containsName(details, explicitModel) ? row.model : undefined;
    const specification = details?.match(/\b(masculin[ao]s?|feminin[ao]s?|infantil|unissex|baby\s*look)\b/i)?.[1];
    const model = customModel || specification || source?.model || "Masculina";
    const collar = source && namedProductionPiece(source.line)?.collar;
    return { ...row, collar, model: /^(geral|a confirmar)?$/i.test(model) ? "Masculina" : model };
  });
  return { ...checklist, rows: sortProductionRows(rows) };
}

export function validateProductionChecklist(value: unknown): ProductionChecklist {
  if (!value || typeof value !== "object") throw new Error("Checklist inválido.");
  const data = value as Record<string, unknown>;
  if (!Array.isArray(data.rows) || data.rows.length < 1 || data.rows.length > 500) throw new Error("A lista deve ter entre 1 e 500 peças.");
  const string = (input: unknown, max: number) => { if (typeof input !== "string" || input.length > max) throw new Error("O checklist contém um campo inválido."); return input.trim(); };
  const defaultCollar = productionCollar(data.defaultCollar);
  const source = data.orderDefaults && typeof data.orderDefaults === "object" ? data.orderDefaults as Record<string, unknown> : undefined;
  const orderDefaults = source && typeof source.orderId === "string" && source.orderId.length <= 160 && typeof source.client === "string" && source.client.length <= 120 && typeof source.deadline === "string" && source.deadline.length <= 10 ? { orderId: source.orderId, client: source.client, deadline: source.deadline, ...(productionCollar(source.collar) ? { collar: productionCollar(source.collar) } : {}) } : undefined;
  return { ...(orderDefaults ? { orderDefaults } : {}), ...(defaultCollar ? { defaultCollar } : {}), client: string(data.client ?? "", 120), deadline: string(data.deadline ?? "", 10), notes: string(data.notes ?? "", 4000), warnings: Array.isArray(data.warnings) ? data.warnings.slice(0, 30).map((warning) => string(warning, 300)) : [], rows: sortProductionRows(data.rows.map((value, index): ProductionRow => { if (!value || typeof value !== "object") throw new Error("Peça inválida."); const row = value as Record<string, unknown>; const collar = productionCollar(row.collar); return { id: `piece-${index + 1}`, model: string(row.model, 80), size: string(row.size, 40), name: string(row.name, 160) || "Sem nome", done: row.done === true, ...(collar ? { collar } : {}) }; })) };
}

export function productionSummary(rows: ProductionRow[]) {
  const map = new Map<string, number>();
  rows.forEach((row) => map.set(row.size, (map.get(row.size) ?? 0) + 1));
  return [...map].sort(([a], [b]) => compareSizes(a, b)).map(([size, quantity]) => ({ size, quantity }));
}

export function productionPages(rows: ProductionRow[], continuationCapacity = 15) {
  const ordered = sortProductionRows(rows);
  const pages: ProductionRow[][][] = [[[], []]];
  let page = 0; let column = 0; let used = 0;
  for (const row of ordered) {
    let previous = pages[page][column].at(-1);
    const labelLength = row.name.length + (row.collar ? productionCollarLabels[row.collar].length + 3 : 0);
    const weight = () => 1 + Math.max(0, Math.ceil(labelLength / 22) - 1) * .6 + (previous?.model !== row.model ? 1.5 : 0) + (previous?.model !== row.model || previous?.size !== row.size ? 1.2 : 0);
    if (used + weight() > (page === 0 ? 15 : continuationCapacity) && pages[page][column].length) {
      if (column === 0) column = 1;
      else { page += 1; column = 0; pages.push([[], []]); }
      used = 0; previous = undefined;
    }
    used += weight(); pages[page][column].push(row);
  }
  return pages;
}
