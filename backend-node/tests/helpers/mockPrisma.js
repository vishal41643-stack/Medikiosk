/**
 * Deterministic in-memory Prisma test double implementing the query subset
 * used across repositories, auth middleware, and controllers.
 */
export function createMockPrisma() {
  const counters = {
    patient: 1,
    doctor: 1,
    session: 1,
    consent: 1,
    response: 1,
    document: 1,
    summary: 1,
    redFlag: 1,
    auditLog: 1,
  };

  const tables = {
    patients: [],
    doctors: [],
    sessions: [],
    consents: [],
    responses: [],
    documents: [],
    summaries: [],
    redFlags: [],
    auditLogs: [],
  };

  function makeNotFoundError(msg = "Record not found") {
    const err = new Error(msg);
    err.code = "P2025";
    return err;
  }

  function makeUniqueError(msg = "Unique constraint failed") {
    const err = new Error(msg);
    err.code = "P2002";
    return err;
  }

  function matchWhere(row, where = {}) {
    return Object.entries(where).every(([k, cond]) => {
      const val = row[k];
      if (cond && typeof cond === "object" && !Array.isArray(cond) && !(cond instanceof Date)) {
        if ("not" in cond) {
          return val !== cond.not;
        }
        if ("equals" in cond) {
          if (cond.mode === "insensitive" && typeof val === "string" && typeof cond.equals === "string") {
            return val.toLowerCase() === cond.equals.toLowerCase();
          }
          return val === cond.equals;
        }
      }
      return val === cond;
    });
  }

  function sortRows(rows, orderBy) {
    if (!orderBy) return rows;
    const [key, dir] = Object.entries(orderBy)[0];
    return [...rows].sort((a, b) => {
      if (a[key] < b[key]) return dir === "desc" ? 1 : -1;
      if (a[key] > b[key]) return dir === "desc" ? -1 : 1;
      return 0;
    });
  }

  const db = {
    _tables: tables,

    async $connect() {},
    async $disconnect() {},
    async $queryRaw() {
      return [{ "?column?": 1 }];
    },
    async $transaction(fn) {
      return fn(db);
    },

    patient: {
      async findUnique({ where }) {
        return tables.patients.find((p) => matchWhere(p, where)) ?? null;
      },
      async findFirst({ where }) {
        return tables.patients.find((p) => matchWhere(p, where)) ?? null;
      },
      async findMany({ orderBy } = {}) {
        return sortRows(tables.patients, orderBy);
      },
      async create({ data }) {
        if (tables.patients.some((p) => p.aadhaar === data.aadhaar)) {
          throw makeUniqueError("aadhaar");
        }
        const row = {
          id: counters.patient++,
          name: data.name,
          age: data.age,
          gender: data.gender,
          aadhaar: data.aadhaar,
          createdAt: new Date(),
        };
        tables.patients.push(row);
        return row;
      },
      async update({ where, data }) {
        const idx = tables.patients.findIndex((p) => matchWhere(p, where));
        if (idx === -1) throw makeNotFoundError();
        tables.patients[idx] = { ...tables.patients[idx], ...data };
        return tables.patients[idx];
      },
      async delete({ where }) {
        const idx = tables.patients.findIndex((p) => matchWhere(p, where));
        if (idx === -1) throw makeNotFoundError();
        const [removed] = tables.patients.splice(idx, 1);
        return removed;
      },
    },

    doctor: {
      async findUnique({ where }) {
        return tables.doctors.find((d) => matchWhere(d, where)) ?? null;
      },
      async findFirst({ where, orderBy } = {}) {
        const matched = sortRows(
          tables.doctors.filter((d) => matchWhere(d, where)),
          orderBy
        );
        return matched[0] ?? null;
      },
      async findMany({ orderBy } = {}) {
        return sortRows(tables.doctors, orderBy);
      },
      async create({ data }) {
        const row = {
          id: counters.doctor++,
          name: data.name,
          specialization: data.specialization ?? null,
          department: data.department ?? null,
          passwordHash: data.passwordHash ?? null,
          role: data.role ?? "physician",
          isActive: data.isActive ?? true,
          createdAt: new Date(),
        };
        tables.doctors.push(row);
        return row;
      },
      async update({ where, data }) {
        const idx = tables.doctors.findIndex((d) => matchWhere(d, where));
        if (idx === -1) throw makeNotFoundError();
        tables.doctors[idx] = { ...tables.doctors[idx], ...data };
        return tables.doctors[idx];
      },
      async delete({ where }) {
        const idx = tables.doctors.findIndex((d) => matchWhere(d, where));
        if (idx === -1) throw makeNotFoundError();
        if (tables.sessions.some((s) => s.doctorId === tables.doctors[idx].id)) {
          const fkErr = new Error("Foreign key constraint");
          fkErr.code = "P2003";
          throw fkErr;
        }
        const [removed] = tables.doctors.splice(idx, 1);
        return removed;
      },
    },

    session: {
      async findUnique({ where }) {
        return tables.sessions.find((s) => matchWhere(s, where)) ?? null;
      },
      async findFirst({ where, include } = {}) {
        const found = tables.sessions.find((s) => matchWhere(s, where)) ?? null;
        if (!found || !include) return found;
        return {
          ...found,
          patient: include.patient
            ? tables.patients.find((p) => p.id === found.patientId) ?? null
            : undefined,
          responses: include.responses
            ? sortRows(
                tables.responses.filter((r) => r.sessionId === found.id),
                { id: "asc" }
              )
            : undefined,
          documents: include.documents
            ? sortRows(
                tables.documents.filter((d) => d.sessionId === found.id),
                { id: "asc" }
              )
            : undefined,
          summary: include.summary
            ? tables.summaries.find((sm) => sm.sessionId === found.id) ?? null
            : undefined,
        };
      },
      async findMany({ where, orderBy } = {}) {
        const rows = where
          ? tables.sessions.filter((s) => matchWhere(s, where))
          : tables.sessions;
        return sortRows(rows, orderBy);
      },
      async create({ data }) {
        const now = new Date();
        const row = {
          id: counters.session++,
          patientId: data.patientId,
          doctorId: data.doctorId ?? null,
          status: data.status ?? "active",
          sessionTokenHash: data.sessionTokenHash ?? null,
          sessionTokenExpiresAt: data.sessionTokenExpiresAt ?? null,
          dialogueState: data.dialogueState ?? null,
          createdAt: now,
          updatedAt: now,
        };
        tables.sessions.push(row);
        return row;
      },
      async update({ where, data }) {
        const idx = tables.sessions.findIndex((s) => matchWhere(s, where));
        if (idx === -1) throw makeNotFoundError();
        tables.sessions[idx] = {
          ...tables.sessions[idx],
          ...data,
          updatedAt: new Date(),
        };
        return tables.sessions[idx];
      },
      async delete({ where }) {
        const idx = tables.sessions.findIndex((s) => matchWhere(s, where));
        if (idx === -1) throw makeNotFoundError();
        const [removed] = tables.sessions.splice(idx, 1);
        return removed;
      },
    },

    consent: {
      async findUnique({ where }) {
        return tables.consents.find((c) => matchWhere(c, where)) ?? null;
      },
      async create({ data }) {
        if (tables.consents.some((c) => c.sessionId === data.sessionId)) {
          throw makeUniqueError("sessionId");
        }
        const row = {
          id: counters.consent++,
          sessionId: data.sessionId,
          captureConsent: Boolean(data.captureConsent),
          sharingConsent: Boolean(data.sharingConsent),
          language: data.language ?? null,
          revoked: Boolean(data.revoked ?? false),
          revokedAt: data.revokedAt ?? null,
          createdAt: new Date(),
        };
        tables.consents.push(row);
        return row;
      },
      async update({ where, data }) {
        const idx = tables.consents.findIndex((c) => matchWhere(c, where));
        if (idx === -1) throw makeNotFoundError();
        tables.consents[idx] = { ...tables.consents[idx], ...data };
        return tables.consents[idx];
      },
    },

    response: {
      async findUnique({ where }) {
        return tables.responses.find((r) => matchWhere(r, where)) ?? null;
      },
      async findMany({ where, orderBy } = {}) {
        const rows = where
          ? tables.responses.filter((r) => matchWhere(r, where))
          : tables.responses;
        return sortRows(rows, orderBy);
      },
      async create({ data }) {
        const row = {
          id: counters.response++,
          sessionId: data.sessionId,
          question: data.question,
          answer: data.answer,
          inputType: data.inputType,
          language: data.language ?? null,
          createdAt: new Date(),
        };
        tables.responses.push(row);
        return row;
      },
      async update({ where, data }) {
        const idx = tables.responses.findIndex((r) => matchWhere(r, where));
        if (idx === -1) throw makeNotFoundError();
        tables.responses[idx] = { ...tables.responses[idx], ...data };
        return tables.responses[idx];
      },
      async delete({ where }) {
        const idx = tables.responses.findIndex((r) => matchWhere(r, where));
        if (idx === -1) throw makeNotFoundError();
        const [removed] = tables.responses.splice(idx, 1);
        return removed;
      },
    },

    document: {
      async findUnique({ where }) {
        return tables.documents.find((d) => matchWhere(d, where)) ?? null;
      },
      async findMany({ where, orderBy } = {}) {
        const rows = where
          ? tables.documents.filter((d) => matchWhere(d, where))
          : tables.documents;
        return sortRows(rows, orderBy);
      },
      async create({ data }) {
        const now = new Date();
        const row = {
          id: counters.document++,
          patientId: data.patientId,
          sessionId: data.sessionId ?? null,
          filename: data.filename,
          documentType: data.documentType,
          filePath: data.filePath,
          processingStatus: data.processingStatus ?? "pending",
          ocrText: data.ocrText ?? null,
          extractedData: data.extractedData ?? null,
          confidence: data.confidence ?? null,
          createdAt: now,
          updatedAt: now,
        };
        tables.documents.push(row);
        return row;
      },
      async update({ where, data }) {
        const idx = tables.documents.findIndex((d) => matchWhere(d, where));
        if (idx === -1) throw makeNotFoundError();
        tables.documents[idx] = {
          ...tables.documents[idx],
          ...data,
          updatedAt: new Date(),
        };
        return tables.documents[idx];
      },
      async delete({ where }) {
        const idx = tables.documents.findIndex((d) => matchWhere(d, where));
        if (idx === -1) throw makeNotFoundError();
        const [removed] = tables.documents.splice(idx, 1);
        return removed;
      },
    },

    summary: {
      async findUnique({ where }) {
        return tables.summaries.find((s) => matchWhere(s, where)) ?? null;
      },
      async findMany({ where, orderBy } = {}) {
        const rows = where
          ? tables.summaries.filter((s) => matchWhere(s, where))
          : tables.summaries;
        return sortRows(rows, orderBy);
      },
      async create({ data }) {
        if (tables.summaries.some((s) => s.sessionId === data.sessionId)) {
          throw makeUniqueError("sessionId");
        }
        const now = new Date();
        const row = {
          id: counters.summary++,
          sessionId: data.sessionId,
          content: data.content,
          status: data.status ?? "draft",
          reviewedById: data.reviewedById ?? null,
          reviewedAt: data.reviewedAt ?? null,
          createdAt: now,
          updatedAt: now,
        };
        tables.summaries.push(row);
        return row;
      },
      async upsert({ where, create, update }) {
        const idx = tables.summaries.findIndex((s) => matchWhere(s, where));
        if (idx === -1) {
          return db.summary.create({ data: create });
        }
        tables.summaries[idx] = {
          ...tables.summaries[idx],
          ...update,
          updatedAt: new Date(),
        };
        return tables.summaries[idx];
      },
      async update({ where, data }) {
        const idx = tables.summaries.findIndex((s) => matchWhere(s, where));
        if (idx === -1) throw makeNotFoundError();
        tables.summaries[idx] = {
          ...tables.summaries[idx],
          ...data,
          updatedAt: new Date(),
        };
        return tables.summaries[idx];
      },
      async delete({ where }) {
        const idx = tables.summaries.findIndex((s) => matchWhere(s, where));
        if (idx === -1) throw makeNotFoundError();
        const [removed] = tables.summaries.splice(idx, 1);
        return removed;
      },
    },

    redFlag: {
      async create({ data }) {
        const row = {
          id: counters.redFlag++,
          sessionId: data.sessionId,
          flagId: data.flagId ?? null,
          category: data.category ?? null,
          priority: data.priority ?? null,
          matchedPattern: data.matchedPattern ?? null,
          matchedFields: data.matchedFields ?? [],
          matchedText: data.matchedText ?? null,
          explanation: data.explanation ?? null,
          createdAt: new Date(),
        };
        tables.redFlags.push(row);
        return row;
      },
      async findMany({ where, orderBy } = {}) {
        const rows = where
          ? tables.redFlags.filter((r) => matchWhere(r, where))
          : tables.redFlags;
        return sortRows(rows, orderBy);
      },
    },

    auditLog: {
      async create({ data }) {
        const row = {
          id: counters.auditLog++,
          ...data,
          createdAt: new Date(),
        };
        tables.auditLogs.push(row);
        return row;
      },
    },
  };

  return db;
}
