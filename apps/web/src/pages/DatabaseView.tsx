import { memo, useState, useEffect, useMemo, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Loader2,
  Columns3,
  TableProperties,
  KanbanSquare,
  GripVertical,
  Settings2,
  X,
} from "lucide-react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  horizontalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  normalizeOptions,
  normalizeMultiValue,
  LABEL_COLORS,
  getContrastText,
  nextLabelColor,
  type SelectOption,
} from "@/lib/select-options";
import { LabelPicker } from "@/components/database/LabelPicker";
import {
  useDatabase,
  useRows,
  useCreateProperty,
  useUpdateProperty,
  useDeleteProperty,
  useCreateRow,
  useDeleteRow,
  useUpsertCell,
  useReorderRows,
} from "@/hooks/use-database";
import { useUpdateViewType, useUpdateDatabase, useDatabases } from "@/hooks/use-databases";
import KanbanBoard from "@/components/database/KanbanBoard";
import { useRecentItems } from "@/hooks/use-recent";
import type { Property, Row } from "@/lib/api";

const SelectCell = memo(function SelectCell({
  value,
  options,
  onSave,
}: {
  value: unknown;
  options: SelectOption[];
  onSave: (value: string | null) => void;
}) {
  const current = String(value ?? "");
  const match = options.find((o) => o.value === current);
  const color = match?.color ?? "#8590a2";

  return (
    <div className="min-h-8 px-1 py-1 flex flex-col gap-1">
      <select
        className="h-7 w-full rounded border-none bg-background text-foreground text-sm focus:ring-1 focus:ring-ring outline-none px-1"
        value={current}
        onChange={(e) => onSave(e.target.value || null)}
      >
        <option value="">—</option>
        {options.map((opt) => (
          <option key={opt.id} value={opt.value}>
            {opt.value}
          </option>
        ))}
      </select>
      {current && (
        <span
          className="inline-flex items-center self-start rounded-full px-2 py-0.5 text-[11px] font-medium"
          style={{ backgroundColor: color, color: getContrastText(color) }}
        >
          {current}
        </span>
      )}
    </div>
  );
});

const MultiSelectCell = memo(function MultiSelectCell({
  value,
  options,
  onSave,
  onCreateOption,
}: {
  value: unknown;
  options: SelectOption[];
  onSave: (values: string[]) => void;
  onCreateOption: (option: SelectOption) => void;
}) {
  const selected = normalizeMultiValue(value);

  const toggle = (val: string) => {
    onSave(selected.includes(val) ? selected.filter((v) => v !== val) : [...selected, val]);
  };

  const create = (name: string, color: string) => {
    const option: SelectOption = { id: crypto.randomUUID(), value: name, color };
    onCreateOption(option);
    onSave([...selected, name]);
  };

  return (
    <div className="min-h-8 px-1 py-1 flex flex-wrap gap-1 items-center">
      {selected.map((val) => {
        const opt = options.find((o) => o.value === val);
        const color = opt?.color ?? "#8590a2";
        return (
          <span
            key={val}
            className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium"
            style={{ backgroundColor: color, color: getContrastText(color) }}
          >
            {val}
          </span>
        );
      })}
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="Añadir etiqueta"
            className="h-5 w-5 pointer-coarse:size-8 rounded-full border border-dashed border-muted-foreground/40 text-muted-foreground/60 flex items-center justify-center hover:bg-muted hover:text-foreground shrink-0"
          >
            <Plus className="h-3 w-3" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-3" align="start">
          <LabelPicker options={options} selected={selected} onToggle={toggle} onCreate={create} />
        </PopoverContent>
      </Popover>
    </div>
  );
});

const DateCell = memo(function DateCell({
  value,
  onSave,
}: {
  value: unknown;
  onSave: (value: string | null) => void;
}) {
  const current = String(value ?? "");

  return (
    <div className="min-h-8 px-1 py-1">
      <input
        type="date"
        className="h-7 w-full rounded border-none bg-transparent text-sm focus:ring-1 focus:ring-ring outline-none px-1"
        value={current}
        onChange={(e) => onSave(e.target.value || null)}
      />
    </div>
  );
});

