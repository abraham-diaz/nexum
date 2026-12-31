import { memo, useState, useRef, useEffect, useMemo, useCallback } from "react";
import {
  Plus,
  Loader2,
  Trash2,
  GripVertical,
  Calendar,
  CalendarX2,
  Flag,
  Hash,
  Tag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import type { Property, Row } from "@/lib/api";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDroppable,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  pointerWithin,
  rectIntersection,
  type CollisionDetection,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  normalizeOptions,
  normalizeMultiValue,
  type SelectOption,
} from "@/lib/select-options";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LabelPicker } from "@/components/database/LabelPicker";
import { OptionBadge, OptionSelect } from "@/components/database/OptionSelect";
import { cn } from "@/lib/utils";
import {
  isDueDateName,
  isFinishedOption,
  isPriorityName,
  isStartDateName,
} from "@/lib/task-status";

function EditableTitle({
  value,
  onSave,
}: {
  value: string;
  onSave: (value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const commit = () => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed !== value) {
      onSave(trimmed);
    }
  };

  if (!editing) {
    return (
      <p
        className="text-sm font-medium leading-tight flex-1 min-w-0 wrap-anywhere cursor-text rounded px-1 -mx-1 hover:bg-muted/50"
        onClick={(e) => {
          e.stopPropagation();
          setDraft(value);
          setEditing(true);
        }}
      >
        {value || (
          <span className="text-muted-foreground italic">Sin título</span>
        )}
      </p>
    );
  }

  return (
    <input
      ref={inputRef}
      className="text-sm font-medium leading-tight flex-1 min-w-0 bg-transparent border-none outline-none ring-1 ring-ring rounded px-1 -mx-1"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
        if (e.key === "Escape") {
          setDraft(value);
          setEditing(false);
        }
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onDragStart={(e) => e.preventDefault()}
    />
  );
}

interface KanbanBoardProps {
  groupByProperty: Property;
  properties: Property[];
  rows: Row[];
  onCreateRow: (
    cells: { propertyId: string; value: unknown }[] | undefined,
    onCreated: (rowId: string) => void
  ) => void;
  onUpdateCell: (rowId: string, propertyId: string, value: unknown) => void;
  onDeleteRow: (rowId: string) => void;
  onReorderRows: (orderedIds: string[]) => void;
  onAddOption: (propertyId: string, option: SelectOption) => void;
  isCreating: boolean;
}

function getCellValue(row: Row, propertyId: string): unknown {
  const cell = row.cells.find((c) => c.propertyId === propertyId);
  return cell?.value ?? null;
}

// --- Card Detail Dialog ---

