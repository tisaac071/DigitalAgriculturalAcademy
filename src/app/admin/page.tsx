import Link from "next/link";
import { Role } from "@prisma/client";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const roleSeries = [
  { role: Role.LEARNER, label: "Learners", color: "#2b8456" },
  { role: Role.INSTRUCTOR, label: "Instructors", color: "#d7a83e" },
  { role: Role.ORGANIZATION, label: "Organisations", color: "#639ac1" },
  { role: Role.ADMIN, label: "Administrators", color: "#a383bf" },
];

function SummaryIcon({ kind }: { kind: "people" | "course" | "inbox" | "calendar" }) {
  const paths = {
    people: <><circle cx="9" cy="8" r="3" /><path d="M3.5 19v-1.2a5.5 5.5 0 0 1 11 0V19zM16 5.4a3 3 0 0 1 0 5.8M17 14a4.7 4.7 0 0 1 3.5 4.5V19h-4" /></>,
    course: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 1 4 16.5z" /><path d="M4 16.5A2.5 2.5 0 0 1 6.5 14H20M8 7h8M8 10h6" /></>,
    inbox: <><path d="M4 4h16v16H4z" /><path d="M4 13h4l2 3h4l2-3h4" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18M7 14h3M7 17h6" /></>,
  };

  return <svg className="admin-stat-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[kind]}</svg>;
}

