export function createDoctorRepository(prisma) {
  return {
    findById(id, db = prisma) {
      return db.doctor.findUnique({ where: { id: Number(id) } });
    },
    findAll(db = prisma) {
      return db.doctor.findMany({ orderBy: { id: "asc" } });
    },
    findFirstActiveByDepartment(department, db = prisma) {
      return db.doctor.findFirst({
        where: {
          department: { equals: department, mode: "insensitive" },
          isActive: true,
        },
        orderBy: { id: "asc" },
      });
    },
    create(data, db = prisma) {
      return db.doctor.create({ data });
    },
    update(id, data, db = prisma) {
      return db.doctor.update({ where: { id: Number(id) }, data });
    },
    delete(id, db = prisma) {
      return db.doctor.delete({ where: { id: Number(id) } });
    },
  };
}
