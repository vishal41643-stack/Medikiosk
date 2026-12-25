const MONTHS_FULL = {
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  may: 5,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
};

const MONTHS_ABBR = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

function makeValidUtcTimestamp(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return d.getTime();
}

export function parseClinicalDate(value) {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.getTime();
  }

  const raw = String(value).trim();
  if (!raw) return null;

  // 1. %Y-%m-%d or %Y/%m/%d
  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(raw);
  if (m) {
    return makeValidUtcTimestamp(Number(m[1]), Number(m[2]), Number(m[3]));
  }

  // 2. %d-%m-%Y
  m = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(raw);
  if (m) {
    return makeValidUtcTimestamp(Number(m[3]), Number(m[2]), Number(m[1]));
  }

  // 3. %d/%m/%Y then %m/%d/%Y
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const y = Number(m[3]);
    return makeValidUtcTimestamp(y, b, a) ?? makeValidUtcTimestamp(y, a, b);
  }

  // 4. %d.%m.%Y
  m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(raw);
  if (m) {
    return makeValidUtcTimestamp(Number(m[3]), Number(m[2]), Number(m[1]));
  }

  // 5. %B %d, %Y or %b %d, %Y
  m = /^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/.exec(raw);
  if (m) {
    const monKey = m[1].toLowerCase();
    const month = MONTHS_FULL[monKey] ?? MONTHS_ABBR[monKey] ?? null;
    if (month) {
      return makeValidUtcTimestamp(Number(m[3]), month, Number(m[2]));
    }
  }

  // 6. %d %B %Y or %d %b %Y
  m = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/.exec(raw);
  if (m) {
    const monKey = m[2].toLowerCase();
    const month = MONTHS_FULL[monKey] ?? MONTHS_ABBR[monKey] ?? null;
    if (month) {
      return makeValidUtcTimestamp(Number(m[3]), month, Number(m[1]));
    }
  }

  return null;
}

function extractDateValue(dateItem) {
  if (typeof dateItem === "string") return dateItem;
  if (dateItem && typeof dateItem === "object") {
    for (const key of [
      "date",
      "value",
      "document_date",
      "admission_date",
      "discharge_date",
    ]) {
      const value = dateItem[key];
      if (value) return String(value);
    }
  }
  return null;
}

export function loadExtractedData(document) {
  const raw = document?.extractedData ?? document?.extracted_data;
  if (!raw) return {};
  if (typeof raw === "object" && !Array.isArray(raw)) {
    return raw;
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : {};
    } catch {
      return {};
    }
  }
  return {};
}

function buildTimelineEvent(document, extractedData, eventDate) {
  const rawEntities = extractedData?.clinical_entities;
  const clinicalEntities =
    rawEntities && typeof rawEntities === "object" && !Array.isArray(rawEntities)
      ? rawEntities
      : {};

  return {
    date: eventDate,
    document_id: document.id,
    filename: document.filename,
    document_type: document.documentType ?? document.document_type ?? "unknown",
    diagnoses: clinicalEntities.diagnoses ?? [],
    medications: clinicalEntities.medications ?? [],
    laboratory_results: clinicalEntities.laboratory_results ?? [],
    procedures: clinicalEntities.procedures ?? [],
  };
}

/**
 * Chronological medical timeline builder matching `timeline_service.py`.
 */
export function buildMedicalTimeline({ sessionId, documents = [] }) {
  const completedDocs = (documents || []).filter(
    (doc) =>
      (doc?.processingStatus ?? doc?.processing_status) === "completed"
  );

  const events = [];

  for (const doc of completedDocs) {
    const extractedData = loadExtractedData(doc);
    const rawEntities = extractedData?.clinical_entities;
    const clinicalEntities =
      rawEntities && typeof rawEntities === "object" && !Array.isArray(rawEntities)
        ? rawEntities
        : {};
    const dates = clinicalEntities.dates ?? [];

    let validDateFound = false;

    if (Array.isArray(dates) && dates.length > 0) {
      for (const dateItem of dates) {
        const dateValue = extractDateValue(dateItem);
        const parsedTs = parseClinicalDate(dateValue);
        if (parsedTs === null) continue;

        validDateFound = true;
        events.push({
          ...buildTimelineEvent(doc, extractedData, dateValue),
          _sortDate: parsedTs,
        });
      }
    }

    if (!validDateFound) {
      events.push({
        ...buildTimelineEvent(doc, extractedData, null),
        _sortDate: Number.MAX_SAFE_INTEGER,
      });
    }
  }

  events.sort((a, b) => a._sortDate - b._sortDate);
  for (const event of events) {
    delete event._sortDate;
  }

  return {
    session_id: Number(sessionId),
    document_count: completedDocs.length,
    event_count: events.length,
    events,
  };
}
