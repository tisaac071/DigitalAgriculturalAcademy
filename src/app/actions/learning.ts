"use server";

import { CertificateStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendTransactionalEmail } from "@/lib/email";

export async function enrollInCourse(formData: FormData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");
  const course = await db.course.findUnique({
    where: { slug, published: true },
    select: { id: true, priceCents: true },
  });
  if (!course) redirect("/courses");
  if (course.priceCents > 0) redirect(`/courses/${slug}?error=payment-required`);

  await db.enrollment.upsert({
    where: { userId_courseId: { userId: user.id, courseId: course.id } },
    create: { userId: user.id, courseId: course.id },
    update: {},
  });
  redirect(`/courses/${slug}?enrolled=1`);
}

export async function markLessonComplete(formData: FormData) {
  const user = await requireUser();
  const lessonId = String(formData.get("lessonId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const lesson = await db.lesson.findFirst({
    where: {
      id: lessonId,
      course: {
        slug,
        published: true,
        enrollments: { some: { userId: user.id } },
      },
    },
    select: { id: true },
  });
  if (!lesson) redirect(`/courses/${slug}`);

  await db.lessonProgress.upsert({
    where: { userId_lessonId: { userId: user.id, lessonId: lesson.id } },
    create: { userId: user.id, lessonId: lesson.id, minutesSpent: 0 },
    update: {},
  });
  redirect(`/courses/${slug}?lesson=complete`);
}

export async function toggleLessonBookmark(formData: FormData) {
  const user = await requireUser();
  const lessonId = String(formData.get("lessonId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const lesson = await db.lesson.findFirst({
    where: {
      id: lessonId,
      course: { slug, published: true, enrollments: { some: { userId: user.id } } },
    },
    select: { id: true },
  });
  if (!lesson) redirect(`/courses/${slug}`);
  const bookmark = await db.lessonBookmark.findUnique({
    where: { userId_lessonId: { userId: user.id, lessonId } },
    select: { id: true },
  });
  if (bookmark) {
    await db.lessonBookmark.delete({ where: { id: bookmark.id } });
  } else {
    await db.lessonBookmark.create({ data: { userId: user.id, lessonId } });
  }
  revalidatePath("/dashboard");
  redirect(`/courses/${slug}?bookmark=updated`);
}

export async function submitQuiz(formData: FormData) {
  const user = await requireUser();
  const quizId = String(formData.get("quizId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const quiz = await db.quiz.findFirst({
    where: {
      id: quizId,
      published: true,
      course: { slug, published: true, enrollments: { some: { userId: user.id } } },
    },
    include: { questions: { orderBy: { position: "asc" } } },
  });
  if (!quiz || !quiz.questions.length) redirect(`/courses/${slug}`);

  const answers: Record<string, number> = {};
  for (const question of quiz.questions) {
    const raw = formData.get(`question-${question.id}`);
    const answer = typeof raw === "string" ? Number(raw) : Number.NaN;
    if (!Number.isInteger(answer) || answer < 0 || answer >= question.options.length) {
      redirect(`/courses/${slug}?quiz=invalid`);
    }
    answers[question.id] = answer;
  }
  const correctCount = quiz.questions.filter(
    (question) => answers[question.id] === question.correctIndex,
  ).length;
  const score = Math.round((correctCount / quiz.questions.length) * 100);
  const passed = score >= quiz.passingScore;
  await db.quizAttempt.create({
    data: { userId: user.id, quizId, score, passed, answers },
  });
  revalidatePath("/dashboard");
  redirect(`/courses/${slug}?quiz=${score}`);
}

