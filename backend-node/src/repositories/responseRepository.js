export function createResponseRepository(prisma) {
  return {
    findById(id, db = prisma) {
      return db.response.findUnique({ where: { id: Number(id) } });
    },
    findAll(db = prisma) {
      return db.response.findMany({ orderBy: { id: "desc" } });
    },
    findBySessionId(sessionId, db = prisma) {
      return db.response.findMany({
        where: { sessionId: Number(sessionId) },
        orderBy: { id: "asc" },
      });
    },
    create(data, db = prisma) {
      return db.response.create({ data });
    },
    update(id, data, db = prisma) {
      return db.response.update({ where: { id: Number(id) }, data });
    },
    delete(id, db = prisma) {
      return db.response.delete({ where: { id: Number(id) } });
    },
  };
}
