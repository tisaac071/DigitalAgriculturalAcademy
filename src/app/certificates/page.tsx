import type { Metadata } from "next";
import Link from "next/link";
import { CertificateStatus } from "@prisma/client";
import { requestCertificateReview } from "@/app/actions/certificates";
import { Notice } from "@/components/notice";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My certificates" };
type CertificatesPageProps = { searchParams: Promise<{ error?: string; followup?: string; requested?: string }> };

export default async function CertificatesPage({ searchParams }: CertificatesPageProps) {
  const [user, query] = await Promise.all([requireUser(), searchParams]);
  const certificates = await db.certificate.findMany({
    where: { userId: user.id },
    orderBy: { issuedAt: "desc" },
    include: { course: { select: { title: true } } },
  });
  return (
    <div className="page-content">
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Achievements</span><h1>My certificates</h1><p>Course certificates are issued by our implementation partner, The Coffee Yard Company Limited (TCY).</p></div></div>
      {query.requested && <Notice>Your course completion was submitted to TCY for certificate issuance. The academy will update this page when the partner certificate is received.</Notice>}
      {query.followup && <Notice>Your follow-up was sent to the academy team.</Notice>}
      {query.error && <Notice tone="error">Please review the request and try again.</Notice>}
      {certificates.length ? (
        <div className="certificate-grid">
          {certificates.map((certificate) => (
            <article className="panel certificate-card" key={certificate.id}>
              <span className={`status-tag ${certificate.status === CertificateStatus.ISSUED ? "" : "status-draft"}`}>{certificate.status.replaceAll("_", " ").toLowerCase()}</span>
              <h2>{certificate.course.title}</h2>
              <p>Issued by {certificate.issuer}</p>
              {certificate.status === CertificateStatus.ISSUED && certificate.code ? (
                <>
                  <p><strong>Partner certificate reference:</strong> {certificate.code}</p>
                  {certificate.issuedAt && <p><strong>Issued:</strong> {certificate.issuedAt.toLocaleDateString()}</p>}
                  <Link className="button button-outline button-small" href={`/certificates/verify/${encodeURIComponent(certificate.code)}`}>Verify certificate</Link>
                  {certificate.verificationUrl && <a className="text-link certificate-partner-link" href={certificate.verificationUrl} target="_blank" rel="noreferrer">Open TCY verification ↗</a>}
                </>
              ) : certificate.status === CertificateStatus.REVOKED ? (
                <p className="notice notice-error">This certificate record has been revoked. Contact the academy for details.</p>
              ) : (
                <>
                  <p className="muted">Your completion has been submitted to TCY for partner review.</p>
                  <form action={requestCertificateReview}>
                    <input type="hidden" name="certificateId" value={certificate.id} />
                    <label className="field"><span>Message to the academy <small>(optional)</small></span><textarea className="input" name="note" rows={2} maxLength={1000} /></label>
                    <button className="button button-outline button-small" type="submit">Ask about this certificate</button>
                  </form>
                </>
              )}
            </article>
          ))}
        </div>
      ) : <div className="empty-panel">When you complete a course, you can request a completion certificate issued by TCY.</div>}
    </div>
  );
}