export async function submitAssignment(formData: FormData) {
  const user = await requireUser();
  const assignmentId = String(formData.get("assignmentId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const answer = String(formData.get("answer") ?? "").trim();
  if (answer.length < 20 || answer.length > 10000) {
    redirect(`/courses/${slug}?assignment=invalid`);
  }
  const assignment = await db.practicalAssignment.findFirst({
    where: {
      id: assignmentId,
      course: { slug, published: true, enrollments: { some: { userId: user.id } } },
    },
    select: { id: true },
  });
  if (!assignment) redirect(`/courses/${slug}`);
  await db.assignmentSubmission.create({
    data: { userId: user.id, assignmentId, answer },
  });
  revalidatePath("/dashboard");
  redirect(`/courses/${slug}?assignment=submitted`);
}

export async function requestCourseCertificate(formData: FormData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");
  const course = await db.course.findFirst({
    where: { slug, published: true, enrollments: { some: { userId: user.id } } },
    include: {
      lessons: { select: { id: true } },
      quizzes: { where: { published: true }, select: { id: true } },
    },
  });
  if (!course || course.lessons.length === 0) redirect(`/courses/${slug}`);
  const completedLessons = await db.lessonProgress.count({
    where: { userId: user.id, lessonId: { in: course.lessons.map((lesson) => lesson.id) } },
  });
  if (completedLessons !== course.lessons.length) redirect(`/courses/${slug}?certificate=incomplete`);
  const passedQuizzes = course.quizzes.length
    ? (await db.quizAttempt.findMany({
        where: { userId: user.id, quizId: { in: course.quizzes.map((quiz) => quiz.id) }, passed: true },
        distinct: ["quizId"],
        select: { quizId: true },
      })).length
    : 0;
  if (passedQuizzes !== course.quizzes.length) redirect(`/courses/${slug}?certificate=incomplete`);

  const existingCertificate = await db.certificate.findUnique({
    where: { userId_courseId: { userId: user.id, courseId: course.id } },
    select: { status: true },
  });
  if (existingCertificate) redirect("/certificates?requested=1");

  const certificate = await db.certificate.upsert({
    where: { userId_courseId: { userId: user.id, courseId: course.id } },
    create: {
      userId: user.id,
      courseId: course.id,
      status: CertificateStatus.PENDING_PARTNER,
    },
    update: {},
  });
  await sendTransactionalEmail({
    userId: user.id,
    recipient: "info@tcy-coffeeyard.com",
    subject: `TCY certificate request: ${course.title}`,
    body: `The learner ${user.name} (${user.email}) completed "${course.title}" and requested a completion certificate issued by The Coffee Yard Company Limited. Verify course completion in the Digital Agricultural Academy, then provide the partner-issued certificate code for request ${certificate.id}.`,
  });
  revalidatePath("/certificates");
  redirect(`/certificates?requested=1`);
}

export async function submitCourseReview(formData: FormData) {
  const user = await requireUser();
  const courseId = String(formData.get("courseId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const rating = Number(formData.get("rating"));
  const comment = String(formData.get("comment") ?? "").trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length > 2000) {
    redirect(`/courses/${slug}?review=invalid`);
  }
  const enrollment = await db.enrollment.findFirst({ where: { userId: user.id, courseId } });
  if (!enrollment) redirect(`/courses/${slug}`);
  await db.courseReview.upsert({
    where: { userId_courseId: { userId: user.id, courseId } },
    create: { userId: user.id, courseId, rating, comment: comment || null },
    update: { rating, comment: comment || null },
  });
  revalidatePath(`/courses/${slug}`);
  redirect(`/courses/${slug}?review=saved`);
}

export async function requestCoursePayment(formData: FormData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");
  const course = await db.course.findFirst({
    where: { slug, published: true },
    select: { id: true, title: true, priceCents: true, currency: true },
  });
  if (!course) redirect("/courses");
  if (course.priceCents === 0) {
    await db.enrollment.upsert({
      where: { userId_courseId: { userId: user.id, courseId: course.id } },
      create: { userId: user.id, courseId: course.id },
      update: {},
    });
    redirect(`/courses/${slug}?enrolled=1`);
  }
  const payment = await db.payment.create({
    data: {
      userId: user.id,
      courseId: course.id,
      amountCents: course.priceCents,
      currency: course.currency,
      note: "Learner requested payment instructions. Payment provider integration is not configured.",
    },
  });
  await sendTransactionalEmail({
    userId: user.id,
    recipient: user.email,
    subject: `Payment instructions requested: ${course.title}`,
    body: `We received your request for payment instructions for "${course.title}". The academy team will follow up. Reference: ${payment.id}.`,
  });
  redirect("/dashboard?payment=requested");
}
