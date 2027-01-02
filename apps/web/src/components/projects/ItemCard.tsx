import { useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Ellipsis, FolderInput, Pencil, Trash2, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface ItemActions {
  onMove: () => void;
  onRename: () => void;
  onDelete: () => void;
}

/** Shared frame of the project, database and document cards. */
export default function ItemCard({
  to,
  name,
  heading: Heading,
  mark,
  detail,
  summary,
  children,
  onMove,
  onRename,
  onDelete,
}: {
  to: string;
  name: string;
  heading: "h2" | "h3";
  /** Initial or icon shown next to the name. */
  mark: ReactNode;
  detail: string;
  summary?: ReactNode;
  /** Preview of what is inside. */
  children: ReactNode;
} & ItemActions) {
  // Actions open dialogs. Running them once the menu is gone keeps the two from
  // fighting over focus and over the page lock.
  const pendingAction = useRef<(() => void) | null>(null);
  const afterClose = (action: () => void) => () => {
    pendingAction.current = action;
  };

  return (
    <article className="relative flex min-w-0 flex-col rounded-xl border bg-card shadow-sm transition-[border-color,box-shadow] hover:border-foreground/30 hover:shadow-md has-[[data-card-link]:focus-visible]:ring-[3px] has-[[data-card-link]:focus-visible]:ring-ring">
      {/* Even side padding clears the menu and keeps the mark and title centered. */}
      <div className="flex items-center justify-center gap-3 px-12 py-4">
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-background text-lg font-semibold"
        >
          {mark}
        </span>
        <div className="min-w-0">
          <Heading className="font-semibold leading-snug">
            {/* The link covers the whole card; inner controls sit above it. */}
            <Link
              to={to}
              data-card-link
              className="line-clamp-2 wrap-anywhere outline-none after:absolute after:inset-0 after:rounded-xl"
            >
              {name}
            </Link>
          </Heading>
          <p className="mt-0.5 text-xs text-card-foreground/75">{detail}</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Acciones de ${name}`}
              className="absolute top-2 right-2 z-10"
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

      <div className="mx-2 mb-2 flex-1 rounded-lg bg-background p-1 inset-shadow-sm">{children}</div>

      {summary}
    </article>
  );
}

export function CardEmpty({ children }: { children: ReactNode }) {
  return (
    <p className="flex h-full items-center justify-center px-2 py-1.5 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

export function CardSummary({
  items,
}: {
  items: { icon: LucideIcon; value: number; one: string; many: string }[];
}) {
  return (
    <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 pt-0.5 pb-2.5 text-xs text-card-foreground/75">
      {items.map(({ icon: Icon, value, one, many }) => (
        <li key={one} className="flex items-center gap-1.5">
          <Icon className="size-3.5" />
          {value} {value === 1 ? one : many}
        </li>
      ))}
    </ul>
  );
}
