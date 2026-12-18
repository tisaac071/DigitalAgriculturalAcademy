import Link from "next/link";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireRole(Role.ADMIN);
  return (
    <div className="page-content admin-shell">
      <aside className="admin-sidebar">
        <span className="eyebrow eyebrow-green">Platform operations</span>
        <h2>Academy CMS</h2>
        <nav aria-label="Administrator navigation">
          <Link href="/admin">Overview</Link>
          <Link href="/admin/courses">Courses & lessons</Link>
          <Link href="/admin/resources">Resource library</Link>
          <Link href="/admin/translations">Translations</Link>
          <Link href="/admin/certificates">Certificates</Link>
          <Link href="/admin/payments">Payments</Link>
          <Link href="/admin/shop">Shop products</Link>
          <Link href="/admin/shop/orders">Shop orders</Link>
          <Link href="/admin/notifications">Email outbox</Link>
          <Link href="/admin/settings">Settings</Link>
          <Link href="/admin/live-classes">Live classes</Link>
          <Link href="/admin/trainers">Trainer applications</Link>
          <Link href="/admin/users">Users & roles</Link>
          <Link href="/admin/training">Training requests</Link>
        </nav>
      </aside>
      <div className="admin-content">{children}</div>
    </div>
  );
}
