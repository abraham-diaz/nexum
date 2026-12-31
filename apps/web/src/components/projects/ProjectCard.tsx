import { Link } from "react-router-dom";
import { Database, FileText, FolderKanban } from "lucide-react";
import ItemCard, { CardEmpty, CardSummary, type ItemActions } from "@/components/projects/ItemCard";
import type { ProjectItem } from "@/hooks/use-project-contents";
import { formatRelativeDay } from "@/lib/dates";

const PREVIEW_LIMIT = 4;

const CONTENT_ICONS = {
  project: FolderKanban,
  database: Database,
  document: FileText,
};

export default function ProjectCard({
  item: { project, contents, updatedAt },
  heading = "h2",
  ...actions
}: { item: ProjectItem; heading?: "h2" | "h3" } & ItemActions) {
  const preview = contents?.slice(0, PREVIEW_LIMIT) ?? [];
  const remaining = (contents?.length ?? 0) - preview.length;

  const counts = [
    { icon: FolderKanban, value: project._count?.children ?? 0, one: "subproyecto", many: "subproyectos" },
    { icon: Database, value: project._count?.databases ?? 0, one: "base de datos", many: "bases de datos" },
    { icon: FileText, value: project._count?.documents ?? 0, one: "documento", many: "documentos" },
  ].filter((count) => count.value > 0);

  return (
    <ItemCard
      to={`/projects/${project.id}`}
      name={project.name}
      heading={heading}
      mark={[...project.name.trim()][0]?.toUpperCase()}
      detail={`Actualizado ${formatRelativeDay(updatedAt)}`}
      summary={counts.length > 0 && <CardSummary items={counts} />}
      {...actions}
    >
      {preview.length > 0 ? (
        <ul>
          {preview.map((item) => {
            const Icon = CONTENT_ICONS[item.type];
            return (
              <li key={item.id}>
                <Link
                  to={`/${item.type}s/${item.id}`}
                  className="relative z-10 flex items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-2.5"
                >
                  <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{item.name}</span>
                </Link>
              </li>
            );
          })}
          {remaining > 0 && (
            <li className="px-2 py-1.5 text-xs text-muted-foreground">y {remaining} más</li>
          )}
        </ul>
      ) : (
        <CardEmpty>{contents ? "Vacío. Ábrelo para añadir algo." : "Cargando contenido…"}</CardEmpty>
      )}
    </ItemCard>
  );
}