export default async function AdminOverviewPage() {
  const [userCount, roleCounts, publishedCount, draftCount, requestCount, trainerCount, pendingPaymentCount, failedEmailCount, upcomingClassCount, pendingShopListingCount, shopOrderCount, recentAudit] = await Promise.all([
    db.user.count(),
    db.user.groupBy({ by: ["role"], _count: { _all: true } }),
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

  const roleData = roleSeries.map((series) => ({
    ...series,
    count: roleCounts.find((entry) => entry.role === series.role)?._count._all ?? 0,
  }));
  const roleTotal = roleData.reduce((total, item) => total + item.count, 0);
  const rolePercentages = roleData.map((item) => roleTotal ? (item.count / roleTotal) * 100 : 0);
  const roleOffsets = rolePercentages.map((_, index) => rolePercentages.slice(0, index).reduce((sum, percentage) => sum + percentage, 0));
  const courseTotal = publishedCount + draftCount;
  const queueItems = [
    { label: "Training requests", count: requestCount, href: "/admin/training", detail: "Assign an instructor" },
    { label: "Trainer applications", count: trainerCount, href: "/admin/trainers", detail: "Review applicants" },
    { label: "Pending payments", count: pendingPaymentCount, href: "/admin/payments", detail: "Verify records" },
    { label: "Failed emails", count: failedEmailCount, href: "/admin/notifications", detail: "Check delivery" },
    { label: "Shop listings", count: pendingShopListingCount, href: "/admin/shop", detail: "Approve products" },
    { label: "Shop orders", count: shopOrderCount, href: "/admin/shop/orders", detail: "Coordinate orders" },
  ];
  const openItems = queueItems.reduce((total, item) => total + item.count, 0);

  return (
    <div className="admin-overview">
      <section className="admin-welcome">
        <div className="admin-welcome-copy">
          <span className="admin-welcome-kicker">Digital Agricultural Academy</span>
          <h1>Academy operations</h1>
          <p>A clear view of learning, people and the work waiting for your team.</p>
          <div className="admin-welcome-actions">
            <Link className="button button-light" href="/admin/courses/new">Create a course <span aria-hidden="true">↗</span></Link>
            <Link className="admin-welcome-link" href="/admin/training">Review training requests <span aria-hidden="true">→</span></Link>
          </div>
        </div>
        <div className="admin-field-art" aria-hidden="true">
          <svg viewBox="0 0 420 250" role="presentation" fill="none">
            <circle cx="315" cy="83" r="37" fill="#E9BF61" fillOpacity=".92" />
            <path d="M420 135c-70-7-135-8-202 12-74 22-143 64-218 103h420z" fill="#68A875" fillOpacity=".44" />
            <path d="M420 169c-91-15-174-2-250 29-55 22-112 43-170 52h420z" fill="#C4D98D" fillOpacity=".55" />
            <path d="M420 199c-108-18-198 4-280 27-50 14-98 22-140 24h420z" fill="#E7D89B" fillOpacity=".7" />
            <path d="M271 247c21-45 45-72 75-93M306 247c15-37 32-59 56-77M343 247c10-27 19-41 35-54M242 247c24-35 51-55 77-69" stroke="#F8F5E9" strokeOpacity=".88" strokeWidth="2" />
            <path d="M48 190c1-36 4-68 14-99m0 99c-19-19-28-37-32-59 20 6 32 18 37 39m-34-4c15-17 31-25 48-27-6 19-19 32-42 38m32-66c-16-17-23-34-25-52 19 8 31 22 35 46m-29 13c15-12 30-17 46-16-8 16-20 26-41 30" stroke="#DDEBC9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M48 190h32" stroke="#DDEBC9" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </div>
        <div className="admin-welcome-count"><span>Items needing attention</span><strong>{openItems}</strong></div>
      </section>

      <section className="admin-summary-grid" aria-label="Academy summary">
        <article className="admin-summary-card"><div className="admin-summary-top"><span>Community</span><SummaryIcon kind="people" /></div><strong>{userCount.toLocaleString()}</strong><small>registered accounts</small></article>
        <article className="admin-summary-card"><div className="admin-summary-top"><span>Learning</span><SummaryIcon kind="course" /></div><strong>{publishedCount.toLocaleString()}</strong><small>published courses <span className="admin-summary-detail">· {draftCount} drafts</span></small></article>
        <article className="admin-summary-card admin-summary-highlight"><div className="admin-summary-top"><span>Action queue</span><SummaryIcon kind="inbox" /></div><strong>{openItems.toLocaleString()}</strong><small>requests and reviews to process</small></article>
        <article className="admin-summary-card"><div className="admin-summary-top"><span>Live learning</span><SummaryIcon kind="calendar" /></div><strong>{upcomingClassCount.toLocaleString()}</strong><small>upcoming live classes</small></article>
      </section>

      <section className="admin-analytics-grid" aria-label="Academy analytics">
        <article className="admin-insight-panel">
          <div className="admin-panel-heading"><div><span className="admin-section-kicker">Learning catalogue</span><h2>Course status</h2></div><Link href="/admin/courses">Manage courses <span aria-hidden="true">→</span></Link></div>
          <div className="admin-course-chart" role="img" aria-label={`${publishedCount} published courses and ${draftCount} draft courses`}>
            <div className="admin-course-chart-numbers"><strong>{courseTotal}</strong><span>total courses</span></div>
            <div className="admin-course-stacked-bar"><span className="admin-course-published" style={{ width: `${courseTotal ? (publishedCount / courseTotal) * 100 : 0}%` }} /><span className="admin-course-draft" style={{ width: `${courseTotal ? (draftCount / courseTotal) * 100 : 0}%` }} /></div>
            <div className="admin-course-legend"><span><i className="admin-legend-published" />Published <strong>{publishedCount}</strong></span><span><i className="admin-legend-draft" />Draft <strong>{draftCount}</strong></span></div>
          </div>
          <Link className="admin-panel-foot-link" href="/admin/courses/new">Add a new course <span aria-hidden="true">↗</span></Link>
        </article>

        <article className="admin-insight-panel">
          <div className="admin-panel-heading"><div><span className="admin-section-kicker">Academy community</span><h2>Account roles</h2></div><Link href="/admin/users">Manage users <span aria-hidden="true">→</span></Link></div>
          <div className="admin-role-chart">
            <div className="admin-role-donut" role="img" aria-label={roleData.map((role) => `${role.count} ${role.label.toLowerCase()}`).join(", ")}>
              <svg viewBox="0 0 160 160" aria-hidden="true">
                <circle cx="80" cy="80" r="56" className="admin-donut-track" />
                {roleData.map((role, index) => roleTotal > 0 && <circle key={role.role} cx="80" cy="80" r="56" fill="none" stroke={role.color} strokeWidth="20" pathLength="100" strokeDasharray={`${rolePercentages[index]} ${100 - rolePercentages[index]}`} strokeDashoffset={-roleOffsets[index]} transform="rotate(-90 80 80)" />)}
              </svg>
              <div><strong>{roleTotal.toLocaleString()}</strong><span>people</span></div>
            </div>
            <ul className="admin-role-legend">
              {roleData.map((role) => <li key={role.role}><i style={{ backgroundColor: role.color }} /><span>{role.label}</span><strong>{role.count.toLocaleString()}</strong></li>)}
            </ul>
          </div>
        </article>
      </section>

      <section className="admin-operations-panel">
        <div className="admin-panel-heading"><div><span className="admin-section-kicker">Work queue</span><h2>Needs attention</h2><p>Open each area to review and resolve pending work.</p></div><span className="admin-queue-total">{openItems} open</span></div>
        <div className="admin-queue-grid">
          {queueItems.map((item) => <Link className="admin-queue-item" href={item.href} key={item.label}>
            <span className="admin-queue-number">{item.count}</span><span className="admin-queue-copy"><strong>{item.label}</strong><small>{item.count ? item.detail : "All clear"}</small></span><span className="admin-queue-arrow" aria-hidden="true">↗</span>
          </Link>)}
        </div>
      </section>

      <section className="admin-tools-section">
        <div className="admin-panel-heading"><div><span className="admin-section-kicker">Quick access</span><h2>Frequently used tools</h2></div></div>
        <div className="admin-tools-grid">
          <Link href="/admin/courses/new"><span className="admin-tool-icon">＋</span><span><strong>Create a course</strong><small>Build a new learning path</small></span><span className="admin-tool-arrow" aria-hidden="true">↗</span></Link>
          <Link href="/admin/trainers"><span className="admin-tool-icon">✳</span><span><strong>Trainer applications</strong><small>Review instructor applicants</small></span><span className="admin-tool-arrow" aria-hidden="true">↗</span></Link>
          <Link href="/admin/training"><span className="admin-tool-icon">⌁</span><span><strong>Training requests</strong><small>Coordinate learner sessions</small></span><span className="admin-tool-arrow" aria-hidden="true">↗</span></Link>
          <Link href="/admin/payments"><span className="admin-tool-icon">↗</span><span><strong>Payment review</strong><small>Verify manual payments</small></span><span className="admin-tool-arrow" aria-hidden="true">↗</span></Link>
          <Link href="/admin/shop"><span className="admin-tool-icon">◇</span><span><strong>Farm shop</strong><small>Products and order requests</small></span><span className="admin-tool-arrow" aria-hidden="true">↗</span></Link>
          <Link href="/admin/live-classes"><span className="admin-tool-icon">◷</span><span><strong>Live classes</strong><small>Schedule academy sessions</small></span><span className="admin-tool-arrow" aria-hidden="true">↗</span></Link>
        </div>
      </section>

      <section className="admin-activity-section">
        <div className="admin-panel-heading"><div><span className="admin-section-kicker">Audit trail</span><h2>Recent administrator activity</h2><p>Latest recorded content and account changes.</p></div></div>
        {recentAudit.length ? <div className="admin-activity-list">
          {recentAudit.map((entry) => <article className="admin-activity-item" key={entry.id}>
            <span className="admin-activity-mark" aria-hidden="true">✓</span><div className="admin-activity-copy"><strong>{entry.action.replaceAll("_", " ").toLowerCase()}</strong><span>by {entry.actor?.name ?? "Former user"}</span></div><time dateTime={entry.createdAt.toISOString()}>{entry.createdAt.toLocaleString()}</time>
          </article>)}
        </div> : <div className="empty-panel">Administrator changes will be recorded here.</div>}
        <p className="muted admin-managed-note">Administrator accounts are provisioned through the server-side seed process.</p>
      </section>
    </div>
  );
}
