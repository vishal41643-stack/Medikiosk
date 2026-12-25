import { SECTION_ORDER, VerificationStatus } from "./schemas.js";

function isNonEmptyValue(value) {
  if (value === null || value === undefined) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
}

export function renderTemplate(summary) {
  const sections = summary?.sections || {};
  const ordered = {};
  for (const name of SECTION_ORDER) {
    ordered[name] = sections[name] ?? (name === "other" ? {} : []);
  }
  return ordered;
}

export function buildCaseSheet(summary) {
  const renderedSections = renderTemplate(summary);
  const verification = [];

  for (const [name, value] of Object.entries(renderedSections)) {
    if (isNonEmptyValue(value)) {
      verification.push({
        field: name,
        status: VerificationStatus.UNVERIFIED,
        verified_value: null,
        reviewer_note: null,
      });
    }
  }

  return {
    summary,
    verification,
    physician_verified: false,
    verification_note: null,
  };
}
