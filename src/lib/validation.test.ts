import assert from "node:assert/strict";
import test from "node:test";
import {
  courseSchema,
  shopOrderSchema,
  shopProductSchema,
  trainerApplicationSchema,
  trainingRequestSchema,
} from "@/lib/validation";
import { formatCoursePrice } from "@/lib/format";

test("trainer application requires competence details and normalizes languages", () => {
  const result = trainerApplicationSchema.safeParse({
    phone: "+256 700 000 000",
    location: "Mbale",
    experienceYears: "8",
    expertise: "Coffee production, pruning, soil fertility and farmer field demonstrations.",
    qualifications: "Agricultural extension diploma and eight years supporting farmer groups.",
    languages: "English, Luganda, English",
    profileUrl: "",
  });

  assert.equal(result.success, true);
  if (result.success) {
    assert.deepEqual(result.data.languages, ["English", "Luganda"]);
    assert.equal(result.data.experienceYears, 8);
  }
});

test("trainer application rejects missing expertise", () => {
  const result = trainerApplicationSchema.safeParse({
    phone: "+256 700 000 000",
    location: "Mbale",
    experienceYears: "8",
    expertise: "Coffee",
    qualifications: "Agricultural extension diploma",
    languages: "English",
    profileUrl: "",
  });

  assert.equal(result.success, false);
});

test("course authoring rejects lesson lines without title-content separator", () => {
  const result = courseSchema.safeParse({
    title: "Coffee Farming Basics",
    slug: "coffee-farming-basics",
    category: "Coffee",
    level: "Beginner",
    durationMinutes: "90",
    priceCents: "0",
    currency: "UGX",
    description: "Learn practical foundations for starting a healthy coffee garden.",
    imageUrl: "",
    published: false,
    lessons: "Choose a site without lesson details",
  });

  assert.equal(result.success, false);
});

test("group training requests require a participant count", () => {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const result = trainingRequestSchema.safeParse({
    name: "Farmer Group",
    email: "group@example.org",
    phone: "",
    trainingType: "GROUP",
    topic: "Coffee farming",
    preferredLanguage: "English",
    deliveryMode: "ONSITE",
    preferredDate: tomorrow,
    preferredTime: "09:00",
    durationMinutes: "60",
    location: "Mbale",
    preferredInstructorId: "",
    participants: "",
    notes: "",
  });

  assert.equal(result.success, false);
});

test("shop product prices are entered in shillings and stored as minor units", () => {
  const result = shopProductSchema.safeParse({
    title: "Coffee seedlings",
    description: "Healthy, established coffee seedlings ready for transplanting.",
    category: "SEEDLINGS",
    priceCents: "12000",
    currency: "ugx",
    imageUrl: "",
    sellerLocation: "Mbale",
  });

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.priceCents, 1_200_000);
    assert.equal(result.data.currency, "UGX");
  }
});

test("shop orders reject quantities outside the supported range", () => {
  const result = shopOrderSchema.safeParse({
    productId: "product-1",
    quantity: "101",
    phone: "+256 700 000 000",
    deliveryLocation: "Mbale",
    notes: "",
  });

  assert.equal(result.success, false);
});

test("course prices include an approximate USD equivalent using the supplied exchange rate", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({
    result: "success",
    rates: { USD: 1, UGX: 3600 },
  });
  try {
    const formatted = await formatCoursePrice(4_500_000, "UGX");
    assert.match(formatted, /USD\D*12\.50/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
