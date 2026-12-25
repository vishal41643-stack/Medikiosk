export function createPatientRepository(prisma) {
  return {
    findById(id, db = prisma) {
      return db.patient.findUnique({ where: { id: Number(id) } });
    },
    findByAadhaar(aadhaar, db = prisma) {
      return db.patient.findUnique({ where: { aadhaar } });
    },
    findAll(db = prisma) {
      return db.patient.findMany({ orderBy: { id: "desc" } });
    },
    create(data, db = prisma) {
      return db.patient.create({ data });
    },
    update(id, data, db = prisma) {
      return db.patient.update({ where: { id: Number(id) }, data });
    },
    delete(id, db = prisma) {
      return db.patient.delete({ where: { id: Number(id) } });
    },
    findOtherWithAadhaar(aadhaar, excludePatientId, db = prisma) {
      return db.patient.findFirst({
        where: {
          aadhaar,
          id: { not: Number(excludePatientId) },
        },
      });
    },
  };
}
