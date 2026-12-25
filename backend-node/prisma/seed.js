import argon2 from "argon2";
import { PrismaClient } from "@prisma/client";

/**
 * Ensure default active physicians exist for General Medicine and AYUSH departments,
 * matching the existing MediKiosk startup bootstrap behavior.
 */
export async function seedDefaultDoctors(prisma) {
  const hasGeneral = await prisma.doctor.findFirst({
    where: {
      department: { equals: "General Medicine", mode: "insensitive" },
      isActive: true,
    },
  });

  const hasAyush = await prisma.doctor.findFirst({
    where: {
      department: { equals: "AYUSH", mode: "insensitive" },
      isActive: true,
    },
  });

  if (!hasGeneral) {
    await prisma.doctor.create({
      data: {
        name: "Dr. Rajesh Sharma",
        specialization: "General Medicine",
        department: "General Medicine",
        passwordHash: await argon2.hash("doctor123"),
        role: "physician",
        isActive: true,
      },
    });
  }

  if (!hasAyush) {
    await prisma.doctor.create({
      data: {
        name: "Dr. Ananya Verma",
        specialization: "AYUSH (Ayurveda)",
        department: "AYUSH",
        passwordHash: await argon2.hash("doctor123"),
        role: "physician",
        isActive: true,
      },
    });
  }
}

// Allow standalone execution: `node prisma/seed.js`
const isMain =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"));

if (isMain) {
  const prisma = new PrismaClient();
  seedDefaultDoctors(prisma)
    .then(() => {
      console.log("Default MediKiosk doctors seeded successfully.");
    })
    .catch((err) => {
      console.error("Failed to seed doctors:", err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
