export function createDocumentRepository(prisma) {
  return {
    findById(id, db = prisma) {
      return db.document.findUnique({ where: { id: Number(id) } });
    },
    findAll(db = prisma) {
      return db.document.findMany({ orderBy: { id: "desc" } });
    },
    findCompletedBySessionId(sessionId, db = prisma) {
      return db.document.findMany({
        where: {
          sessionId: Number(sessionId),
          processingStatus: "completed",
        },
        orderBy: { id: "asc" },
      });
    },
    create(data, db = prisma) {
      return db.document.create({ data });
    },
    update(id, data, db = prisma) {
      return db.document.update({ where: { id: Number(id) }, data });
    },
    delete(id, db = prisma) {
      return db.document.delete({ where: { id: Number(id) } });
    },
  };
}
