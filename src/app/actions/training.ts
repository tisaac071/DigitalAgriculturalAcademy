"use server";

import { redirect } from "next/navigation";
import { sendTransactionalEmail } from "@/lib/email";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { trainingRequestSchema } from "@/lib/validation";

export async function submitTrainingRequest(formData: FormData) {
  const parsed = trainingRequestSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    phone: formData.get("phone") ?? "",
    trainingType: formData.get("trainingType"),
    topic: formData.get("topic"),
    preferredLanguage: formData.get("preferredLanguage"),
    deliveryMode: formData.get("deliveryMode"),
    preferredDate: formData.get("preferredDate"),
    preferredTime: formData.get("preferredTime"),
    durationMinutes: formData.get("durationMinutes"),
    location: formData.get("location") ?? "",
    preferredInstructorId: formData.get("preferredInstructorId") ?? "",
    participants: formData.get("participants") ?? "",
    notes: formData.get("notes") ?? "",
  });
  if (!parsed.success) redirect("/training?error=invalid");

  const user = await getCurrentUser();
  const input = parsed.data;
  if (input.preferredInstructorId) {
    const instructor = await db.user.findFirst({
      where: {
        id: input.preferredInstructorId,
        role: "INSTRUCTOR",
        active: true,
        trainerApplication: { status: "APPROVED" },
      },
      select: { id: true },
    });
    if (!instructor) redirect("/training?error=instructor");
    if (input.preferredTime !== "FLEXIBLE") {
      const slot = await db.instructorAvailability.findFirst({
        where: {
          instructorId: instructor.id,
          weekday: input.preferredDate.getUTCDay(),
          startTime: { lte: input.preferredTime },
          endTime: { gt: input.preferredTime },
          active: true,
          deliveryMode: input.deliveryMode,
        },
        select: { id: true },
      });
      if (!slot) redirect("/training?error=slot");
    }
  }
  await db.trainingRequest.create({
    data: {
      userId: user?.id,
      name: input.name,
      email: input.email.toLowerCase(),
      phone: input.phone || null,
      trainingType: input.trainingType,
      topic: input.topic,
      preferredLanguage: input.preferredLanguage,
      deliveryMode: input.deliveryMode,
      preferredDate: input.preferredDate,
      preferredTime: input.preferredTime,
      durationMinutes: input.durationMinutes,
      location: input.location || null,
      preferredInstructorId: input.preferredInstructorId || null,
      participants: typeof input.participants === "number" ? input.participants : null,
      notes: input.notes || null,
    },
  });
  await sendTransactionalEmail({
    userId: user?.id,
    recipient: input.email.toLowerCase(),
    subject: "We received your academy training request",
    body: `Hello ${input.name},\n\nThe Digital Agricultural Academy received your ${input.trainingType === "GROUP" ? "group" : "one-on-one"} training request for ${input.topic}. Our team will review availability and contact you with the next steps.\n`,
  });
  redirect("/training?submitted=1");
}
