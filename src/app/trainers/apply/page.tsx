import type { Metadata } from "next";
import { Role, TrainerApplicationStatus } from "@prisma/client";
import { submitTrainerApplication } from "@/app/actions/trainers";
import { Notice } from "@/components/notice";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Apply to teach" };

type ApplyPageProps = { searchParams: Promise<{ error?: string; submitted?: string }> };

export default async function TrainerApplicationPage({ searchParams }: ApplyPageProps) {
  const [user, query] = await Promise.all([requireUser(), searchParams]);
  if (user.role !== Role.LEARNER) {
    return (
      <div className="page-content">
        <div className="empty-panel">
          Your account is already set up as a {user.role.toLowerCase()}.
        </div>
      </div>
    );
  }
  const application = await db.trainerApplication.findUnique({ where: { userId: user.id } });
  const isPending = application?.status === TrainerApplicationStatus.PENDING;

  return (
    <div className="page-content narrow-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow eyebrow-green">Teach with the academy</span>
          <h1>Share your agricultural expertise</h1>
          <p>Tell us about your experience and the practical skills you can teach.</p>
        </div>
      </div>
      {query.submitted && <Notice>Your application has been sent to the academy team. You can continue using your learner account while it is reviewed.</Notice>}
      {query.error === "invalid" && <Notice tone="error">Please review the required fields and try submitting again.</Notice>}
      {query.error === "already" && <Notice tone="error">You already have an application under review or an approved instructor profile.</Notice>}
      {isPending && <Notice>Your instructor application is awaiting administrator review. Your account remains a learner account until it is approved.</Notice>}
      {application?.status === TrainerApplicationStatus.APPROVED && <Notice>Your instructor application is approved. Sign in again to refresh your instructor dashboard.</Notice>}
      {application?.status === TrainerApplicationStatus.REJECTED && <Notice tone="error">Your previous application was not approved. You can update your details and apply again.</Notice>}

      {!isPending && application?.status !== TrainerApplicationStatus.APPROVED && (
        <form action={submitTrainerApplication} className="panel application-form">
          <div className="profile-summary">
            <div className="avatar">{user.name.slice(0, 1).toUpperCase()}</div>
            <div><strong>{user.name}</strong><span>{user.email}</span><small>This application will be linked to your signed-in account.</small></div>
          </div>
          <div className="form-grid">
            <label className="field"><span>Phone number</span><input className="input" type="tel" name="phone" defaultValue={application?.phone} autoComplete="tel" required minLength={5} maxLength={40} /></label>
            <label className="field"><span>Location (district / region)</span><input className="input" name="location" defaultValue={application?.location} required minLength={2} maxLength={160} /></label>
            <label className="field"><span>Years of agricultural experience</span><input className="input" name="experienceYears" type="number" defaultValue={application?.experienceYears ?? 0} min={0} max={60} required /></label>
            <label className="field"><span>Languages you can teach in</span><input className="input" name="languages" defaultValue={application?.languages.join(", ")} placeholder="English, Luganda" required minLength={2} maxLength={300} /><small>Separate languages with commas.</small></label>
            <label className="field field-full"><span>Areas of expertise and teaching competence</span><textarea className="input" name="expertise" rows={5} defaultValue={application?.expertise} required minLength={30} maxLength={5000} placeholder="Describe the crops, livestock, farming methods or agribusiness topics you can teach, and the practical work you have done." /></label>
            <label className="field field-full"><span>Qualifications and relevant experience</span><textarea className="input" name="qualifications" rows={4} defaultValue={application?.qualifications} required minLength={5} maxLength={3000} placeholder="Include relevant training, certificates, roles, extension work or community experience." /></label>
            <label className="field field-full"><span>CV or professional profile link <small>(optional)</small></span><input className="input" name="profileUrl" type="url" defaultValue={application?.profileUrl ?? ""} maxLength={1000} placeholder="https://" /></label>
            <div className="field-full">
              <p className="notice">An administrator will review your experience and competence before enabling instructor access. You can continue learning with your existing account while the application is pending.</p>
              <button className="button" type="submit">{application ? "Resubmit application" : "Submit instructor application"} →</button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
