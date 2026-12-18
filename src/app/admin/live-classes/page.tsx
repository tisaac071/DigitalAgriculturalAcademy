import type { Metadata } from "next";
import { LiveClassStatus, Role } from "@prisma/client";
import { createLiveClass, updateLiveClassStatus } from "@/app/actions/live-classes";
import { Notice } from "@/components/notice";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Live classes" };
type LiveClassAdminProps = { searchParams: Promise<{ created?: string; error?: string; updated?: string }> };

export default async function AdminLiveClassesPage({ searchParams }: LiveClassAdminProps) {
  const [query, classes, instructors, courses] = await Promise.all([
    searchParams,
    db.liveClass.findMany({
      orderBy: { startsAt: "desc" },
      take: 100,
      include: { instructor: { select: { name: true } }, course: { select: { title: true } }, _count: { select: { participants: true } } },
    }),
    db.user.findMany({
      where: { role: Role.INSTRUCTOR, active: true, trainerApplication: { status: "APPROVED" } },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    db.course.findMany({ where: { published: true }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
  ]);
  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Zoom sessions</span><h1>Live classes</h1><p>Schedule with a hosted Zoom meeting link. Automated Zoom meeting creation is not active until API credentials are configured.</p></div></div>
      {query.created && <Notice>Live class scheduled.</Notice>}
      {query.updated && <Notice>Live class status updated.</Notice>}
      {query.error === "instructor" && <Notice tone="error">Select an active, approved instructor.</Notice>}
      {query.error && query.error !== "instructor" && <Notice tone="error">Check the class details, schedule and Zoom meeting URL.</Notice>}
      <form className="panel editor-form" action={createLiveClass}>
        <h2>Schedule a live class</h2>
        <div className="form-grid">
          <label className="field"><span>Title</span><input className="input" name="title" required minLength={3} maxLength={180} /></label>
          <label className="field"><span>Instructor</span><select className="input" name="instructorId" defaultValue=""><option value="">Not assigned</option>{instructors.map((instructor) => <option value={instructor.id} key={instructor.id}>{instructor.name}</option>)}</select></label>
          <label className="field"><span>Related course <small>(optional)</small></span><select className="input" name="courseId" defaultValue=""><option value="">General session</option>{courses.map((course) => <option value={course.id} key={course.id}>{course.title}</option>)}</select></label>
          <label className="field"><span>Start date and time</span><input className="input" type="datetime-local" name="startsAt" required /></label>
          <label className="field"><span>Time zone</span><input className="input" name="timeZone" defaultValue="Africa/Kampala" required maxLength={100} /></label>
          <label className="field"><span>Duration (minutes)</span><input className="input" name="durationMinutes" type="number" min={15} max={480} defaultValue={60} required /></label>
          <label className="field field-full"><span>Zoom meeting URL</span><input className="input" name="joinUrl" type="url" required placeholder="https://us02web.zoom.us/j/..." /></label>
          <label className="field field-full"><span>Description</span><textarea className="input" name="description" rows={3} required minLength={10} maxLength={5000} /></label>
          <div className="field-full"><button className="button" type="submit">Schedule class</button></div>
        </div>
      </form>
      <section className="section">
        <div className="section-heading"><div><h2>Scheduled classes</h2></div></div>
        {classes.length ? <div className="request-list">{classes.map((liveClass) => <article className="panel request-card" key={liveClass.id}><div className="request-heading"><div><span className="pill">{liveClass.status}</span><h2>{liveClass.title}</h2><p>{liveClass.course?.title ?? "General session"} · {liveClass.instructor?.name ?? "Instructor not assigned"}</p></div><span>{liveClass.startsAt.toLocaleString()}</span></div><div className="request-details"><span><strong>Duration:</strong> {liveClass.durationMinutes} minutes</span><span><strong>Participants:</strong> {liveClass._count.participants}</span><a className="text-link" href={liveClass.joinUrl} target="_blank" rel="noreferrer">Open Zoom link ↗</a></div><form className="role-form" action={updateLiveClassStatus}><input type="hidden" name="liveClassId" value={liveClass.id} /><select className="input role-select" name="status" defaultValue={liveClass.status}>{Object.values(LiveClassStatus).map((status) => <option key={status} value={status}>{status}</option>)}</select><button className="button button-outline button-small" type="submit">Update status</button></form></article>)}</div> : <div className="empty-panel">No live classes have been scheduled.</div>}
      </section>
    </div>
  );
}
