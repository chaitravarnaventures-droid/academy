/**
 * Workspace shell shared by the Student Learning OS and the Academy Admin OS.
 * Same structure as Studio OS (.sos-panel-full > aside + main) so the inherited
 * dark rail, active-pill motion, top bar and spacing rules apply unchanged.
 */
import React, { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { ActivePill, ScreenTransition } from "./motion";
import { ThemeSwitch } from "./theme";

export interface NavItem { to: string; label: string; icon: React.ReactNode; badge?: number | string; end?: boolean }
export interface NavGroup { label: string; items: NavItem[] }

const Wordmark: React.FC<{ product: string; collapsed?: boolean }> = ({ product, collapsed }) => (
  <a href="/" className="flex items-center gap-2.5 min-w-0" aria-label="The Chanting Academy — home">
    <span className="w-8 h-8 rounded-[10px] shrink-0 flex items-center justify-center" style={{ background: "linear-gradient(135deg,#8B6CFF,#5B3FE4)" }} aria-hidden="true">
      <span className="w-3.5 h-3.5 rounded-full border-2 border-white" />
    </span>
    {!collapsed && (
      <span className="min-w-0">
        <span className="block text-[14.5px] font-bold tracking-[-0.01em] text-white truncate" style={{ fontFamily: "Outfit, sans-serif" }}>Chanting Academy</span>
        <span className="block text-[11.5px] truncate" style={{ color: "var(--sos-text-3)" }}>{product}</span>
      </span>
    )}
  </a>
);

const NavList: React.FC<{ groups: NavGroup[]; collapsed?: boolean; pillId: string; onNavigate?: () => void }> = ({ groups, collapsed, pillId, onNavigate }) => {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Workspace" className="space-y-5">
      {groups.map((g) => (
        <div key={g.label}>
          {!collapsed && <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-[0.1em]" style={{ color: "var(--sos-text-3)" }}>{g.label}</p>}
          <div className="space-y-0.5">
            {g.items.map((it) => {
              const active = it.end ? pathname === it.to : pathname === it.to || pathname.startsWith(`${it.to}/`);
              return (
                <NavLink
                  key={it.to}
                  to={it.to}
                  end={it.end}
                  onClick={onNavigate}
                  title={collapsed ? it.label : undefined}
                  aria-current={active ? "page" : undefined}
                  className="relative w-full flex items-center justify-between gap-2.5 px-3 h-10 rounded-full text-[14px] font-medium transition-colors"
                  style={{ color: active ? "var(--sos-ink-text)" : "var(--sos-text-2)" }}
                >
                  {active && <ActivePill layoutId={pillId} style={{ background: "var(--sos-ink)" }} />}
                  <span className="relative z-[1] flex items-center gap-2.5 min-w-0">
                    <span className="shrink-0 [&>svg]:w-[18px] [&>svg]:h-[18px]">{it.icon}</span>
                    {!collapsed && <span className="truncate">{it.label}</span>}
                  </span>
                  {!collapsed && it.badge != null && it.badge !== 0 && (
                    <span className="relative z-[1] min-w-[22px] h-5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center" style={{ background: "var(--sos-surface-2)", color: "var(--sos-text-1)" }}>{it.badge}</span>
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
};

export const WorkspaceShell: React.FC<{
  product: string;
  groups: NavGroup[];
  user?: { name: string; email?: string } | null;
  onSignOut?: () => void;
  topRight?: React.ReactNode;
  pillId: string;
  children: React.ReactNode;
}> = ({ product, groups, user, onSignOut, topRight, pillId, children }) => {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(`academy:${pillId}:collapsed`) === "true";
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    try {
      localStorage.setItem(`academy:${pillId}:collapsed`, String(collapsed));
    } catch {
      /* ignore */
    }
  }, [collapsed, pillId]);
  useEffect(() => setMobileOpen(false), [pathname]);
  useEffect(() => {
    if (!mobileOpen) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [mobileOpen]);

  const initials = (user?.name || "A").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="sos-panel sos-panel-full min-h-screen flex">
      <aside
        className={`hidden md:flex flex-col justify-between border-r shrink-0 fixed inset-y-0 left-0 z-40 h-screen transition-[width] duration-200 ${collapsed ? "w-[76px]" : "w-[264px]"}`}
        style={{ borderColor: "var(--sos-border)" }}
        aria-label="Sidebar"
      >
        <div className="p-4 space-y-6 overflow-y-auto flex-1 min-h-0">
          <div className="flex items-center justify-between gap-2">
            <Wordmark product={product} collapsed={collapsed} />
            <button type="button" onClick={() => setCollapsed((v) => !v)} className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ color: "var(--sos-text-2)" }} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
              {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>
          <NavList groups={groups} collapsed={collapsed} pillId={pillId} />
        </div>
        <div className="p-4 border-t space-y-3" style={{ borderColor: "var(--sos-border)" }}>
          {!collapsed && user && (
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center text-[12px] font-bold text-white" style={{ background: "linear-gradient(135deg,#8B6CFF,#5B3FE4)" }} aria-hidden="true">{initials}</span>
              <span className="min-w-0">
                <span className="block text-[13.5px] font-semibold truncate" style={{ color: "var(--sos-text-1)" }}>{user.name}</span>
                {user.email && <span className="block text-[11.5px] truncate" style={{ color: "var(--sos-text-3)" }}>{user.email}</span>}
              </span>
            </div>
          )}
          <div className={`flex ${collapsed ? "flex-col" : ""} items-center justify-between gap-2`}>
            <ThemeSwitch showSystem={!collapsed} className={collapsed ? "flex-col" : ""} />
            {onSignOut && (
              <button type="button" onClick={onSignOut} className="w-9 h-9 rounded-full flex items-center justify-center" style={{ color: "var(--sos-text-2)", background: "var(--sos-surface-2)" }} aria-label="Sign out" title="Sign out">
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      <div className={`flex-1 min-w-0 ${collapsed ? "md:ml-[76px]" : "md:ml-[264px]"} transition-[margin] duration-200`}>
        <header className="sos-topbar sticky top-0 z-30 h-16 px-4 md:px-7 border-b flex items-center justify-between gap-3" style={{ borderColor: "var(--sos-border)" }}>
          <button type="button" className="md:hidden w-10 h-10 rounded-full flex items-center justify-center" style={{ color: "var(--sos-text-1)", background: "var(--sos-surface-2)" }} onClick={() => setMobileOpen(true)} aria-label="Open menu" aria-expanded={mobileOpen}>
            <Menu className="w-5 h-5" />
          </button>
          <span className="md:hidden text-[15px] font-semibold truncate" style={{ color: "var(--sos-text-1)" }}>{product}</span>
          <div className="ml-auto flex items-center gap-2">{topRight}</div>
        </header>
        <main id="main" className="px-4 md:px-8 xl:px-12 py-6 md:py-8 max-w-[1500px] mx-auto">
          <ScreenTransition id={pathname}>{children}</ScreenTransition>
        </main>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <motion.div className="absolute inset-0 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} />
            <motion.nav
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 36 }}
              className="absolute inset-y-0 left-0 w-[86vw] max-w-[320px] flex flex-col"
              style={{ background: "var(--workspace-rail, #191829)", "--sos-text-1": "#f5f3ff", "--sos-text-2": "#d8d5e6", "--sos-text-3": "#b5b1c6", "--sos-surface": "#1e1d30", "--sos-surface-2": "#2e2c44", "--sos-border": "#3c394f", "--sos-ink": "#daccff", "--sos-ink-text": "#291945" } as React.CSSProperties}
            >
              <div className="p-4 flex items-center justify-between">
                <Wordmark product={product} />
                <button type="button" onClick={() => setMobileOpen(false)} className="w-10 h-10 rounded-full flex items-center justify-center" style={{ color: "var(--sos-text-1)", background: "var(--sos-surface-2)" }} aria-label="Close menu">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="px-4 pb-4 overflow-y-auto flex-1">
                <NavList groups={groups} pillId={`${pillId}-m`} onNavigate={() => setMobileOpen(false)} />
              </div>
              <div className="p-4 border-t flex items-center justify-between gap-2" style={{ borderColor: "var(--sos-border)" }}>
                <ThemeSwitch size="md" />
                {onSignOut && (
                  <button type="button" onClick={onSignOut} className="h-10 px-4 rounded-full text-[13px] font-semibold inline-flex items-center gap-2" style={{ color: "var(--sos-text-1)", background: "var(--sos-surface-2)" }}>
                    <LogOut className="w-4 h-4" /> Sign out
                  </button>
                )}
              </div>
            </motion.nav>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
