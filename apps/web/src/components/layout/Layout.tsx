import { useState, useEffect, useCallback } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import MobileNav from "./MobileNav";
import SearchDialog from "@/components/SearchDialog";
import { useTheme } from "@/hooks/use-theme";

const Layout = () => {
  useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className="flex h-dvh flex-col bg-background pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] md:flex-row">
      <MobileNav onSearchClick={openSearch} />
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} onSearchClick={openSearch} />
      <main className="min-h-0 min-w-0 flex-1 overflow-auto bg-background p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:p-6">
        <Outlet />
      </main>
      <SearchDialog open={searchOpen} onClose={closeSearch} />
    </div>
  );
};

export default Layout;
