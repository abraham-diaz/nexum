import { useMemo } from "react";
import { CircleDashed, KanbanSquare, Rows3, Table2 } from "lucide-react";
import ItemCard, { CardEmpty, CardSummary, type ItemActions } from "@/components/projects/ItemCard";
import { OptionBadge } from "@/components/database/OptionSelect";
import type { ProjectDatabase } from "@/lib/api";
import { formatRelativeDay } from "@/lib/dates";
import { normalizeMultiValue, normalizeOptions } from "@/lib/select-options";
import { cn } from "@/lib/utils";

/** Title, status and labels of a row, picked the same way the board does. */
function useRowReader({ properties, viewType }: ProjectDatabase) {
  return useMemo(() => {
    const title = properties.find((p) => p.type === "TEXT");
    const isBoard = viewType === "BOARD";
    const status = isBoard ? properties.find((p) => p.type === "SELECT") : undefined;
    const statusOptions = normalizeOptions(status?.config);
    const labels = (isBoard ? properties.filter((p) => p.type === "MULTI_SELECT") : []).map(
      ({ id, config }) => ({ id, options: normalizeOptions(config) })
    );

    return (row: ProjectDatabase["rows"][number]) => {
      const value = (id?: string) => row.cells.find((cell) => cell.propertyId === id)?.value;
      return {
        title: String(value(title?.id) ?? "").trim(),
        status: statusOptions.find((option) => option.value === value(status?.id)),
        labels: labels.flatMap(({ id, options }) => {
          const selected = normalizeMultiValue(value(id));
          return options.filter((option) => selected.includes(option.value));
        }),
      };
    };
  }, [properties, viewType]);
}

export default function DatabaseCard({
  database,
  ...actions
}: { database: ProjectDatabase } & ItemActions) {
  const readRow = useRowReader(database);
  const isBoard = database.viewType === "BOARD";
  const Icon = isBoard ? KanbanSquare : Table2;
  const rows = database.rows.map((row) => ({ id: row.id, ...readRow(row) }));
  const total = database._count.rows;
  const unfinished = database.unfinishedCount;
  const remaining = (unfinished ?? total) - database.rows.length;

  return (
    <ItemCard
      to={`/databases/${database.id}`}
      name={database.name}
      heading="h3"
      mark={<Icon className="size-5" />}
      // Editing rows does not touch the database's own date, so only this one is reliable.
      detail={`Creada ${formatRelativeDay(database.createdAt)}`}
      summary={
        database.rows.length > 0 && (
          <CardSummary
            items={[
              unfinished === null
                ? { icon: Rows3, value: total, one: "fila", many: "filas" }
                : { icon: CircleDashed, value: unfinished, one: "sin terminar", many: "sin terminar" },
            ]}
          />
        )
      }
      {...actions}
    >
      {database.rows.length > 0 ? (
        <>
          <ul className="text-sm">
            {rows.map(({ id, title, status, labels }, index) => {
              const statusName = status?.value ?? "Sin categoría";
              // Rows come sorted by status: each status draws one unbroken line.
              const startsLine = index === 0 || rows[index - 1].status !== status;
              const endsLine = index === rows.length - 1 || rows[index + 1].status !== status;
              return (
                <li key={id} className="flex items-center">
                  {isBoard && (
                    <span
                      title={statusName}
                      className={cn(
                        "relative z-10 self-stretch pl-2",
                        startsLine && "pt-1",
                        endsLine && "pb-1"
                      )}
                    >
                      <span
                        className={cn(
                          "block h-full w-1 bg-muted-foreground/40",
                          startsLine && "rounded-t-full",
                          endsLine && "rounded-b-full"
                        )}
                        style={{ backgroundColor: status?.color }}
                      />
                      <span className="sr-only">{statusName}</span>
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate px-2 py-1.5">
                    {title || <span className="text-muted-foreground italic">Sin título</span>}
                  </span>
                  {labels.length > 0 && (
                    <span
                      title={labels.map((label) => label.value).join(", ")}
                      className="relative z-10 flex max-w-2/5 shrink-0 items-center gap-1 pr-2"
                    >
                      <OptionBadge label={labels[0].value} color={labels[0].color} />
                      {labels.length > 1 && (
                        <span className="text-xs text-muted-foreground">+{labels.length - 1}</span>
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {remaining > 0 && (
            <p className="px-2 py-1.5 text-xs text-muted-foreground">y {remaining} más</p>
          )}
        </>
      ) : (
        <CardEmpty>
          {total > 0 ? "Todo terminado." : "Sin filas. Ábrela para añadir una."}
        </CardEmpty>
      )}
    </ItemCard>
  );
}
