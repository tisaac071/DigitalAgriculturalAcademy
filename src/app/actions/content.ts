"use server";

import { Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { quizSchema, resourceSchema } from "@/lib/validation";

export async function createCourseQuiz(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const parsed = quizSchema.safeParse({
    courseId: formData.get("courseId"),
    title: formData.get("title"),
    passingScore: formData.get("passingScore"),
    published: formData.get("published") === "on",
    questions: formData.get("questions"),
  });
  if (!parsed.success) redirect(`/admin/courses/${String(formData.get("courseId") ?? "")}?error=quiz`);
  const { questions, ...quizData } = parsed.data;
  const quiz = await db.$transaction(async (transaction) => {
    const created = await transaction.quiz.create({
      data: { ...quizData, questions: { create: questions.map((question, position) => ({ ...question, position })) } },
      select: { id: true, title: true },
    });
    await transaction.auditLog.create({
      data: { actorId: admin.id, action: "QUIZ_CREATED", targetType: "Quiz", targetId: created.id, details: { title: created.title } },
    });
    return created;
  });
  revalidatePath("/courses");
  redirect(`/admin/courses/${String(formData.get("courseId") ?? "")}?quiz=${quiz.id}`);
}

export async function createCourseAssignment(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const courseId = String(formData.get("courseId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const prompt = String(formData.get("prompt") ?? "").trim();
  if (!courseId || title.length < 3 || title.length > 180 || prompt.length < 20 || prompt.length > 5000) {
    redirect(`/admin/courses/${courseId}?error=assignment`);
  }
  const assignment = await db.practicalAssignment.create({
    data: { courseId, title, prompt },
  });
  await db.auditLog.create({
    data: { actorId: admin.id, action: "ASSIGNMENT_CREATED", targetType: "PracticalAssignment", targetId: assignment.id },
  });
  revalidatePath("/courses");
  redirect(`/admin/courses/${courseId}?assignment=created`);
}

export async function createLearningResource(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const parsed = resourceSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    type: formData.get("type"),
    url: formData.get("url"),
    category: formData.get("category") ?? "",
    courseId: formData.get("courseId") ?? "",
    lessonId: formData.get("lessonId") ?? "",
    published: formData.get("published") === "on",
  });
  if (!parsed.success) redirect("/admin/resources?error=invalid");
  const lesson = parsed.data.lessonId
    ? await db.lesson.findUnique({
        where: { id: parsed.data.lessonId },
        select: { id: true, courseId: true },
      })
    : null;
  if (
    (parsed.data.lessonId && !lesson) ||
    (lesson && parsed.data.courseId && lesson.courseId !== parsed.data.courseId)
  ) {
    redirect("/admin/resources?error=invalid");
  }
  const resource = await db.learningResource.create({
    data: {
      ...parsed.data,
      courseId: (lesson?.courseId ?? parsed.data.courseId) || null,
      lessonId: lesson?.id ?? null,
      createdById: admin.id,
      description: parsed.data.description || null,
      category: parsed.data.category || null,
    },
  });
  await db.auditLog.create({
    data: { actorId: admin.id, action: "RESOURCE_CREATED", targetType: "LearningResource", targetId: resource.id },
  });
  revalidatePath("/resources");
  revalidatePath("/courses");
  redirect("/admin/resources?created=1");
}

export async function deleteLearningResource(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const id = String(formData.get("resourceId") ?? "");
  if (!id) redirect("/admin/resources?error=invalid");
  await db.$transaction(async (transaction) => {
    await transaction.learningResource.delete({ where: { id } });
    await transaction.auditLog.create({
      data: { actorId: admin.id, action: "RESOURCE_DELETED", targetType: "LearningResource", targetId: id },
    });
  });
  revalidatePath("/resources");
  revalidatePath("/courses");
  redirect("/admin/resources?deleted=1");
}

export async function saveCourseTranslation(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const courseId = String(formData.get("courseId") ?? "");
  const language = String(formData.get("language") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  if (!courseId || !["Luganda", "Runyakitara", "Lumasaba", "Lugbara", "Swahili"].includes(language) || title.length < 3 || description.length < 20) {
    redirect("/admin/translations?error=invalid");
  }
  await db.$transaction(async (transaction) => {
    await transaction.courseTranslation.upsert({
      where: { courseId_language: { courseId, language } },
      create: { courseId, language, title, description },
      update: { title, description },
    });
    await transaction.auditLog.create({
      data: { actorId: admin.id, action: "COURSE_TRANSLATION_SAVED", targetType: "Course", targetId: courseId, details: { language } },
    });
  });
  revalidatePath("/");
  revalidatePath("/courses");
  redirect("/admin/translations?saved=1");
}

export async function saveLessonTranslation(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const lessonId = String(formData.get("lessonId") ?? "");
  const language = String(formData.get("language") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const content = String(formData.get("content") ?? "").trim();
  const transcript = String(formData.get("transcript") ?? "").trim();
  if (!lessonId || !["Luganda", "Runyakitara", "Lumasaba", "Lugbara", "Swahili"].includes(language) || title.length < 2 || content.length < 10) {
    redirect("/admin/translations?error=invalid");
  }
  const lesson = await db.lesson.findUniqueOrThrow({ where: { id: lessonId }, select: { courseId: true } });
  await db.$transaction(async (transaction) => {
    await transaction.lessonTranslation.upsert({
      where: { lessonId_language: { lessonId, language } },
      create: { lessonId, language, title, content, transcript: transcript || null },
      update: { title, content, transcript: transcript || null },
    });
    await transaction.auditLog.create({
      data: { actorId: admin.id, action: "LESSON_TRANSLATION_SAVED", targetType: "Lesson", targetId: lessonId, details: { language } },
    });
  });
  revalidatePath(`/courses`);
  revalidatePath(`/admin/courses/${lesson.courseId}`);
  redirect("/admin/translations?saved=1");
}

export async function setPlatformSetting(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const key = String(formData.get("key") ?? "");
  const value = String(formData.get("value") ?? "").trim();
  const allowedKeys = ["ACADEMY_NAME", "SUPPORT_EMAIL", "PAYMENT_INSTRUCTIONS", "CERTIFICATE_SIGNER"];
  if (!allowedKeys.includes(key) || value.length > 2000) redirect("/admin/settings?error=invalid");
  if (key === "SUPPORT_EMAIL" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    redirect("/admin/settings?error=invalid");
  }
  await db.platformSetting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  });
  await db.auditLog.create({
    data: { actorId: admin.id, action: "PLATFORM_SETTING_UPDATED", targetType: "PlatformSetting", targetId: key },
  });
  revalidatePath("/admin/settings");
  redirect("/admin/settings?saved=1");
}
