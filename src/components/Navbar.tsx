"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef } from "react";
import {
  Heart,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  PlusCircle,
  Shield,
  Store,
  UserPlus,
  X,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import { ThemeModalButton } from "./ThemeModalButton";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const mobileDialogRef = useRef<HTMLDialogElement>(null);

  async function handleLogout() {
    await logout();
    mobileDialogRef.current?.close();
    router.push("/");
    router.refresh();
  }

  function closeMobileMenu() {
    mobileDialogRef.current?.close();
  }

  return (
    <header className="site-header">
      <div className="container nav-inner">
        <Link href="/" className="brand-link">
          <span className="brand-badge" aria-hidden="true">
            HM
          </span>
          <span>HostelMarket</span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          <Link
            href="/"
            className="nav-link"
            aria-current={pathname === "/" ? "page" : undefined}
          >
            <Store size={17} aria-hidden="true" />
            Browse
          </Link>
          <Link
            href="/sell"
            className="nav-link"
            aria-current={pathname === "/sell" ? "page" : undefined}
          >
            <PlusCircle size={17} aria-hidden="true" />
            Post Item
          </Link>
          <ThemeModalButton />
          {user ? (
            <>
              <Link
                href="/dashboard?tab=favorites"
                className="nav-link"
                aria-current={pathname === "/dashboard" ? "page" : undefined}
              >
                <Heart size={17} aria-hidden="true" />
                Saved
              </Link>
              {user.role === "admin" ? (
                <Link
                  href="/admin"
                  className="nav-link"
                  aria-current={pathname === "/admin" ? "page" : undefined}
                >
                  <Shield size={17} aria-hidden="true" />
                  Admin
                </Link>
              ) : null}
              <Link
                href="/dashboard"
                className="btn btn-secondary btn-sm"
                aria-current={pathname === "/dashboard" ? "page" : undefined}
              >
                <LayoutDashboard size={16} aria-hidden="true" />
                {user.name.split(" ")[0]}
              </Link>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleLogout}
              >
                <LogOut size={16} aria-hidden="true" />
                Sign out
              </button>
            </>
          ) : !loading ? (
            <>
              <Link href="/auth/login" className="btn btn-secondary btn-sm">
                <LogIn size={16} aria-hidden="true" />
                Sign in
              </Link>
              <Link href="/auth/register" className="btn btn-primary btn-sm">
                <UserPlus size={16} aria-hidden="true" />
                Join Campus
              </Link>
            </>
          ) : null}
        </nav>

        <button
          type="button"
          className="btn btn-secondary btn-sm mobile-menu-btn"
          aria-label="Open navigation menu"
          onClick={() => mobileDialogRef.current?.showModal()}
        >
          <Menu size={20} aria-hidden="true" />
          Menu
        </button>
      </div>

      <dialog
        ref={mobileDialogRef}
        aria-labelledby="mobile-menu-title"
        onClick={(e) => {
          if (e.target === mobileDialogRef.current) closeMobileMenu();
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBlockEnd: "1rem",
          }}
        >
          <h1 id="mobile-menu-title" style={{ fontSize: "1.25rem", margin: 0 }}>
            HostelMarket Menu
          </h1>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label="Close navigation menu"
            onClick={closeMobileMenu}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
          <Link href="/" className="btn btn-secondary" onClick={closeMobileMenu}>
            <Store size={18} aria-hidden="true" />
            Browse Campus Listings
          </Link>
          <Link href="/sell" className="btn btn-primary" onClick={closeMobileMenu}>
            <PlusCircle size={18} aria-hidden="true" />
            Post an Item
          </Link>
          <ThemeModalButton compact />
          {user ? (
            <>
              <Link
                href="/dashboard"
                className="btn btn-secondary"
                onClick={closeMobileMenu}
              >
                <LayoutDashboard size={18} aria-hidden="true" />
                My Hub ({user.name})
              </Link>
              <Link
                href="/dashboard?tab=favorites"
                className="btn btn-secondary"
                onClick={closeMobileMenu}
              >
                <Heart size={18} aria-hidden="true" />
                Saved Favorites
              </Link>
              {user.role === "admin" ? (
                <Link
                  href="/admin"
                  className="btn btn-teal"
                  onClick={closeMobileMenu}
                >
                  <Shield size={18} aria-hidden="true" />
                  Admin Console
                </Link>
              ) : null}
              <button
                type="button"
                className="btn btn-ghost"
                onClick={handleLogout}
              >
                <LogOut size={18} aria-hidden="true" />
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/auth/login"
                className="btn btn-secondary"
                onClick={closeMobileMenu}
              >
                <LogIn size={18} aria-hidden="true" />
                Sign in
              </Link>
              <Link
                href="/auth/register"
                className="btn btn-teal"
                onClick={closeMobileMenu}
              >
                <UserPlus size={18} aria-hidden="true" />
                Create Student Account
              </Link>
            </>
          )}
        </div>
      </dialog>
    </header>
  );
}
