import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Database, FileText, FolderKanban, Loader2, Plus } from "lucide-react";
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
import { cn } from "@/lib/utils";

type CreateType = "document" | "database" | "project";

// x/y place each option on a quarter circle around the button.
const OPTIONS = [
  {
    type: "document",
    label: "Documento",
    icon: FileText,
    x: 0,
    y: -76,
    title: "Nuevo documento",
    placeholder: "Título del documento",
  },
  {
    type: "database",
    label: "Base de datos",
    icon: Database,
    x: -54,
    y: -54,
    title: "Nueva base de datos",
    placeholder: "Nombre de la base de datos",
  },
  {
    type: "project",
    label: "Proyecto",
    icon: FolderKanban,
    x: -76,
    y: 0,
    title: "Nuevo proyecto",
    placeholder: "Nombre del proyecto",
  },
] as const;

export default function QuickCreate({ projects }: { projects: Project[] }) {
  const navigate = useNavigate();
  const createProject = useCreateProject();
  const createDatabase = useCreateDatabase();
  const createDocument = useCreateDocument();

  const [menuOpen, setMenuOpen] = useState(false);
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

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      triggerRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const start = (next: CreateType) => {
    createProject.reset();
    createDatabase.reset();
    createDocument.reset();
    setType(next);
    setName("");
    setMenuOpen(false);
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
    <div>
      <div
        aria-hidden
        className={cn(
          "fixed inset-0 z-40 bg-black/50 transition-opacity duration-200",
          !menuOpen && "pointer-events-none opacity-0"
        )}
        onClick={() => setMenuOpen(false)}
      />

      <div className="fixed right-[calc(1rem+env(safe-area-inset-right))] bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 size-14 md:right-6 md:bottom-6">
        <Button
          ref={triggerRef}
          size="icon"
          aria-label={menuOpen ? "Cerrar" : "Crear"}
          aria-expanded={menuOpen}
          className="relative z-10 size-14 rounded-full shadow-lg"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <Plus
            className={cn(
              "size-6 transition-transform duration-200 motion-reduce:transition-none",
              menuOpen && "rotate-45"
            )}
          />
        </Button>

        {OPTIONS.map(({ type: optionType, label, icon: Icon, x, y }) => (
          <button
            key={optionType}
            type="button"
            aria-label={label}
            onClick={() => start(optionType)}
            style={{ transform: menuOpen ? `translate(${x}px, ${y}px)` : "scale(0.5)" }}
            className={cn(
              "group absolute top-1 left-1 flex size-12 items-center justify-center rounded-full border bg-popover text-popover-foreground shadow-md outline-none transition-all duration-200 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring motion-reduce:transition-none",
              !menuOpen && "invisible opacity-0"
            )}
          >
            <Icon className="size-5" />
            <span
              className={cn(
                "pointer-events-none absolute rounded-md border bg-popover px-2 py-1 text-xs font-medium whitespace-nowrap opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100",
                x === 0 ? "bottom-full mb-2" : "right-full mr-2"
              )}
            >
              {label}
            </span>
          </button>
        ))}
      </div>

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
    </div>
  );
}
