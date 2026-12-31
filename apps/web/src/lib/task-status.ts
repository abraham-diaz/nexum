import type { SelectOption } from "@/lib/select-options";

const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();

// Keep in step with the API's database-preview.service.ts, which leaves these
// columns out of the project cards.
const FINISHED = new Set([
  "hecho", "hecha", "terminado", "terminada", "finalizado", "finalizada",
  "completado", "completada", "done", "completed", "finished",
]);

/** Columns are free text: the template's id or a usual name marks the finished one. */
export const isFinishedOption = (option: SelectOption) =>
  FINISHED.has(option.id) || FINISHED.has(normalize(option.value));

export const isPriorityName = (name: string) => /\b(prioridad|priority)\b/.test(normalize(name));

export const isStartDateName = (name: string) =>
  /\b(inicio|comienzo|desde|start)\b/.test(normalize(name));

export const isDueDateName = (name: string) =>
  /\b(fin|final|hasta|limite|entrega|vence|vencimiento|end|due|deadline)\b/.test(normalize(name));
