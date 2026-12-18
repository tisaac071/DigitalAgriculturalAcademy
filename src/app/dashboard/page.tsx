import type { Metadata } from "next";
import Link from "next/link";
import { Role } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDuration } from "@/lib/format";
import { InstructorSideMenu } from "@/app/instructor/instructor-side-menu";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My dashboard" };

const roleTitles: Record<Role, string> = {
  LEARNER: "Learner",
  INSTRUCTOR: "Instructor",
  ORGANIZATION: "Organisation",
  ADMIN: "Administrator",
};

export default async function DashboardPage() {
  const user = await requireUser();
  const isLearner = user.role === Role.LEARNER;
  const isAdmin = user.role === Role.ADMIN;
  const [enrollments, requests, userCount, courseCount, requestCount, trainerApplication, pendingTrainerCount, certificateCount] = await Promise.all([
    isLearner
      ? db.enrollment.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: "desc" },
          include: {
            course: {
              include: {
                lessons: {
                  select: {
                    id: true,
                    learnerProgress: { where: { userId: user.id }, select: { id: true } },
                  },
                },
              },
            },
          },
        })
      : Promise.resolve([]),
    isLearner || user.role === Role.ORGANIZATION
      ? db.trainingRequest.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: "desc" },
          take: 5,
        })
      : Promise.resolve([]),
    isAdmin ? db.user.count() : Promise.resolve(0),
    isAdmin ? db.course.count() : Promise.resolve(0),
    isAdmin ? db.trainingRequest.count({ where: { status: "REQUESTED" } }) : Promise.resolve(0),
    isLearner
      ? db.trainerApplication.findUnique({ where: { userId: user.id } })
      : Promise.resolve(null),
    isAdmin
      ? db.trainerApplication.count({ where: { status: "PENDING" } })
      : Promise.resolve(0),
    isLearner
      ? db.certificate.count({ where: { userId: user.id, status: "ISSUED" } })
      : Promise.resolve(0),
  ]);
  const roleHeading = roleTitles[user.role];
  const instructorProfile = user.role === Role.INSTRUCTOR
    ? await db.trainerApplication.findUnique({ where: { userId: user.id } })
    : null;
  const [instructorRequests, assignedTrainingCount, availabilityCount, instructorListings] = user.role === Role.INSTRUCTOR
    ? await Promise.all([
      db.trainingRequest.findMany({
        where: { assignedInstructorId: user.id },
        orderBy: [{ preferredDate: "asc" }, { createdAt: "desc" }],
        take: 6,
      }),
      db.trainingRequest.count({ where: { assignedInstructorId: user.id } }),
      db.instructorAvailability.count({ where: { instructorId: user.id, active: true } }),
      db.shopProduct.groupBy({ by: ["status"], where: { sellerId: user.id }, _count: { _all: true } }),
    ])
    : [[], 0, 0, []] as const;
  const instructorListingCounts = {
    pending: instructorListings.find((entry) => entry.status === "PENDING")?._count._all ?? 0,
    approved: instructorListings.find((entry) => entry.status === "APPROVED")?._count._all ?? 0,
  };

  return (
    <div className={`page-content${user.role === Role.INSTRUCTOR ? " instructor-shell" : ""}`}>
      {user.role === Role.INSTRUCTOR && <InstructorSideMenu />}
      <main className={user.role === Role.INSTRUCTOR ? "instructor-content" : undefined}>
      <div className="dashboard-heading">
        <div><span className="eyebrow eyebrow-green">{roleHeading} workspace</span><h1>Welcome back, {user.name.split(" ")[0]}</h1><p className="muted">{user.role === Role.INSTRUCTOR ? "Your teaching schedule, assigned sessions and marketplace at a glance." : "Your agricultural learning journey at a glance."}</p></div>
        <Link className="button" href={user.role === Role.INSTRUCTOR ? "/instructor/schedule" : "/training"}>{user.role === Role.INSTRUCTOR ? "＋ Set availability" : "＋ Book training"}</Link>
      </div>

      {isLearner && (
        <>
          <div className="stats-grid">
            <div className="stat-card"><strong>{String(enrollments.length).padStart(2, "0")}</strong><span>Courses enrolled</span></div>
            <div className="stat-card"><strong>{enrollments.reduce((sum, item) => sum + item.course.lessons.length, 0)}</strong><span>Lessons available</span></div>
            <div className="stat-card"><strong>{requests.length}</strong><span>Training requests</span></div>
            <div className="stat-card"><strong>{certificateCount}</strong><span>TCY certificates</span></div>
            <div className="stat-card"><strong>{user.role}</strong><span>Account role</span></div>
          </div>
          <div className="section-heading"><span /><Link className="text-link" href="/certificates">View my certificates →</Link></div>
          <section className="trainer-invite">
            {trainerApplication?.status === "PENDING" ? (
              <><div><span className="eyebrow eyebrow-green">Instructor onboarding</span><h2>Your trainer application is being reviewed</h2><p>The academy team is reviewing your experience and competence. You can continue learning while you wait.</p></div><Link className="button button-outline" href="/trainers/apply">View application</Link></>
            ) : trainerApplication?.status === "REJECTED" ? (
              <><div><span className="eyebrow eyebrow-green">Teach with the academy</span><h2>Update your trainer application</h2><p>You can add more information about your competence and apply again.</p></div><Link className="button button-outline" href="/trainers/apply">Update application</Link></>
            ) : (
              <><div><span className="eyebrow eyebrow-green">Teach with the academy</span><h2>Share your agricultural expertise</h2><p>Experienced farmers and agricultural professionals can apply to teach courses and practical sessions.</p></div><Link className="button button-outline" href="/trainers/apply">Apply to become a trainer</Link></>
            )}
          </section>
          <section className="section">
            <div className="section-heading"><div><h2>My learning progress</h2><p>Pick up where you left off.</p></div><Link className="text-link" href="/courses">Find a new course →</Link></div>
            {enrollments.length ? (
              <div className="dashboard-course-list">
                {enrollments.map(({ id, course }) => {
                  const completed = course.lessons.filter((lesson) => lesson.learnerProgress.length).length;
                  const progress = course.lessons.length ? Math.round((completed / course.lessons.length) * 100) : 0;
                  return (
                    <article className="progress-card" key={id}>
                      <div className="progress-card-heading"><div><span className="pill">{course.category}</span><h3>{course.title}</h3><p>{completed} of {course.lessons.length} lessons complete · {formatDuration(course.durationMinutes)}</p></div><strong>{progress}%</strong></div>
                      <div className="progress-track"><span style={{ width: `${progress}%` }} /></div>
                      <Link className="text-link" href={`/courses/${course.slug}`}>Continue course →</Link>
                    </article>
                  );
                })}
              </div>
            ) : <div className="empty-panel">You have not enrolled in a course yet. <Link href="/courses">Explore the catalogue →</Link></div>}
          </section>
        </>
      )}

      {user.role === Role.INSTRUCTOR && (
        <div className="instructor-dashboard">
          <section className="instructor-stats" aria-label="Instructor overview">
            <article className="instructor-stat-card instructor-stat-primary"><span>Assigned sessions</span><strong>{assignedTrainingCount}</strong><small>Upcoming and recent requests</small></article>
            <article className="instructor-stat-card"><span>Availability slots</span><strong>{availabilityCount}</strong><small>Published weekly slots</small></article>
            <article className="instructor-stat-card"><span>Listings in review</span><strong>{instructorListingCounts.pending}</strong><small>Awaiting academy approval</small></article>
            <article className="instructor-stat-card"><span>Live listings</span><strong>{instructorListingCounts.approved}</strong><small>Published in the farm shop</small></article>
          </section>

          {!instructorProfile && <section className="instructor-profile-prompt"><div><span className="eyebrow eyebrow-green">Get started</span><h2>Set up your teaching availability</h2><p>Publish the times you can teach so the academy can match you with learner requests.</p></div><Link className="button button-outline" href="/instructor/schedule">Add availability</Link></section>}
          {instructorProfile && <section className="instructor-profile"><div><strong>Your expertise</strong><p>{instructorProfile.expertise}</p></div><div><strong>Languages</strong><p>{instructorProfile.languages.join(", ") || "Not added yet"}</p></div></section>}

          <section className="instructor-quick-links" aria-label="Instructor tools">
            <Link href="/instructor/schedule"><span className="instructor-quick-icon" aria-hidden="true">◷</span><span><strong>Manage availability</strong><small>Set the times learners can request</small></span><span className="instructor-quick-arrow" aria-hidden="true">↗</span></Link>
            <Link href="/instructor/shop"><span className="instructor-quick-icon" aria-hidden="true">◇</span><span><strong>Manage shop listings</strong><small>Submit products and track reviews</small></span><span className="instructor-quick-arrow" aria-hidden="true">↗</span></Link>
            <Link href="/courses"><span className="instructor-quick-icon" aria-hidden="true">▤</span><span><strong>Browse courses</strong><small>Explore academy learning content</small></span><span className="instructor-quick-arrow" aria-hidden="true">↗</span></Link>
          </section>

          <section className="instructor-assignments">
            <div className="section-heading"><div><span className="eyebrow eyebrow-green">Your teaching</span><h2>Assigned training requests</h2><p>Prepare for upcoming sessions and follow up on learner requests.</p></div><Link className="text-link" href="/instructor/schedule">Manage availability →</Link></div>
            {instructorRequests.length ? <div className="instructor-request-list">{instructorRequests.map((request) => <article className="instructor-request-card" key={request.id}>
              <div className="instructor-request-date"><strong>{request.preferredDate.toLocaleDateString(undefined, { day: "2-digit" })}</strong><span>{request.preferredDate.toLocaleDateString(undefined, { month: "short" })}</span></div>
              <div className="instructor-request-copy"><div><h3>{request.topic}</h3><span className={`status-tag ${request.status === "REQUESTED" ? "status-draft" : ""}`}>{request.status.toLowerCase().replaceAll("_", " ")}</span></div><p>{request.name} · {request.preferredTime}</p>{request.location && <small>{request.location}</small>}</div>
              {request.meetingUrl && <a className="text-link instructor-session-link" href={request.meetingUrl} target="_blank" rel="noreferrer">Join session ↗</a>}
            </article>)}</div> : <div className="empty-panel instructor-empty">No training requests are assigned yet. Keep your availability up to date so the academy can match you with learners.<Link href="/instructor/schedule">Set your availability →</Link></div>}
          </section>
        </div>
      )}

      {user.role === Role.ORGANIZATION && (
        <section className="section">
          <div className="section-heading"><div><span className="eyebrow eyebrow-green">Organisation workspace</span><h2>Your training requests</h2><p>Coordinate learning programmes for your members or staff.</p></div></div>
          {requests.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>Topic</th><th>Preferred date</th><th>Status</th></tr></thead><tbody>{requests.map((request) => <tr key={request.id}><td>{request.topic}</td><td>{request.preferredDate.toLocaleDateString()}</td><td><span className="status-tag">{request.status}</span></td></tr>)}</tbody></table></div> : <div className="empty-panel">No training requests yet. <Link href="/training">Create your first request →</Link></div>}
        </section>
      )}

      {isAdmin && (
        <>
          <div className="stats-grid">
            <div className="stat-card"><strong>{userCount}</strong><span>Registered users</span></div>
            <div className="stat-card"><strong>{courseCount}</strong><span>Courses in CMS</span></div>
            <div className="stat-card"><strong>{requestCount}</strong><span>New training requests</span></div>
            <div className="stat-card"><strong>{pendingTrainerCount}</strong><span>Trainer applications</span></div>
            <div className="stat-card"><strong>4</strong><span>Access roles</span></div>
          </div>
          <div className="admin-shortcuts">
            <Link className="feature-card" href="/admin/courses"><span className="feature-icon">📚</span><h2>Manage courses</h2><p>Create, edit and publish course content.</p><span className="text-link">Open course manager →</span></Link>
            <Link className="feature-card" href="/admin/users"><span className="feature-icon">👥</span><h2>Manage users</h2><p>Review academy accounts and assign roles.</p><span className="text-link">Open user manager →</span></Link>
            <Link className="feature-card" href="/admin/training"><span className="feature-icon">🗓️</span><h2>Training requests</h2><p>Review and update training enquiries.</p><span className="text-link">Review requests →</span></Link>
            <Link className="feature-card" href="/admin/resources"><span className="feature-icon">📎</span><h2>Resource library</h2><p>Publish learner and course materials.</p><span className="text-link">Manage resources →</span></Link>
            <Link className="feature-card" href="/admin/translations"><span className="feature-icon">🌐</span><h2>Translations</h2><p>Manage localized course and lesson content.</p><span className="text-link">Edit translations →</span></Link>
          </div>
        </>
      )}
      </main>
    </div>
  );
}
