import type { Metadata } from "next";
import { CertificateStatus } from "@prisma/client";
import { recordPartnerCertificate, revokePartnerCertificate } from "@/app/actions/certificates";
import { Notice } from "@/components/notice";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "TCY certificates" };
type CertificateAdminProps = { searchParams: Promise<{ error?: string; revoked?: string; updated?: string }> };

export default async function AdminCertificatesPage({ searchParams }: CertificateAdminProps) {
  const [query, pending, issued] = await Promise.all([
    searchParams,
    db.certificate.findMany({
      where: { status: CertificateStatus.PENDING_PARTNER },
      orderBy: { requestedAt: "asc" },
      include: { user: { select: { name: true, email: true } }, course: { select: { title: true } } },
    }),
    db.certificate.findMany({
      where: { status: { in: [CertificateStatus.ISSUED, CertificateStatus.REVOKED] } },
      orderBy: { issuedAt: "desc" },
      take: 50,
      include: { user: { select: { name: true, email: true } }, course: { select: { title: true } } },
    }),
  ]);
  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Partner certification</span><h1>TCY certificate requests</h1><p>Certificates are issued by The Coffee Yard Company Limited. Record the partner’s reference after issuance.</p></div></div>
      {query.updated && <Notice>Partner certificate recorded and learner notified.</Notice>}
      {query.revoked && <Notice>Certificate record revoked.</Notice>}
      {query.error && <Notice tone="error">Check the TCY certificate reference and verification URL, then try again.</Notice>}
      <section className="section">
        <div className="section-heading"><div><h2>Awaiting partner issuance</h2><p>Review each course completion and submit the certificate request to TCY.</p></div></div>
        {pending.length ? <div className="request-list">{pending.map((certificate) => (
          <article className="panel certificate-admin-card" key={certificate.id}>
            <div className="request-heading"><div><span className="status-tag status-draft">Pending TCY</span><h2>{certificate.course.title}</h2><p>{certificate.user.name} · <a href={`mailto:${certificate.user.email}`}>{certificate.user.email}</a></p></div><span>{certificate.requestedAt.toLocaleDateString()}</span></div>
            <p className="muted">Confirm eligibility and request issuance from TCY. After the partner issues the award, enter its reference below. Email request status can be reviewed in the outbox.</p>
            <form action={recordPartnerCertificate} className="form-grid">
              <input type="hidden" name="certificateId" value={certificate.id} />
              <label className="field"><span>TCY certificate reference</span><input className="input" name="partnerCode" required minLength={3} maxLength={120} /></label>
              <label className="field"><span>TCY verification URL <small>(optional)</small></span><input className="input" type="url" name="verificationUrl" maxLength={1000} placeholder="https://www.tcy-coffeeyard.com/" /></label>
              <div className="field-full"><button className="button" type="submit">Record partner-issued certificate</button></div>
            </form>
          </article>
        ))}</div> : <div className="empty-panel">No learner certificate requests are waiting for partner processing.</div>}
      </section>
      <section className="section">
        <div className="section-heading"><div><h2>Partner certificate records</h2></div></div>
        {issued.length ? <div className="table-wrap panel"><table className="data-table"><thead><tr><th>Learner</th><th>Course</th><th>TCY reference</th><th>Issued</th><th>Status</th><th></th></tr></thead><tbody>{issued.map((certificate) => <tr key={certificate.id}><td>{certificate.user.name}<small className="table-subtitle">{certificate.user.email}</small></td><td>{certificate.course.title}</td><td>{certificate.code}</td><td>{certificate.issuedAt?.toLocaleDateString() ?? "—"}</td><td><span className={`status-tag ${certificate.status === CertificateStatus.ISSUED ? "" : "status-draft"}`}>{certificate.status.toLowerCase()}</span></td><td>{certificate.status === CertificateStatus.ISSUED && <form action={revokePartnerCertificate}><input type="hidden" name="certificateId" value={certificate.id} /><button className="text-button" type="submit">Revoke</button></form>}</td></tr>)}</tbody></table></div> : <div className="empty-panel">Partner-issued certificates will be listed here.</div>}
      </section>
    </div>
  );
}
