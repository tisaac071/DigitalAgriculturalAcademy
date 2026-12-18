import type { Metadata } from "next";
import Link from "next/link";
import { Role } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDuration } from "@/lib/format";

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
  const instructorRequests = user.role === Role.INSTRUCTOR
    ? await db.trainingRequest.findMany({
        where: { assignedInstructorId: user.id },
        orderBy: [{ preferredDate: "asc" }, { createdAt: "desc" }],
        take: 10,
      })
    : [];

  return (
    <div className="page-content">
      <div className="dashboard-heading">
        <div><span className="eyebrow eyebrow-green">{roleHeading} workspace</span><h1>Welcome back, {user.name.split(" ")[0]}</h1><p className="muted">Your agricultural learning journey at a glance.</p></div>
        <Link className="button" href="/training">＋ Book training</Link>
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
        <div className="two-column">
          <section className="panel"><span className="eyebrow eyebrow-green">Instructor tools</span><h2>Your teaching workspace</h2><p className="muted">Manage recurring availability and follow up on assigned training requests.</p>{instructorProfile && <div className="instructor-profile"><strong>Approved expertise</strong><p>{instructorProfile.expertise}</p><strong>Languages</strong><p>{instructorProfile.languages.join(", ")}</p></div>}<div className="button-row"><Link className="button button-outline" href="/instructor/schedule">Manage availability</Link><Link className="button button-outline" href="/instructor/shop">Manage shop listings</Link><Link className="text-link" href="/courses">Explore courses →</Link></div></section>
          <section className="panel"><h2>Instructor responsibilities</h2><ul className="check-list"><li>Keep your profile and qualifications current</li><li>Review learning content before delivery</li><li>Follow up on assigned training requests</li><li>Share learner feedback with the academy</li></ul></section>
          <section className="section field-full"><div className="section-heading"><div><h2>Assigned training requests</h2><p>Requests assigned to your instructor account.</p></div></div>{instructorRequests.length ? <div className="dashboard-course-list">{instructorRequests.map((request) => <article className="progress-card" key={request.id}><div className="progress-card-heading"><div><span className="pill">{request.status.replaceAll("_", " ")}</span><h3>{request.topic}</h3><p>{request.name} · {request.preferredDate.toLocaleDateString()} · {request.preferredTime}</p></div></div>{request.meetingUrl && <a className="text-link" href={request.meetingUrl} target="_blank" rel="noreferrer">Open session link →</a>}</article>)}</div> : <div className="empty-panel">No training requests have been assigned to you.</div>}</section>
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
    </div>
  );
}