const EditableCell = memo(function EditableCell({
  value,
  onSave,
}: {
  value: unknown;
  onSave: (value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value ?? ""));

  const commit = () => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed !== String(value ?? "")) {
      onSave(trimmed);
    }
  };

  if (!editing) {
    return (
      <div
        className="min-h-8 px-2 py-1 max-md:max-w-64 max-md:whitespace-normal wrap-anywhere cursor-text rounded hover:bg-muted/50"
        onClick={() => {
          setDraft(String(value ?? ""));
          setEditing(true);
        }}
      >
        {value != null && String(value) !== "" ? (
          String(value)
        ) : (
          <span className="text-muted-foreground/40 select-none">—</span>
        )}
      </div>
    );
  }

  return (
    <Input
      className="h-8 border-none shadow-none focus-visible:ring-1 rounded-sm"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
        if (e.key === "Escape") setEditing(false);
      }}
      autoFocus
    />
  );
});

const RelationCell = memo(function RelationCell({
  value,
  relationDatabaseId,
  onSave,
}: {
  value: unknown;
  relationDatabaseId: string;
  onSave: (value: string | null) => void;
}) {
  const { data: relatedRows } = useRows(relationDatabaseId);

  const getRowLabel = (row: Row): string => {
    const firstTextCell = row.cells.find((c) => c.property.type === "TEXT");
    return firstTextCell?.value ? String(firstTextCell.value) : `Fila #${row.order + 1}`;
  };

  const current = value ? String(value) : "";
  const selectedRow = relatedRows?.find((r) => r.id === current);
  const sortedRows = useMemo(
    () => [...(relatedRows ?? [])].sort((a, b) => a.order - b.order),
    [relatedRows]
  );

  return (
    <div className="min-h-8 px-1 py-1 flex flex-col gap-1">
      <select
        className="h-7 w-full rounded border-none bg-background text-foreground text-sm focus:ring-1 focus:ring-ring outline-none px-1"
        value={current}
        onChange={(e) => onSave(e.target.value || null)}
      >
        <option value="">—</option>
        {sortedRows.map((row) => (
          <option key={row.id} value={row.id}>
            {getRowLabel(row)}
          </option>
        ))}
      </select>
      {selectedRow && (
        <span className="inline-flex items-center self-start rounded-full px-2 py-0.5 text-[11px] font-medium bg-violet-500/15 text-violet-400">
          {getRowLabel(selectedRow)}
        </span>
      )}
    </div>
  );
});

const PROPERTY_TYPES = [
  "TEXT",
  "NUMBER",
  "SELECT",
  "MULTI_SELECT",
  "DATE",
  "RELATION",
] as const;
const PROPERTY_TYPE_LABELS: Record<string, string> = {
  TEXT: "Texto",
  NUMBER: "Número",
  SELECT: "Selección",
  MULTI_SELECT: "Etiquetas",
  DATE: "Fecha",
  RELATION: "Relación",
};

