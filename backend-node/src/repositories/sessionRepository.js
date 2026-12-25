export function createSessionRepository(prisma) {
  return {
    findById(id, db = prisma) {
      return db.session.findUnique({ where: { id: Number(id) } });
    },
    findAll(db = prisma) {
      return db.session.findMany({ orderBy: { id: "desc" } });
    },
    findByDoctorId(doctorId, db = prisma) {
      return db.session.findMany({
        where: { doctorId: Number(doctorId) },
        orderBy: { id: "desc" },
      });
    },
    findActiveAssignedToDoctor(patientId, doctorId, db = prisma) {
      return db.session.findFirst({
        where: {
          patientId: Number(patientId),
          doctorId: Number(doctorId),
          status: "active",
        },
      });
    },
    create(data, db = prisma) {
      return db.session.create({ data });
    },
    update(id, data, db = prisma) {
      return db.session.update({ where: { id: Number(id) }, data });
    },
    delete(id, db = prisma) {
      return db.session.delete({ where: { id: Number(id) } });
    },
    findCaseReview(sessionId, doctorId, db = prisma) {
      return db.session.findFirst({
        where: {
          id: Number(sessionId),
          doctorId: Number(doctorId),
        },
        include: {
          patient: true,
          responses: { orderBy: { id: "asc" } },
          documents: { orderBy: { id: "asc" } },
          summary: true,
        },
      });
    },
  };
}
