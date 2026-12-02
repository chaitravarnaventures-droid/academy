/**
 * Academy component library — extensions of the Studio OS / client portal language.
 * Buttons use the same jelly spring (stiffness 520, damping 14, mass 0.6), cursor sheen
 * (.sos-pill-btn) and shimmer; surfaces use .sos-card tokens. Every state reads tokens,
 * so light, dark and Aura all work without per-component colours.
 */
import React, { useId } from "react";
import { motion, useReducedMotion } from "motion/react";
import { AlertTriangle, Inbox, Loader2, Lock, RefreshCw } from "lucide-react";

export const JELLY = { type: "spring" as const, stiffness: 520, damping: 14, mass: 0.6 };

type Tone = "primary" | "soft" | "ghost" | "danger" | "ink";
type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; icon?: React.ReactNode; size?: "sm" | "md" | "lg"; busy?: boolean };

const toneStyle = (tone: Tone): React.CSSProperties =>
  tone === "primary"
    ? { background: "var(--sos-primary)", color: "#fff" }
    : tone === "ink"
      ? { background: "var(--sos-ink)", color: "var(--sos-ink-text)" }
      : tone === "danger"
        ? { background: "var(--sos-danger-bg)", color: "var(--sos-danger-text)" }
        : tone === "ghost"
          ? { background: "transparent", color: "var(--sos-text-2)" }
          : { background: "var(--sos-surface-2)", color: "var(--sos-text-1)" };

const sizeCls = { sm: "h-9 px-3.5 text-[13px]", md: "h-11 px-5 text-[14px]", lg: "h-12 px-6 text-[15px]" };

