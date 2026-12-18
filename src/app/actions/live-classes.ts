"use server";

import { LiveClassMessageType, LiveClassStatus, Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

const CLOSED_CLASS_STATUSES: LiveClassStatus[] = [
  LiveClassStatus.CANCELLED,
  LiveClassStatus.COMPLETED,
];

function parseLocalDateTime(value: string, timeZone: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match.map(Number);
  const desiredUtc = Date.UTC(year, month - 1, day, hour, minute);
  let candidate = desiredUtc;
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const parts = Object.fromEntries(
      formatter.formatToParts(new Date(candidate)).map((part) => [part.type, part.value]),
    );
    const observedUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
    );
    candidate += desiredUtc - observedUtc;
  }
  const result = new Date(candidate);
  const check = formatter.formatToParts(result);
  const checked = Object.fromEntries(check.map((part) => [part.type, part.value]));
  if (
    Number(checked.year) !== year ||
    Number(checked.month) !== month ||
    Number(checked.day) !== day ||
    Number(checked.hour) !== hour ||
    Number(checked.minute) !== minute
  ) return null;
  return result;
}

async function canAccessLiveClass(liveClassId: string, user: { id: string; role: Role }) {
  if (user.role === Role.ADMIN) return true;
  const liveClass = await db.liveClass.findUnique({
    where: { id: liveClassId },
    select: {
      instructorId: true,
      courseId: true,
      trainingRequest: { select: { userId: true } },
    },
  });
  if (!liveClass) return false;
  if (liveClass.instructorId === user.id || liveClass.trainingRequest?.userId === user.id) return true;
  if (!liveClass.courseId) return false;
  return Boolean(await db.enrollment.findUnique({
    where: { userId_courseId: { userId: user.id, courseId: liveClass.courseId } },
    select: { id: true },
  }));
}

export async function createLiveClass(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const startsAtValue = String(formData.get("startsAt") ?? "");
  const timeZone = String(formData.get("timeZone") ?? "Africa/Kampala").trim();
  const durationMinutes = Number(formData.get("durationMinutes"));
  const joinUrl = String(formData.get("joinUrl") ?? "").trim();
  const instructorId = String(formData.get("instructorId") ?? "");
  const courseId = String(formData.get("courseId") ?? "");
  let startsAt: Date | null = null;
  try {
    startsAt = parseLocalDateTime(startsAtValue, timeZone);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }
  let meetingUrl: URL | null = null;
  try {
    meetingUrl = new URL(joinUrl);
  } catch {
    meetingUrl = null;
  }
  const validMeetingDomain = meetingUrl && (
    meetingUrl.hostname === "zoom.us" ||
    meetingUrl.hostname.endsWith(".zoom.us") ||
    meetingUrl.hostname === "zoom.com" ||
    meetingUrl.hostname.endsWith(".zoom.com")
  );
  if (
    title.length < 3 || title.length > 180 ||
    description.length < 10 || description.length > 5000 ||
    !startsAt || startsAt <= new Date() ||
    !Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 480 ||
    !validMeetingDomain
  ) redirect("/admin/live-classes?error=invalid");
  if (instructorId) {
    const instructor = await db.user.findFirst({
      where: { id: instructorId, role: Role.INSTRUCTOR, active: true, trainerApplication: { status: "APPROVED" } },
      select: { id: true },
    });
    if (!instructor) redirect("/admin/live-classes?error=instructor");
  }
  if (courseId && !await db.course.findFirst({ where: { id: courseId, published: true }, select: { id: true } })) {
    redirect("/admin/live-classes?error=invalid");
  }
  const liveClass = await db.$transaction(async (transaction) => {
    const created = await transaction.liveClass.create({
      data: {
        title,
        description,
        startsAt,
        durationMinutes,
        joinUrl,
        instructorId: instructorId || null,
        courseId: courseId || null,
      },
    });
    await transaction.auditLog.create({
      data: { actorId: admin.id, action: "LIVE_CLASS_CREATED", targetType: "LiveClass", targetId: created.id },
    });
    return created;
  });
  revalidatePath("/admin/live-classes");
  revalidatePath("/live-classes");
  redirect(`/admin/live-classes?created=${liveClass.id}`);
}

