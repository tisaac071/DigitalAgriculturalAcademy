"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { label: "Dashboard", href: "/dashboard", icon: "⌂" },
  { label: "Availability", href: "/instructor/schedule", icon: "◷" },
  { label: "Shop listings", href: "/instructor/shop", icon: "◇" },
  { label: "Browse courses", href: "/courses", icon: "▤" },
];

export function InstructorSideMenu() {
  const pathname = usePathname();

  return <aside className="instructor-sidebar">
    <div className="instructor-sidebar-brand"><span className="instructor-sidebar-mark" aria-hidden="true">✳</span><span><strong>Instructor</strong><small>Teaching workspace</small></span></div>
    <span className="instructor-sidebar-label">Workspace</span>
    <nav aria-label="Instructor navigation">
      {links.map(({ label, href, icon }) => {
        const active = href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
        return <Link href={href} key={href} aria-current={active ? "page" : undefined} className={active ? "is-active" : undefined}>
          <span className="instructor-sidebar-icon" aria-hidden="true">{icon}</span><span>{label}</span><span className="instructor-sidebar-arrow" aria-hidden="true">›</span>
        </Link>;
      })}
    </nav>
    <div className="instructor-sidebar-help"><strong>Need a hand?</strong><span>Keep your availability current to receive suitable learner requests.</span><Link href="/instructor/schedule">Update availability →</Link></div>
  </aside>;
}
