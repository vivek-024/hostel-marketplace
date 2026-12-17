"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useState } from "react";
import { Eye, EyeOff, UserPlus } from "lucide-react";
import { CAMPUSES, HOSTEL_BLOCKS } from "@/lib/constants";
import { useAuth, type ClientUser } from "@/components/AuthContext";

function RegisterFormContent() {
  const { setUser } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/dashboard";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [campus, setCampus] = useState<string>(CAMPUSES[0]);
  const [hostelBlock, setHostelBlock] = useState<string>(HOSTEL_BLOCKS[0]);
  const [roomLabel, setRoomLabel] = useState("");
  const [contactHandle, setContactHandle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          campus,
          hostelBlock,
          roomLabel,
          contactHandle,
        }),
      });
      const data = (await res.json()) as { user?: ClientUser; error?: string };
      if (!res.ok || !data.user) {
        throw new Error(data.error || "Registration failed.");
      }
      setUser(data.user);
      router.push(nextUrl.startsWith("/") ? nextUrl : "/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create account."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container" style={{ paddingBlock: "2.5rem 3rem", maxWidth: "540px" }}>
      <form className="panel" onSubmit={handleSubmit} aria-labelledby="register-heading">
        <h1 id="register-heading" style={{ fontSize: "1.8rem", marginBlockEnd: "0.35rem" }}>
          Create your student account
        </h1>
        <p style={{ color: "var(--ink-muted)", marginBlockEnd: "1.25rem" }}>
          Your email and room details stay private until you accept a request.
        </p>

        {error ? (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="reg-name">
            Full name <span aria-hidden="true">*</span>
          </label>
          <input
            id="reg-name"
            name="name"
            type="text"
            autoComplete="name"
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Aarav Sharma"
          />
        </div>

        <div className="field">
          <label htmlFor="reg-email">
            Email <span aria-hidden="true">*</span>
          </label>
          <input
            id="reg-email"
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
            <label htmlFor="reg-password">
              Password <span aria-hidden="true">*</span>
            </label>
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
            id="reg-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            minLength={8}
            required
            aria-describedby="reg-pass-hint"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <span id="reg-pass-hint" className="hint">
            At least 8 characters.
          </span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: "0.9rem",
          }}
        >
          <div className="field">
            <label htmlFor="reg-campus">Campus</label>
            <select
              id="reg-campus"
              value={campus}
              onChange={(e) => setCampus(e.target.value)}
            >
              {CAMPUSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="reg-hostel">Hostel block</label>
            <select
              id="reg-hostel"
              value={hostelBlock}
              onChange={(e) => setHostelBlock(e.target.value)}
            >
              {HOSTEL_BLOCKS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: "0.9rem",
          }}
        >
          <div className="field">
            <label htmlFor="reg-room">Room label (optional, private)</label>
            <input
              id="reg-room"
              type="text"
              maxLength={40}
              value={roomLabel}
              onChange={(e) => setRoomLabel(e.target.value)}
              placeholder="e.g. B-214"
            />
          </div>

          <div className="field">
            <label htmlFor="reg-handle">Contact handle (optional, private)</label>
            <input
              id="reg-handle"
              type="text"
              maxLength={80}
              value={contactHandle}
              onChange={(e) => setContactHandle(e.target.value)}
              placeholder="e.g. @handle"
            />
          </div>
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          style={{ width: "100%" }}
          disabled={submitting}
        >
          <UserPlus size={17} aria-hidden="true" />
          {submitting ? "Creating account..." : "Create Account"}
        </button>

        <p style={{ marginBlock: "1.1rem 0", fontSize: "0.9rem", color: "var(--ink-muted)" }}>
          Already registered?{" "}
          <Link href={`/auth/login?next=${encodeURIComponent(nextUrl)}`}>
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="container" style={{ paddingBlock: "3rem", maxWidth: "540px" }}>
          <div className="skeleton" style={{ height: "380px" }} />
        </div>
      }
    >
      <RegisterFormContent />
    </Suspense>
  );
}
