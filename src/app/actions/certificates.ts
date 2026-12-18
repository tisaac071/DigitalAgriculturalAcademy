"use server";

import { CertificateStatus, Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendTransactionalEmail } from "@/lib/email";

export async function recordPartnerCertificate(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const id = String(formData.get("certificateId") ?? "");
  const code = String(formData.get("partnerCode") ?? "").trim();
  const verificationUrl = String(formData.get("verificationUrl") ?? "").trim();
  if (
    !id ||
    code.length < 3 ||
    code.length > 120 ||
    (verificationUrl && (!/^https:\/\//i.test(verificationUrl) || verificationUrl.length > 1000))
  ) {
    redirect("/admin/certificates?error=invalid");
  }
  const pendingRequest = await db.certificate.findFirst({
    where: { id, status: CertificateStatus.PENDING_PARTNER },
    select: { id: true },
  });
  if (!pendingRequest) redirect("/admin/certificates?error=invalid");
  const result = await db.$transaction(async (transaction) => {
    const certificate = await transaction.certificate.update({
      where: { id },
      data: {
        code,
        verificationUrl: verificationUrl || "https://www.tcy-coffeeyard.com/",
        issuer: "The Coffee Yard Company Limited",
        status: CertificateStatus.ISSUED,
        issuedAt: new Date(),
        revokedAt: null,
        reviewedById: admin.id,
      },
      include: { user: { select: { id: true, email: true, name: true } }, course: { select: { title: true } } },
    });
    await transaction.auditLog.create({
      data: {
        actorId: admin.id,
        action: "PARTNER_CERTIFICATE_RECORDED",
        targetType: "Certificate",
        targetId: certificate.id,
        details: { partner: certificate.issuer, code },
      },
    });
    return certificate;
  });
  await sendTransactionalEmail({
    userId: result.user.id,
    recipient: result.user.email,
    subject: "Your TCY course certificate is ready",
    body: `Hello ${result.user.name},\n\nThe Coffee Yard Company Limited has issued your certificate for "${result.course.title}". Certificate reference: ${code}. Verify it at ${verificationUrl || "https://www.tcy-coffeeyard.com/"}.\n`,
  });
  revalidatePath("/certificates");
  revalidatePath("/admin/certificates");
  redirect("/admin/certificates?updated=1");
}

export async function revokePartnerCertificate(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const id = String(formData.get("certificateId") ?? "");
  if (!id) redirect("/admin/certificates?error=invalid");
  await db.$transaction(async (transaction) => {
    await transaction.certificate.update({
      where: { id },
      data: { status: CertificateStatus.REVOKED, revokedAt: new Date(), reviewedById: admin.id },
    });
    await transaction.auditLog.create({
      data: { actorId: admin.id, action: "PARTNER_CERTIFICATE_REVOKED", targetType: "Certificate", targetId: id },
    });
  });
  revalidatePath("/certificates");
  revalidatePath("/admin/certificates");
  redirect("/admin/certificates?revoked=1");
}

export async function requestCertificateReview(formData: FormData) {
  const user = await requireUser();
  const certificateId = String(formData.get("certificateId") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (note.length > 1000) redirect("/certificates?error=invalid");
  const certificate = await db.certificate.findFirst({
    where: { id: certificateId, userId: user.id, status: CertificateStatus.PENDING_PARTNER },
    include: { course: { select: { title: true } } },
  });
  if (!certificate) redirect("/certificates");
  const admins = await db.user.findMany({ where: { role: Role.ADMIN, active: true }, select: { id: true, email: true } });
  await Promise.all(admins.map((admin) => sendTransactionalEmail({
    userId: admin.id,
    recipient: admin.email,
    subject: "Learner follow-up: TCY certificate request",
    body: `Learner ${user.name} (${user.email}) followed up on TCY certificate request for "${certificate.course.title}".${note ? `\n\nNote: ${note}` : ""}`,
  })));
  revalidatePath("/admin/certificates");
  redirect("/certificates?followup=1");
}
