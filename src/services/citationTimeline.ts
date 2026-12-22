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
export function datedCitation(
  c: LegalChatCitation,
  day: string,
  document?: LaborDocument | null,
): LegalChatCitation {
  const { versionValidFrom: start, versionValidTo: end } = c;
  const invalid =
    !calendarDay(day) ||
    (start != null && (!calendarDay(start) || start > day)) ||
    (end != null && (!calendarDay(end) || !start || day >= end)) ||
    (c.versionId != null && (typeof c.versionId !== "string" || !c.versionId.trim())) ||
    c.availability === "INCONSISTENT_VERSION" ||
    (c.availability !== undefined && !availability.includes(c.availability));
  const result = { ...c, lookupDate: day };
  delete result.documentTitle;
  if (document?.number === c.documentNumber) result.documentTitle = document.title;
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

export function todayInVietnam() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
}

export interface LaborDocument {
  id: string;
  title: string;
  number: string;
  validFrom: string;
  validTo: string | null;
  effectiveStatus: string | null;
  applicability: "UNVERIFIED";
}

export interface HistoricalReference {
  index: number;
  document: LaborDocument;
  nodeId: string;
  label: string;
  quote: string;
  purpose: "HISTORICAL_ONLY";
}

export interface TimelineFields {
  document?: LaborDocument | null;
  historicalReferences?: HistoricalReference[];
}

function nonempty(value: unknown) {
  return typeof value === "string" && !!value.trim();
}

function validDocument(doc: LaborDocument | null | undefined): doc is LaborDocument {
  return (
    !!doc &&
    [doc.id, doc.title, doc.number].every(nonempty) &&
    calendarDay(doc.validFrom) &&
    (doc.validTo === null || (calendarDay(doc.validTo) && doc.validFrom < doc.validTo)) &&
    (doc.effectiveStatus === null || typeof doc.effectiveStatus === "string") &&
    doc.applicability === "UNVERIFIED"
  );
}

export function normalizeTimeline(report: TimelineFields, day: string, findingCount?: number) {
  const { document, historicalReferences } = report;
  const fields: TimelineFields = {};
  if (document !== undefined) {
    fields.document =
      validDocument(document) &&
      calendarDay(day) &&
      document.validFrom <= day &&
      (!document.validTo || day < document.validTo)
        ? document
        : null;
  }
  if (historicalReferences !== undefined) {
    fields.historicalReferences = Array.isArray(historicalReferences)
      ? historicalReferences.filter(
          (ref) =>
            ref?.purpose === "HISTORICAL_ONLY" &&
            Number.isSafeInteger(ref.index) &&
            ref.index >= 0 &&
            (findingCount === undefined || ref.index < findingCount) &&
            validDocument(ref.document) &&
            calendarDay(day) &&
            ref.document.validTo !== null &&
            ref.document.validTo <= day &&
            typeof ref.nodeId === "string" &&
            ref.nodeId.startsWith(ref.document.id + ":") &&
            nonempty(ref.label) &&
            nonempty(ref.quote),
        )
      : [];
  }
  return fields;
}
