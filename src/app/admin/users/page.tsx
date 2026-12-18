import type { Metadata } from "next";
import Link from "next/link";
import { Role } from "@prisma/client";
import { updateUserRole } from "@/app/actions/admin";
import { Notice } from "@/components/notice";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Manage users" };
type AdminUsersProps = { searchParams: Promise<{ error?: string; updated?: string }> };

export default async function AdminUsersPage({ searchParams }: AdminUsersProps) {
  const [query, currentUser, users] = await Promise.all([
    searchParams,
    getCurrentUser(),
    db.user.findMany({
      orderBy: [{ role: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        createdAt: true,
        trainerApplication: { select: { status: true } },
      },
    }),
  ]);
  const assignableRoles = Object.values(Role).filter(
    (role) => role !== Role.ADMIN && role !== Role.INSTRUCTOR,
  );
  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Access management</span><h1>Users & roles</h1><p>Assign platform access based on each person’s responsibilities.</p></div></div>
      {query.updated && <Notice>User role updated.</Notice>}
      {query.error === "self" && <Notice tone="error">You cannot change your own administrator role.</Notice>}
      {query.error === "pending-trainer" && <Notice tone="error">Review this person’s trainer application before changing their role.</Notice>}
      {query.error === "trainer-approval" && <Notice tone="error">Instructor access requires an approved trainer application.</Notice>}
      {query.error === "server-managed" && <Notice tone="error">Administrator accounts are provisioned from server-side environment settings and cannot be changed here.</Notice>}
      {query.error && !["self", "pending-trainer", "trainer-approval", "server-managed"].includes(query.error) && <Notice tone="error">The role change could not be completed.</Notice>}
      <div className="table-wrap panel">
        <table className="data-table"><thead><tr><th>Name</th><th>Email</th><th>Account status</th><th>Joined</th><th>Role</th></tr></thead><tbody>
          {users.map((user) => <tr key={user.id}>
            <td><strong>{user.name}</strong></td><td>{user.email}</td>
            <td><span className={`status-tag ${user.trainerApplication?.status === "PENDING" || !user.active ? "status-draft" : ""}`}>{user.trainerApplication?.status === "PENDING" ? "Trainer review" : user.active ? "Active" : "Suspended"}</span></td>
            <td>{user.createdAt.toLocaleDateString()}</td>
            <td>
              {user.role === Role.ADMIN ? (
                <span className="status-tag">Server-managed administrator</span>
              ) : user.trainerApplication?.status === "PENDING" ? (
                <Link className="text-link" href="/admin/trainers">Review application</Link>
              ) : (
              <form action={updateUserRole} className="role-form">
                <input type="hidden" name="userId" value={user.id} />
                <select className="input role-select" name="role" defaultValue={user.role} disabled={user.id === currentUser?.id} aria-label={`Role for ${user.name}`}>
                  {assignableRoles.map((role) => <option key={role} value={role}>{role}</option>)}
                  {user.role === Role.INSTRUCTOR && <option value={Role.INSTRUCTOR}>{Role.INSTRUCTOR}</option>}
                </select>
                {user.id !== currentUser?.id && <button className="button button-outline button-small" type="submit">Save</button>}
              </form>
              )}
            </td>
          </tr>)}
        </tbody></table>
      </div>
    </div>
  );
}
