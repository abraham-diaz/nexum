import { useMemo } from "react";
import { useDatabases } from "@/hooks/use-databases";
import { useDocuments } from "@/hooks/use-documents";
import type { Project } from "@/lib/api";

export interface ProjectContent {
  id: string;
  type: "project" | "database" | "document";
  name: string;
  updatedAt: string;
}

export interface ProjectItem {
  project: Project;
  /** Subprojects first, then databases and documents. Undefined until they load. */
  contents: ProjectContent[] | undefined;
  /** Latest change in the project or in anything listed inside it. */
  updatedAt: string;
}

const byNewest = (a: ProjectContent, b: ProjectContent) => b.updatedAt.localeCompare(a.updatedAt);

const newest = (own: string, contents: ProjectContent[] = []) =>
  contents.reduce((latest, { updatedAt }) => (updatedAt > latest ? updatedAt : latest), own);

/** Pairs each project with what it holds, for the project cards. */
export function useProjectContents(projects: Project[] | undefined): ProjectItem[] {
  const { data: databases } = useDatabases();
  const { data: documents } = useDocuments();

  return useMemo(() => {
    const loaded = !!databases && !!documents;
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
        contents: loaded ? [...subprojects.sort(byNewest), ...items.sort(byNewest)] : undefined,
        updatedAt: newest(project.updatedAt, [...subprojects, ...items]),
      };
    });
  }, [projects, databases, documents]);
}
