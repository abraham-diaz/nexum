import { prisma } from '@nexum/shared';
import type { Database, Property, PropertyType } from '@nexum/shared';

const PREVIEW_ROWS = 4;
// Title, status and labels: what the web shows of each previewed row.
const PREVIEW_TYPES: PropertyType[] = ['TEXT', 'SELECT', 'MULTI_SELECT'];

// Columns are free text, so a finished one is recognized by the id it has in our
// template or by its name.
const FINISHED = new Set([
  'hecho', 'hecha', 'terminado', 'terminada', 'finalizado', 'finalizada',
  'completado', 'completada', 'done', 'completed', 'finished',
]);

const normalize = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();

const isFinished = (option: { id: string; value: string }) =>
  FINISHED.has(option.id) || FINISHED.has(normalize(option.value));

// Older data stores the options as plain strings.
function readOptions(config: unknown): { id: string; value: string }[] {
  const raw = (config as { options?: unknown } | null)?.options;
  if (!Array.isArray(raw)) return [];
  return raw.map((option) =>
    typeof option === 'string'
      ? { id: option, value: option }
      : { id: String(option?.id ?? ''), value: String(option?.value ?? '') }
  );
}

/**
 * Unfinished rows, the closest to being finished first: columns are read backwards
 * from the finished one, then any columns after it, then rows without a status.
 * Rows keep their own order within a column.
 */
export function sortUnfinished<T extends { status: unknown }>(rows: T[], config: unknown): T[] {
  const options = readOptions(config);
  const finished = new Set(options.filter(isFinished).map((option) => option.value));
  const firstFinished = options.findIndex(isFinished);
  const end = firstFinished === -1 ? options.length : firstFinished;
  const columns = [...options.slice(0, end).reverse(), ...options.slice(end)].map((o) => o.value);

  const rank = (status: unknown) => {
    const index = columns.indexOf(status as string);
    return index === -1 ? columns.length : index;
  };
  return rows
    .filter((row) => !finished.has(row.status as string))
    .sort((a, b) => rank(a.status) - rank(b.status));
}

async function findBoardRowIds(databaseId: string, status: Property) {
  const rows = await prisma.row.findMany({
    where: { databaseId },
    orderBy: { order: 'asc' },
    select: { id: true, cells: { where: { propertyId: status.id }, select: { value: true } } },
  });
  return sortUnfinished(
    rows.map((row) => ({ id: row.id, status: row.cells[0]?.value })),
    status.config
  ).map((row) => row.id);
}

/** Adds what a project's card shows of a database: its first rows, or a board's unfinished ones. */
export async function withPreview<T extends Database>(database: T) {
  const properties = await prisma.property.findMany({
    where: { databaseId: database.id, type: { in: PREVIEW_TYPES } },
    orderBy: { order: 'asc' },
  });
  // The board groups by the first select property.
  const status =
    database.viewType === 'BOARD' ? properties.find((p) => p.type === 'SELECT') : undefined;
  const unfinishedIds = status ? await findBoardRowIds(database.id, status) : null;
  const previewIds = unfinishedIds?.slice(0, PREVIEW_ROWS);

  const rows = await prisma.row.findMany({
    where: { databaseId: database.id, ...(previewIds && { id: { in: previewIds } }) },
    orderBy: { order: 'asc' },
    take: PREVIEW_ROWS,
    select: {
      id: true,
      cells: {
        where: { property: { type: { in: PREVIEW_TYPES } } },
        select: { propertyId: true, value: true },
      },
    },
  });
  if (previewIds) rows.sort((a, b) => previewIds.indexOf(a.id) - previewIds.indexOf(b.id));

  return { ...database, properties, rows, unfinishedCount: unfinishedIds?.length ?? null };
}