function CardDetailDialog({
  row,
  properties,
  groupByProperty,
  open,
  onOpenChange,
  onUpdateCell,
  onDeleteRow,
  onAddOption,
}: {
  row: Row;
  properties: Property[];
  groupByProperty: Property;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdateCell: (rowId: string, propertyId: string, value: unknown) => void;
  onDeleteRow: (rowId: string) => void;
  onAddOption: (propertyId: string, option: SelectOption) => void;
}) {
  const cellMap = useMemo(
    () => new Map(row.cells.map((c) => [c.propertyId, c.value] as const)),
    [row.cells]
  );

  const titleProp =
    properties.find((p) => p.type === "TEXT" && p.order === 0) ??
    properties.find((p) => p.type === "TEXT");

  const title = titleProp ? String(cellMap.get(titleProp.id) ?? "") : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-lg max-h-[85dvh]"
        onOpenAutoFocus={(e) => {
          // Only an unnamed task opens ready to type its title.
          if (!title) return;
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{title || "Sin título"}</DialogTitle>
          <DialogDescription>Detalle de la tarjeta</DialogDescription>
        </DialogHeader>

        {titleProp && (
          <DetailTitleField
            label={titleProp.name}
            value={title}
            onSave={(val) => onUpdateCell(row.id, titleProp.id, val || null)}
          />
        )}

        <div className="grid grid-cols-2 gap-x-3 gap-y-4">
          {properties.map((prop) => {
            if (prop.id === titleProp?.id) return null;
            const value = cellMap.get(prop.id) ?? null;

            if (prop.type === "TEXT") {
              return (
                <DetailTextField
                  key={prop.id}
                  label={prop.name}
                  value={String(value ?? "")}
                  onSave={(val) => onUpdateCell(row.id, prop.id, val || null)}
                />
              );
            }

            if (prop.type === "NUMBER") {
              return (
                <DetailNumberField
                  key={prop.id}
                  label={prop.name}
                  value={value != null ? Number(value) : null}
                  onSave={(val) => onUpdateCell(row.id, prop.id, val)}
                />
              );
            }

            if (prop.type === "SELECT") {
              return (
                <DetailSelectField
                  key={prop.id}
                  label={prop.name}
                  value={String(value ?? "")}
                  options={normalizeOptions(prop.config)}
                  onSave={(val) => onUpdateCell(row.id, prop.id, val || null)}
                />
              );
            }

            if (prop.type === "MULTI_SELECT") {
              const opts = normalizeOptions(prop.config);
              const selected = normalizeMultiValue(value);
              return (
                <DetailMultiSelectField
                  key={prop.id}
                  label={prop.name}
                  options={opts}
                  selected={selected}
                  onToggle={(val) => {
                    const next = selected.includes(val)
                      ? selected.filter((v) => v !== val)
                      : [...selected, val];
                    onUpdateCell(row.id, prop.id, next);
                  }}
                  onCreate={(name, color) => {
                    onAddOption(prop.id, { id: crypto.randomUUID(), value: name, color });
                    onUpdateCell(row.id, prop.id, [...selected, name]);
                  }}
                />
              );
            }

            if (prop.type === "DATE") {
              return (
                <DetailDateField
                  key={prop.id}
                  label={prop.name}
                  value={String(value ?? "")}
                  onSave={(val) => onUpdateCell(row.id, prop.id, val || null)}
                />
              );
            }

            return null;
          })}
        </div>

        <div className="flex justify-end pt-4 border-t mt-4">
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={() => {
              onDeleteRow(row.id);
              onOpenChange(false);
            }}
          >
            <Trash2 className="mr-2 h-3.5 w-3.5" />
            Eliminar tarjeta
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Draft of a text cell that is saved on blur, and also when the dialog closes first. */
function useTextDraft(value: string, onSave: (value: string) => void, trim: boolean) {
  const [draft, setDraft] = useState(value);

  // Keep a ref always pointing to the latest commit logic so the unmount
  // effect can save even when the dialog closes before blur fires.
  const commitRef = useRef<() => void>();
  useEffect(() => {
    commitRef.current = () => {
      const normalized = trim ? draft.trim() : draft;
      if (normalized !== value) onSave(normalized);
    };
  });

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    return () => commitRef.current?.();
  }, []);

  return { draft, setDraft, commit: () => commitRef.current?.() };
}

function DetailTitleField({
  label,
  value,
  onSave,
}: {
  label: string;
  value: string;
  onSave: (value: string) => void;
}) {
  const { draft, setDraft, commit } = useTextDraft(value, onSave, true);

  return (
    <textarea
      aria-label={label}
      rows={1}
      className="-mx-2 -mt-2 mr-6 field-sizing-content resize-none rounded-md bg-transparent px-2 py-1 text-lg font-semibold leading-snug outline-none placeholder:text-muted-foreground hover:bg-muted/50 focus:bg-transparent focus:ring-1 focus:ring-ring"
      value={draft}
      onChange={(e) => setDraft(e.target.value.replace(/\n/g, " "))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        e.currentTarget.blur();
      }}
      placeholder="Sin título"
    />
  );
}

function DetailTextField({
  label,
  value,
  onSave,
}: {
  label: string;
  value: string;
  onSave: (value: string) => void;
}) {
  const { draft, setDraft, commit } = useTextDraft(value, onSave, false);

  return (
    <div className="col-span-2 space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {label}
      </label>
      <textarea
        aria-label={label}
        className="w-full min-h-20 rounded-md border border-input bg-background px-3 py-2 text-sm resize-y focus:outline-none focus:ring-1 focus:ring-ring"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        placeholder="Escribe aquí..."
      />
    </div>
  );
}

