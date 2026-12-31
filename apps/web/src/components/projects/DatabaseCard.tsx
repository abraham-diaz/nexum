import { KanbanSquare, Rows3, Table2 } from "lucide-react";
import ItemCard, { CardEmpty, CardSummary, type ItemActions } from "@/components/projects/ItemCard";
import type { ProjectDatabase } from "@/lib/api";
import { formatRelativeDay } from "@/lib/dates";

export default function DatabaseCard({
  database,
  ...actions
}: { database: ProjectDatabase } & ItemActions) {
  const isBoard = database.viewType === "BOARD";
  const Icon = isBoard ? KanbanSquare : Table2;
  const total = database._count.rows;
  const remaining = total - database.rows.length;

  return (
    <ItemCard
      to={`/databases/${database.id}`}
      name={database.name}
      heading="h3"
      mark={<Icon className="size-5" />}
      // Editing rows does not touch the database's own date, so only this one is reliable.
      detail={`Creada ${formatRelativeDay(database.createdAt)}`}
      summary={
        total > 0 && (
          <CardSummary items={[{ icon: Rows3, value: total, one: "fila", many: "filas" }]} />
        )
      }
      {...actions}
    >
      {total > 0 ? (
        <ul className="text-sm">
          {database.rows.map((row) => {
            const title = row.cells[0]?.value;
            return (
              <li key={row.id} className="truncate px-2 py-1.5">
                {typeof title === "string" && title.trim() ? (
                  title
                ) : (
                  <span className="text-muted-foreground italic">Sin título</span>
                )}
              </li>
            );
          })}
          {remaining > 0 && (
            <li className="px-2 py-1.5 text-xs text-muted-foreground">y {remaining} más</li>
          )}
        </ul>
      ) : (
        <CardEmpty>Sin filas. Ábrela para añadir una.</CardEmpty>
      )}
    </ItemCard>
  );
}
