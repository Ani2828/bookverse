"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

export default function AuthCallbackPage() {
  const [message, setMessage] = useState("Completing sign-in…");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function finish() {
      const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const query = new URLSearchParams(window.location.search);
      const providerError = params.get("error_description") || query.get("error_description") || query.get("error");
      if (providerError) throw new Error(providerError.replaceAll("+", " "));
      const code = query.get("code");
      if (code) {
        window.history.replaceState(null, "", window.location.pathname);
        const response = await fetch("/api/account/session", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }),
        });
        const data = await response.json() as { error?: string };
        if (!response.ok) throw new Error(data.error || "Could not finish signing in.");
        if (active) window.location.replace("/dashboard?account=connected");
        return;
      }
      const access_token = params.get("access_token");
      const refresh_token = params.get("refresh_token");
      if (!access_token || !refresh_token) {
        throw new Error("The sign-in link is incomplete or expired. Request a fresh link and try again.");
      }
      const response = await fetch("/api/account/session", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access_token, refresh_token, expires_in: Number(params.get("expires_in")) || 3600 }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not finish signing in.");
      if (active) {
        window.history.replaceState(null, "", window.location.pathname);
        window.location.replace("/dashboard?account=connected");
      }
    }
    void finish().catch((cause: unknown) => {
      if (!active) return;
      setError(cause instanceof Error ? cause.message : "Could not finish signing in.");
      setMessage("");
    });
    return () => { active = false; };
  }, []);

  return <main className="grid min-h-screen place-items-center bg-stone-950 px-5 text-stone-100"><div className="max-w-md rounded-2xl border border-white/10 bg-white/5 p-8 text-center shadow-xl">{error ? <><h1 className="font-serif text-2xl font-bold">Sign-in link issue</h1><p className="mt-3 text-sm text-stone-300">{error}</p><a className="mt-6 inline-flex rounded-full bg-amber-400 px-5 py-2.5 font-semibold text-stone-950" href="/dashboard">Return to BOOKVERSE</a></> : <p className="flex items-center justify-center gap-2 text-sm text-stone-300"><Loader2 size={17} className="animate-spin" />{message}</p>}</div></main>;
}
