import { PrismaClient, Role } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

const courses = [
  {
    title: "Introduction to Coffee Farming",
    slug: "introduction-to-coffee-farming",
    category: "Coffee",
    level: "Beginner",
    durationMinutes: 90,
    priceCents: 0,
    description:
      "Understand coffee varieties, growing conditions and the foundations of a productive coffee garden.",
    imageUrl:
      "https://images.unsplash.com/photo-1447933601403-0c6688de566e?auto=format&fit=crop&w=1200&q=80",
    lessons: [
      ["Getting started with coffee", "Explore the main coffee varieties and how coffee supports farming communities."],
      ["Climate and growing conditions", "Learn how rainfall, shade, altitude and temperature affect coffee plants."],
      ["Planning a coffee garden", "Use a simple site checklist before establishing a coffee garden."],
    ],
  },
  {
    title: "Coffee Farming in Tropical Soils",
    slug: "coffee-farming-in-tropical-soils",
    category: "Coffee",
    level: "Beginner",
    durationMinutes: 180,
    priceCents: 4500000,
    description:
      "A practical programme covering site selection, soil preparation, planting and early farm care.",
    imageUrl:
      "https://images.unsplash.com/photo-1523348837708-15d4a09cfac2?auto=format&fit=crop&w=1200&q=80",
    lessons: [
      ["Choosing a suitable site", "Assess slope, drainage, shade and access to water before planting."],
      ["Preparing the soil", "Observe soil structure and prepare planting holes with locally appropriate organic matter."],
      ["Planting and spacing", "Plan rows and spacing to support healthy growth and farm access."],
      ["Early crop care", "Create a simple routine for mulching, weed control and plant monitoring."],
    ],
  },
  {
    title: "Soil Health & Fertility Management",
    slug: "soil-health-and-fertility-management",
    category: "Soil Health",
    level: "Intermediate",
    durationMinutes: 135,
    priceCents: 3000000,
    description:
      "Build healthy soils through observation, organic matter and responsible nutrient management.",
    imageUrl:
      "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80",
    lessons: [
      ["Reading your soil", "Observe texture, structure, drainage and biological activity in the field."],
      ["Building organic matter", "Compare mulching, composting and cover cropping for local conditions."],
      ["Planning soil improvement", "Keep a seasonal record of soil observations and management actions."],
    ],
  },
  {
    title: "Integrated Pest & Disease Management",
    slug: "integrated-pest-and-disease-management",
    category: "Crop Management",
    level: "Intermediate",
    durationMinutes: 120,
    priceCents: 3500000,
    description:
      "Identify crop health challenges and learn prevention-led, locally appropriate management principles.",
    imageUrl:
      "https://images.unsplash.com/photo-1499529112087-3cb3b73cec95?auto=format&fit=crop&w=1200&q=80",
    lessons: [
      ["Regular crop scouting", "Use a consistent observation routine to identify changes early."],
      ["Prevention and thresholds", "Consider crop health, beneficial organisms and local expert advice before acting."],
      ["Recording interventions", "Document observations, decisions and outcomes for future seasons."],
    ],
  },
  {
    title: "Farm Business & Record Keeping",
    slug: "farm-business-and-record-keeping",
    category: "Agribusiness",
    level: "Beginner",
    durationMinutes: 150,
    priceCents: 4000000,
    description:
      "Understand farm costs, records, planning and practical business decisions.",
    imageUrl:
      "https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=1200&q=80",
    lessons: [
      ["Why farm records matter", "Connect clear records with planning, learning and business decisions."],
      ["Tracking costs and sales", "Use a simple record to track farm income and expenses."],
      ["Planning the season", "Set realistic goals and review results at the end of the season."],
    ],
  },
  {
    title: "Coffee Harvest & Post-harvest Quality",
    slug: "coffee-harvest-and-post-harvest-quality",
    category: "Coffee",
    level: "Advanced",
    durationMinutes: 120,
    priceCents: 3500000,
    description:
      "Explore harvesting, handling, processing, drying and quality management.",
    imageUrl:
      "https://images.unsplash.com/photo-1559525839-b184a4d698c7?auto=format&fit=crop&w=1200&q=80",
    lessons: [
      ["Harvesting at the right stage", "Recognise ripe cherries and plan careful harvesting."],
      ["Handling and processing", "Review the steps that protect quality after harvest."],
      ["Drying and storage", "Understand clean drying surfaces and safe storage practices."],
    ],
  },
];

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword || adminPassword.length < 12) {
    throw new Error(
      "Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters) before seeding.",
    );
  }

  const existingAdminEmail = await prisma.user.findUnique({
    where: { email: adminEmail },
    select: { role: true },
  });
  if (existingAdminEmail && existingAdminEmail.role !== Role.ADMIN) {
    throw new Error(
      "ADMIN_EMAIL is already registered as a non-administrator account. Configure a separate server-side email before seeding.",
    );
  }

  const adminPasswordHash = await hash(adminPassword, 12);
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: "Academy Administrator",
      email: adminEmail,
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
    },
  });

  for (const course of courses) {
    const { lessons, ...courseData } = course;
    const savedCourse = await prisma.course.upsert({
      where: { slug: course.slug },
      update: {},
      create: { ...courseData, published: true },
    });

    for (const [position, [title, content]] of lessons.entries()) {
      await prisma.lesson.upsert({
        where: { courseId_position: { courseId: savedCourse.id, position } },
        update: {},
        create: {
        title,
        content,
        position,
        courseId: savedCourse.id,
        },
      });
    }
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exitCode = 1;
  });