export const Button = React.forwardRef<HTMLButtonElement, BtnProps>(({ tone = "soft", icon, size = "md", busy, children, className = "", disabled, ...rest }, ref) => {
  const reduce = useReducedMotion();
  const off = disabled || busy;
  return (
    <motion.button
      ref={ref}
      type="button"
      whileHover={reduce || off ? undefined : { scale: 1.035, y: -1 }}
      whileTap={reduce || off ? undefined : { scale: 0.96 }}
      transition={JELLY}
      disabled={off}
      aria-busy={busy || undefined}
      {...(rest as any)}
      className={`sos-pill-btn sos-shimmer ${tone === "primary" ? "sos-glow-primary" : ""} ${sizeCls[size]} rounded-full font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      style={toneStyle(tone)}
    >
      <span className="relative z-[3] inline-flex items-center gap-2">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : icon}
        {children}
      </span>
    </motion.button>
  );
});
Button.displayName = "Button";

/** Link styled as a button (for navigation CTAs). */
export const ButtonLink: React.FC<React.AnchorHTMLAttributes<HTMLAnchorElement> & { tone?: Tone; size?: "sm" | "md" | "lg"; icon?: React.ReactNode }> = ({ tone = "soft", size = "md", icon, children, className = "", ...rest }) => (
  <a {...rest} className={`sos-pill-btn sos-shimmer ${tone === "primary" ? "sos-glow-primary" : ""} ${sizeCls[size]} rounded-full font-semibold inline-flex items-center justify-center gap-2 transition-transform hover:-translate-y-px active:scale-[0.96] ${className}`} style={toneStyle(tone)}>
    <span className="relative z-[3] inline-flex items-center gap-2">
      {icon}
      {children}
    </span>
  </a>
);

export const IconButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }> = ({ label, children, className = "", ...rest }) => (
  <button type="button" aria-label={label} title={label} {...rest} className={`w-10 h-10 rounded-full inline-flex items-center justify-center transition-colors hover:bg-[var(--sos-surface-2)] active:scale-95 disabled:opacity-40 ${className}`} style={{ color: "var(--sos-text-2)", ...(rest.style || {}) }}>
    {children}
  </button>
);

export const Card: React.FC<React.HTMLAttributes<HTMLDivElement> & { pad?: boolean }> = ({ pad = true, className = "", children, ...rest }) => (
  <div {...rest} className={`sos-card ${pad ? "p-5 md:p-6" : ""} ${className}`}>
    {children}
  </div>
);

export const SectionTitle: React.FC<{ title: string; sub?: string; right?: React.ReactNode; as?: "h2" | "h3" }> = ({ title, sub, right, as = "h2" }) => {
  const H = as;
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
      <div className="min-w-0">
        <H className="sos-display text-[18px] md:text-[20px] font-semibold" style={{ color: "var(--sos-text-1)" }}>{title}</H>
        {sub && <p className="text-[13px] mt-0.5" style={{ color: "var(--sos-text-3)" }}>{sub}</p>}
      </div>
      {right}
    </div>
  );
};

export const PageHeader: React.FC<{ title: string; sub?: React.ReactNode; actions?: React.ReactNode; eyebrow?: string }> = ({ title, sub, actions, eyebrow }) => (
  <header className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 mb-6">
    <div className="min-w-0">
      {eyebrow && <p className="text-[12px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: "var(--sos-primary)" }}>{eyebrow}</p>}
      <h1 className="sos-display text-[30px] md:text-[36px] font-semibold tracking-[-0.02em] leading-tight" style={{ color: "var(--sos-text-1)" }}>{title}</h1>
      {sub && <p className="text-[14px] mt-1" style={{ color: "var(--sos-text-2)" }}>{sub}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </header>
);

const CHIP: Record<string, [string, string]> = {
  ok: ["var(--sos-ok-bg)", "var(--sos-ok-text)"],
  warn: ["var(--sos-warn-bg)", "var(--sos-warn-text)"],
  danger: ["var(--sos-danger-bg)", "var(--sos-danger-text)"],
  info: ["var(--sos-violet-soft)", "var(--sos-primary)"],
  muted: ["var(--sos-surface-2)", "var(--sos-text-2)"],
};
/** Status chip: colour plus a text label (never colour alone). */
export const StatusChip: React.FC<{ tone?: keyof typeof CHIP; children: React.ReactNode; icon?: React.ReactNode }> = ({ tone = "muted", children, icon }) => (
  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap" style={{ background: CHIP[tone][0], color: CHIP[tone][1] }}>
    {icon}
    {children}
  </span>
);

const fieldCls = "w-full h-11 px-3.5 rounded-[14px] border text-[14px] outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(124,92,255,0.22)]";
const fieldStyle: React.CSSProperties = { background: "var(--sos-surface-2)", borderColor: "var(--sos-border)", color: "var(--sos-text-1)" };

export const Field: React.FC<{ label: string; hint?: string; error?: string; children: (id: string) => React.ReactNode; className?: string }> = ({ label, hint, error, children, className = "" }) => {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-[12.5px] font-semibold mb-1.5" style={{ color: "var(--sos-text-2)" }}>{label}</label>
      {children(id)}
      {error ? (
        <p role="alert" className="text-[12px] mt-1" style={{ color: "var(--sos-danger-text)" }}>{error}</p>
      ) : hint ? (
        <p className="text-[12px] mt-1" style={{ color: "var(--sos-text-3)" }}>{hint}</p>
      ) : null}
    </div>
  );
};
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className = "", style, ...p }, ref) => (
  <input ref={ref} {...p} className={`${fieldCls} ${className}`} style={{ ...fieldStyle, ...style }} />
));
Input.displayName = "Input";
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className = "", style, ...p }, ref) => (
  <textarea ref={ref} {...p} className={`${fieldCls} h-auto py-2.5 min-h-[110px] ${className}`} style={{ ...fieldStyle, ...style }} />
));
Textarea.displayName = "Textarea";

export const Switch: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }> = ({ checked, onChange, label, disabled }) => (
  <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} className="relative w-11 h-6 rounded-full transition-colors disabled:opacity-50" style={{ background: checked ? "var(--sos-primary)" : "var(--sos-border)" }}>
    <motion.span layout transition={JELLY} className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow" style={{ left: checked ? 22 : 2 }} />
  </button>
);

/** Segmented control (tabs) with the moving Studio OS pill. */
export function Segmented<T extends string>({ value, onChange, options, id, label }: { value: T; onChange: (v: T) => void; options: { id: T; label: string; count?: number }[]; id: string; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap items-center p-1 rounded-full gap-0.5" style={{ background: "var(--sos-surface-2)" }}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button key={o.id} role="tab" aria-selected={on} type="button" onClick={() => onChange(o.id)} className="relative h-9 px-4 rounded-full text-[13px] font-semibold transition-colors" style={{ color: on ? "var(--sos-ink-text)" : "var(--sos-text-2)" }}>
            {on && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-full" style={{ background: "var(--sos-ink)" }} transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <span className="relative z-[1]">
              {o.label}
              {o.count != null && <span className="ml-1.5 opacity-70 sos-tabular">{o.count}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export const MetricCard: React.FC<{ label: string; value: React.ReactNode; sub?: React.ReactNode; accent?: boolean }> = ({ label, value, sub, accent }) => (
  <div className="sos-card p-4 md:p-5 space-y-1.5" style={accent ? { background: "var(--sos-ink)", borderColor: "transparent" } : undefined}>
    <p className="text-[12px] font-semibold" style={{ color: accent ? "var(--sos-ink-text)" : "var(--sos-text-2)", opacity: accent ? 0.75 : 1 }}>{label}</p>
    <p className="sos-num text-[24px] md:text-[28px] font-semibold leading-none sos-tabular" style={{ color: accent ? "var(--sos-ink-text)" : "var(--sos-text-1)" }}>{value}</p>
    {sub && <p className="text-[11.5px]" style={{ color: accent ? "var(--sos-ink-text)" : "var(--sos-text-3)", opacity: accent ? 0.75 : 1 }}>{sub}</p>}
  </div>
);

export const Skeleton: React.FC<{ className?: string }> = ({ className = "h-4 w-full" }) => (
  <div aria-hidden="true" className={`rounded-[10px] animate-pulse ${className}`} style={{ background: "var(--sos-surface-2)" }} />
);

export const Loading: React.FC<{ label?: string }> = ({ label = "Loading…" }) => (
  <div role="status" className="flex items-center justify-center gap-2 py-16 text-[14px]" style={{ color: "var(--sos-text-3)" }}>
    <Loader2 className="w-5 h-5 animate-spin" style={{ color: "var(--sos-primary)" }} /> {label}
  </div>
);

export const EmptyState: React.FC<{ icon?: React.ReactNode; title: string; body?: React.ReactNode; action?: React.ReactNode }> = ({ icon, title, body, action }) => (
  <div className="sos-card p-10 text-center flex flex-col items-center gap-2">
    <span className="w-12 h-12 rounded-[16px] flex items-center justify-center mb-1" style={{ background: "var(--sos-violet-soft)", color: "var(--sos-primary)" }}>{icon || <Inbox className="w-5 h-5" />}</span>
    <p className="text-[16px] font-semibold" style={{ color: "var(--sos-text-1)" }}>{title}</p>
    {body && <p className="text-[13.5px] max-w-md" style={{ color: "var(--sos-text-3)" }}>{body}</p>}
    {action && <div className="mt-3">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{ title?: string; message: string; onRetry?: () => void }> = ({ title = "Something went wrong", message, onRetry }) => (
  <div role="alert" className="sos-card p-8 text-center flex flex-col items-center gap-2">
    <span className="w-12 h-12 rounded-[16px] flex items-center justify-center mb-1" style={{ background: "var(--sos-danger-bg)", color: "var(--sos-danger-text)" }}><AlertTriangle className="w-5 h-5" /></span>
    <p className="text-[16px] font-semibold" style={{ color: "var(--sos-text-1)" }}>{title}</p>
    <p className="text-[13.5px] max-w-md" style={{ color: "var(--sos-text-3)" }}>{message}</p>
    {onRetry && <Button className="mt-3" icon={<RefreshCw className="w-4 h-4" />} onClick={onRetry}>Try again</Button>}
  </div>
);

/** Honest "not available yet" panel for integrations that aren't configured. */
export const Unavailable: React.FC<{ title: string; body: React.ReactNode }> = ({ title, body }) => (
  <div className="sos-card p-6 flex gap-4 items-start" style={{ borderStyle: "dashed" }}>
    <span className="w-10 h-10 shrink-0 rounded-[14px] flex items-center justify-center" style={{ background: "var(--sos-warn-bg)", color: "var(--sos-warn-text)" }}><Lock className="w-4 h-4" /></span>
    <div>
      <p className="text-[15px] font-semibold" style={{ color: "var(--sos-text-1)" }}>{title}</p>
      <div className="text-[13.5px] mt-1 space-y-1" style={{ color: "var(--sos-text-2)" }}>{body}</div>
    </div>
  </div>
);

export const ProgressBar: React.FC<{ value: number; label?: string }> = ({ value, label }) => (
  <div role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-2 rounded-full overflow-hidden" style={{ background: "var(--sos-surface-2)" }}>
    <motion.div initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(100, value))}%` }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} className="h-full rounded-full" style={{ background: "linear-gradient(90deg, #8B76FF, var(--sos-primary))" }} />
  </div>
);

/** Simple accessible table shell with the Studio OS row style. */
export const Table: React.FC<{ head: string[]; children: React.ReactNode; caption?: string }> = ({ head, children, caption }) => (
  <div className="sos-card overflow-x-auto" style={{ padding: 0 }}>
    <table className="w-full text-left text-[13.5px]">
      {caption && <caption className="sr-only">{caption}</caption>}
      <thead>
        <tr style={{ background: "var(--sos-surface-2)" }}>
          {head.map((h) => (
            <th key={h} scope="col" className="px-4 py-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] whitespace-nowrap" style={{ color: "var(--sos-text-3)" }}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody className="[&>tr]:border-t [&>tr]:border-[var(--sos-border)]">{children}</tbody>
    </table>
  </div>
);
export const Td: React.FC<React.TdHTMLAttributes<HTMLTableCellElement>> = ({ className = "", ...p }) => <td {...p} className={`px-4 py-3 align-middle ${className}`} style={{ color: "var(--sos-text-1)", ...(p.style || {}) }} />;
