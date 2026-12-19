import type { LegalChatCitation } from "./legalChat.ts";

const availability = [
  "AVAILABLE",
  "RECONSTRUCTED",
  "NEEDS_CONSOLIDATION",
  "REPEALED",
  "NO_COVERAGE",
  "MARKER_NOT_FOUND",
  "AMBIGUOUS",
  "INCONSISTENT_VERSION",
] as const;

export type Availability = (typeof availability)[number];

function calendarDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function displayDay(value: unknown) {
  return calendarDay(value) ? value.split("-").reverse().join("/") : null;
}

// GW-152 can return a version reference without an excerpt. Never treat an
// explicitly ungrounded quote as a reference-only response.
export function isVersionReference(c: LegalChatCitation) {
  return (
    c.quote == null &&
    c.quoteGrounded == null &&
    typeof c.versionId === "string" &&
    !!c.versionId.trim() &&
    c.availability !== undefined &&
    availability.includes(c.availability)
  );
}

// The report owns the lookup day. Saved scans must never use today's date.
export function datedCitation(c: LegalChatCitation, day: string): LegalChatCitation {
  const { versionValidFrom: start, versionValidTo: end } = c;
  const invalid =
    !calendarDay(day) ||
    (start != null && (!calendarDay(start) || start > day)) ||
    (end != null && (!calendarDay(end) || !start || day >= end)) ||
    (c.versionId != null && (typeof c.versionId !== "string" || !c.versionId.trim())) ||
    c.availability === "INCONSISTENT_VERSION" ||
    (c.availability !== undefined && !availability.includes(c.availability));
  const result = { ...c, lookupDate: day };
  if (invalid) {
    result.versionValidFrom = null;
    result.versionValidTo = null;
    result.versionId = null;
    result.availability = "INCONSISTENT_VERSION";
  }
  if (result.availability && result.availability !== "AVAILABLE") {
    result.applicability = "UNVERIFIED";
  }
  return result;
}
