import React, { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Container, useSeo } from "../public/PublicLayout";
import { Button, Field, Input, Unavailable } from "../../design-system/ui";
import { backendConfigured, supabase } from "../../lib/supabase";
import { safeNext, useAuth } from "../../lib/auth";
import { track } from "../../lib/analytics";

const Shell: React.FC<{ title: string; sub?: string; children: React.ReactNode }> = ({ title, sub, children }) => (
  <Container className="py-14 max-w-[480px]">
    <h1 className="sos-display text-[32px] font-semibold tracking-[-0.02em]" style={{ color: "var(--sos-text-1)" }}>{title}</h1>
    {sub && <p className="text-[15px] mt-1.5" style={{ color: "var(--sos-text-2)" }}>{sub}</p>}
    <div className="mt-6">{backendConfigured ? children : <Unavailable title="Accounts are offline in this preview" body="The Academy backend isn't connected in this environment." />}</div>
  </Container>
);

const Notice: React.FC<{ tone: "error" | "ok"; children: React.ReactNode }> = ({ tone, children }) => (
  <p role={tone === "error" ? "alert" : "status"} className="text-[13.5px] px-3.5 py-2.5 rounded-[12px]" style={{ background: tone === "error" ? "var(--sos-danger-bg)" : "var(--sos-ok-bg)", color: tone === "error" ? "var(--sos-danger-text)" : "var(--sos-ok-text)" }}>{children}</p>
);

const redirectTo = (path: string) => `${location.origin}${path}`;

export const LoginPage: React.FC = () => {
  useSeo("Sign in", undefined, true);
  const { user, isStaff, ready } = useAuth();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (ready && user) return <Navigate to={safeNext(params.get("next"), isStaff ? "/admin" : "/learn")} replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error: err } = await supabase!.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    // One generic message: never reveal whether an account exists.
    if (err) setError(/confirm/i.test(err.message) ? "Please verify your email first — check your inbox." : "Email or password is incorrect.");
    else nav(safeNext(params.get("next")), { replace: true });
  };
  return (
    <Shell title="Sign in" sub="Welcome back to the Academy.">
      <form onSubmit={submit} className="sos-card p-6 space-y-4">
        <Field label="Email">{(id) => <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Field label="Password">{(id) => <Input id={id} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" tone="primary" size="lg" busy={busy} className="w-full">Sign in</Button>
        <div className="flex justify-between text-[13.5px]">
          <Link to="/forgot-password" style={{ color: "var(--sos-primary)" }}>Forgot password?</Link>
          <Link to="/register" style={{ color: "var(--sos-primary)" }}>Create an account</Link>
        </div>
      </form>
    </Shell>
  );
};

export const RegisterPage: React.FC = () => {
  useSeo("Create an account", undefined, true);
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  if (user) return <Navigate to="/learn" replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 10) return setError("Use at least 10 characters for your password.");
    if (!agree) return setError("Please accept the terms to continue.");
    setBusy(true);
    track("register_start");
    const { error: err } = await supabase!.auth.signUp({ email: email.trim(), password, options: { data: { display_name: name.trim().slice(0, 120) }, emailRedirectTo: redirectTo("/learn") } });
    setBusy(false);
    if (err && !/registered/i.test(err.message)) return setError(err.message.includes("Password") ? err.message : "We couldn't create the account. Please try again.");
    // Same response whether or not the email already exists (no enumeration).
    track("register_complete");
    setSent(true);
  };
  return (
    <Shell title="Create your account" sub="Free to create. You'll get access to programs as they open.">
      {sent ? (
        <div className="sos-card p-6 space-y-2">
          <Notice tone="ok">Check your inbox to verify your email, then sign in.</Notice>
          <p className="text-[13.5px]" style={{ color: "var(--sos-text-3)" }}>If you already have an account, use <Link to="/forgot-password" className="underline">password reset</Link>.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="sos-card p-6 space-y-4">
          <Field label="Name">{(id) => <Input id={id} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />}</Field>
          <Field label="Email">{(id) => <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <Field label="Password" hint="At least 10 characters.">{(id) => <Input id={id} type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
          <label className="flex gap-2.5 text-[13.5px]" style={{ color: "var(--sos-text-2)" }}>
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 w-4 h-4 accent-[#5B3FE4]" />
            <span>I agree to the <Link to="/terms" className="underline">terms</Link> and <Link to="/privacy" className="underline">privacy notice</Link>.</span>
          </label>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" tone="primary" size="lg" busy={busy} className="w-full">Create account</Button>
          <p className="text-[13.5px] text-center" style={{ color: "var(--sos-text-2)" }}>Already have one? <Link to="/login" style={{ color: "var(--sos-primary)" }}>Sign in</Link></p>
        </form>
      )}
    </Shell>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  useSeo("Reset password", undefined, true);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await supabase!.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirectTo("/reset-password") });
    setBusy(false);
    setSent(true); // same message either way
  };
  return (
    <Shell title="Reset your password">
      {sent ? <div className="sos-card p-6"><Notice tone="ok">If an account exists for that email, a reset link is on its way.</Notice></div> : (
        <form onSubmit={submit} className="sos-card p-6 space-y-4">
          <Field label="Email">{(id) => <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <Button type="submit" tone="primary" size="lg" busy={busy} className="w-full">Send reset link</Button>
        </form>
      )}
    </Shell>
  );
};

export const ResetPasswordPage: React.FC = () => {
  useSeo("Choose a new password", undefined, true);
  const nav = useNavigate();
  const { user } = useAuth();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 10) return setError("Use at least 10 characters.");
    setBusy(true);
    const { error: err } = await supabase!.auth.updateUser({ password });
    setBusy(false);
    if (err) setError("This reset link has expired. Request a new one.");
    else nav("/learn", { replace: true });
  };
  return (
    <Shell title="Choose a new password">
      {!user ? <div className="sos-card p-6"><Notice tone="error">Open this page from the link in your reset email.</Notice></div> : (
        <form onSubmit={submit} className="sos-card p-6 space-y-4">
          <Field label="New password" hint="At least 10 characters.">{(id) => <Input id={id} type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" tone="primary" size="lg" busy={busy} className="w-full">Save password</Button>
        </form>
      )}
    </Shell>
  );
};
