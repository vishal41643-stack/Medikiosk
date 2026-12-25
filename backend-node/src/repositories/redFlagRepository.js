export function createRedFlagRepository(prisma) {
  return {
    create(data, db = prisma) {
      return db.redFlag.create({ data });
    },
    findBySessionId(sessionId, db = prisma) {
      return db.redFlag.findMany({
        where: { sessionId: Number(sessionId) },
        orderBy: { id: "asc" },
      });
    },
  };
}
