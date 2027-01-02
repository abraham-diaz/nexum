import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Database, FileText, FolderKanban, Loader2 } from "lucide-react";
import CreateFab from "@/components/CreateFab";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateProject } from "@/hooks/use-projects";
import { useCreateDatabase } from "@/hooks/use-databases";
import { useCreateDocument } from "@/hooks/use-documents";
import type { Project } from "@/lib/api";

type CreateType = "document" | "database" | "project";

const OPTIONS = [
  {
    type: "document",
    label: "Documento",
    icon: FileText,
    title: "Nuevo documento",
    placeholder: "Título del documento",
  },
  {
    type: "database",
    label: "Base de datos",
    icon: Database,
    title: "Nueva base de datos",
    placeholder: "Nombre de la base de datos",
  },
  {
    type: "project",
    label: "Proyecto",
    icon: FolderKanban,
    title: "Nuevo proyecto",
    placeholder: "Nombre del proyecto",
  },
] as const;

export default function QuickCreate({ projects }: { projects: Project[] }) {
  const navigate = useNavigate();
  const createProject = useCreateProject();
  const createDatabase = useCreateDatabase();
  const createDocument = useCreateDocument();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [type, setType] = useState<CreateType>("document");
  const [name, setName] = useState("");
  const [chosenProjectId, setChosenProjectId] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);

  const option = OPTIONS.find((o) => o.type === type)!;
  const projectId = chosenProjectId || projects[0]?.id || "";
  const needsProject = type !== "project";
  const missingProject = needsProject && projects.length === 0;
  const isPending =
    createProject.isPending || createDatabase.isPending || createDocument.isPending;
  const isError = createProject.isError || createDatabase.isError || createDocument.isError;

  const start = (next: CreateType) => {
    createProject.reset();
    createDatabase.reset();
    createDocument.reset();
    setType(next);
    setName("");
    setDialogOpen(true);
  };

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed || isPending || missingProject) return;

    if (type === "project") {
      createProject.mutate(
        { name: trimmed },
        { onSuccess: (project) => navigate(`/projects/${project.id}`) }
      );
    } else if (type === "database") {
      createDatabase.mutate(
        { name: trimmed, projectId },
        { onSuccess: (database) => navigate(`/databases/${database.id}`) }
      );
    } else {
      createDocument.mutate(
        { title: trimmed, projectId },
        { onSuccess: (document) => navigate(`/documents/${document.id}`) }
      );
    }
  };

  return (
    <>
      <CreateFab
        ref={triggerRef}
        options={OPTIONS.map(({ type: optionType, label, icon }) => ({
          label,
          icon,
          onSelect: () => start(optionType),
        }))}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            triggerRef.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>{option.title}</DialogTitle>
            <DialogDescription>
              {missingProject
                ? "Necesitas al menos un proyecto donde guardarlo."
                : "Se abrirá en cuanto lo crees."}
            </DialogDescription>
          </DialogHeader>

          {missingProject ? (
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancelar</Button>
              </DialogClose>
              <Button onClick={() => start("project")}>Crear un proyecto</Button>
            </DialogFooter>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <div className="space-y-1">
                <label htmlFor="quick-name" className="text-xs text-muted-foreground">
                  {type === "document" ? "Título" : "Nombre"}
                </label>
                <Input
                  id="quick-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={option.placeholder}
                  autoFocus
                />
              </div>

              {needsProject && (
                <div className="space-y-1">
                  <label htmlFor="quick-project" className="text-xs text-muted-foreground">
                    Proyecto destino
                  </label>
                  <Select value={projectId} onValueChange={setChosenProjectId}>
                    <SelectTrigger id="quick-project" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.map((project) => (
                        <SelectItem key={project.id} value={project.id}>
                          {project.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {isError && (
                <p role="alert" className="text-sm text-destructive">
                  No se pudo crear. Inténtalo de nuevo.
                </p>
              )}

              <DialogFooter>
                <DialogClose asChild>
                  <Button type="button" variant="outline" disabled={isPending}>
                    Cancelar
                  </Button>
                </DialogClose>
                <Button type="submit" disabled={!name.trim() || isPending}>
                  {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Crear y abrir
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
