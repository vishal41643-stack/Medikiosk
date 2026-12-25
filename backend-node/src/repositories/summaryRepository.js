export function createSummaryRepository(prisma) {
  return {
    findById(id, db = prisma) {
      return db.summary.findUnique({ where: { id: Number(id) } });
    },
    findBySessionId(sessionId, db = prisma) {
      return db.summary.findUnique({ where: { sessionId: Number(sessionId) } });
    },
    findAll(db = prisma) {
      return db.summary.findMany({ orderBy: { id: "desc" } });
    },
    create(data, db = prisma) {
      return db.summary.create({ data });
    },
    upsertBySessionId(sessionId, content, db = prisma) {
      return db.summary.upsert({
        where: { sessionId: Number(sessionId) },
        create: {
          sessionId: Number(sessionId),
          content,
          status: "draft",
        },
        update: {
          content,
          status: "draft",
          reviewedById: null,
          reviewedAt: null,
        },
      });
    },
    update(id, data, db = prisma) {
      return db.summary.update({ where: { id: Number(id) }, data });
    },
    delete(id, db = prisma) {
      return db.summary.delete({ where: { id: Number(id) } });
    },
  };
}
