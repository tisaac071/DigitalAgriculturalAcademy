import type { Metadata } from "next";
import Link from "next/link";
import { Role } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Notice } from "@/components/notice";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Live classes" };
type LiveClassesProps = { searchParams: Promise<{ error?: string }> };

export default async function LiveClassesPage({ searchParams }: LiveClassesProps) {
  const [user, query] = await Promise.all([requireUser(), searchParams]);
  const classes = await db.liveClass.findMany({
    where: user.role === Role.ADMIN ? {} : {
      OR: [
        { instructorId: user.id },
        { trainingRequest: { is: { userId: user.id } } },
        { course: { is: { enrollments: { some: { userId: user.id } } } } },
      ],
    },
    orderBy: { startsAt: "asc" },
    include: { instructor: { select: { name: true } }, course: { select: { title: true } } },
  });
  return (
    <div className="page-content">
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Learn together</span><h1>Live classes</h1><p>Join scheduled expert-led Zoom sessions for your courses and training requests.</p></div></div>
      {query.error && <Notice tone="error">That class is unavailable or you do not have access to it.</Notice>}
      {classes.length ? <div className="instructor-grid">{classes.map((liveClass) => <article className="panel instructor-card" key={liveClass.id}><span className="pill">{liveClass.status}</span><h2>{liveClass.title}</h2><p>{liveClass.description}</p><p><strong>When:</strong> {liveClass.startsAt.toLocaleString()}</p><p><strong>Duration:</strong> {liveClass.durationMinutes} minutes</p><p><strong>Instructor:</strong> {liveClass.instructor?.name ?? "To be confirmed"}</p><p><strong>Course:</strong> {liveClass.course?.title ?? "General training"}</p><Link className="button button-outline button-small" href={`/live-classes/${liveClass.id}`}>Open class room →</Link></article>)}</div> : <div className="empty-panel">There are no live classes scheduled for your account.</div>}
    </div>
  );
}
