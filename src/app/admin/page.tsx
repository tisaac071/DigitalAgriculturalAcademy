import Link from "next/link";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [userCount, publishedCount, draftCount, requestCount, trainerCount, pendingPaymentCount, failedEmailCount, upcomingClassCount, pendingShopListingCount, shopOrderCount, recentAudit] = await Promise.all([
    db.user.count(),
    db.course.count({ where: { published: true } }),
    db.course.count({ where: { published: false } }),
    db.trainingRequest.count({ where: { status: "REQUESTED" } }),
    db.trainerApplication.count({ where: { status: "PENDING" } }),
    db.payment.count({ where: { status: "PENDING" } }),
    db.notification.count({ where: { status: "FAILED" } }),
    db.liveClass.count({ where: { status: "SCHEDULED", startsAt: { gte: new Date() } } }),
    db.shopProduct.count({ where: { status: "PENDING" } }),
    db.shopOrder.count({ where: { status: "REQUESTED" } }),
    db.auditLog.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: { actor: { select: { name: true } } },
    }),
  ]);
  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Administrator workspace</span><h1>Academy overview</h1><p>Manage content, access, training operations, payments and platform activity.</p></div></div>
      <div className="stats-grid">
        <div className="stat-card"><strong>{userCount}</strong><span>Users</span></div>
        <div className="stat-card"><strong>{publishedCount}</strong><span>Published courses</span></div>
        <div className="stat-card"><strong>{draftCount}</strong><span>Draft courses</span></div>
        <div className="stat-card"><strong>{requestCount}</strong><span>New training requests</span></div>
        <div className="stat-card"><strong>{trainerCount}</strong><span>Trainer applications</span></div>
        <div className="stat-card"><strong>{pendingPaymentCount}</strong><span>Pending payments</span></div>
        <div className="stat-card"><strong>{failedEmailCount}</strong><span>Failed emails</span></div>
        <div className="stat-card"><strong>{upcomingClassCount}</strong><span>Upcoming live classes</span></div>
        <div className="stat-card"><strong>{pendingShopListingCount}</strong><span>Shop listings to review</span></div>
        <div className="stat-card"><strong>{shopOrderCount}</strong><span>New shop orders</span></div>
      </div>
      <div className="admin-shortcuts">
        <Link className="feature-card" href="/admin/courses/new"><span className="feature-icon">＋</span><h2>Create a course</h2><p>Add course details, lessons and publication status.</p></Link>
        <Link className="feature-card" href="/admin/users"><span className="feature-icon">👥</span><h2>Manage user roles</h2><p>Assign learner, instructor, organisation or admin access.</p></Link>
        <Link className="feature-card" href="/admin/trainers"><span className="feature-icon">🧑🏽‍🌾</span><h2>Review trainer applications</h2><p>Assess competence before enabling instructor access.</p></Link>
        <Link className="feature-card" href="/admin/training"><span className="feature-icon">🗓️</span><h2>Manage training</h2><p>Assign approved instructors and coordinate learner sessions.</p></Link>
        <Link className="feature-card" href="/admin/certificates"><span className="feature-icon">🎓</span><h2>Partner certificates</h2><p>Manage TCY certificate requests and partner-issued records.</p></Link>
        <Link className="feature-card" href="/admin/resources"><span className="feature-icon">📎</span><h2>Learning resources</h2><p>Publish resources for learners and course classrooms.</p></Link>
        <Link className="feature-card" href="/admin/translations"><span className="feature-icon">🌐</span><h2>Translations</h2><p>Maintain localized course and lesson content.</p></Link>
        <Link className="feature-card" href="/admin/settings"><span className="feature-icon">⚙️</span><h2>Platform settings</h2><p>Manage academy contact and payment instructions.</p></Link>
        <Link className="feature-card" href="/admin/payments"><span className="feature-icon">💳</span><h2>Payment review</h2><p>Review manual payment records and grant course access.</p></Link>
        <Link className="feature-card" href="/admin/shop"><span className="feature-icon">🛍️</span><h2>Manage farm shop</h2><p>Publish academy products and review instructor listings.</p></Link>
        <Link className="feature-card" href="/admin/shop/orders"><span className="feature-icon">📦</span><h2>Shop order requests</h2><p>Review orders and coordinate delivery with customers.</p></Link>
        <Link className="feature-card" href="/admin/notifications"><span className="feature-icon">✉️</span><h2>Email outbox</h2><p>Review delivery status and retry pending notifications.</p></Link>
        <Link className="feature-card" href="/admin/live-classes"><span className="feature-icon">🎥</span><h2>Live classes</h2><p>Schedule Zoom sessions using meeting links.</p></Link>
        <p className="muted admin-managed-note">Administrator accounts use the standard sign-in page and are provisioned through server-side ADMIN_EMAIL and ADMIN_PASSWORD settings.</p>
      </div>
      <section className="section">
        <div className="section-heading"><div><h2>Recent administrator activity</h2><p>Key content and account changes.</p></div></div>
        {recentAudit.length ? (
          <div className="table-wrap">
            <table className="data-table"><thead><tr><th>Activity</th><th>Administrator</th><th>Date</th></tr></thead>
              <tbody>{recentAudit.map((entry) => <tr key={entry.id}><td>{entry.action.replaceAll("_", " ").toLowerCase()}</td><td>{entry.actor?.name ?? "Former user"}</td><td>{entry.createdAt.toLocaleString()}</td></tr>)}</tbody>
            </table>
          </div>
        ) : <div className="empty-panel">Administrator changes will be recorded here.</div>}
      </section>
    </div>
  );
}
