import { FileText } from "lucide-react";
import ItemCard, { CardEmpty, type ItemActions } from "@/components/projects/ItemCard";
import type { Document } from "@/lib/api";
import { formatRelativeDay } from "@/lib/dates";

// Enough to fill the four visible lines of a full-width card on a large screen.
const EXCERPT_LENGTH = 1200;

/** Opening text of a Tiptap document, without its formatting. */
function excerpt(content: unknown): string {
  let text = "";
  const visit = (node: unknown) => {
    if (!node || typeof node !== "object" || text.length >= EXCERPT_LENGTH) return;
    const { type, text: own, content: children } = node as {
      type?: string;
      text?: string;
      content?: unknown[];
    };
    if (typeof own === "string") text += own;
    if (type === "hardBreak") text += " ";
    if (Array.isArray(children)) {
      children.forEach(visit);
      text += " ";
    }
  };
  visit(content);
  return text.replace(/\s+/g, " ").trim().slice(0, EXCERPT_LENGTH);
}

export default function DocumentCard({
  document,
  ...actions
}: { document: Document } & ItemActions) {
  const text = excerpt(document.content);

  return (
    <ItemCard
      to={`/documents/${document.id}`}
      name={document.title}
      heading="h3"
      mark={<FileText className="size-5" />}
      detail={`Actualizado ${formatRelativeDay(document.updatedAt)}`}
      {...actions}
    >
      {text ? (
        <p className="mx-2 my-1.5 line-clamp-4 text-sm wrap-anywhere text-muted-foreground">
          {text}
        </p>
      ) : (
        <CardEmpty>Sin texto. Ábrelo para escribir.</CardEmpty>
      )}
    </ItemCard>
  );
}
