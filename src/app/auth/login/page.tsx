"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useState } from "react";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { useAuth, type ClientUser } from "@/components/AuthContext";

function LoginFormContent() {
  const { setUser } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { user?: ClientUser; error?: string };
      if (!res.ok || !data.user) {
        throw new Error(data.error || "Sign in failed.");
      }
      setUser(data.user);
      router.push(nextUrl.startsWith("/") ? nextUrl : "/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container" style={{ paddingBlock: "3rem", maxWidth: "460px" }}>
      <form className="panel" onSubmit={handleSubmit} aria-labelledby="login-heading">
        <h1 id="login-heading" style={{ fontSize: "1.8rem", marginBlockEnd: "0.35rem" }}>
          Sign in to HostelMarket
        </h1>
        <p style={{ color: "var(--ink-muted)", marginBlockEnd: "1.25rem" }}>
          Post items, save favorites, and manage buyer requests securely.
        </p>

        {error ? (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@campus.edu"
          />
        </div>

        <div className="field">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <label htmlFor="login-password">Password</label>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-pressed={showPassword}
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((prev) => !prev)}
              style={{ minBlockSize: "32px", padding: "0.2rem 0.5rem" }}
            >
              {showPassword ? (
                <EyeOff size={15} aria-hidden="true" />
              ) : (
                <Eye size={15} aria-hidden="true" />
              )}
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          style={{ width: "100%" }}
          disabled={submitting}
        >
          <LogIn size={17} aria-hidden="true" />
          {submitting ? "Signing in..." : "Sign in"}
        </button>

        <p style={{ marginBlock: "1.1rem 0", fontSize: "0.9rem", color: "var(--ink-muted)" }}>
          New to campus?{" "}
          <Link href={`/auth/register?next=${encodeURIComponent(nextUrl)}`}>
            Create a student account
          </Link>
        </p>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="container" style={{ paddingBlock: "3rem", maxWidth: "460px" }}>
          <div className="skeleton" style={{ height: "320px" }} />
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