const SortableRow = memo(function SortableRow({
  row,
  idx,
  properties,
  onDelete,
  onUpsertCell,
  onAddOption,
}: {
  row: Row;
  idx: number;
  properties: Property[];
  onDelete: (id: string) => void;
  onUpsertCell: (rowId: string, propertyId: string, value: unknown) => void;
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

  return (
    <TableRow ref={setNodeRef} style={style} className="group">
      <TableCell className="text-muted-foreground text-xs">
        <div className="flex items-center gap-1">
          <button
            aria-label="Mover fila"
            className="touch-none cursor-grab active:cursor-grabbing text-muted-foreground/40 pointer-coarse:p-2 pointer-coarse:text-muted-foreground hover:text-muted-foreground"
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-4 w-4" />
          </button>
          <span>{idx + 1}</span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Eliminar fila"
            className="h-5 w-5 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:size-8 pointer-coarse:opacity-100"
            onClick={() => onDelete(row.id)}
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </TableCell>
      {properties.map((prop) => (
        <TableCell key={prop.id} className="p-0">
          {prop.type === "SELECT" ? (
            <SelectCell
              value={cellByPropertyId.get(prop.id) ?? null}
              options={normalizeOptions(prop.config)}
              onSave={(value) => onUpsertCell(row.id, prop.id, value)}
            />
          ) : prop.type === "MULTI_SELECT" ? (
            <MultiSelectCell
              value={cellByPropertyId.get(prop.id) ?? null}
              options={normalizeOptions(prop.config)}
              onSave={(values) => onUpsertCell(row.id, prop.id, values)}
              onCreateOption={(option) => onAddOption(prop.id, option)}
            />
          ) : prop.type === "DATE" ? (
            <DateCell
              value={cellByPropertyId.get(prop.id) ?? null}
              onSave={(value) => onUpsertCell(row.id, prop.id, value)}
            />
          ) : prop.type === "RELATION" && prop.relationDatabaseId ? (
            <RelationCell
              value={cellByPropertyId.get(prop.id) ?? null}
              relationDatabaseId={prop.relationDatabaseId}
              onSave={(value) => onUpsertCell(row.id, prop.id, value)}
            />
          ) : (
            <EditableCell
              value={cellByPropertyId.get(prop.id) ?? null}
              onSave={(value) => onUpsertCell(row.id, prop.id, value)}
            />
          )}
        </TableCell>
      ))}
      <TableCell />
    </TableRow>
  );
});

const SortableColumnHead = memo(function SortableColumnHead({
  prop,
  onEditOptions,
  onDelete,
}: {
  prop: Property;
  onEditOptions: (prop: Property) => void;
  onDelete: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: prop.id });

  return (
    <TableHead
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
      }}
      className="min-w-37.5 group/head"
    >
      <div className="flex items-center gap-1">
        <button
          aria-label="Mover columna"
          className="cursor-grab opacity-0 group-hover/head:opacity-100 focus-visible:opacity-100 pointer-coarse:p-2 pointer-coarse:opacity-100 shrink-0 touch-none"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-3 w-3 text-muted-foreground" />
        </button>
        <span className="truncate flex-1 text-sm font-medium">{prop.name}</span>
        <span className="text-[10px] text-muted-foreground font-normal uppercase shrink-0">
          {PROPERTY_TYPE_LABELS[prop.type] ?? prop.type}
        </span>
        {(prop.type === "SELECT" || prop.type === "MULTI_SELECT") && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Editar etiquetas"
            className="h-6 w-6 opacity-0 group-hover/head:opacity-100 focus-visible:opacity-100 pointer-coarse:size-8 pointer-coarse:opacity-100 shrink-0"
            onClick={() => onEditOptions(prop)}
          >
            <Settings2 className="h-3 w-3" />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Eliminar columna"
          className="h-6 w-6 opacity-0 group-hover/head:opacity-100 focus-visible:opacity-100 pointer-coarse:size-8 pointer-coarse:opacity-100 shrink-0"
          onClick={() => onDelete(prop.id)}
        >
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>
    </TableHead>
  );
});

