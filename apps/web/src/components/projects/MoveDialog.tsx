import { useEffect, useState } from "react";
import { ChevronRight, FolderInput, FolderKanban, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useProjectChildren } from "@/hooks/use-projects";
import { useMoveItem, type MovableKind } from "@/hooks/use-move";
import type { Project } from "@/lib/api";

export interface MovableItem {
  kind: MovableKind;
  id: string;
  name: string;
  /** Project that holds it, or null for a root project. */
  parentId: string | null;
}

const KIND_LABELS: Record<MovableKind, string> = {
  project: "este proyecto",
  database: "esta base de datos",
  document: "este documento",
};

interface Crumb {
  id: string | null;
  name: string;
}

const ROOT_CRUMB: Crumb = { id: null, name: "Proyectos" };

export default function MoveDialog({
  open,
  onOpenChange,
  item,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: MovableItem | null;
}) {
  const [breadcrumb, setBreadcrumb] = useState<Crumb[]>([ROOT_CRUMB]);
  const moveMutation = useMoveItem();

  const folder = breadcrumb[breadcrumb.length - 1];
  const { data: children, isLoading } = useProjectChildren(folder.id);

  useEffect(() => {
    if (open) {
      setBreadcrumb([ROOT_CRUMB]);
      moveMutation.reset();
    }
  }, [open, item?.id]);

  if (!item) return null;

  const isCurrentLocation = folder.id === item.parentId;
  // Only projects can live at the root.
  const needsProject = item.kind !== "project" && folder.id === null;

  // The item itself and the project that already holds it always go first.
  const isPinned = (child: Project) => child.id === item.id || child.id === item.parentId;
  const folders = [...(children ?? [])].sort((a, b) => Number(isPinned(b)) - Number(isPinned(a)));

  const navigateInto = (target: Project) => {
    if (target.id === item.id) return;
    setBreadcrumb((prev) => [...prev, { id: target.id, name: target.name }]);
  };

  const goToCrumb = (index: number) => {
    setBreadcrumb((prev) => prev.slice(0, index + 1));
  };

  const handleMoveHere = () => {
    moveMutation.mutate(
      { kind: item.kind, id: item.id, targetId: folder.id },
      { onSuccess: () => onOpenChange(false) }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mover "{item.name}"</DialogTitle>
          <DialogDescription>
            Entra en el proyecto al que quieres mover {KIND_LABELS[item.kind]}.
          </DialogDescription>
        </DialogHeader>

        {/* Breadcrumb */}
        <div className="flex items-center gap-1 flex-wrap text-sm">
          {breadcrumb.map((crumb, index) => (
            <span key={crumb.id ?? "root"} className="flex items-center gap-1">
              {index > 0 && (
                <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
              )}
              <button
                onClick={() => goToCrumb(index)}
                disabled={index === breadcrumb.length - 1}
                className={
                  index === breadcrumb.length - 1
                    ? "font-medium"
                    : "text-muted-foreground hover:text-foreground transition-colors"
                }
              >
                {crumb.name}
              </button>
            </span>
          ))}
        </div>

        {/* Folder list */}
        <div className="max-h-64 overflow-y-auto rounded-md border divide-y">
          {isLoading ? (
            <div className="flex items-center justify-center p-6">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          ) : folders.length > 0 ? (
            folders.map((child) => {
              const isSelf = child.id === item.id;
              const isCurrent = child.id === item.parentId;
              // Opening the current project only helps to reach its other subprojects.
              const otherChildren =
                (child._count?.children ?? 0) - (item.kind === "project" ? 1 : 0);
              const isDisabled = isSelf || (isCurrent && otherChildren <= 0);
              return (
                <button
                  key={child.id}
                  disabled={isDisabled}
                  onClick={() => navigateInto(child)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-sm text-left transition-colors hover:bg-muted/50 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed"
                >
                  <FolderKanban className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="truncate">{child.name}</span>
                  <span className="ml-auto flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                    {isSelf && "Este proyecto"}
                    {isCurrent && "Ubicación actual"}
                    {!isDisabled && <ChevronRight className="h-3.5 w-3.5" />}
                  </span>
                </button>
              );
            })
          ) : (
            <p className="p-4 text-sm text-muted-foreground text-center">
              No hay subproyectos aquí.
            </p>
          )}
        </div>

        {moveMutation.isError && (
          <p className="text-sm text-destructive">
            {moveMutation.error instanceof Error
              ? moveMutation.error.message
              : "No se pudo mover."}
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            onClick={handleMoveHere}
            disabled={isCurrentLocation || needsProject || moveMutation.isPending}
          >
            {moveMutation.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <FolderInput className="mr-2 h-4 w-4" />
            )}
            <span className="truncate">
              {needsProject
                ? "Elige un proyecto"
                : isCurrentLocation
                  ? "Ya está aquí"
                  : folder.id === null
                    ? "Convertir en proyecto principal"
                    : `Mover a "${folder.name}"`}
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
