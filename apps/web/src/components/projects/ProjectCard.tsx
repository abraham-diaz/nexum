import { useRef } from "react";
import { Link } from "react-router-dom";
import {
  Database,
  Ellipsis,
  FileText,
  FolderInput,
  FolderKanban,
  Pencil,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Project } from "@/lib/api";

export interface ProjectContent {
  id: string;
  type: "project" | "database" | "document";
  name: string;
  updatedAt: string;
}

const PREVIEW_LIMIT = 4;

const CONTENT_ICONS = {
  project: FolderKanban,
  database: Database,
  document: FileText,
};

function formatUpdated(iso: string) {
  const date = new Date(iso);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86_400_000);
  if (days < 30) {
    return new Intl.RelativeTimeFormat("es", { numeric: "auto" }).format(-Math.max(days, 0), "day");
  }
  return date.toLocaleDateString("es", { year: "numeric", month: "short", day: "numeric" });
}

export default function ProjectCard({
  project,
  contents,
  updatedAt,
  onMove,
  onRename,
  onDelete,
}: {
  project: Project;
  /** Subprojects first, then databases and documents. Undefined until they load. */
  contents: ProjectContent[] | undefined;
  updatedAt: string;
  onMove: () => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  // Actions open dialogs. Running them once the menu is gone keeps the two from
  // fighting over focus and over the page lock.
  const pendingAction = useRef<(() => void) | null>(null);
  const afterClose = (action: () => void) => () => {
    pendingAction.current = action;
  };
  const preview = contents?.slice(0, PREVIEW_LIMIT) ?? [];
  const remaining = (contents?.length ?? 0) - preview.length;

  const counts = [
    { icon: FolderKanban, value: project._count?.children ?? 0, one: "subproyecto", many: "subproyectos" },
    { icon: Database, value: project._count?.databases ?? 0, one: "base de datos", many: "bases de datos" },
    { icon: FileText, value: project._count?.documents ?? 0, one: "documento", many: "documentos" },
  ].filter((count) => count.value > 0);

  return (
    <article className="relative flex flex-col rounded-xl border bg-card shadow-sm transition-[border-color,box-shadow] hover:border-foreground/30 hover:shadow-md has-[h2_a:focus-visible]:ring-[3px] has-[h2_a:focus-visible]:ring-ring">
      <div className="flex items-start gap-3 p-4">
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-background text-lg font-semibold"
        >
          {[...project.name.trim()][0]?.toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold leading-snug">
            {/* The link covers the whole card; inner controls sit above it. */}
            <Link
              to={`/projects/${project.id}`}
              className="line-clamp-2 wrap-anywhere outline-none after:absolute after:inset-0 after:rounded-xl"
            >
              {project.name}
            </Link>
          </h2>
          <p className="mt-0.5 text-xs text-card-foreground/75">
            Actualizado {formatUpdated(updatedAt)}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Acciones de ${project.name}`}
              className="relative z-10 -mt-1 -mr-1"
            >
              <Ellipsis className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            onCloseAutoFocus={(e) => {
              if (!pendingAction.current) return;
              e.preventDefault();
              pendingAction.current();
              pendingAction.current = null;
            }}
          >
            <DropdownMenuItem onSelect={afterClose(onRename)}>
              <Pencil />
              Renombrar
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={afterClose(onMove)}>
              <FolderInput />
              Mover
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={afterClose(onDelete)}>
              <Trash2 />
              Eliminar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="mx-2 mb-2 flex-1 rounded-lg bg-background p-1 inset-shadow-sm">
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
          <p className="flex h-full items-center justify-center px-2 py-1.5 text-center text-sm text-muted-foreground">
            {contents ? "Vacío. Ábrelo para añadir algo." : "Cargando contenido…"}
          </p>
        )}
      </div>

      {counts.length > 0 && (
        <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 pt-0.5 pb-2.5 text-xs text-card-foreground/75">
          {counts.map(({ icon: Icon, value, one, many }) => (
            <li key={one} className="flex items-center gap-1.5">
              <Icon className="size-3.5" />
              {value} {value === 1 ? one : many}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
