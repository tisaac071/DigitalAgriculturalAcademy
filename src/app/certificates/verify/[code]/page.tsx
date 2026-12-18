import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CertificateStatus } from "@prisma/client";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Verify partner certificate" };
type VerifyProps = { params: Promise<{ code: string }> };

export default async function VerifyCertificatePage({ params }: VerifyProps) {
  const { code } = await params;
  const certificate = await db.certificate.findUnique({
    where: { code },
    include: { user: { select: { name: true } }, course: { select: { title: true } } },
  });
  if (!certificate) notFound();
  const isValid = certificate.status === CertificateStatus.ISSUED;
  return (
    <div className="auth-page">
      <section className="auth-card">
        <span className={`status-tag ${isValid ? "" : "status-draft"}`}>{isValid ? "Partner certificate recorded" : "Certificate not valid"}</span>
        <h1>Certificate verification</h1>
        {isValid ? (
          <>
            <p>This academy record confirms that a partner-issued certificate was recorded for:</p>
            <div className="verification-details"><strong>{certificate.user.name}</strong><span>{certificate.course.title}</span><span>{certificate.issuer}</span><span>Partner reference: {certificate.code}</span>{certificate.issuedAt && <span>Issued: {certificate.issuedAt.toLocaleDateString()}</span>}</div>
            <p className="muted">For authoritative verification, follow the TCY link or contact the issuing partner.</p>
            {certificate.verificationUrl && <a className="button button-full" href={certificate.verificationUrl} target="_blank" rel="noreferrer">Verify with TCY ↗</a>}
          </>
        ) : <p>This certificate record is pending partner issuance or has been revoked.</p>}
        <Link className="back-link" href="/">Return to the academy</Link>
      </section>
    </div>
  );
}
