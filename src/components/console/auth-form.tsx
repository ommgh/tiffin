"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { Logo } from "@/components/logo";
import { authClient } from "@/lib/auth-client";
import { serverMode } from "@/lib/backend";

/** Cafe staff sign in or sign up with email and password. */
export function ConsoleAuth({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const dest = next && next.startsWith("/console") && !next.startsWith("//") ? next : "/console";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!serverMode)
    return (
      <Frame title="Console sign-in is coming">
        <p className="text-sm text-muted-foreground">This preview runs the console on your device, no account needed.</p>
        <Link href="/console" className="tf-btn self-start">
          Open the demo console
        </Link>
      </Frame>
    );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res =
      mode === "signup"
        ? await authClient.signUp.email({ name: name.trim() || email.split("@")[0], email: email.trim(), password })
        : await authClient.signIn.email({ email: email.trim(), password });
    if (res.error) {
      setError(
        res.error.code === "INVALID_EMAIL_OR_PASSWORD"
          ? "That email and password don't match."
          : res.error.code === "USER_ALREADY_EXISTS" || res.error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
            ? "There's already an account with that email. Sign in instead."
            : (res.error.message ?? "Couldn't sign in. Try again."),
      );
      setBusy(false);
      return;
    }
    router.replace(dest);
  };

  return (
    <Frame title={mode === "signup" ? "Bring Tiffin to your cafe" : "Sign in to your console"}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        {mode === "signup" && (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Your name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={48} className="tf-field" />
          </label>
        )}
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Email</span>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="tf-field" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Password</span>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            className="tf-field"
          />
          {mode === "signup" && <span className="text-xs text-muted-foreground">At least 8 characters.</span>}
        </label>
        {error && <p className="rounded-[6px] bg-tint-coral p-3 text-sm">{error}</p>}
        <button type="submit" className="tf-btn" disabled={busy}>
          {busy ? "One moment…" : mode === "signup" ? "Create account" : "Sign in"}
        </button>
      </form>
      <p className="text-sm text-muted-foreground">
        {mode === "signup" ? (
          <>
            Already on Tiffin?{" "}
            <Link href={`/console/login${next ? `?next=${encodeURIComponent(dest)}` : ""}`} className="font-semibold text-action">
              Sign in
            </Link>
          </>
        ) : (
          <>
            New cafe?{" "}
            <Link href="/console/signup" className="font-semibold text-action">
              Create an account
            </Link>
          </>
        )}
      </p>
    </Frame>
  );
}

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-ground px-5 py-10">
      <div className="tf-card flex w-full max-w-sm flex-col gap-5 p-6">
        <Link href="/" className="text-[22px]" aria-label="Tiffin home">
          <Logo />
        </Link>
        <h1 className="text-[24px] leading-tight">{title}</h1>
        {children}
      </div>
    </main>
  );
}
