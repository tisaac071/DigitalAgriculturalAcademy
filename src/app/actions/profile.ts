"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

const profileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  location: z.string().trim().max(160),
  preferredLanguage: z.enum(["English", "Luganda", "Runyakitara", "Lumasaba", "Lugbara", "Swahili"]),
  interests: z.string().max(500),
  avatarUrl: z.union([
    z.literal(""),
    z.string().url().max(1000).refine((value) => /^https?:\/\//i.test(value)),
  ]),
});

export async function updateProfile(formData: FormData) {
  const user = await requireUser();
  const parsed = profileSchema.safeParse({
    name: formData.get("name"),
    location: formData.get("location") ?? "",
    preferredLanguage: formData.get("preferredLanguage"),
    interests: formData.get("interests") ?? "",
    avatarUrl: formData.get("avatarUrl") ?? "",
  });
  if (!parsed.success) redirect("/profile?error=invalid");
  await db.user.update({
    where: { id: user.id },
    data: {
      name: parsed.data.name,
      location: parsed.data.location || null,
      preferredLanguage: parsed.data.preferredLanguage,
      interests: [...new Set(parsed.data.interests.split(",").map((item) => item.trim()).filter(Boolean))],
      avatarUrl: parsed.data.avatarUrl || null,
    },
  });
  revalidatePath("/profile");
  revalidatePath("/dashboard");
  redirect("/profile?saved=1");
}
