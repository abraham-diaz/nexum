import { NavLink } from "react-router-dom";
import { useEffect } from "react";
import {
  LayoutDashboard,
  FolderKanban,
  Settings,
  PanelLeftClose,
  PanelLeft,
  Database,
  FileText,
  Clock,
  LogOut,
  Search,
  X,
} from "lucide-react";
import { useRecentItems } from "@/hooks/use-recent";
import { useAuth } from "@/hooks/use-auth";
import { useDatabases } from "@/hooks/use-databases";
import { useDocuments } from "@/hooks/use-documents";

const navItems = [
  { to: "/", icon: LayoutDashboard, label: "Inicio" },
  { to: "/projects", icon: FolderKanban, label: "Proyectos" },
];

const RECENT_ICONS = {
  database: Database,
  document: FileText,
};

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  onSearchClick?: () => void;
}

interface SidebarContentProps extends SidebarProps {
  /** Set when rendered inside the mobile drawer. */
  onClose?: () => void;
}

export const SidebarContent = ({ collapsed, onToggle, onSearchClick, onClose }: SidebarContentProps) => {
  const { items: recentItems, keepOnlyExisting } = useRecentItems();
  const { logout } = useAuth();
  const { data: databases } = useDatabases();
  const { data: documents } = useDocuments();

  useEffect(() => {
    if (!databases || !documents) return;

    keepOnlyExisting(
      databases.map((database) => database.id),
      documents.map((document) => document.id)
    );
  }, [databases, documents, keepOnlyExisting]);

  return (
    <>
      {/* Logo */}
      <div className="flex items-center gap-2 px-3 pt-4 pb-1">
        <NavLink to="/" onClick={onClose} className="flex flex-1 items-center gap-2 min-w-0">
          <img
            src="/images/Nexum.png"
            alt="Nexum"
            className="h-7 w-7 shrink-0 object-contain"
          />
          <span className={`text-base font-semibold text-foreground truncate transition-opacity duration-200 ${collapsed ? "opacity-0 w-0" : "opacity-100"}`}>
            Nexum
          </span>
        </NavLink>
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Cerrar menú"
            className="flex size-10 shrink-0 items-center justify-center rounded-md hover:bg-secondary hover:text-foreground/80"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Collapse toggle (the mobile top bar has its own search button) */}
      {!onClose && (
        <div className="px-2 pb-2 pt-1 flex items-center gap-1">
          <button
            onClick={onToggle}
            aria-label={collapsed ? "Expandir menú" : "Contraer menú"}
            className="flex items-center justify-center w-10 h-8 rounded-md text-muted-foreground hover:text-foreground/80 hover:bg-secondary transition-colors"
          >
            {collapsed ? <PanelLeft size={18} /> : <PanelLeftClose size={18} />}
          </button>
          {!collapsed && (
            <button
              onClick={onSearchClick}
              className="flex flex-1 items-center gap-2 h-8 rounded-md border border-border px-2 text-muted-foreground hover:text-foreground/80 hover:bg-secondary transition-colors text-xs"
            >
              <Search size={14} />
              <span className="flex-1 text-left">Buscar…</span>
              <kbd className="text-[10px] border border-border rounded px-1 py-0.5 text-muted-foreground/50">
                Ctrl+K
              </kbd>
            </button>
          )}
        </div>
      )}

      <nav className="flex-1 flex flex-col gap-1 px-2 overflow-y-auto">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onClose}
            end={to === "/"}
            title={label}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 pointer-coarse:py-3 rounded-md text-sm whitespace-nowrap overflow-hidden transition-colors ${
                isActive
                  ? "bg-secondary text-foreground"
                  : "hover:bg-secondary/50 hover:text-foreground/80"
              }`
            }
          >
            <Icon size={18} className="shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}

        {/* Recent items */}
        {recentItems.length > 0 && !collapsed && (
          <div className="mt-4">
            <div className="flex items-center gap-2 px-3 py-1">
              <Clock size={12} className="text-muted-foreground/50 shrink-0" />
              <span className="text-[11px] uppercase tracking-wider text-muted-foreground/50 font-medium">
                Recientes
              </span>
            </div>
            {recentItems.map((item) => {
              const Icon = RECENT_ICONS[item.type];
              return (
                <NavLink
                  key={item.id}
                  to={item.path}
                  onClick={onClose}
                  title={item.name}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-1.5 pointer-coarse:py-3 rounded-md text-sm whitespace-nowrap overflow-hidden transition-colors ${
                      isActive
                        ? "bg-secondary text-foreground"
                        : "hover:bg-secondary/50 hover:text-foreground/80"
                    }`
                  }
                >
                  <Icon size={14} className="shrink-0 text-muted-foreground" />
                  <span className="truncate text-xs">{item.name}</span>
                </NavLink>
              );
            })}
          </div>
        )}
      </nav>

      <div className="px-2 pb-4 flex flex-col gap-1">
        <NavLink
          to="/settings"
          onClick={onClose}
          title="Ajustes"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2 pointer-coarse:py-3 rounded-md text-sm whitespace-nowrap overflow-hidden transition-colors ${
              isActive
                ? "bg-secondary text-foreground"
                : "hover:bg-secondary/50 hover:text-foreground/80"
            }`
          }
        >
          <Settings size={18} className="shrink-0" />
          <span>Ajustes</span>
        </NavLink>
        <button
          onClick={logout}
          title="Cerrar sesión"
          className="flex items-center gap-3 px-3 py-2 pointer-coarse:py-3 rounded-md text-sm whitespace-nowrap overflow-hidden transition-colors hover:bg-secondary/50 hover:text-foreground/80"
        >
          <LogOut size={18} className="shrink-0" />
          <span>Cerrar sesión</span>
        </button>
      </div>
    </>
  );
};

const Sidebar = (props: SidebarProps) => (
  <aside
    className={`hidden md:flex flex-col h-full bg-sidebar text-muted-foreground border-r border-border shrink-0 overflow-hidden transition-[width] duration-200 ${
      props.collapsed ? "w-14" : "w-60"
    }`}
  >
    <SidebarContent {...props} />
  </aside>
);

export default Sidebar;
