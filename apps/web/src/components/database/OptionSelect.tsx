import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { getContrastText } from "@/lib/select-options";

// Radix reserves "" for "nothing selected", so clearing needs its own value.
const NONE = "__none__";

interface OptionSelectItem {
  value: string;
  label: string;
  color?: string;
}

export function OptionBadge({ label, color = "#8590a2" }: { label: string; color?: string }) {
  return (
    <span
      className="max-w-full truncate rounded-full px-2 py-0.5 text-[11px] font-medium"
      style={{ backgroundColor: color, color: getContrastText(color) }}
    >
      {label}
    </span>
  );
}

export function OptionSelect({
  id,
  label,
  value,
  items,
  onSave,
  className,
}: {
  id?: string;
  label: string;
  value: string;
  items: OptionSelectItem[];
  onSave: (value: string | null) => void;
  className?: string;
}) {
  // Items mount only while open: a table can hold hundreds of these.
  const [open, setOpen] = useState(false);
  const current = items.find((item) => item.value === value);

  return (
    <Select
      open={open}
      onOpenChange={setOpen}
      value={value}
      onValueChange={(next) => onSave(next === NONE ? null : next)}
    >
      <SelectTrigger id={id} aria-label={label} className={cn("w-full", className)}>
        <SelectValue placeholder="—">
          <OptionBadge label={current?.label ?? value} color={current?.color} />
        </SelectValue>
      </SelectTrigger>
      {open && (
        <SelectContent>
          <SelectItem value={NONE}>—</SelectItem>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value} textValue={item.label}>
              <OptionBadge label={item.label} color={item.color} />
            </SelectItem>
          ))}
        </SelectContent>
      )}
    </Select>
  );
}
