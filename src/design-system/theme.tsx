/**
 * Global appearance: Light / Dark / System + an independent Aura switch.
 * Classes live on <html> (studio-os-root / studio-os-dark / studio-os-aura), so every
 * portal-rendered menu, dialog and toast inherits the theme. index.html applies the
 * saved choice before first paint. Academy-only storage keys.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Monitor, Moon, Sparkles, Sun } from "lucide-react";
import { AuraBackdrop } from "./aura";

export type ThemeMode = "light" | "dark" | "system";
const MODE_KEY = "academy:theme";
const AURA_KEY = "academy:aura";

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* private mode */
  }
};

interface Appearance {
  mode: ThemeMode;
  dark: boolean;
  aura: boolean;
  setMode: (m: ThemeMode) => void;
  setAura: (on: boolean) => void;
}
const Ctx = createContext<Appearance>({ mode: "system", dark: false, aura: false, setMode: () => {}, setAura: () => {} });
export const useAppearance = () => useContext(Ctx);

export const ThemeProvider: React.FC<{ children: React.ReactNode; onChange?: (a: { mode: ThemeMode; aura: boolean }) => void }> = ({ children, onChange }) => {
  const [mode, setModeState] = useState<ThemeMode>(() => (read(MODE_KEY) as ThemeMode) || "system");
  const [aura, setAuraState] = useState(() => read(AURA_KEY) === "true");
  const [systemDark, setSystemDark] = useState(() => typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: dark)").matches);

  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => setSystemDark(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const dark = mode === "dark" || (mode === "system" && systemDark);
  useEffect(() => {
    const c = document.documentElement.classList;
    c.add("studio-os-root");
    c.toggle("studio-os-dark", dark);
    c.toggle("studio-os-aura", aura);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  }, [dark, aura]);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    write(MODE_KEY, m);
    onChange?.({ mode: m, aura });
  }, [aura, onChange]);
  const setAura = useCallback((on: boolean) => {
    setAuraState(on);
    write(AURA_KEY, String(on));
    onChange?.({ mode, aura: on });
  }, [mode, onChange]);

  const value = useMemo(() => ({ mode, dark, aura, setMode, setAura }), [mode, dark, aura, setMode, setAura]);
  return (
    <Ctx.Provider value={value}>
      <AuraBackdrop on={aura} />
      {children}
    </Ctx.Provider>
  );
};

/** Sun · Moon · System | Aura — the Studio OS pill, with a System option. */
export const ThemeSwitch: React.FC<{ size?: "sm" | "md"; className?: string; showSystem?: boolean }> = ({ size = "sm", className = "", showSystem = true }) => {
  const { mode, aura, setMode, setAura } = useAppearance();
  const box = size === "md" ? "w-9 h-9" : "w-7 h-7";
  const ico = size === "md" ? "w-4 h-4" : "w-3.5 h-3.5";
  const btn = (active: boolean, onClick: () => void, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      onClick={onClick}
      className={`${box} rounded-full flex items-center justify-center transition-colors`}
      style={{
        background: active ? "var(--sos-surface)" : "transparent",
        color: active ? "var(--sos-text-1)" : "var(--sos-text-3)",
        boxShadow: active ? "0 1px 3px rgba(16,24,40,0.12)" : "none",
      }}
      aria-label={label}
      aria-pressed={active}
      title={label}
    >
      {icon}
    </button>
  );
  return (
    <div role="group" aria-label="Appearance" className={`inline-flex items-center p-1 rounded-full sos-theme-pill ${className}`} style={{ background: "var(--sos-surface-2)" }}>
      {btn(mode === "light", () => setMode("light"), "Light mode", <Sun className={ico} />)}
      {btn(mode === "dark", () => setMode("dark"), "Dark mode", <Moon className={ico} />)}
      {showSystem && btn(mode === "system", () => setMode("system"), "Match system", <Monitor className={ico} />)}
      <span className="w-px h-4 mx-0.5" style={{ background: "var(--sos-border)" }} />
      {btn(aura, () => setAura(!aura), aura ? "Aura background: on" : "Aura background: off", <Sparkles className={ico} />)}
    </div>
  );
};
