import type { Metadata } from "next";
import { NotificationStatus } from "@prisma/client";
import { retryNotification } from "@/app/actions/admin";
import { Notice } from "@/components/notice";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Email outbox" };
type NotificationPageProps = { searchParams: Promise<{ error?: string; retried?: string }> };

export default async function AdminNotificationsPage({ searchParams }: NotificationPageProps) {
  const [query, notifications] = await Promise.all([
    searchParams,
    db.notification.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { user: { select: { name: true } } },
    }),
  ]);
  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Messaging operations</span><h1>Email outbox</h1><p>Review transactional email delivery. Configure Resend credentials to enable sending and retries.</p></div></div>
      {query.retried && <Notice>Retry processed. Check the updated delivery status below.</Notice>}
      {query.error === "not-configured" && <Notice tone="error">Set RESEND_API_KEY and EMAIL_FROM on the server before retrying delivery.</Notice>}
      {query.error && query.error !== "not-configured" && <Notice tone="error">The notification could not be retried.</Notice>}
      {notifications.length ? <div className="table-wrap panel"><table className="data-table"><thead><tr><th>Created</th><th>Recipient</th><th>Subject</th><th>Status</th><th>Attempts</th><th></th></tr></thead><tbody>
        {notifications.map((notification) => <tr key={notification.id}><td>{notification.createdAt.toLocaleString()}</td><td>{notification.user?.name ?? notification.recipient}<small className="table-subtitle">{notification.recipient}</small></td><td>{notification.subject}{notification.lastError && <small className="table-subtitle">{notification.lastError}</small>}</td><td><span className={`status-tag ${notification.status === NotificationStatus.FAILED ? "status-draft" : ""}`}>{notification.status}</span></td><td>{notification.attempts}</td><td>{notification.status !== NotificationStatus.SENT && <form action={retryNotification}><input type="hidden" name="notificationId" value={notification.id} /><button className="text-button" type="submit">Retry</button></form>}</td></tr>)}
      </tbody></table></div> : <div className="empty-panel">No email notifications have been queued.</div>}
    </div>
  );
}
