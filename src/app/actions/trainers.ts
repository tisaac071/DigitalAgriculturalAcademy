"use server";

import { Prisma, Role, TrainerApplicationStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendTransactionalEmail } from "@/lib/email";
import { trainerApplicationSchema } from "@/lib/validation";

class AlreadyReviewedError extends Error {}

export async function submitTrainerApplication(formData: FormData) {
  const user = await requireRole(Role.LEARNER);
  const parsed = trainerApplicationSchema.safeParse({
    phone: formData.get("phone"),
    location: formData.get("location"),
    experienceYears: formData.get("experienceYears"),
    expertise: formData.get("expertise"),
    qualifications: formData.get("qualifications"),
    languages: formData.get("languages"),
    profileUrl: formData.get("profileUrl") ?? "",
  });
  if (!parsed.success) redirect("/trainers/apply?error=invalid");

  const existing = await db.trainerApplication.findUnique({
    where: { userId: user.id },
    select: { id: true, status: true },
  });
  if (
    existing?.status === TrainerApplicationStatus.PENDING ||
    existing?.status === TrainerApplicationStatus.APPROVED
  ) {
    redirect("/trainers/apply?error=already");
  }

  const data = { ...parsed.data, profileUrl: parsed.data.profileUrl || null };
  let applicationId: string;
  try {
    applicationId = await db.$transaction(async (transaction) => {
      let id: string;
      if (existing) {
        id = existing.id;
        await transaction.trainerApplication.update({
          where: { id: existing.id },
          data: {
            ...data,
            status: TrainerApplicationStatus.PENDING,
            submittedAt: new Date(),
            reviewedAt: null,
            reviewedById: null,
          },
        });
      } else {
        const application = await transaction.trainerApplication.create({
          data: { ...data, userId: user.id },
          select: { id: true },
        });
        id = application.id;
      }
      await transaction.auditLog.create({
        data: {
          actorId: user.id,
          action: "TRAINER_APPLICATION_SUBMITTED",
          targetType: "TrainerApplication",
          targetId: id,
        },
      });
      return id;
    });
    await sendTransactionalEmail({
      userId: user.id,
      recipient: user.email,
      subject: "Instructor application received",
      body: `Hello ${user.name},\n\nThe academy received your instructor application. You can continue using your learner account while we review your details. Application reference: ${applicationId}.\n`,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      redirect("/trainers/apply?error=already");
    }
    throw error;
  }

  revalidatePath("/dashboard");
  revalidatePath("/admin/trainers");
  redirect("/trainers/apply?submitted=1");
}

export async function reviewTrainerApplication(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const applicationId = String(formData.get("applicationId") ?? "");
  const statusValue = String(formData.get("status") ?? "");
  if (
    !applicationId ||
    (statusValue !== TrainerApplicationStatus.APPROVED &&
      statusValue !== TrainerApplicationStatus.REJECTED)
  ) {
    redirect("/admin/trainers?error=invalid");
  }
  const status =
    statusValue === TrainerApplicationStatus.APPROVED
      ? TrainerApplicationStatus.APPROVED
      : TrainerApplicationStatus.REJECTED;

  try {
    await db.$transaction(
      async (transaction) => {
        const application = await transaction.trainerApplication.findUniqueOrThrow({
          where: { id: applicationId },
          select: { id: true, status: true, userId: true, user: { select: { name: true, email: true } } },
        });
        if (application.status !== TrainerApplicationStatus.PENDING) {
          throw new AlreadyReviewedError();
        }

        await transaction.trainerApplication.update({
          where: { id: applicationId },
          data: { status, reviewedAt: new Date(), reviewedById: admin.id },
        });
        if (status === TrainerApplicationStatus.APPROVED) {
          await transaction.user.update({
            where: { id: application.userId },
            data: { role: Role.INSTRUCTOR, active: true },
          });
        }
        await transaction.auditLog.create({
          data: {
            actorId: admin.id,
            action: `TRAINER_APPLICATION_${status}`,
            targetType: "TrainerApplication",
            targetId: application.id,
            details: { name: application.user.name, email: application.user.email },
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof AlreadyReviewedError) {
      redirect("/admin/trainers?error=reviewed");
    }
    throw error;
  }

  revalidatePath("/admin/trainers");
  revalidatePath("/admin/users");
  revalidatePath("/dashboard");
  const application = await db.trainerApplication.findUniqueOrThrow({
    where: { id: applicationId },
    include: { user: { select: { email: true, name: true } } },
  });
  await sendTransactionalEmail({
    userId: application.userId,
    recipient: application.user.email,
    subject: status === TrainerApplicationStatus.APPROVED
      ? "Your trainer application is approved"
      : "Your trainer application update",
    body: status === TrainerApplicationStatus.APPROVED
      ? `Hello ${application.user.name},\n\nYour instructor application is approved. Sign in to your account to access your instructor workspace.\n`
      : `Hello ${application.user.name},\n\nThe academy has reviewed your instructor application. You can update your competence details and resubmit from your learner dashboard.\n`,
  });
  redirect("/admin/trainers?updated=1");
}