function DetailNumberField({
  label,
  value,
  onSave,
}: {
  label: string;
  value: number | null;
  onSave: (value: number | null) => void;
}) {
  const [draft, setDraft] = useState(value != null ? String(value) : "");

  useEffect(() => {
    setDraft(value != null ? String(value) : "");
  }, [value]);

  const commit = () => {
    const num = draft.trim() === "" ? null : Number(draft);
    if (num !== value && (num === null || !isNaN(num))) onSave(num);
  };

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {label}
      </label>
      <Input
        type="number"
        aria-label={label}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && commit()}
        placeholder="0"
      />
    </div>
  );
}

function DetailSelectField({
  label,
  value,
  options,
  onSave,
}: {
  label: string;
  value: string;
  options: SelectOption[];
  onSave: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {label}
      </label>
      <OptionSelect
        label={label}
        value={value}
        items={options.map((o) => ({ ...o, label: o.value }))}
        onSave={(next) => onSave(next ?? "")}
      />
    </div>
  );
}

function DetailMultiSelectField({
  label,
  options,
  selected,
  onToggle,
  onCreate,
}: {
  label: string;
  options: SelectOption[];
  selected: string[];
  onToggle: (value: string) => void;
  onCreate: (name: string, color: string) => void;
}) {
  return (
    <div className="col-span-2 space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {label}
      </label>
      <div className="flex flex-wrap items-center gap-1.5">
        {selected.map((val) => (
          <OptionBadge
            key={val}
            label={val}
            color={options.find((o) => o.value === val)?.color}
          />
        ))}
        {/* Modal, or the dialog's scroll lock would also freeze the list inside. */}
        <Popover modal>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" aria-label={`Elegir ${label.toLowerCase()}`}>
              <Plus className="size-3.5" />
              {selected.length > 0 ? "Cambiar" : "Añadir"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-3" align="start">
            <LabelPicker
              options={options}
              selected={selected}
              onToggle={onToggle}
              onCreate={onCreate}
            />
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}

function DetailDateField({
  label,
  value,
  onSave,
}: {
  label: string;
  value: string;
  onSave: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {label}
      </label>
      <Input
        type="date"
        aria-label={label}
        value={value}
        onChange={(e) => onSave(e.target.value)}
      />
    </div>
  );
}

function DescriptionPreview({ text }: { text: string }) {
  const lines = text.split("\n").filter((l) => l.trim()).slice(0, 5);
  const hasList = lines.some((l) => /^[-*]\s/.test(l));

  if (!hasList) {
    return (
      <p className="text-xs text-muted-foreground whitespace-pre-line line-clamp-4 wrap-anywhere">
        {text}
      </p>
    );
  }

  return (
    <div className="text-xs text-muted-foreground wrap-anywhere space-y-0.5">
      {lines.map((line, i) =>
        /^[-*]\s/.test(line) ? (
          <div key={i} className="flex gap-1.5 items-start">
            <span className="shrink-0 mt-px">•</span>
            <span>{line.replace(/^[-*]\s+/, "")}</span>
          </div>
        ) : (
          <div key={i}>{line}</div>
        )
      )}
    </div>
  );
}

function formatDay(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("es", { month: "short", day: "numeric" });
}

function isPast(date: string) {
  const now = new Date();
  return new Date(`${date}T00:00:00`) < new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** Dates of a card: start and due read as one range, any other keeps its own chip. */
function CardDates({
  dates,
  isFinished,
}: {
  dates: { id: string; name: string; value: string }[];
  isFinished: boolean;
}) {
  const start = dates.find((d) => isStartDateName(d.name));
  const due = dates.find((d) => d !== start && isDueDateName(d.name));
  const others = dates.filter((d) => d !== start && d !== due);
  const isOverdue = !!due && !isFinished && isPast(due.value);
  const DueIcon = isOverdue ? CalendarX2 : Calendar;

  return (
    <>
      {(start || due) && (
        <span
          className={cn(
            "inline-flex items-center gap-1 text-[11px] text-muted-foreground",
            isOverdue && "font-medium text-red-700 dark:text-destructive"
          )}
          title={[start, due].flatMap((d) => (d ? [`${d.name}: ${d.value}`] : [])).join("\n")}
        >
          <DueIcon className="size-3" />
          {start && due
            ? `${formatDay(start.value)} → ${formatDay(due.value)}`
            : due
              ? `Hasta el ${formatDay(due.value)}`
              : start && `Desde el ${formatDay(start.value)}`}
          {isOverdue && <span className="sr-only">(vencida)</span>}
        </span>
      )}
      {others.map((d) => (
        <span
          key={d.id}
          className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"
          title={`${d.name}: ${d.value}`}
        >
          <Calendar className="size-3" />
          {formatDay(d.value)}
        </span>
      ))}
    </>
  );
}

// --- Sortable Card ---

const SortableCard = memo(function SortableCard({
  row,
  titleProp,
  descriptionProp,
  badgeProps,
  labelProps,
  dateProps,
  numberProps,
  isFinished,
  onUpdateCell,
  onDeleteRow,
  onOpenDetail,
  onAddOption,
}: {
  row: Row;
  titleProp: Property | undefined;
  descriptionProp: Property | undefined;
  badgeProps: Property[];
  labelProps: Property[];
  dateProps: Property[];
  numberProps: Property[];
  isFinished: boolean;
  onUpdateCell: (rowId: string, propertyId: string, value: unknown) => void;
  onDeleteRow: (rowId: string) => void;
  onOpenDetail: (rowId: string) => void;
  onAddOption: (propertyId: string, option: SelectOption) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: row.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : undefined,
  };

  const cellByPropertyId = useMemo(
    () => new Map(row.cells.map((c) => [c.propertyId, c.value] as const)),
    [row.cells]
  );
  const title = titleProp
    ? String(cellByPropertyId.get(titleProp.id) ?? "")
    : "";
  const description = descriptionProp
    ? String(cellByPropertyId.get(descriptionProp.id) ?? "")
    : "";

  const labels = labelProps.flatMap((lp) => {
    const opts = normalizeOptions(lp.config);
    return normalizeMultiValue(cellByPropertyId.get(lp.id)).map((val) => ({
      key: `${lp.id}:${val}`,
      value: val,
      color: opts.find((o) => o.value === val)?.color,
    }));
  });
  const badges = badgeProps.flatMap((bp) => {
    const value = String(cellByPropertyId.get(bp.id) ?? "");
    if (!value) return [];
    const color = normalizeOptions(bp.config).find((o) => o.value === value)?.color;
    return [{ id: bp.id, name: bp.name, value, color }];
  });
  const numbers = numberProps.flatMap((np) => {
    const value = cellByPropertyId.get(np.id);
    return value == null ? [] : [{ id: np.id, name: np.name, value: String(value) }];
  });
  const dates = dateProps.flatMap((dp) => {
    const value = String(cellByPropertyId.get(dp.id) ?? "");
    return value ? [{ id: dp.id, name: dp.name, value }] : [];
  });
  const hasDetails = badges.length > 0 || numbers.length > 0 || dates.length > 0;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group/card relative rounded-md border bg-background p-3 shadow-sm space-y-2 cursor-pointer hover:border-foreground/20 transition-colors"
      onClick={() => onOpenDetail(row.id)}
    >
      <div className="flex items-start gap-1.5">
        <button
          aria-label="Mover tarjeta"
          className="relative touch-none cursor-grab active:cursor-grabbing text-muted-foreground/40 pointer-coarse:text-muted-foreground hover:text-muted-foreground mt-0.5 pointer-coarse:after:absolute pointer-coarse:after:-inset-3"
          onClick={(e) => e.stopPropagation()}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4 shrink-0" />
        </button>
        <EditableTitle
          value={title}
          onSave={(val) => {
            if (titleProp) {
              onUpdateCell(row.id, titleProp.id, val);
            }
          }}
        />
      </div>

      {/* Quick actions float over the card so they take no room until needed.
          On touch screens they are in the task itself. */}
      <div
        className="absolute top-2 right-2 flex gap-0.5 rounded-md border bg-background p-0.5 opacity-0 pointer-events-none transition-opacity pointer-coarse:hidden group-hover/card:opacity-100 group-hover/card:pointer-events-auto focus-within:opacity-100 focus-within:pointer-events-auto has-data-[state=open]:opacity-100 has-data-[state=open]:pointer-events-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {labelProps.map((lp) => {
          const selected = normalizeMultiValue(cellByPropertyId.get(lp.id));
          return (
            <Popover key={lp.id}>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Elegir ${lp.name.toLowerCase()}`}
                  title={lp.name}
                  className="text-muted-foreground"
                >
                  <Tag />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-3" align="end">
                <LabelPicker
                  options={normalizeOptions(lp.config)}
                  selected={selected}
                  onToggle={(val) => {
                    const next = selected.includes(val)
                      ? selected.filter((v) => v !== val)
                      : [...selected, val];
                    onUpdateCell(row.id, lp.id, next);
                  }}
                  onCreate={(name, color) => {
                    onAddOption(lp.id, { id: crypto.randomUUID(), value: name, color });
                    onUpdateCell(row.id, lp.id, [...selected, name]);
                  }}
                />
              </PopoverContent>
            </Popover>
          );
        })}
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Eliminar tarjeta"
          title="Eliminar"
          className="text-muted-foreground hover:text-destructive"
          onClick={() => onDeleteRow(row.id)}
        >
          <Trash2 />
        </Button>
      </div>

      {/* Lined up with the title, past the grip. */}
      {(labels.length > 0 || description || hasDetails) && (
        <div className="space-y-2 pl-5.5">
          {labels.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              {labels.map((label) => (
                <OptionBadge key={label.key} label={label.value} color={label.color} />
              ))}
            </div>
          )}

          {description && <DescriptionPreview text={description} />}

          {hasDetails && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {badges.map((badge) =>
                isPriorityName(badge.name) ? (
                  <span
                    key={badge.id}
                    className="inline-flex items-center gap-1 text-[11px] font-medium"
                    title={`${badge.name}: ${badge.value}`}
                  >
                    <Flag className="size-3 fill-current" style={{ color: badge.color }} />
                    {badge.value}
                  </span>
                ) : (
                  <OptionBadge key={badge.id} label={badge.value} color={badge.color} />
                )
              )}
              {numbers.map((number) => (
                <span
                  key={number.id}
                  className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"
                  title={number.name}
                >
                  <Hash className="size-3" />
                  {number.value}
                </span>
              ))}
              <CardDates dates={dates} isFinished={isFinished} />
            </div>
          )}
        </div>
      )}
    </div>
  );
});

function DroppableColumn({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`flex flex-col gap-2 p-2 flex-1 min-h-25 overflow-y-auto transition-colors ${isOver ? "bg-muted/50" : ""}`}
    >
      {children}
    </div>
  );
}

export default function KanbanBoard({
  groupByProperty,
  properties,
  rows,
  onCreateRow,
  onUpdateCell,
  onDeleteRow,
  onReorderRows,
  onAddOption,
  isCreating,
}: KanbanBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [detailRowId, setDetailRowId] = useState<string | null>(null);
  // Taking the last card out must not remove its column in the middle of the drag.
  const [keepUncategorized, setKeepUncategorized] = useState(false);

  const selectOptions = useMemo(
    () => normalizeOptions(groupByProperty.config),
    [groupByProperty.config]
  );
  const options = useMemo(() => selectOptions.map((o) => o.value), [selectOptions]);
  const colorByValue = useMemo(
    () => new Map(selectOptions.map((o) => [o.value, o.color])),
    [selectOptions]
  );
  const finishedColumns = useMemo(
    () => new Set(selectOptions.filter(isFinishedOption).map((o) => o.value)),
    [selectOptions]
  );
  const columns = [...options, "__uncategorized__"];

  const groupedRows: Record<string, Row[]> = useMemo(() => {
    const groups: Record<string, Row[]> = {};
    for (const col of columns) {
      groups[col] = [];
    }
    for (const row of rows) {
      const val = String(getCellValue(row, groupByProperty.id) ?? "");
      if (val && options.includes(val)) {
        groups[val].push(row);
      } else {
        groups["__uncategorized__"].push(row);
      }
    }
    return groups;
  }, [rows, groupByProperty.id, options.join(",")]);

  const titleProp =
    properties.find((p) => p.type === "TEXT" && p.order === 0) ??
    properties.find((p) => p.type === "TEXT");

  // First extra TEXT prop is the "description"
  const descriptionProp = properties.find(
    (p) => p.type === "TEXT" && p.id !== titleProp?.id
  );

  const badgeProps = properties.filter(
    (p) => p.type === "SELECT" && p.id !== groupByProperty.id
  );

  const labelProps = properties.filter((p) => p.type === "MULTI_SELECT");

  const dateProps = properties.filter((p) => p.type === "DATE");

  const numberProps = properties.filter((p) => p.type === "NUMBER");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );

  const getColumnForRow = (rowId: string): string | null => {
    for (const col of columns) {
      if (groupedRows[col]?.some((r) => r.id === rowId)) return col;
    }
    return null;
  };

  const findColumn = (id: string): string | null => {
    if (id.startsWith("column:")) return id.replace("column:", "");
    return getColumnForRow(id);
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
    setKeepUncategorized(groupedRows["__uncategorized__"].length > 0);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeRowId = active.id as string;
    const overId = over.id as string;

    const sourceCol = findColumn(activeRowId);
    const targetCol = findColumn(overId);

    if (!sourceCol || !targetCol || sourceCol === targetCol) return;

    const newValue = targetCol === "__uncategorized__" ? null : targetCol;
    onUpdateCell(activeRowId, groupByProperty.id, newValue);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    setKeepUncategorized(false);
    if (!over) return;

    const activeRowId = active.id as string;
    const overId = over.id as string;

    const sourceCol = findColumn(activeRowId);
    const targetCol = findColumn(overId);

    if (!sourceCol || !targetCol) return;

    if (sourceCol !== targetCol) {
      const newValue = targetCol === "__uncategorized__" ? null : targetCol;
      onUpdateCell(activeRowId, groupByProperty.id, newValue);
    }

    const targetRows = groupedRows[targetCol] ?? [];
    const targetIds = targetRows.map((r) => r.id);

    if (sourceCol === targetCol) {
      const oldIndex = targetIds.indexOf(activeRowId);
      const overIndex = targetIds.indexOf(overId);
      if (oldIndex !== -1 && overIndex !== -1 && oldIndex !== overIndex) {
        const newColumnIds = arrayMove(targetIds, oldIndex, overIndex);
        const allOrderedIds: string[] = [];
        for (const col of columns) {
          if (col === targetCol) {
            allOrderedIds.push(...newColumnIds);
          } else {
            allOrderedIds.push(...(groupedRows[col] ?? []).map((r) => r.id));
          }
        }
        onReorderRows(allOrderedIds);
      }
    } else {
      const overIndex = targetIds.indexOf(overId);
      const insertIndex = overIndex !== -1 ? overIndex : targetIds.length;

      const newTargetIds = [...targetIds.filter((id) => id !== activeRowId)];
      newTargetIds.splice(insertIndex, 0, activeRowId);

      const sourceIds = (groupedRows[sourceCol] ?? [])
        .map((r) => r.id)
        .filter((id) => id !== activeRowId);

      const allOrderedIds: string[] = [];
      for (const col of columns) {
        if (col === targetCol) {
          allOrderedIds.push(...newTargetIds);
        } else if (col === sourceCol) {
          allOrderedIds.push(...sourceIds);
        } else {
          allOrderedIds.push(...(groupedRows[col] ?? []).map((r) => r.id));
        }
      }
      onReorderRows(allOrderedIds);
    }
  };

  const collisionDetection: CollisionDetection = (args) => {
    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length > 0) return pointerCollisions;
    return rectIntersection(args);
  };

  const visibleColumns = columns.filter(
    (col) =>
      col !== "__uncategorized__" ||
      options.length === 0 ||
      keepUncategorized ||
      groupedRows[col].length > 0
  );

  const activeRow = activeId ? rows.find((r) => r.id === activeId) : null;
  const detailRow = detailRowId
    ? rows.find((r) => r.id === detailRowId)
    : null;

  const handleOpenDetail = useCallback((rowId: string) => {
    setDetailRowId(rowId);
  }, []);

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => {
          setActiveId(null);
          setKeepUncategorized(false);
        }}
      >
        <div
          className={`flex gap-3 sm:gap-4 overflow-x-auto pb-4 h-[calc(100dvh-12.75rem)] min-h-100 md:h-[calc(100dvh-7.25rem)] ${
            activeId ? "" : "max-md:snap-x max-md:snap-proximity"
          }`}
        >
          {visibleColumns.map((col) => {
            const colRows = groupedRows[col] ?? [];
            const isUncategorized = col === "__uncategorized__";
            const label = isUncategorized ? "Sin categoría" : col;
            const colRowIds = colRows.map((r) => r.id);

            return (
              <div
                key={col}
                className="flex flex-col h-full w-70 md:w-75 shrink-0 snap-start rounded-lg bg-muted/30 border"
              >
                {/* Column header */}
                <div className="flex items-center justify-between px-3 py-2 border-b shrink-0">
                  <div className="flex items-center gap-2">
                    {!isUncategorized && (
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: colorByValue.get(col) ?? "#8590a2" }}
                      />
                    )}
                    <span className="text-sm font-medium">{label}</span>
                    <span className="text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5">
                      {colRows.length}
                    </span>
                  </div>
                </div>

                {/* Cards — droppable column */}
                <DroppableColumn id={`column:${col}`}>
                  <SortableContext
                    items={colRowIds}
                    strategy={verticalListSortingStrategy}
                  >
                    {colRows.map((row) => (
                      <SortableCard
                        key={row.id}
                        row={row}
                        titleProp={titleProp}
                        descriptionProp={descriptionProp}
                        badgeProps={badgeProps}
                        labelProps={labelProps}
                        dateProps={dateProps}
                        numberProps={numberProps}
                        isFinished={finishedColumns.has(col)}
                        onUpdateCell={onUpdateCell}
                        onDeleteRow={onDeleteRow}
                        onOpenDetail={handleOpenDetail}
                        onAddOption={onAddOption}
                      />
                    ))}
                  </SortableContext>
                </DroppableColumn>

                {/* Add card button */}
                <div className="p-2 border-t shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-muted-foreground"
                    disabled={isCreating}
                    onClick={() => {
                      const cells = isUncategorized
                        ? undefined
                        : [
                            {
                              propertyId: groupByProperty.id,
                              value: col,
                            },
                          ];
                      // Opens as soon as the new row is in the list, ready to name it.
                      onCreateRow(cells, setDetailRowId);
                    }}
                  >
                    {isCreating ? (
                      <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                    ) : (
                      <Plus className="mr-2 h-3 w-3" />
                    )}
                    Nuevo
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <DragOverlay>
          {activeRow ? (
            <div className="rounded-md border bg-background p-3 shadow-lg opacity-90 max-w-[300px]">
              <p className="text-sm font-medium">
                {titleProp
                  ? String(getCellValue(activeRow, titleProp.id) ?? "Sin título")
                  : "Sin título"}
              </p>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Card detail dialog */}
      {detailRow && (
        <CardDetailDialog
          row={detailRow}
          properties={properties}
          groupByProperty={groupByProperty}
          open={!!detailRowId}
          onOpenChange={(open) => {
            if (!open) setDetailRowId(null);
          }}
          onUpdateCell={onUpdateCell}
          onDeleteRow={onDeleteRow}
          onAddOption={onAddOption}
        />
      )}
    </>
  );
}
