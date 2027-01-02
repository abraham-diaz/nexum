import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Plus, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const RADIUS = 76;

export interface CreateFabOption {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
}

/**
 * Floating + button that fans its options out over a quarter circle.
 * With a single option it runs it directly.
 */
const CreateFab = forwardRef<HTMLButtonElement, { options: CreateFabOption[] }>(
  function CreateFab({ options }, ref) {
    const [open, setOpen] = useState(false);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const single = options.length === 1 ? options[0] : null;
    useImperativeHandle(ref, () => triggerRef.current!);

    useEffect(() => {
      if (!open) return;
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key !== "Escape") return;
        setOpen(false);
        triggerRef.current?.focus();
      };
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    }, [open]);

    return (
      <div>
        <div
          aria-hidden
          className={cn(
            "fixed inset-0 z-40 bg-black/50 transition-opacity duration-200",
            !open && "pointer-events-none opacity-0"
          )}
          onClick={() => setOpen(false)}
        />

        <div className="fixed right-[calc(1rem+env(safe-area-inset-right))] bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 size-14 md:right-6 md:bottom-6">
          <Button
            ref={triggerRef}
            size="icon"
            aria-label={single ? single.label : open ? "Cerrar" : "Crear"}
            title={single?.label}
            aria-expanded={single ? undefined : open}
            className="relative z-10 size-14 rounded-full shadow-lg"
            onClick={() => (single ? single.onSelect() : setOpen(!open))}
          >
            <Plus
              className={cn(
                "size-6 transition-transform duration-200 motion-reduce:transition-none",
                open && "rotate-45"
              )}
            />
          </Button>

          {!single && options.map(({ label, icon: Icon, onSelect }, index) => {
            const angle = (index / Math.max(options.length - 1, 1)) * (Math.PI / 2);
            const x = Math.round(-RADIUS * Math.sin(angle));
            const y = Math.round(-RADIUS * Math.cos(angle));
            return (
              <button
                key={label}
                type="button"
                aria-label={label}
                onClick={() => {
                  setOpen(false);
                  onSelect();
                }}
                style={{ transform: open ? `translate(${x}px, ${y}px)` : "scale(0.5)" }}
                className={cn(
                  "group absolute top-1 left-1 flex size-12 items-center justify-center rounded-full border bg-popover text-popover-foreground shadow-md outline-none transition-all duration-200 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring motion-reduce:transition-none",
                  !open && "invisible opacity-0"
                )}
              >
                <Icon className="size-5" />
                <span
                  className={cn(
                    "pointer-events-none absolute rounded-md border bg-popover px-2 py-1 text-xs font-medium whitespace-nowrap opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100",
                    index === 0 ? "bottom-full mb-2" : "right-full mr-2"
                  )}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }
);

export default CreateFab;
