import type { Metadata } from "next";
import { Role, TrainingStatus } from "@prisma/client";
import { updateTrainingStatus } from "@/app/actions/admin";
import { Notice } from "@/components/notice";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Training requests" };
type TrainingAdminProps = { searchParams: Promise<{ error?: string; updated?: string }> };

export default async function AdminTrainingPage({ searchParams }: TrainingAdminProps) {
  const [query, requests, instructors] = await Promise.all([
    searchParams,
    db.trainingRequest.findMany({
      orderBy: [{ preferredDate: "asc" }, { createdAt: "desc" }],
      include: {
        user: { select: { name: true } },
        assignedInstructor: { select: { name: true } },
        preferredInstructor: { select: { name: true } },
      },
    }),
    db.user.findMany({
      where: { role: Role.INSTRUCTOR, active: true, trainerApplication: { status: "APPROVED" } },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Academy operations</span><h1>Training requests</h1><p>Review enquiries and keep request status up to date.</p></div></div>
      {query.updated && <Notice>Training request details updated. Customer notification is queued.</Notice>}
      {query.error === "assignment" && <Notice tone="error">Assign an approved instructor before confirming a request.</Notice>}
      {query.error === "instructor" && <Notice tone="error">Select a valid approved instructor.</Notice>}
      {query.error && query.error !== "assignment" && query.error !== "instructor" && <Notice tone="error">The request details could not be updated.</Notice>}
      {requests.length ? (
        <div className="request-list">
          {requests.map((request) => (
            <article className="panel request-card" key={request.id}>
              <div className="request-heading"><div><span className="pill">{request.trainingType.replaceAll("_", " ")}</span><h2>{request.topic}</h2><p>{request.name} · <a href={`mailto:${request.email}`}>{request.email}</a>{request.phone ? ` · ${request.phone}` : ""}</p></div><span className="status-tag">{request.status}</span></div>
              <div className="request-details"><span><strong>Preferred date:</strong> {request.preferredDate.toLocaleDateString()}</span><span><strong>Time:</strong> {request.preferredTime.toLowerCase()}</span><span><strong>Duration:</strong> {request.durationMinutes ?? 60} minutes</span><span><strong>Delivery:</strong> {request.deliveryMode.toLowerCase()}</span><span><strong>Location:</strong> {request.location ?? "Online"}</span><span><strong>Language:</strong> {request.preferredLanguage}</span>{request.participants && <span><strong>Participants:</strong> {request.participants}</span>}<span><strong>Account:</strong> {request.user?.name ?? "Guest request"}</span><span><strong>Preferred instructor:</strong> {request.preferredInstructor?.name ?? "No preference"}</span><span><strong>Assigned instructor:</strong> {request.assignedInstructor?.name ?? "Not assigned"}</span></div>
              {request.notes && <p className="request-notes">{request.notes}</p>}
              <form action={updateTrainingStatus} className="role-form">
                <input type="hidden" name="requestId" value={request.id} />
                <label className="field"><span>Status</span><select className="input role-select" name="status" defaultValue={request.status}>{Object.values(TrainingStatus).map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></label>
                <label className="field"><span>Assign instructor</span><select className="input" name="assignedInstructorId" defaultValue={request.assignedInstructorId ?? request.preferredInstructorId ?? ""}><option value="">Not assigned</option>{instructors.map((instructor) => <option key={instructor.id} value={instructor.id}>{instructor.name}</option>)}</select></label>
                <label className="field"><span>Quoted amount <small>(minor currency units)</small></span><input className="input" name="quotedPriceCents" type="number" min="0" step="1" defaultValue={request.quotedPriceCents ?? ""} /></label>
                <label className="field"><span>Meeting link</span><input className="input" name="meetingUrl" type="url" placeholder="https://" defaultValue={request.meetingUrl ?? ""} /></label>
                <button className="button button-outline button-small" type="submit">Save request</button>
              </form>
            </article>
          ))}
        </div>
      ) : <div className="empty-panel">No training requests have been submitted.</div>}
    </div>
  );
}
