import { PrismaClient } from "@prisma/client";
import { logger } from "./logger.js";

let prismaInstance = null;

export function getPrismaClient() {
  if (!prismaInstance) {
    prismaInstance = new PrismaClient({
      log: [
        { emit: "event", level: "error" },
        { emit: "event", level: "warn" },
      ],
    });

    prismaInstance.$on("error", (event) => {
      logger.error({ msg: "Prisma error event", target: event.target });
    });

    prismaInstance.$on("warn", (event) => {
      logger.warn({ msg: "Prisma warning event", target: event.target });
    });
  }

  return prismaInstance;
}

export async function checkDatabaseHealth(prisma = getPrismaClient()) {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || "Database unavailable" };
  }
}

export async function disconnectDatabase() {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
}
