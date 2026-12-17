import Link from "next/link";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div>
          <strong style={{ color: "var(--ink)" }}>HostelMarket</strong> — Student-to-student
          buying, renting, and giving away inside your campus hostels.
        </div>
        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
          <Link href="/" style={{ color: "inherit" }}>
            Browse
          </Link>
          <Link href="/sell" style={{ color: "inherit" }}>
            Post Listing
          </Link>
          <Link href="/dashboard" style={{ color: "inherit" }}>
            My Hub
          </Link>
        </div>
      </div>
    </footer>
  );
}
