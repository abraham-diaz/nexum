import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as api from "@/lib/api";

export type MovableKind = "project" | "database" | "document";

export function useMoveItem() {
  const queryClient = useQueryClient();
  return useMutation<unknown, Error, { kind: MovableKind; id: string; targetId: string | null }>({
    mutationFn: ({ kind, id, targetId }) => {
      if (kind === "project") return api.moveProject(id, targetId);
      if (!targetId) throw new Error("Elige un proyecto de destino.");
      return kind === "database"
        ? api.moveDatabase(id, targetId)
        : api.moveDocument(id, targetId);
    },
    onSuccess: (_data, { kind }) => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      if (kind !== "project") queryClient.invalidateQueries({ queryKey: [`${kind}s`] });
    },
  });
}
