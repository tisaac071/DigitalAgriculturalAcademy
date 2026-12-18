import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { AdminNavigation } from "./admin-navigation";

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireRole(Role.ADMIN);
  return (
    <div className="page-content admin-shell">
      <aside className="admin-sidebar">
        <span className="eyebrow eyebrow-green">Platform operations</span>
        <h2>Academy CMS</h2>
        <AdminNavigation />
      </aside>
      <div className="admin-content">{children}</div>
    </div>
  );
}
