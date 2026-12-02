import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { Menu, X } from "lucide-react";
import { ThemeSwitch } from "../../design-system/theme";
import { useAuth } from "../../lib/auth";
import { useBusiness } from "./legal";

const LINKS = [
  { to: "/courses", label: "Courses" },
  { to: "/instructor", label: "Instructor" },
  { to: "/membership", label: "Membership" },
  { to: "/pricing", label: "Pricing" },
];

export const Brand: React.FC = () => (
  <Link to="/" className="flex items-center gap-2.5" aria-label="The Chanting Academy — home">
    <span className="w-8 h-8 rounded-[10px] flex items-center justify-center" style={{ background: "linear-gradient(135deg,#8B6CFF,#5B3FE4)" }} aria-hidden="true">
      <span className="w-3.5 h-3.5 rounded-full border-2 border-white" />
    </span>
    <span className="text-[15px] font-bold tracking-[-0.01em] whitespace-nowrap" style={{ fontFamily: "Outfit, sans-serif", color: "var(--sos-text-1)" }}>The Chanting Academy</span>
  </Link>
);

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isStaff } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 border-b sos-topbar" style={{ borderColor: "var(--sos-border)" }}>
        <div className="max-w-[1280px] mx-auto px-4 md:px-8 h-16 flex items-center gap-6">
          <Brand />
          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1 ml-4">
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => `h-9 px-3.5 rounded-full inline-flex items-center text-[14px] font-medium transition-colors ${isActive ? "" : "hover:bg-[var(--sos-surface-2)]"}`} style={({ isActive }) => ({ color: isActive ? "var(--sos-text-1)" : "var(--sos-text-2)", background: isActive ? "var(--sos-surface-2)" : undefined })}>
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden md:block"><ThemeSwitch /></span>
            {user ? (
              <Link to={isStaff ? "/admin" : "/learn"} className="sos-pill-btn h-10 px-4 rounded-full text-[14px] font-semibold inline-flex items-center" style={{ background: "var(--sos-ink)", color: "var(--sos-ink-text)" }}>
                {isStaff ? "Admin" : "My learning"}
              </Link>
            ) : (
              <>
                <Link to="/login" className="hidden sm:inline-flex h-10 px-4 rounded-full text-[14px] font-semibold items-center hover:bg-[var(--sos-surface-2)]" style={{ color: "var(--sos-text-1)" }}>Sign in</Link>
                <Link to="/waitlist" className="hidden sm:inline-flex sos-pill-btn sos-glow-primary h-10 px-4 rounded-full text-[14px] font-semibold items-center whitespace-nowrap academy-on-primary" style={{ background: "var(--sos-primary)" }}>Join the waitlist</Link>
              </>
            )}
            <button type="button" className="lg:hidden w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "var(--sos-surface-2)", color: "var(--sos-text-1)" }} onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}>
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <motion.div className="absolute inset-0 bg-black/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }} transition={{ type: "spring", stiffness: 420, damping: 34 }} className="absolute top-3 inset-x-3 sos-card p-4 space-y-1" style={{ background: "var(--sos-surface)" }}>
              <div className="flex items-center justify-between mb-2">
                <Brand />
                <button type="button" onClick={() => setOpen(false)} className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "var(--sos-surface-2)", color: "var(--sos-text-1)" }} aria-label="Close menu"><X className="w-5 h-5" /></button>
              </div>
              {[...LINKS, { to: "/waitlist", label: "Waitlist" }, { to: user ? "/learn" : "/login", label: user ? "My learning" : "Sign in" }].map((l) => (
                <Link key={l.to} to={l.to} className="flex h-12 px-3 rounded-[14px] items-center text-[16px] font-medium hover:bg-[var(--sos-surface-2)]" style={{ color: "var(--sos-text-1)" }}>{l.label}</Link>
              ))}
              <div className="pt-3 flex justify-center"><ThemeSwitch size="md" /></div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <main id="main" className="flex-1">{children}</main>

      <footer className="border-t mt-20" style={{ borderColor: "var(--sos-border)" }}>
        <div className="max-w-[1280px] mx-auto px-4 md:px-8 py-12 grid gap-8 md:grid-cols-[2fr_1fr_1fr_1fr] text-[14px]">
          <div className="space-y-3">
            <Brand />
            <p style={{ color: "var(--sos-text-2)" }} className="max-w-sm">The education vertical of The Chanting Studio. Practical filmmaking for the AI era, taught by a working filmmaker.</p>
          </div>
          <div className="space-y-2">
            <p className="font-semibold" style={{ color: "var(--sos-text-1)" }}>Learn</p>
            {LINKS.map((l) => <Link key={l.to} to={l.to} className="block hover:underline" style={{ color: "var(--sos-text-2)" }}>{l.label}</Link>)}
          </div>
          <div className="space-y-2">
            <p className="font-semibold" style={{ color: "var(--sos-text-1)" }}>Academy</p>
            <Link to="/contact" className="block hover:underline" style={{ color: "var(--sos-text-2)" }}>Contact</Link>
            <Link to="/verify" className="block hover:underline" style={{ color: "var(--sos-text-2)" }}>Verify a certificate</Link>
            <a href="https://www.thechantingstudio.in/" className="block hover:underline" style={{ color: "var(--sos-text-2)" }} rel="noopener">The Chanting Studio</a>
            <a href="https://www.instagram.com/notshaam/" className="block hover:underline" style={{ color: "var(--sos-text-2)" }} rel="noopener noreferrer" target="_blank">Instagram · @notshaam</a>
          </div>
          <div className="space-y-2">
            <p className="font-semibold" style={{ color: "var(--sos-text-1)" }}>Legal</p>
            <Link to="/terms" className="block hover:underline" style={{ color: "var(--sos-text-2)" }}>Terms of Use</Link>
            <Link to="/privacy" className="block hover:underline" style={{ color: "var(--sos-text-2)" }}>Privacy Policy</Link>
            <Link to="/refunds" className="block hover:underline" style={{ color: "var(--sos-text-2)" }}>Refund &amp; Cancellation</Link>
            <Link to="/delivery" className="block hover:underline" style={{ color: "var(--sos-text-2)" }}>Delivery</Link>
          </div>
        </div>
        <FooterLegal />
      </footer>
    </div>
  );
};

