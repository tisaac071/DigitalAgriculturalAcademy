"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

const languages = ["English", "Luganda", "Runyakitara", "Lumasaba", "Lugbara", "Swahili"] as const;

export async function changeLanguage(formData: FormData) {
  const language = String(formData.get("language") ?? "");
  if (!languages.some((item) => item === language)) redirect("/?error=language");
  const cookieStore = await cookies();
  cookieStore.set("daa_language", language, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  const user = await getCurrentUser();
  if (user) {
    await db.user.update({ where: { id: user.id }, data: { preferredLanguage: language } });
  }
  revalidatePath("/", "layout");
  redirect("/courses");
}
