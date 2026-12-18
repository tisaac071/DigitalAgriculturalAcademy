"use server";

import { NotificationStatus, PaymentStatus, Prisma, Role, TrainingStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sendTransactionalEmail } from "@/lib/email";
import { retryTransactionalEmail } from "@/lib/email";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { courseSchema } from "@/lib/validation";

class PendingTrainerReviewError extends Error {}
class TrainerApprovalRequiredError extends Error {}
class ServerManagedAdminError extends Error {}
const REVIEWABLE_PAYMENT_STATUSES: PaymentStatus[] = [
  PaymentStatus.SUCCEEDED,
  PaymentStatus.FAILED,
  PaymentStatus.REFUNDED,
];
const RETRYABLE_NOTIFICATION_STATUSES: NotificationStatus[] = [
  NotificationStatus.PENDING,
  NotificationStatus.FAILED,
];

function isRole(value: string): value is Role {
  return Object.values(Role).some((role) => role === value);
}

function isTrainingStatus(value: string): value is TrainingStatus {
  return Object.values(TrainingStatus).some((status) => status === value);
}

function parseCourse(formData: FormData) {
  return courseSchema.safeParse({
    title: formData.get("title"),
    slug: formData.get("slug"),
    category: formData.get("category"),
    level: formData.get("level"),
    durationMinutes: formData.get("durationMinutes"),
    priceCents: formData.get("priceCents"),
    currency: formData.get("currency"),
    description: formData.get("description"),
    imageUrl: formData.get("imageUrl") ?? "",
    published: formData.get("published") === "on",
    lessons: formData.get("lessons"),
  });
}

export async function createCourse(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const parsed = parseCourse(formData);
  if (!parsed.success) redirect("/admin/courses/new?error=invalid");
  const { lessons, ...courseData } = parsed.data;

  const course = await db.$transaction(async (transaction) => {
    const created = await transaction.course.create({
      data: {
        ...courseData,
        imageUrl: courseData.imageUrl || null,
        lessons: {
          create: lessons.map((lesson, position) => ({ ...lesson, position })),
        },
      },
    });
    await transaction.auditLog.create({
      data: {
        actorId: admin.id,
        action: "COURSE_CREATED",
        targetType: "Course",
        targetId: created.id,
        details: { title: created.title, published: created.published },
      },
    });
    return created;
  });
  revalidatePath("/");
  revalidatePath("/courses");
  redirect(`/admin/courses/${course.id}?saved=1`);
}

export async function updateCourse(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const id = String(formData.get("id") ?? "");
  const parsed = parseCourse(formData);
  if (!id || !parsed.success) redirect(`/admin/courses/${id}?error=invalid`);
  const { lessons, ...courseData } = parsed.data;

  const course = await db.$transaction(async (transaction) => {
    const updated = await transaction.course.update({
      where: { id },
      data: {
        ...courseData,
        imageUrl: courseData.imageUrl || null,
      },
    });
    for (const [position, lesson] of lessons.entries()) {
      await transaction.lesson.upsert({
        where: { courseId_position: { courseId: id, position } },
          update: {
            title: lesson.title,
            content: lesson.content,
            videoUrl: lesson.videoUrl,
            audioUrl: lesson.audioUrl,
            transcript: lesson.transcript,
          },
        create: { ...lesson, position, courseId: id },
      });
    }
    await transaction.lesson.deleteMany({
      where: { courseId: id, position: { gte: lessons.length } },
    });
    await transaction.auditLog.create({
      data: {
        actorId: admin.id,
        action: "COURSE_UPDATED",
        targetType: "Course",
        targetId: id,
        details: { title: updated.title, published: updated.published },
      },
    });
    return updated;
  });

  revalidatePath("/");
  revalidatePath("/courses");
  revalidatePath(`/courses/${course.slug}`);
  redirect(`/admin/courses/${id}?saved=1`);
}