const FooterLegal: React.FC = () => {
  const b = useBusiness();
  return (
    <p className="text-center text-[12px] pb-8 px-4" style={{ color: "var(--sos-text-3)" }}>
      © {new Date().getFullYear()} {b.brand} · operated by {b.legal_name}{b.gstin ? ` · GSTIN ${b.gstin}` : ""} · <a href={`mailto:${b.support_email}`} className="underline">{b.support_email}</a>
    </p>
  );
};

export const Container: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = "" }) => (
  <div className={`max-w-[1280px] mx-auto px-4 md:px-8 ${className}`}>{children}</div>
);

/** Per-page title, description and canonical (SPA). */
export function useSeo(title: string, description?: string, noindex = false) {
  useEffect(() => {
    document.title = title.includes("Chanting Academy") ? title : `${title} · The Chanting Academy`;
    const set = (sel: string, attr: string, val: string) => {
      let el = document.head.querySelector(sel) as HTMLMetaElement | HTMLLinkElement | null;
      if (!el) {
        el = document.createElement(sel.startsWith("link") ? "link" : "meta") as any;
        const m = sel.match(/\[(\w+)="([^"]+)"\]/);
        if (m) el!.setAttribute(m[1], m[2]);
        document.head.appendChild(el!);
      }
      el!.setAttribute(attr, val);
    };
    if (description) {
      set('meta[name="description"]', "content", description);
      set('meta[property="og:description"]', "content", description);
    }
    set('meta[property="og:title"]', "content", document.title);
    set('link[rel="canonical"]', "href", `${location.origin}${location.pathname}`);
    set('meta[name="robots"]', "content", noindex ? "noindex, nofollow" : "index, follow");
  }, [title, description, noindex]);
}
