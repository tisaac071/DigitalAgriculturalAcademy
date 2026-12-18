"use server";

import { Prisma } from "@prisma/client";
import { compare, hash } from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSession, destroySession } from "@/lib/auth";
import { loginSchema, registrationSchema } from "@/lib/validation";

export async function register(formData: FormData) {
  const parsed = registrationSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) redirect("/register?error=invalid");

  const { name, email, password } = parsed.data;
  const passwordHash = await hash(password, 12);
  let user;
  try {
    user = await db.user.create({
      data: { name, email: email.toLowerCase(), passwordHash },
      select: { id: true },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      redirect("/register?error=exists");
    }
    throw error;
  }

  await createSession(user.id);
  redirect("/dashboard");
}

export async function logIn(formData: FormData) {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) redirect("/login?error=invalid");

  const user = await db.user.findUnique({
    where: { email: parsed.data.email.toLowerCase() },
    select: { id: true, passwordHash: true, active: true, role: true },
  });
  if (!user || !user.active || !(await compare(parsed.data.password, user.passwordHash))) {
    redirect("/login?error=credentials");
  }

  await createSession(user.id);
  redirect(user.role === "ADMIN" ? "/admin" : "/dashboard");
}

export async function signOut() {
  await destroySession();
  redirect("/");
}
