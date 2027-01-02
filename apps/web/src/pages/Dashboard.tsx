import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  FolderKanban,
  Database,
  FileText,
  Loader2,
  ArrowRight,
  Clock3,
  Layers3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import QuickCreate from "@/components/QuickCreate";
import { useProjects } from "@/hooks/use-projects";
import { useDatabases } from "@/hooks/use-databases";
import { useDocuments } from "@/hooks/use-documents";
import * as api from "@/lib/api";

type ActivityItem = {
  id: string;
  name: string;
  type: "project" | "database" | "document";
  updatedAt: string;
  path: string;
  projectName?: string;
};

export default function Dashboard() {
  const navigate = useNavigate();
  const { data: projects, isLoading: loadingProjects } = useProjects();
  const { data: databases, isLoading: loadingDatabases } = useDatabases();
  const { data: documents, isLoading: loadingDocuments } = useDocuments();

  const isLoading = loadingProjects || loadingDatabases || loadingDocuments;

  const safeProjects = projects ?? [];
  const safeDatabases = databases ?? [];
  const safeDocuments = documents ?? [];

  const projectNameById = useMemo(
    () => new Map(safeProjects.map((project) => [project.id, project.name])),
    [safeProjects]
  );

  const missingProjectIds = useMemo(() => {
    const ids = new Set<string>();
    for (const database of safeDatabases) {
      if (!projectNameById.has(database.projectId)) ids.add(database.projectId);
    }
    for (const document of safeDocuments) {
      if (!projectNameById.has(document.projectId)) ids.add(document.projectId);
    }
    return [...ids].sort();
  }, [safeDatabases, safeDocuments, projectNameById]);

  const { data: missingProjects } = useQuery({
    queryKey: ["projects", "missing-names", missingProjectIds],
    enabled: missingProjectIds.length > 0,
    queryFn: async () => {
      const items = await Promise.all(
        missingProjectIds.map((id) => api.getProject(id))
      );
      return items.map((project) => ({ id: project.id, name: project.name }));
    },
  });

  const allProjectNameById = useMemo(() => {
    const map = new Map(projectNameById);
    for (const project of missingProjects ?? []) {
      map.set(project.id, project.name);
    }
    return map;
  }, [projectNameById, missingProjects]);

  const sortedProjects = useMemo(
    () =>
      [...safeProjects].sort(
        (a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt)
      ),
    [safeProjects]
  );
  const recentProjects = sortedProjects.slice(0, 6);

  const activity: ActivityItem[] = useMemo(
    () =>
      [
        ...safeProjects.map((project) => ({
          id: project.id,
          name: project.name,
          type: "project" as const,
          updatedAt: project.updatedAt,
          path: `/projects/${project.id}`,
        })),
        ...safeDatabases.map((database) => ({
          id: database.id,
          name: database.name,
          type: "database" as const,
          updatedAt: database.updatedAt,
          path: `/databases/${database.id}`,
          projectName: allProjectNameById.get(database.projectId),
        })),
        ...safeDocuments.map((document) => ({
          id: document.id,
          name: document.title,
          type: "document" as const,
          updatedAt: document.updatedAt,
          path: `/documents/${document.id}`,
          projectName: allProjectNameById.get(document.projectId),
        })),
      ]
        .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt))
        .slice(0, 12),
    [safeProjects, safeDatabases, safeDocuments, allProjectNameById]
  );

  const activityTypeLabel: Record<ActivityItem["type"], string> = {
    project: "Proyecto",
    database: "Base de datos",
    document: "Documento",
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inicio</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Panel personal para decidir rapido que tocar ahora.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => navigate("/projects")}>
            Abrir Proyectos
            <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <Card>
          <CardHeader className="flex-1 content-between">
            <CardDescription className="max-sm:text-xs">Proyectos totales</CardDescription>
            <CardTitle className="text-2xl sm:text-3xl flex items-center gap-3">
              <FolderKanban className="h-6 w-6 text-muted-foreground max-sm:hidden" />
              {safeProjects.length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="flex-1 content-between">
            <CardDescription className="max-sm:text-xs">Bases de datos</CardDescription>
            <CardTitle className="text-2xl sm:text-3xl flex items-center gap-3">
              <Database className="h-6 w-6 text-muted-foreground max-sm:hidden" />
              {safeDatabases.length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="flex-1 content-between">
            <CardDescription className="max-sm:text-xs">Documentos</CardDescription>
            <CardTitle className="text-2xl sm:text-3xl flex items-center gap-3">
              <FileText className="h-6 w-6 text-muted-foreground max-sm:hidden" />
              {safeDocuments.length}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock3 className="h-4 w-4 text-muted-foreground" />
            Continuar trabajando
          </CardTitle>
          <CardDescription>
            Ultimos elementos actualizados y acceso inmediato.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {activity.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Sin actividad aun. Crea tu primer proyecto para empezar.
            </p>
          ) : (
            activity.slice(0, 4).map((item) => (
              <button
                key={`${item.type}-${item.id}`}
                className="w-full text-left rounded-md border px-3 py-2 hover:bg-muted/50 transition-colors"
                onClick={() => navigate(item.path)}
              >
                <div className="text-sm font-medium truncate">{item.name}</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {activityTypeLabel[item.type]} |{" "}
                  {new Date(item.updatedAt).toLocaleDateString("es", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </div>
                {item.type !== "project" && (
                  <div className="text-xs text-muted-foreground/90 mt-1">
                    Proyecto: {item.projectName ?? "Proyecto desconocido"}
                  </div>
                )}
              </button>
            ))
          )}
        </CardContent>
      </Card>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Layers3 className="h-4 w-4 text-muted-foreground" />
            Proyectos recientes
          </h2>
          <Button variant="ghost" size="sm" onClick={() => navigate("/projects")}>
            Ver todos
            <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
        </div>

        {recentProjects.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-6 sm:p-12 text-center">
            <FolderKanban className="h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-lg font-semibold">Sin proyectos aun</h2>
            <p className="text-sm text-muted-foreground mt-1 mb-4">
              Ve a Proyectos para crear el primero.
            </p>
            <Button onClick={() => navigate("/projects")}>Ir a Proyectos</Button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recentProjects.map((project) => (
              <Card
                key={project.id}
                className="cursor-pointer transition-colors hover:border-foreground/20"
                onClick={() => navigate(`/projects/${project.id}`)}
              >
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FolderKanban className="h-4 w-4 text-muted-foreground" />
                    {project.name}
                  </CardTitle>
                  <CardDescription>
                    {project._count?.databases ?? 0}{" "}
                    {(project._count?.databases ?? 0) === 1
                      ? "base de datos"
                      : "bases de datos"}{" "}
                    | {project._count?.documents ?? 0}{" "}
                    {(project._count?.documents ?? 0) === 1
                      ? "documento"
                      : "documentos"}{" "}
                    | Actualizado{" "}
                    {new Date(project.updatedAt).toLocaleDateString("es", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        )}
      </div>

      <QuickCreate projects={safeProjects} />
    </div>
  );
}
