import { z } from "zod";

export const emailSchema = z.string().trim().email().max(254);

export const registrationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: emailSchema,
  password: z.string().min(12).max(128),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const courseSchema = z.object({
  title: z.string().trim().min(4).max(160),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(180)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  category: z.string().trim().min(2).max(80),
  level: z.string().trim().min(2).max(40),
  durationMinutes: z.coerce.number().int().min(1).max(100000),
  priceCents: z.coerce.number().int().min(0).max(100000000),
  currency: z.string().trim().length(3).transform((value) => value.toUpperCase()),
  description: z.string().trim().min(20).max(5000),
  imageUrl: z.union([
    z.literal(""),
    z
      .string()
      .url()
      .max(1000)
      .refine((value) => /^https?:\/\//i.test(value), "Use an HTTP or HTTPS image URL."),
  ]),
  published: z.boolean(),
  lessons: z
    .string()
    .trim()
    .min(1)
    .max(20000)
    .superRefine((value, context) => {
      const lines = value.split("\n").map((line) => line.trim()).filter(Boolean);
      if (lines.length > 50) {
        context.addIssue({ code: "custom", message: "Add no more than 50 lessons." });
      }
      if (
        lines.some((line) => {
          const parts = line.split("|");
          const title = parts[0]?.trim() ?? "";
          const content = parts[1]?.trim() ?? "";
          const videoUrl = parts[2]?.trim() ?? "";
          const audioUrl = parts[3]?.trim() ?? "";
          const transcript = parts[4]?.trim() ?? "";
          return (
            parts.length < 2 ||
            parts.length > 5 ||
            title.length > 160 ||
            content.length === 0 ||
            content.length > 3000 ||
            ![videoUrl, audioUrl].every((url) => !url || (/^https?:\/\//i.test(url) && url.length <= 1000)) ||
            transcript.length > 5000
          );
        })
      ) {
        context.addIssue({
          code: "custom",
          message: "Each lesson needs a title and content; optional video URL, audio URL and transcript follow | separators.",
        });
      }
    })
    .transform((value) =>
      value
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [title, content, videoUrl = "", audioUrl = "", transcript = ""] = line.split("|");
          return {
            title: title.trim(),
            content: content.trim(),
            videoUrl: videoUrl.trim() || null,
            audioUrl: audioUrl.trim() || null,
            transcript: transcript.trim() || null,
          };
        }),
    ),
});

export const trainingRequestSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: emailSchema,
    phone: z.string().trim().max(40),
    trainingType: z.enum(["ONE_ON_ONE", "GROUP"]),
    topic: z.string().trim().min(2).max(120),
    preferredLanguage: z.string().trim().min(2).max(60),
    deliveryMode: z.enum(["ONLINE", "ONSITE", "HYBRID"]),
    preferredDate: z.coerce.date(),
    preferredTime: z.enum(["09:00", "11:00", "14:00", "FLEXIBLE"]),
    durationMinutes: z.coerce.number().int().min(30).max(480),
    location: z.string().trim().max(250),
    preferredInstructorId: z.string().max(100),
    participants: z.union([z.literal(""), z.coerce.number().int().min(2).max(10000)]),
    notes: z.string().trim().max(3000),
  })
  .refine((value) => value.preferredDate >= new Date(new Date().toDateString()), {
    path: ["preferredDate"],
    message: "Choose today or a future date.",
  })
  .refine(
    (value) => value.trainingType !== "GROUP" || typeof value.participants === "number",
    { path: ["participants"], message: "Enter the number of participants." },
  )
  .refine(
    (value) => value.deliveryMode === "ONLINE" || value.location.length > 0,
    { path: ["location"], message: "Enter the training location." },
  );

export const trainerApplicationSchema = z.object({
  phone: z.string().trim().min(5).max(40),
  location: z.string().trim().min(2).max(160),
  experienceYears: z.coerce.number().int().min(0).max(60),
  expertise: z.string().trim().min(30).max(5000),
  qualifications: z.string().trim().min(5).max(3000),
  languages: z
    .string()
    .trim()
    .min(2)
    .max(300)
    .transform((value) =>
      [...new Set(value.split(",").map((language) => language.trim()).filter(Boolean))],
    )
    .refine((languages) => languages.length > 0 && languages.length <= 20),
  profileUrl: z.union([
    z.literal(""),
    z
      .string()
      .url()
      .max(1000)
      .refine((value) => /^https?:\/\//i.test(value), "Use an HTTP or HTTPS profile link."),
  ]),
});

export const quizSchema = z.object({
  courseId: z.string().min(1).max(100),
  title: z.string().trim().min(3).max(180),
  passingScore: z.coerce.number().int().min(1).max(100),
  published: z.boolean(),
  questions: z
    .string()
    .trim()
    .min(1)
    .max(30000)
    .superRefine((value, context) => {
      const lines = value.split("\n").map((line) => line.trim()).filter(Boolean);
      if (lines.length < 1 || lines.length > 50) {
        context.addIssue({ code: "custom", message: "Add between 1 and 50 questions." });
      }
      if (lines.some((line) => {
        const [prompt, answers = "", correctIndex = ""] = line.split("|");
        const options = answers.split(";").map((option) => option.trim()).filter(Boolean);
        const correct = Number(correctIndex.trim());
        return prompt.trim().length < 5 || options.length < 2 || options.length > 6 ||
          !Number.isInteger(correct) || correct < 1 || correct > options.length;
      })) {
        context.addIssue({
          code: "custom",
          message: "Use one line per question: prompt | answer 1;answer 2 | correct answer number.",
        });
      }
    })
    .transform((value) =>
      value
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [prompt, answers = "", correctIndex = "", explanation = ""] = line.split("|");
          return {
            prompt: prompt.trim(),
            options: answers.split(";").map((option) => option.trim()).filter(Boolean),
            correctIndex: Number(correctIndex.trim()) - 1,
            explanation: explanation.trim() || null,
          };
        }),
    ),
});

export const resourceSchema = z.object({
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().max(2000),
  type: z.enum(["PDF", "AUDIO", "VIDEO", "DOCUMENT", "LINK", "ARTICLE"]),
  url: z.string().url().max(1000).refine((value) => /^https?:\/\//i.test(value)),
  category: z.string().trim().max(80),
  courseId: z.string().max(100),
  lessonId: z.string().max(100),
  published: z.boolean(),
});

export const availabilitySchema = z.object({
  weekday: z.coerce.number().int().min(0).max(6),
  startTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  deliveryMode: z.enum(["ONLINE", "ONSITE", "HYBRID"]),
  location: z.string().trim().max(160),
});

export const shopProductSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(20).max(3000),
  category: z.enum(["COFFEE", "COFFEE_BEANS", "SUPPLIES", "SEEDLINGS", "OTHER"]),
  priceCents: z.coerce.number().int().min(1).max(200_000).transform((value) => value * 100),
  currency: z.string().trim().length(3).transform((value) => value.toUpperCase()),
  imageUrl: z.union([
    z.literal(""),
    z.string().url().max(1000).refine((value) => /^https?:\/\//i.test(value)),
  ]),
  sellerLocation: z.string().trim().min(2).max(160),
});

export const shopOrderSchema = z.object({
  productId: z.string().trim().min(1).max(100),
  quantity: z.coerce.number().int().min(1).max(100),
  phone: z.string().trim().min(5).max(40),
  deliveryLocation: z.string().trim().min(3).max(250),
  notes: z.string().trim().max(1000),
});
