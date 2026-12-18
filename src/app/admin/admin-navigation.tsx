"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const sections = [
  { heading: "Workspace", links: [{ label: "Overview", href: "/admin" }] },
  { heading: "Learning", links: [
    { label: "Courses & lessons", href: "/admin/courses" },
    { label: "Resource library", href: "/admin/resources" },
    { label: "Translations", href: "/admin/translations" },
    { label: "Certificates", href: "/admin/certificates" },
  ] },
  { heading: "Operations", links: [
    { label: "Training requests", href: "/admin/training" },
    { label: "Trainer applications", href: "/admin/trainers" },
    { label: "Payments", href: "/admin/payments" },
    { label: "Live classes", href: "/admin/live-classes" },
    { label: "Email outbox", href: "/admin/notifications" },
  ] },
  { heading: "Marketplace", links: [
    { label: "Shop products", href: "/admin/shop" },
    { label: "Shop orders", href: "/admin/shop/orders" },
  ] },
  { heading: "Administration", links: [
    { label: "Users & roles", href: "/admin/users" },
    { label: "Settings", href: "/admin/settings" },
  ] },
];

export function AdminNavigation() {
  const pathname = usePathname();

  return <nav aria-label="Administrator navigation">
    {sections.map((section) => <div className="admin-nav-section" key={section.heading}>
      <span className="admin-nav-heading">{section.heading}</span>
      {section.links.map(({ label, href }) => {
        const active = href === "/admin"
          ? pathname === href
          : href === "/admin/shop"
            ? pathname === href || (pathname.startsWith(`${href}/`) && pathname !== "/admin/shop/orders")
            : pathname === href || pathname.startsWith(`${href}/`);
        return <Link href={href} key={href} aria-current={active ? "page" : undefined} className={active ? "is-active" : undefined}>
          <span className="admin-nav-indicator" aria-hidden="true" />{label}<span className="admin-nav-arrow" aria-hidden="true">›</span>
        </Link>;
      })}
    </div>)}
  </nav>;
}
