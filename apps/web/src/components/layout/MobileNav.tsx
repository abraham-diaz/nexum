import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Menu, Search } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { SidebarContent } from "./Sidebar";

const barButton =
  "flex size-11 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

export default function MobileNav({ onSearchClick }: { onSearchClick: () => void }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  // Rotating or resizing past the breakpoint would leave an invisible modal open.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 48rem)");
    const onChange = () => desktop.matches && setOpen(false);
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, []);

  return (
    <header className="shrink-0 border-b border-border bg-sidebar pt-[env(safe-area-inset-top)] md:hidden">
      <div className="flex h-14 items-center gap-1 px-2">
        <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
          <DialogPrimitive.Trigger className={barButton} aria-label="Abrir menú">
            <Menu size={20} />
          </DialogPrimitive.Trigger>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
            <DialogPrimitive.Content
              aria-describedby={undefined}
              className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-border bg-sidebar pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-muted-foreground outline-none duration-200 data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left motion-reduce:animate-none"
            >
              <DialogPrimitive.Title className="sr-only">Menú</DialogPrimitive.Title>
              <SidebarContent collapsed={false} onToggle={close} onClose={close} />
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>

        <Link to="/" className="flex flex-1 items-center gap-2 px-1 font-semibold text-foreground">
          <img src="/images/Nexum.png" alt="" className="size-7 object-contain" />
          Nexum
        </Link>

        <button onClick={onSearchClick} className={barButton} aria-label="Buscar">
          <Search size={20} />
        </button>
      </div>
    </header>
  );
}
