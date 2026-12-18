import type { Metadata } from "next";
import { TrainerApplicationStatus } from "@prisma/client";
import { reviewTrainerApplication } from "@/app/actions/trainers";
import { Notice } from "@/components/notice";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Instructor applications" };

type TrainerAdminProps = { searchParams: Promise<{ error?: string; updated?: string }> };

export default async function AdminTrainersPage({ searchParams }: TrainerAdminProps) {
  const [query, applications] = await Promise.all([
    searchParams,
    db.trainerApplication.findMany({
      where: { status: TrainerApplicationStatus.PENDING },
      orderBy: { submittedAt: "asc" },
      include: { user: { select: { name: true, email: true } } },
    }),
  ]);
  return (
    <div>
      <div className="page-heading">
        <div><span className="eyebrow eyebrow-green">Instructor onboarding</span><h1>Trainer applications</h1><p>Review competence and experience before assigning instructor access.</p></div>
      </div>
      {query.updated && <Notice>Application review saved.</Notice>}
      {query.error === "reviewed" && <Notice tone="error">This application has already been reviewed.</Notice>}
      {query.error && query.error !== "reviewed" && <Notice tone="error">The application review could not be completed.</Notice>}
      {applications.length ? (
        <div className="request-list">
          {applications.map((application) => (
            <article className="panel trainer-application" key={application.id}>
              <div className="request-heading">
                <div>
                  <span className="status-tag status-draft">Pending review</span>
                  <h2>{application.user.name}</h2>
                  <p><a href={`mailto:${application.user.email}`}>{application.user.email}</a> · {application.phone} · {application.location}</p>
                </div>
                <span className="application-experience">{application.experienceYears} years<br /><small>experience</small></span>
              </div>
              <div className="application-section"><h3>Areas of expertise</h3><p>{application.expertise}</p></div>
              <div className="application-section"><h3>Qualifications & experience</h3><p>{application.qualifications}</p></div>
              <div className="request-details">
                <span><strong>Languages:</strong> {application.languages.join(", ")}</span>
                <span><strong>Submitted:</strong> {application.submittedAt.toLocaleDateString()}</span>
                {application.profileUrl && <a className="text-link" href={application.profileUrl} target="_blank" rel="noreferrer">Professional profile ↗</a>}
              </div>
              <div className="application-actions">
                <form action={reviewTrainerApplication}>
                  <input type="hidden" name="applicationId" value={application.id} />
                  <input type="hidden" name="status" value={TrainerApplicationStatus.APPROVED} />
                  <button className="button" type="submit">Approve & enable instructor access</button>
                </form>
                <form action={reviewTrainerApplication}>
                  <input type="hidden" name="applicationId" value={application.id} />
                  <input type="hidden" name="status" value={TrainerApplicationStatus.REJECTED} />
                  <button className="button button-outline" type="submit">Decline application</button>
                </form>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="empty-panel">There are no instructor applications awaiting review.</div>}
    </div>
  );
}
