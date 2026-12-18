import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LiveClassMessageType, LiveClassStatus, Role } from "@prisma/client";
import { joinLiveClass, postLiveClassMessage } from "@/app/actions/live-classes";
import { Notice } from "@/components/notice";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Live class room" };
type LiveClassRoomProps = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; joined?: string; message?: string }> };

export default async function LiveClassRoomPage({ params, searchParams }: LiveClassRoomProps) {
  const [{ id }, query, user] = await Promise.all([params, searchParams, requireUser()]);
  const liveClass = await db.liveClass.findUnique({
    where: { id },
    include: {
      instructor: { select: { id: true, name: true } },
      course: { select: { title: true } },
      participants: { where: { userId: user.id }, select: { id: true } },
      messages: {
        where: { parentId: null },
        orderBy: { createdAt: "asc" },
        include: {
          user: { select: { name: true, role: true } },
          replies: { orderBy: { createdAt: "asc" }, include: { user: { select: { name: true, role: true } } } },
        },
      },
    },
  });
  if (!liveClass) notFound();
  const canModerate = user.role === Role.ADMIN || liveClass.instructorId === user.id;
  if (user.role !== Role.ADMIN && !canModerate && !liveClass.participants.length) {
    const eligible =
      liveClass.instructor?.id === user.id ||
      Boolean(liveClass.course && await db.enrollment.findUnique({
        where: { userId_courseId: { userId: user.id, courseId: liveClass.courseId! } },
        select: { id: true },
      })) ||
      Boolean(await db.trainingRequest.findFirst({
        where: { userId: user.id, liveClass: { is: { id } } },
        select: { id: true },
      }));
    if (!eligible) notFound();
  }
  const isParticipant = liveClass.participants.length > 0;
  const canJoin = liveClass.status !== LiveClassStatus.CANCELLED && liveClass.status !== LiveClassStatus.COMPLETED;
  return (
    <div className="page-content narrow-content">
      <span className="eyebrow eyebrow-green">Live class room</span>
      <h1>{liveClass.title}</h1>
      <p className="lead">{liveClass.description}</p>
      <div className="panel live-class-details"><span className="status-tag">{liveClass.status}</span><p><strong>Starts:</strong> {liveClass.startsAt.toLocaleString()}</p><p><strong>Instructor:</strong> {liveClass.instructor?.name ?? "To be confirmed"}</p><p><strong>Course:</strong> {liveClass.course?.title ?? "General training"}</p>
        {canJoin && !isParticipant && !canModerate && <form action={joinLiveClass}><input type="hidden" name="liveClassId" value={id} /><button className="button" type="submit">Join class room</button></form>}
        {(isParticipant || canModerate) && <a className="button button-full" href={liveClass.joinUrl} target="_blank" rel="noreferrer">Join Zoom meeting ↗</a>}
      </div>
      {query.joined && <Notice>You joined the class room. Use the Zoom link above to join the meeting.</Notice>}
      {query.message === "posted" && <Notice>Your message was posted.</Notice>}
      {query.error && <Notice tone="error">The message could not be posted. Check access and message length.</Notice>}
      <section className="section">
        <div className="section-heading"><div><h2>Class discussion & questions</h2><p>Messages are stored for the class and are not real-time.</p></div></div>
        {liveClass.messages.length ? <div className="discussion-list">{liveClass.messages.map((message) => <article className="panel discussion-message" key={message.id}><div><strong>{message.user.name}</strong><span className="pill">{message.type.toLowerCase()}</span><small>{message.createdAt.toLocaleString()}</small></div><p>{message.body}</p>{message.replies.map((reply) => <div className="discussion-reply" key={reply.id}><strong>{reply.user.name} · {reply.type.toLowerCase()}</strong><p>{reply.body}</p></div>)}{canModerate && message.type === LiveClassMessageType.QUESTION && <form action={postLiveClassMessage} className="discussion-reply-form"><input type="hidden" name="liveClassId" value={id} /><input type="hidden" name="parentId" value={message.id} /><input type="hidden" name="type" value={LiveClassMessageType.ANSWER} /><label className="sr-only" htmlFor={`answer-${message.id}`}>Answer this question</label><input id={`answer-${message.id}`} className="input" name="body" minLength={2} maxLength={2000} required placeholder="Write an answer" /><button className="button button-outline button-small" type="submit">Reply</button></form>}</article>)}</div> : <div className="empty-panel">No class messages yet.</div>}
        {(isParticipant || canModerate || user.role === Role.ADMIN) && canJoin && <form className="panel editor-form" action={postLiveClassMessage}><input type="hidden" name="liveClassId" value={id} /><label className="field"><span>Message type</span><select className="input" name="type"><option value={LiveClassMessageType.CHAT}>Class chat</option><option value={LiveClassMessageType.QUESTION}>Ask a question</option></select></label><label className="field"><span>Your message</span><textarea className="input" name="body" rows={3} minLength={2} maxLength={2000} required /></label><button className="button button-outline" type="submit">Post message</button></form>}
      </section>
    </div>
  );
}