export async function updateLiveClassStatus(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const id = String(formData.get("liveClassId") ?? "");
  const statusValue = String(formData.get("status") ?? "");
  if (!id || !Object.values(LiveClassStatus).includes(statusValue as LiveClassStatus)) {
    redirect("/admin/live-classes?error=invalid");
  }
  const status = statusValue as LiveClassStatus;
  await db.$transaction(async (transaction) => {
    await transaction.liveClass.update({ where: { id }, data: { status } });
    await transaction.auditLog.create({
      data: { actorId: admin.id, action: "LIVE_CLASS_STATUS_CHANGED", targetType: "LiveClass", targetId: id, details: { status } },
    });
  });
  revalidatePath("/admin/live-classes");
  revalidatePath("/live-classes");
  revalidatePath(`/live-classes/${id}`);
  redirect("/admin/live-classes?updated=1");
}

export async function joinLiveClass(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("liveClassId") ?? "");
  const liveClass = await db.liveClass.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!liveClass || !await canAccessLiveClass(id, user) || liveClass.status === LiveClassStatus.CANCELLED || liveClass.status === LiveClassStatus.COMPLETED) {
    redirect("/live-classes?error=unavailable");
  }
  await db.liveClassParticipant.upsert({
    where: { liveClassId_userId: { liveClassId: id, userId: user.id } },
    create: { liveClassId: id, userId: user.id, joinedAt: new Date() },
    update: { joinedAt: new Date() },
  });
  revalidatePath(`/live-classes/${id}`);
  redirect(`/live-classes/${id}?joined=1`);
}

export async function postLiveClassMessage(formData: FormData) {
  const user = await requireUser();
  const liveClassId = String(formData.get("liveClassId") ?? "");
  const typeValue = String(formData.get("type") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const parentId = String(formData.get("parentId") ?? "");
  const isAnswer = typeValue === LiveClassMessageType.ANSWER;
  const validType = typeValue === LiveClassMessageType.CHAT || typeValue === LiveClassMessageType.QUESTION || isAnswer;
  if (!validType || body.length < 2 || body.length > 2000 || !await canAccessLiveClass(liveClassId, user)) {
    redirect(`/live-classes/${liveClassId}?error=message`);
  }
  const liveClass = await db.liveClass.findUnique({
    where: { id: liveClassId },
    select: { status: true, instructorId: true },
  });
  if (!liveClass || CLOSED_CLASS_STATUSES.includes(liveClass.status)) {
    redirect(`/live-classes/${liveClassId}?error=message`);
  }
  if (isAnswer) {
    if (user.role !== Role.ADMIN && user.id !== liveClass.instructorId) {
      redirect(`/live-classes/${liveClassId}?error=message`);
    }
    const question = await db.liveClassMessage.findFirst({
      where: { id: parentId, liveClassId, type: LiveClassMessageType.QUESTION },
      select: { id: true },
    });
    if (!question) redirect(`/live-classes/${liveClassId}?error=message`);
  } else {
    const participant = await db.liveClassParticipant.findUnique({
      where: { liveClassId_userId: { liveClassId, userId: user.id } },
      select: { id: true },
    });
    if (!participant && user.role !== Role.ADMIN && user.id !== liveClass.instructorId) {
      redirect(`/live-classes/${liveClassId}?error=message`);
    }
  }
  await db.liveClassMessage.create({
    data: {
      liveClassId,
      userId: user.id,
      type: typeValue as LiveClassMessageType,
      body,
      parentId: isAnswer ? parentId : null,
    },
  });
  revalidatePath(`/live-classes/${liveClassId}`);
  redirect(`/live-classes/${liveClassId}?message=posted`);
}
