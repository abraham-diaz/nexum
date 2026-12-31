import { useMemo, useState } from "react";
import { Plus, FolderKanban, Loader2 } from "lucide-react";
import MoveDialog from "@/components/projects/MoveDialog";
import ProjectCard, { type ProjectContent } from "@/components/projects/ProjectCard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDatabases } from "@/hooks/use-databases";
import { useDocuments } from "@/hooks/use-documents";
import {
  useProjects,
  useCreateProject,
  useUpdateProject,
  useDeleteProject,
} from "@/hooks/use-projects";
import type { Project } from "@/lib/api";

function ProjectFormDialog({
  open,
  onOpenChange,
  title,
  description,
  initialName = "",
  onSubmit,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  initialName?: string;
  onSubmit: (name: string) => void;
  isPending: boolean;
}) {
  const [name, setName] = useState(initialName);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) onSubmit(name.trim());
          }}
        >
          <Input
            placeholder="Nombre del proyecto"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          <DialogFooter className="mt-4">
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" disabled={!name.trim() || isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteProjectDialog({
  open,
  onOpenChange,
  project,
  onConfirm,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
  onConfirm: () => void;
  isPending: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Eliminar proyecto</DialogTitle>
          <DialogDescription>
            ¿Estás seguro de que quieres eliminar{" "}
            <strong>{project?.name}</strong>? Todos los subproyectos y bases de
            datos incluidos también se eliminarán. Esta acción no se puede deshacer.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancelar</Button>
          </DialogClose>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Eliminar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type SortOrder = "recent" | "name";

// Filtering a handful of projects is slower than looking at them.
const TOOLS_THRESHOLD = 6;

const byNewest = (a: ProjectContent, b: ProjectContent) => b.updatedAt.localeCompare(a.updatedAt);

const newest = (own: string, contents: ProjectContent[] = []) =>
  contents.reduce((latest, { updatedAt }) => (updatedAt > latest ? updatedAt : latest), own);

const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export default function Projects() {
  const { data: projects, isLoading, error } = useProjects();

  const createMutation = useCreateProject();
  const updateMutation = useUpdateProject();
  const deleteMutation = useDeleteProject();

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [moveTarget, setMoveTarget] = useState<Project | null>(null);

  const { data: databases } = useDatabases();
  const { data: documents } = useDocuments();
  const contentsLoaded = !!databases && !!documents;

  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState<SortOrder>("recent");
  const showTools = (projects?.length ?? 0) >= TOOLS_THRESHOLD;

  const projectItems = useMemo(() => {
    const byProject = new Map<string, ProjectContent[]>();
    const add = (projectId: string, content: ProjectContent) => {
      const list = byProject.get(projectId);
      if (list) list.push(content);
      else byProject.set(projectId, [content]);
    };
    for (const { id, name, updatedAt, projectId } of databases ?? []) {
      add(projectId, { id, type: "database", name, updatedAt });
    }
    for (const { id, title, updatedAt, projectId } of documents ?? []) {
      add(projectId, { id, type: "document", name: title, updatedAt });
    }

    return (projects ?? []).map((project) => {
      // Editing something inside a project does not touch the project's own date.
      const subprojects = (project.children ?? []).map(({ id, name, updatedAt }) => ({
        id,
        type: "project" as const,
        name,
        updatedAt: newest(updatedAt, byProject.get(id)),
      }));
      const items = byProject.get(project.id) ?? [];
      return {
        project,
        contents: [...subprojects.sort(byNewest), ...items.sort(byNewest)],
        updatedAt: newest(project.updatedAt, [...subprojects, ...items]),
      };
    });
  }, [projects, databases, documents]);

  const visibleProjects = useMemo(() => {
    const query = showTools ? normalize(filter.trim()) : "";
    return projectItems
      .filter(({ project }) => normalize(project.name).includes(query))
      .sort((a, b) =>
        sort === "name"
          ? a.project.name.localeCompare(b.project.name, "es")
          : b.updatedAt.localeCompare(a.updatedAt)
      );
  }, [projectItems, filter, sort, showTools]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-destructive">
          Error al cargar los proyectos. Asegúrate de que el servidor API esté en ejecución.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Proyectos</h1>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Nuevo proyecto
        </Button>
      </div>

      {projects?.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-6 sm:p-12 text-center">
          <FolderKanban className="h-12 w-12 text-muted-foreground mb-4" />
          <h2 className="text-lg font-semibold">Sin proyectos aún</h2>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            Crea tu primer proyecto para empezar a organizar tus bases de datos.
          </p>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Nuevo proyecto
          </Button>
        </div>
      ) : (
        <>
          {showTools && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                type="search"
                aria-label="Filtrar proyectos"
                placeholder="Filtrar por nombre"
                className="sm:max-w-xs"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
              <Select value={sort} onValueChange={(value) => setSort(value as SortOrder)}>
                <SelectTrigger aria-label="Ordenar proyectos" className="w-full sm:w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recent">Más recientes</SelectItem>
                  <SelectItem value="name">Por nombre</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {visibleProjects.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Ningún proyecto se llama así. Prueba con otro nombre.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
              {visibleProjects.map(({ project, contents, updatedAt }) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  contents={contentsLoaded ? contents : undefined}
                  updatedAt={updatedAt}
                  onMove={() => setMoveTarget(project)}
                  onRename={() => setEditTarget(project)}
                  onDelete={() => setDeleteTarget(project)}
                />
              ))}
            </div>
          )}
        </>
      )}

      <ProjectFormDialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) createMutation.reset();
        }}
        title="Crear proyecto"
        description="Dale un nombre a tu nuevo proyecto."
        onSubmit={(name) => {
          createMutation.mutate(
            { name },
            { onSuccess: () => setCreateOpen(false) }
          );
        }}
        isPending={createMutation.isPending}
      />

      <ProjectFormDialog
        key={editTarget?.id}
        open={!!editTarget}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
        title="Renombrar proyecto"
        description="Introduce un nuevo nombre para este proyecto."
        initialName={editTarget?.name}
        onSubmit={(name) => {
          if (!editTarget) return;
          updateMutation.mutate(
            { id: editTarget.id, name },
            { onSuccess: () => setEditTarget(null) }
          );
        }}
        isPending={updateMutation.isPending}
      />

      <MoveDialog
        open={!!moveTarget}
        onOpenChange={(open) => {
          if (!open) setMoveTarget(null);
        }}
        item={moveTarget && { kind: "project", ...moveTarget }}
      />

      <DeleteProjectDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        project={deleteTarget}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteMutation.mutate(deleteTarget.id, {
            onSuccess: () => setDeleteTarget(null),
          });
        }}
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}
