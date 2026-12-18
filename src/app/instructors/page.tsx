import type { Metadata } from "next";
import Link from "next/link";
import { Role } from "@prisma/client";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Find an agricultural instructor" };
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default async function InstructorsPage() {
  const instructors = await db.user.findMany({
    where: { role: Role.INSTRUCTOR, active: true, trainerApplication: { status: "APPROVED" } },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      location: true,
      trainerApplication: {
        select: {
          location: true,
          experienceYears: true,
          expertise: true,
          qualifications: true,
          languages: true,
          profileUrl: true,
        },
      },
      instructorAvailability: {
        where: { active: true },
        orderBy: [{ weekday: "asc" }, { startTime: "asc" }],
        select: { weekday: true, startTime: true, endTime: true, deliveryMode: true },
      },
    },
  });
  return (
    <div className="page-content">
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Learn with an expert</span><h1>Find an instructor</h1><p>Explore verified agricultural instructors and request a training session.</p></div><Link className="button" href="/training">Request training</Link></div>
      {instructors.length ? <div className="instructor-grid">{instructors.map((instructor) => <article className="panel instructor-card" key={instructor.id}><div className="instructor-card-heading"><div className="avatar">{instructor.name.slice(0, 1)}</div><div><h2>{instructor.name}</h2><p>{instructor.trainerApplication?.location ?? instructor.location ?? "Location not listed"}</p><span className="status-tag">Verified instructor</span></div></div><p>{instructor.trainerApplication?.expertise}</p><p><strong>Experience:</strong> {instructor.trainerApplication?.experienceYears ?? 0} years</p><p><strong>Languages:</strong> {instructor.trainerApplication?.languages.join(", ")}</p>{instructor.trainerApplication?.profileUrl && <a className="text-link" href={instructor.trainerApplication.profileUrl} target="_blank" rel="noreferrer">Professional profile ↗</a>}<div className="instructor-slots"><strong>Weekly availability</strong>{instructor.instructorAvailability.length ? instructor.instructorAvailability.map((slot, index) => <span key={index}>{weekdays[slot.weekday]} {slot.startTime}–{slot.endTime} · {slot.deliveryMode.toLowerCase()}</span>) : <span>Contact the academy to arrange a time.</span>}</div><Link className="button button-outline button-small" href={`/training?instructor=${instructor.id}`}>Request this instructor</Link></article>)}</div> : <div className="empty-panel">Verified instructor profiles will appear here as applications are approved.</div>}
    </div>
  );
}
