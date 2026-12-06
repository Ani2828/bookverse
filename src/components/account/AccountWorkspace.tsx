"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Check, Cloud, Loader2, LogIn, LogOut, UserRound } from "lucide-react";
import { syncLibrary } from "@/lib/library/sync";

type Account = { id: string; email: string | null };
type AuthMethod = "email" | "phone";

export function AccountWorkspace() {
  const [account, setAccount] = useState<Account | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [method, setMethod] = useState<AuthMethod>("email");
  const [configured, setConfigured] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [syncBusy, setSyncBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    void fetch("/api/account/session", { cache: "no-store" }).then(async (response) => {
      const data = await response.json() as { configured?: boolean; user?: Account | null; error?: string };
      if (!active) return;
      if (params.get("account") === "connected") setMessage("You’re signed in. Your books remain stored on this device.");
      if (params.has("account_error")) setError(params.get("account_error") || "Google sign-in could not be started.");
      setConfigured(Boolean(data.configured)); setAccount(data.user ?? null);
      if (data.error) setError(data.error);
      setReady(true);
    }).catch(() => {
      if (active) { setError("Could not check the account service. You can continue using BOOKVERSE without signing in."); setReady(true); }
    });
    return () => { active = false; };
  }, []);

  async function postJson(path: string, body: unknown) {
    const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json() as { user?: Account | null; message?: string; error?: string; access_token?: string; refresh_token?: string; expires_in?: number };
    if (!response.ok) throw new Error(data.error || "We couldn’t complete that account request. Please try again.");
    return data;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      if (method === "phone") {
        if (!otpSent) {
          const data = await postJson("/api/account/phone", { action: "send", phone });
          setOtpSent(true); setMessage(data.message || "Enter the code sent to your phone.");
        } else {
          const verified = await postJson("/api/account/phone", { action: "verify", phone, token: otp });
          const session = await postJson("/api/account/session", { access_token: verified.access_token, refresh_token: verified.refresh_token, expires_in: verified.expires_in });
          setAccount(session.user ?? null); setMessage(session.message || "You’re signed in.");
        }
      } else {
        const endpoint = mode === "sign-in" ? "signin" : "sign-up";
        const data = await postJson(`/api/account/${endpoint}`, { email: email.trim(), password });
        if (data.user) setAccount(data.user);
        setMessage(data.message || "Account request completed.");
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "We couldn’t complete sign-in. Please try again."); }
    finally { setBusy(false); }
  }

  async function resendConfirmation() {
    setBusy(true); setError(""); setMessage("");
    try {
      const data = await postJson("/api/account/resend-confirmation", { email: email.trim() });
      setMessage(data.message || "Check your inbox for a fresh confirmation link.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not resend confirmation."); }
    finally { setBusy(false); }
  }

  async function signOut() {
    setBusy(true); setError(""); setMessage("");
    const response = await fetch("/api/account/signout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const data = await response.json().catch(() => ({})) as { error?: string; message?: string };
    if (!response.ok) setError(data.error || "Could not sign out. Please try again.");
    else { setAccount(null); setMessage(data.message || "You’re signed out. Your books remain available on this device."); }
    setBusy(false);
  }

  async function syncNow() {
    setSyncBusy(true); setError(""); setMessage("");
    try { const result = await syncLibrary(); setMessage(`Library synced. ${result.books} books and ${result.files} PDFs are in your private cloud library.`); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Cloud sync could not be completed."); }
    finally { setSyncBusy(false); }
  }

  const fieldClass = "w-full rounded-xl border bg-[var(--workspace-bg)] px-3 py-2.5 font-normal";
  const tabClass = (selected: boolean) => `rounded-lg px-3 py-2 text-sm font-semibold ${selected ? "bg-amber-400 text-stone-950" : "text-[var(--workspace-muted)]"}`;
  return (
    <section className="mx-auto max-w-3xl" aria-label="Account settings">
      <p className="text-sm text-[var(--workspace-muted)]">Your choice, always</p><h1 className="mt-1 font-serif text-3xl font-bold">Account</h1>
      <p className="mt-2 max-w-2xl text-sm text-[var(--workspace-muted)]">Sign in if you want an account. You can keep using your bookshelf and reader without one.</p>
      <div className="mt-6 rounded-2xl border p-5 shadow-sm sm:p-6" style={{ borderColor: "var(--workspace-border)", backgroundColor: "var(--workspace-surface)" }}>
        <div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-400/20 text-[var(--workspace-accent)]"><UserRound size={20} /></span><div className="min-w-0 flex-1"><h2 className="font-serif text-xl font-semibold">BOOKVERSE account <span className="ml-1 align-middle font-sans text-xs font-medium text-[var(--workspace-muted)]">Optional</span></h2><p className="mt-1 text-sm text-[var(--workspace-muted)]">Books, reading progress, bookmarks, and notes stay on this device unless you manually sync them. Signing in alone never uploads your PDFs.</p></div></div>
        {!ready ? <p className="mt-6 flex items-center gap-2 text-sm text-[var(--workspace-muted)]"><Loader2 size={16} className="animate-spin" /> Checking account setup…</p>
          : !configured ? <div className="mt-5 rounded-xl border border-dashed p-4" style={{ borderColor: "var(--workspace-border)" }}><p className="flex items-center gap-2 text-sm font-medium"><Cloud size={16} /> Sign-in needs a Supabase project</p><p className="mt-2 text-sm text-[var(--workspace-muted)]">Add your project URL and public publishable key to <code className="rounded bg-black/5 px-1.5 py-0.5">.env.local</code>, then restart BOOKVERSE. Until then, everything works without an account.</p></div>
          : account ? <div className="mt-5 rounded-xl p-4" style={{ backgroundColor: "var(--workspace-bg)" }}><p className="flex items-center gap-2 text-sm font-medium"><Check size={16} className="text-emerald-600" /> Signed in</p><p className="mt-1 break-all text-sm text-[var(--workspace-muted)]">{account.email || "Phone account"}</p><div className="mt-4 rounded-xl border p-4" style={{ borderColor: "var(--workspace-border)" }}><p className="flex items-center gap-2 text-sm font-medium"><Cloud size={16} /> Private cloud backup</p><p className="mt-2 text-xs leading-5 text-[var(--workspace-muted)]">Sync is manual. When you press the button, this device’s PDFs, book details, bookmarks, notes, reading sessions, and saved study sets are uploaded to your private Supabase account or merged back to this device. Existing entries are kept; deletes are not synced yet.</p><button type="button" disabled={syncBusy || busy} onClick={() => void syncNow()} className="mt-3 inline-flex items-center gap-2 rounded-full bg-amber-400 px-4 py-2 text-sm font-semibold text-stone-900 hover:bg-amber-300 disabled:cursor-wait disabled:opacity-60">{syncBusy ? <Loader2 size={15} className="animate-spin" /> : <Cloud size={15} />} {syncBusy ? "Syncing library…" : "Sync this device now"}</button></div><button type="button" disabled={busy} onClick={() => void signOut()} className="mt-4 inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium disabled:opacity-60" style={{ borderColor: "var(--workspace-border)" }}>{busy ? <Loader2 size={15} className="animate-spin" /> : <LogOut size={15} />} Sign out</button></div>
          : <>
            <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-[var(--workspace-bg)] p-1" role="tablist" aria-label="Sign-in method"><button type="button" role="tab" aria-selected={method === "email"} onClick={() => { setMethod("email"); setError(""); setMessage(""); }} className={tabClass(method === "email")}>Email</button><button type="button" role="tab" aria-selected={method === "phone"} onClick={() => { setMethod("phone"); setError(""); setMessage(""); }} className={tabClass(method === "phone")}>Phone</button></div>
            <a href="/api/account/oauth" className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold hover:bg-[var(--workspace-bg)]" style={{ borderColor: "var(--workspace-border)" }}><span aria-hidden="true" className="text-base font-bold">G</span> Continue with Google</a>
            {method === "email" ? <form onSubmit={(event) => void submit(event)} className="mt-4 space-y-3">
              <label className="grid gap-1.5 text-sm font-medium">Email<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className={fieldClass} style={{ borderColor: "var(--workspace-border)" }} /></label>
              <label className="grid gap-1.5 text-sm font-medium">Password<input type="password" autoComplete={mode === "sign-up" ? "new-password" : "current-password"} minLength={mode === "sign-up" ? 8 : undefined} required value={password} onChange={(event) => setPassword(event.target.value)} className={fieldClass} style={{ borderColor: "var(--workspace-border)" }} /></label>
              <div className="flex flex-wrap items-center gap-3 pt-1"><button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-4 py-2.5 text-sm font-semibold text-stone-900 hover:bg-amber-300 disabled:cursor-wait disabled:opacity-60">{busy ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}{mode === "sign-up" ? "Create account" : "Sign in"}</button><button type="button" disabled={busy} onClick={() => { setMode(mode === "sign-in" ? "sign-up" : "sign-in"); setError(""); setMessage(""); }} className="rounded-lg px-2 py-2 text-sm font-medium text-[var(--workspace-accent)] hover:underline disabled:opacity-60">{mode === "sign-in" ? "Create an account" : "Already have an account? Sign in"}</button></div>
              {mode === "sign-in" ? <button type="button" disabled={busy || !email.trim()} onClick={() => void resendConfirmation()} className="text-left text-xs font-medium text-[var(--workspace-accent)] hover:underline disabled:opacity-50">Resend confirmation email</button> : <p className="text-xs leading-5 text-[var(--workspace-muted)]">We’ll email you a confirmation link. If it expires, switch back to sign in and request another.</p>}
            </form> : <form onSubmit={(event) => void submit(event)} className="mt-4 space-y-3">
              <label className="grid gap-1.5 text-sm font-medium">Phone number with country code<input type="tel" autoComplete="tel" inputMode="tel" placeholder="+919876543210" required value={phone} onChange={(event) => setPhone(event.target.value)} className={fieldClass} style={{ borderColor: "var(--workspace-border)" }} /></label>
              {otpSent && <label className="grid gap-1.5 text-sm font-medium">Text message code<input type="text" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{4,8}" required value={otp} onChange={(event) => setOtp(event.target.value)} className={`${fieldClass} tracking-widest`} style={{ borderColor: "var(--workspace-border)" }} /></label>}
              <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-4 py-2.5 text-sm font-semibold text-stone-900 hover:bg-amber-300 disabled:cursor-wait disabled:opacity-60">{busy ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}{otpSent ? "Verify code" : "Send code"}</button>{otpSent && <button type="button" disabled={busy} onClick={() => { setOtpSent(false); setOtp(""); setMessage(""); }} className="ml-2 rounded-lg px-2 py-2 text-sm font-medium text-[var(--workspace-accent)] hover:underline">Change number</button>}
              <p className="text-xs leading-5 text-[var(--workspace-muted)]">Phone sign-in needs SMS enabled for this project. Your mobile provider may charge standard messaging rates.</p>
            </form>}
          </>}
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-900/10 p-3 text-sm text-red-700">{error}</p>}{message && <p role="status" className="mt-4 rounded-xl bg-emerald-900/10 p-3 text-sm text-emerald-800">{message}</p>}
        <p className="mt-5 border-t pt-4 text-xs text-[var(--workspace-muted)]" style={{ borderColor: "var(--workspace-border)" }}>You can sign out any time. Cloud sync runs only when you press its button.</p>
      </div>
    </section>
  );
}
