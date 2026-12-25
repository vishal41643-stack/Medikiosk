export function createConsentRepository(prisma) {
  return {
    findBySessionId(sessionId, db = prisma) {
      return db.consent.findUnique({ where: { sessionId: Number(sessionId) } });
    },
    create(data, db = prisma) {
      return db.consent.create({ data });
    },
    revoke(sessionId, revokedAt = new Date(), db = prisma) {
      return db.consent.update({
        where: { sessionId: Number(sessionId) },
        data: { revoked: true, revokedAt },
      });
    },
  };
}
