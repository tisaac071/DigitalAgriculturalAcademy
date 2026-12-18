"use server";

import { Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { availabilitySchema } from "@/lib/validation";

export async function addInstructorAvailability(formData: FormData) {
  const instructor = await requireRole(Role.INSTRUCTOR);
  const parsed = availabilitySchema.safeParse({
    weekday: formData.get("weekday"),
    startTime: formData.get("startTime"),
    endTime: formData.get("endTime"),
    deliveryMode: formData.get("deliveryMode"),
    location: formData.get("location") ?? "",
  });
  if (!parsed.success || parsed.data.startTime >= parsed.data.endTime) {
    redirect("/instructor/schedule?error=invalid");
  }
  if (parsed.data.deliveryMode !== "ONLINE" && !parsed.data.location) {
    redirect("/instructor/schedule?error=location");
  }
  await db.instructorAvailability.create({
    data: { ...parsed.data, location: parsed.data.location || null, instructorId: instructor.id },
  });
  revalidatePath("/instructor/schedule");
  revalidatePath("/instructors");
  revalidatePath("/training");
  redirect("/instructor/schedule?saved=1");
}

export async function removeInstructorAvailability(formData: FormData) {
  const instructor = await requireRole(Role.INSTRUCTOR);
  const id = String(formData.get("availabilityId") ?? "");
  if (!id) redirect("/instructor/schedule?error=invalid");
  await db.instructorAvailability.deleteMany({
    where: { id, instructorId: instructor.id },
  });
  revalidatePath("/instructor/schedule");
  revalidatePath("/instructors");
  revalidatePath("/training");
  redirect("/instructor/schedule?deleted=1");
}