export async function deleteCourse(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/admin/courses?error=invalid");

  await db.$transaction(async (transaction) => {
    const course = await transaction.course.findUniqueOrThrow({ where: { id } });
    await transaction.course.delete({ where: { id } });
    await transaction.auditLog.create({
      data: {
        actorId: admin.id,
        action: "COURSE_DELETED",
        targetType: "Course",
        targetId: id,
        details: { title: course.title },
      },
    });
  });
  revalidatePath("/");
  revalidatePath("/courses");
  redirect("/admin/courses?deleted=1");
}

export async function updateUserRole(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const userId = String(formData.get("userId") ?? "");
  const requestedRole = String(formData.get("role") ?? "");
  if (!userId || !isRole(requestedRole)) {
    redirect("/admin/users?error=invalid");
  }
  const role = requestedRole;
  if (userId === admin.id) redirect("/admin/users?error=self");
  if (role === Role.ADMIN) redirect("/admin/users?error=server-managed");

  try {
    await db.$transaction(
      async (transaction) => {
        const target = await transaction.user.findUniqueOrThrow({
          where: { id: userId },
          select: {
            role: true,
            email: true,
            trainerApplication: { select: { status: true } },
          },
        });
        if (target.role === Role.ADMIN) {
          throw new ServerManagedAdminError();
        }
        if (role === Role.INSTRUCTOR && target.trainerApplication?.status !== "APPROVED") {
          throw new TrainerApprovalRequiredError();
        }
        if (target.trainerApplication?.status === "PENDING") {
          throw new PendingTrainerReviewError();
        }
        await transaction.user.update({ where: { id: userId }, data: { role } });
        await transaction.auditLog.create({
          data: {
            actorId: admin.id,
            action: "USER_ROLE_CHANGED",
            targetType: "User",
            targetId: userId,
            details: { previousRole: target.role, newRole: role, email: target.email },
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof PendingTrainerReviewError) {
      redirect("/admin/users?error=pending-trainer");
    }
    if (error instanceof TrainerApprovalRequiredError) {
      redirect("/admin/users?error=trainer-approval");
    }
    if (error instanceof ServerManagedAdminError) {
      redirect("/admin/users?error=server-managed");
    }
    throw error;
  }
  revalidatePath("/admin/users");
  redirect("/admin/users?updated=1");
}

export async function updateTrainingStatus(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const id = String(formData.get("requestId") ?? "");
  const statusValue = String(formData.get("status") ?? "");
  if (!id || !isTrainingStatus(statusValue)) {
    redirect("/admin/training?error=invalid");
  }
  const status = statusValue;
  const assignedInstructorId = String(formData.get("assignedInstructorId") ?? "");
  const meetingUrl = String(formData.get("meetingUrl") ?? "").trim();
  const quoteValue = String(formData.get("quotedPriceCents") ?? "").trim();
  const quotedPriceCents = quoteValue ? Number(quoteValue) : null;
  if (
    (quoteValue && (!Number.isSafeInteger(quotedPriceCents) || quotedPriceCents! < 0)) ||
    (meetingUrl && (!/^https:\/\//i.test(meetingUrl) || meetingUrl.length > 1000))
  ) {
    redirect("/admin/training?error=invalid");
  }
  if (assignedInstructorId) {
    const instructor = await db.user.findFirst({
      where: {
        id: assignedInstructorId,
        role: Role.INSTRUCTOR,
        active: true,
        trainerApplication: { status: "APPROVED" },
      },
      select: { id: true },
    });
    if (!instructor) redirect("/admin/training?error=instructor");
  }
  if (status === TrainingStatus.CONFIRMED && !assignedInstructorId) {
    redirect("/admin/training?error=assignment");
  }
  const request = await db.trainingRequest.findUnique({
    where: { id },
    select: { userId: true, email: true, name: true, topic: true },
  });
  if (!request) redirect("/admin/training?error=invalid");
  await db.$transaction(async (transaction) => {
    await transaction.trainingRequest.update({
      where: { id },
      data: {
        status,
        assignedInstructorId: assignedInstructorId || null,
        quotedPriceCents,
        meetingUrl: meetingUrl || null,
        confirmedAt: status === TrainingStatus.CONFIRMED ? new Date() : null,
      },
    });
    await transaction.auditLog.create({
      data: {
        actorId: admin.id,
        action: "TRAINING_REQUEST_STATUS_CHANGED",
        targetType: "TrainingRequest",
        targetId: id,
        details: { status },
      },
    });
  });
  await sendTransactionalEmail({
    userId: request.userId ?? undefined,
    recipient: request.email,
    subject: `Update on your ${request.topic} training request`,
    body: `Hello ${request.name},\n\nThe Digital Agricultural Academy has updated your training request to: ${status.replaceAll("_", " ")}.${meetingUrl ? `\n\nSession link: ${meetingUrl}` : ""}\n\nOur team will contact you with any further details.\n`,
  });
  revalidatePath("/admin/training");
  revalidatePath("/dashboard");
  revalidatePath("/instructor");
  redirect("/admin/training?updated=1");
}

export async function reviewPayment(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const paymentId = String(formData.get("paymentId") ?? "");
  const statusValue = String(formData.get("status") ?? "");
  const reference = String(formData.get("providerReference") ?? "").trim();
  if (
    !paymentId ||
    !Object.values(PaymentStatus).includes(statusValue as PaymentStatus) ||
    !REVIEWABLE_PAYMENT_STATUSES.includes(statusValue as PaymentStatus) ||
    reference.length > 200
  ) {
    redirect("/admin/payments?error=invalid");
  }
  const status = statusValue as PaymentStatus;
  const payment = await db.payment.findUnique({
    where: { id: paymentId },
    select: { id: true, userId: true, courseId: true, status: true },
  });
  if (!payment || (payment.status === PaymentStatus.SUCCEEDED && status === PaymentStatus.FAILED)) {
    redirect("/admin/payments?error=invalid");
  }
  try {
    await db.$transaction(async (transaction) => {
      await transaction.payment.update({
        where: { id: paymentId },
        data: {
          status,
          providerReference: reference || null,
          paidAt: status === PaymentStatus.SUCCEEDED ? new Date() : null,
        },
      });
      if (status === PaymentStatus.SUCCEEDED && payment.courseId) {
        await transaction.enrollment.upsert({
          where: { userId_courseId: { userId: payment.userId, courseId: payment.courseId } },
          create: {
            userId: payment.userId,
            courseId: payment.courseId,
            paymentId: payment.id,
          },
          update: {},
        });
      }
      if (
        status === PaymentStatus.REFUNDED &&
        payment.courseId
      ) {
        await transaction.enrollment.deleteMany({
          where: {
            userId: payment.userId,
            courseId: payment.courseId,
            paymentId: payment.id,
          },
        });
      }
      await transaction.auditLog.create({
        data: {
          actorId: admin.id,
          action: "PAYMENT_REVIEWED",
          targetType: "Payment",
          targetId: paymentId,
          details: { status, providerReference: reference || null },
        },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirect("/admin/payments?error=reference");
    }
    throw error;
  }
  revalidatePath("/admin/payments");
  revalidatePath("/dashboard");
  revalidatePath("/courses");
  redirect("/admin/payments?updated=1");
}

export async function retryNotification(formData: FormData) {
  await requireRole(Role.ADMIN);
  const notificationId = String(formData.get("notificationId") ?? "");
  const notification = await db.notification.findUnique({
    where: { id: notificationId },
    select: { id: true, status: true },
  });
  if (
    !notification ||
    !RETRYABLE_NOTIFICATION_STATUSES.includes(notification.status)
  ) {
    redirect("/admin/notifications?error=invalid");
  }
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    redirect("/admin/notifications?error=not-configured");
  }
  await retryTransactionalEmail(notification.id);
  revalidatePath("/admin/notifications");
  redirect("/admin/notifications?retried=1");
}