export default function DatabaseView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const {
    data: database,
    isLoading: dbLoading,
    error: dbError,
  } = useDatabase(id!);
  const { data: rows, isLoading: rowsLoading } = useRows(id!);

  const createProperty = useCreateProperty(id!);
  const updateProperty = useUpdateProperty(id!);
  const deleteProperty = useDeleteProperty(id!);
  const createRow = useCreateRow(id!);
  const deleteRow = useDeleteRow(id!);
  const upsertCell = useUpsertCell(id!);
  const reorderRows = useReorderRows(id!);
  const updateViewType = useUpdateViewType();
  const updateDatabase = useUpdateDatabase();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );
  const { addItem: addRecent } = useRecentItems();

  useEffect(() => {
    if (database) {
      addRecent({
        id: database.id,
        type: "database",
        name: database.name,
        path: `/databases/${database.id}`,
      });
    }
  }, [database?.id, database?.name]);

  const { data: allDatabases } = useDatabases();

  const [addColOpen, setAddColOpen] = useState(false);
  const [colName, setColName] = useState("");
  const [colType, setColType] = useState<Property["type"]>("TEXT");
  const [colRelationDatabaseId, setColRelationDatabaseId] = useState("");

  const [pendingDelete, setPendingDelete] = useState<{
    type: "row" | "column";
    id: string;
  } | null>(null);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");

  const [editingProp, setEditingProp] = useState<Property | null>(null);
  const [editOptions, setEditOptions] = useState<SelectOption[]>([]);
  const [originalOptions, setOriginalOptions] = useState<SelectOption[]>([]);
  const [newOption, setNewOption] = useState("");

  const addOption = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed || editOptions.some((o) => o.value === trimmed)) return;
    setEditOptions([
      ...editOptions,
      { id: crypto.randomUUID(), value: trimmed, color: nextLabelColor(editOptions.length) },
    ]);
    setNewOption("");
  };

  const renameOption = (optId: string, value: string) => {
    setEditOptions(editOptions.map((o) => (o.id === optId ? { ...o, value } : o)));
  };

  const setOptionColor = (optId: string, color: string) => {
    setEditOptions(editOptions.map((o) => (o.id === optId ? { ...o, color } : o)));
  };

  const sortedRows = useMemo(
    () => [...(rows ?? [])].sort((a, b) => a.order - b.order),
    [rows]
  );
  const sortedRowIds = useMemo(() => sortedRows.map((r) => r.id), [sortedRows]);

  const sortedProperties = useMemo(
    () => [...(database?.properties ?? [])].sort((a, b) => a.order - b.order),
    [database?.properties]
  );
  const sortedPropertyIds = useMemo(
    () => sortedProperties.map((p) => p.id),
    [sortedProperties]
  );

  const handleDeleteRow = useCallback(
    (rowId: string) => setPendingDelete({ type: "row", id: rowId }),
    []
  );
  const handleUpsertCell = useCallback(
    (rowId: string, propertyId: string, value: unknown) =>
      upsertCell.mutate({ rowId, propertyId, value }),
    [upsertCell]
  );
  const handleAddOption = useCallback(
    (propertyId: string, option: SelectOption) => {
      const prop = sortedProperties.find((p) => p.id === propertyId);
      if (!prop) return;
      const opts = normalizeOptions(prop.config);
      if (opts.some((o) => o.value === option.value)) return;
      updateProperty.mutate({ id: propertyId, config: { options: [...opts, option] } });
    },
    [sortedProperties, updateProperty]
  );

  const isLoading = dbLoading || rowsLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (dbError || !database) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4">
        <p className="text-destructive">
          {dbError?.message ?? "Base de datos no encontrada."}
        </p>
        <Button variant="outline" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Volver
        </Button>
      </div>
    );
  }

  const properties = database.properties ?? [];
  const viewType = database.viewType ?? "TABLE";

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = sortedRowIds.indexOf(active.id as string);
    const newIndex = sortedRowIds.indexOf(over.id as string);
    if (oldIndex === -1 || newIndex === -1) return;
    const newOrder = arrayMove(sortedRowIds, oldIndex, newIndex);
    reorderRows.mutate(newOrder);
  };

  const handleColumnDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = sortedPropertyIds.indexOf(active.id as string);
    const newIndex = sortedPropertyIds.indexOf(over.id as string);
    if (oldIndex === -1 || newIndex === -1) return;
    const reordered = arrayMove(sortedPropertyIds, oldIndex, newIndex);
    reordered.forEach((propId, idx) => {
      const prop = sortedProperties.find((p) => p.id === propId);
      if (prop && prop.order !== idx) {
        updateProperty.mutate({ id: propId, order: idx });
      }
    });
  };

  // Find first SELECT property for kanban grouping
  const groupByProperty = properties.find((p) => p.type === "SELECT");
  const canShowBoard = !!groupByProperty;

  const toggleView = () => {
    const newView = viewType === "TABLE" ? "BOARD" : "TABLE";
    updateViewType.mutate({ id: id!, viewType: newView });
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="ghost" size="icon" aria-label="Volver" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          {editingName ? (
            <Input
              className="text-2xl font-bold h-auto py-0 px-1 border-none shadow-none focus-visible:ring-1 max-w-64"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={() => {
                const trimmed = nameDraft.trim();
                if (trimmed && trimmed !== database.name) {
                  updateDatabase.mutate({ id: id!, name: trimmed });
                }
                setEditingName(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
                if (e.key === "Escape") {
                  setEditingName(false);
                }
              }}
              autoFocus
            />
          ) : (
            <h1
              className="min-w-0 wrap-anywhere text-xl sm:text-2xl font-bold tracking-tight cursor-pointer hover:bg-muted/50 rounded px-1 -mx-1"
              onClick={() => {
                setNameDraft(database.name);
                setEditingName(true);
              }}
            >
              {database.name}
            </h1>
          )}
        </div>
        {canShowBoard && (
          <div className="flex items-center border rounded-md">
            <Button
              variant={viewType === "TABLE" ? "secondary" : "ghost"}
              size="sm"
              className="rounded-r-none gap-1.5"
              onClick={() =>
                viewType !== "TABLE" &&
                updateViewType.mutate({ id: id!, viewType: "TABLE" })
              }
            >
              <TableProperties className="h-4 w-4" />
              Tabla
            </Button>
            <Button
              variant={viewType === "BOARD" ? "secondary" : "ghost"}
              size="sm"
              className="rounded-l-none gap-1.5"
              onClick={() =>
                viewType !== "BOARD" &&
                updateViewType.mutate({ id: id!, viewType: "BOARD" })
              }
            >
              <KanbanSquare className="h-4 w-4" />
              Tablero
            </Button>
          </div>
        )}
      </div>

      {properties.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-6 sm:p-12 text-center">
          <Columns3 className="h-12 w-12 text-muted-foreground mb-4" />
          <h2 className="text-lg font-semibold">Sin columnas aún</h2>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            Añade tu primera columna para empezar a construir esta base de datos.
          </p>
          <Button onClick={() => setAddColOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Añadir columna
          </Button>
        </div>
      ) : viewType === "BOARD" && groupByProperty ? (
        <KanbanBoard
          groupByProperty={groupByProperty}
          properties={properties}
          rows={sortedRows}
          onCreateRow={(cells) => createRow.mutate(cells)}
          onUpdateCell={(rowId, propertyId, value) =>
            upsertCell.mutate({ rowId, propertyId, value })
          }
          onDeleteRow={(rowId) => deleteRow.mutate(rowId)}
          onReorderRows={(orderedIds) => reorderRows.mutate(orderedIds)}
          onAddOption={handleAddOption}
          isCreating={createRow.isPending}
        />
      ) : (
        <div className="rounded-md border overflow-auto">
          <Table>
            <TableHeader>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleColumnDragEnd}
              >
                <SortableContext
                  items={sortedPropertyIds}
                  strategy={horizontalListSortingStrategy}
                >
                  <TableRow>
                    <TableHead className="w-12">#</TableHead>
                    {sortedProperties.map((prop) => (
                      <SortableColumnHead
                        key={prop.id}
                        prop={prop}
                        onEditOptions={(p) => {
                          const opts = normalizeOptions(p.config);
                          setEditingProp(p);
                          setEditOptions(opts);
                          setOriginalOptions(opts);
                          setNewOption("");
                        }}
                        onDelete={(propId) => setPendingDelete({ type: "column", id: propId })}
                      />
                    ))}
                    <TableHead className="w-10">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Añadir columna"
                        className="h-7 w-7 pointer-coarse:size-9"
                        onClick={() => setAddColOpen(true)}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </TableHead>
                  </TableRow>
                </SortableContext>
              </DndContext>
            </TableHeader>
            <TableBody>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={sortedRowIds}
                  strategy={verticalListSortingStrategy}
                >
                  {sortedRows.map((row, idx) => (
                    <SortableRow
                      key={row.id}
                      row={row}
                      idx={idx}
                      properties={sortedProperties}
                      onDelete={handleDeleteRow}
                      onUpsertCell={handleUpsertCell}
                      onAddOption={handleAddOption}
                    />
                  ))}
                </SortableContext>
                {/* Add row button */}
                <TableRow>
                  <TableCell colSpan={sortedProperties.length + 2}>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-muted-foreground max-lg:sticky max-lg:left-2 max-lg:w-auto"
                      onClick={() => createRow.mutate(undefined)}
                      disabled={createRow.isPending}
                    >
                      {createRow.isPending ? (
                        <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                      ) : (
                        <Plus className="mr-2 h-3 w-3" />
                      )}
                      Nueva fila
                    </Button>
                  </TableCell>
                </TableRow>
              </DndContext>
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog
        open={!!pendingDelete}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pendingDelete?.type === "column" ? "Eliminar columna" : "Eliminar fila"}
            </DialogTitle>
            <DialogDescription>
              {pendingDelete?.type === "column"
                ? "Se eliminará la columna con los datos de todas sus filas. Esta acción no se puede deshacer."
                : "Se eliminará la fila con todos sus datos. Esta acción no se puede deshacer."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancelar</Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={() => {
                if (!pendingDelete) return;
                const mutation = pendingDelete.type === "column" ? deleteProperty : deleteRow;
                mutation.mutate(pendingDelete.id);
                setPendingDelete(null);
              }}
            >
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit SELECT Options Dialog */}
      <Dialog
        open={!!editingProp}
        onOpenChange={(open) => {
          if (!open) {
            setEditingProp(null);
            setEditOptions([]);
            setOriginalOptions([]);
            setNewOption("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Etiquetas de "{editingProp?.name}"</DialogTitle>
            <DialogDescription>
              Añade, renombra, elimina y elige el color de cada etiqueta.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {editOptions.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Sin etiquetas todavía.
                </p>
              )}
              {editOptions.map((opt) => (
                <div key={opt.id} className="flex items-center gap-2">
                  <Popover>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="h-6 w-6 rounded-full border shrink-0"
                        style={{ backgroundColor: opt.color }}
                        aria-label="Elegir color"
                      />
                    </PopoverTrigger>
                    <PopoverContent className="w-56 p-3" align="start">
                      <div className="grid grid-cols-5 gap-2 mb-3">
                        {LABEL_COLORS.map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            title={c.name}
                            className="h-7 w-7 rounded-full border-2"
                            style={{
                              backgroundColor: c.hex,
                              borderColor:
                                opt.color.toLowerCase() === c.hex.toLowerCase()
                                  ? "var(--foreground)"
                                  : "transparent",
                            }}
                            onClick={() => setOptionColor(opt.id, c.hex)}
                          />
                        ))}
                      </div>
                      <label className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        Personalizado
                        <input
                          type="color"
                          className="h-7 w-12 rounded border cursor-pointer bg-transparent"
                          value={opt.color}
                          onChange={(e) => setOptionColor(opt.id, e.target.value)}
                        />
                      </label>
                    </PopoverContent>
                  </Popover>
                  <Input
                    className="flex-1 h-8"
                    value={opt.value}
                    onChange={(e) => renameOption(opt.id, e.target.value)}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0"
                    onClick={() =>
                      setEditOptions(editOptions.filter((o) => o.id !== opt.id))
                    }
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Nueva etiqueta…"
                value={newOption}
                onChange={(e) => setNewOption(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addOption(newOption);
                  }
                }}
              />
              <Button type="button" variant="outline" onClick={() => addOption(newOption)}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <DialogFooter className="mt-2">
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancelar
              </Button>
            </DialogClose>
            <Button
              onClick={() => {
                if (!editingProp) return;
                const cleaned = editOptions
                  .map((o) => ({ ...o, value: o.value.trim() }))
                  .filter((o) => o.value.length > 0);
                const renameMap = cleaned
                  .map((o) => {
                    const original = originalOptions.find((orig) => orig.id === o.id);
                    return original && original.value !== o.value
                      ? { from: original.value, to: o.value }
                      : null;
                  })
                  .filter((x): x is { from: string; to: string } => x !== null);

                updateProperty.mutate(
                  { id: editingProp.id, config: { options: cleaned }, renameMap },
                  {
                    onSuccess: () => {
                      setEditingProp(null);
                      setEditOptions([]);
                      setOriginalOptions([]);
                      setNewOption("");
                    },
                  }
                );
              }}
              disabled={updateProperty.isPending}
            >
              {updateProperty.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Column Dialog */}
      <Dialog
        open={addColOpen}
        onOpenChange={(open) => {
          setAddColOpen(open);
          if (!open) {
            setColName("");
            setColType("TEXT");
            setColRelationDatabaseId("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Añadir columna</DialogTitle>
            <DialogDescription>
              Elige un nombre y tipo para la nueva columna.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!colName.trim()) return;
              if (colType === "RELATION" && !colRelationDatabaseId) return;
              createProperty.mutate(
                {
                  name: colName.trim(),
                  type: colType,
                  ...(colType === "RELATION" && colRelationDatabaseId
                    ? { relationDatabaseId: colRelationDatabaseId }
                    : {}),
                },
                {
                  onSuccess: () => {
                    setAddColOpen(false);
                    setColName("");
                    setColType("TEXT");
                    setColRelationDatabaseId("");
                  },
                }
              );
            }}
          >
            <div className="space-y-3">
              <Input
                placeholder="Nombre de la columna"
                value={colName}
                onChange={(e) => setColName(e.target.value)}
                autoFocus
              />
              <select
                className="flex h-9 w-full rounded-md border border-input bg-background text-foreground px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                value={colType}
                onChange={(e) => {
                  setColType(e.target.value as Property["type"]);
                  setColRelationDatabaseId("");
                }}
              >
                {PROPERTY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {PROPERTY_TYPE_LABELS[t] ?? t}
                  </option>
                ))}
              </select>
              {colType === "RELATION" && (
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background text-foreground px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  value={colRelationDatabaseId}
                  onChange={(e) => setColRelationDatabaseId(e.target.value)}
                >
                  <option value="">Selecciona una base de datos…</option>
                  {(allDatabases ?? [])
                    .filter((db) => db.id !== id)
                    .map((db) => (
                      <option key={db.id} value={db.id}>
                        {db.name}
                      </option>
                    ))}
                </select>
              )}
            </div>
            <DialogFooter className="mt-4">
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancelar
                </Button>
              </DialogClose>
              <Button
                type="submit"
                disabled={
                  !colName.trim() ||
                  (colType === "RELATION" && !colRelationDatabaseId) ||
                  createProperty.isPending
                }
              >
                {createProperty.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Añadir
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
