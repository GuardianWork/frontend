import {
  type LaborDocument,
  type HistoricalReference,
  displayDay,
} from "@/services/citationTimeline";
import { ArrowUpRight, TriangleAlert } from "lucide-react";
import type { LegalChatCitation } from "@/services/legalChat";
import "./legal-citation.css";

type CitationProps = { citation: LegalChatCitation };

function documentNumberLabel(number: string) {
  return number === "Không số" ? number : "Số " + number;
}

export function CitationTitle({ citation }: CitationProps) {
  return (
    <>
      {citation.label}
      {citation.documentTitle && " · " + citation.documentTitle}
      <span className="citation-number">{documentNumberLabel(citation.documentNumber)}</span>
    </>
  );
}

function CitationSource({ citation }: CitationProps) {
  const { sourceUrl, label, documentNumber } = citation;
  // Keep links at document level until VBPL article anchors are verified.
  if (typeof sourceUrl !== "string") return null;
  const documentUrl = sourceUrl.trim().split("#", 1)[0];
  if (!/^https:\/\/vbpl\.vn\/van-ban\/chi-tiet\/[1-9]\d*\/?$/.test(documentUrl)) return null;

  return (
    <a
      className="citation-source"
      href={documentUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Xem văn bản gốc · ${label}, ${documentNumberLabel(documentNumber)} (mở tab mới)`}
    >
      Xem văn bản gốc
      <ArrowUpRight size={15} aria-hidden="true" />
    </a>
  );
}

function availabilityNote(status: LegalChatCitation["availability"]) {
  switch (status) {
    case undefined:
    case "AVAILABLE":
      return null;
    case "RECONSTRUCTED":
      return "Nội dung dựng lại từ văn bản sửa đổi · Cần đối chiếu";
    case "NEEDS_CONSOLIDATION":
      return "Chưa có nội dung hợp nhất cho ngày tra cứu";
    case "REPEALED":
      return "Dữ liệu ghi nhận đã bãi bỏ · Cần đối chiếu nguồn";
    case "INCONSISTENT_VERSION":
      return "Dữ liệu phiên bản không nhất quán · Cần đối chiếu ngày tra cứu";
    default:
      return "Chưa xác định được nội dung cho ngày tra cứu";
  }
}

export function CitationTimeline({
  citation,
  showLookupDate = true,
}: CitationProps & { showLookupDate?: boolean }) {
  const hasQuote = !!citation.quote?.trim();
  const day = displayDay(citation.lookupDate);
  const start = displayDay(citation.versionValidFrom);
  const end = displayDay(citation.versionValidTo);
  const note = availabilityNote(citation.availability);
  const unverified = citation.applicability !== "VERIFIED" || !!note;
  const status = citation.effectiveStatus;
  const documentStatus =
    status === "ACTIVE"
      ? "Còn hiệu lực"
      : status === "EXPIRED"
        ? "Hết hiệu lực"
        : typeof status === "string" && status.includes(" ")
          ? status
          : null;
  return (
    <>
      {(showLookupDate || start) && (
        <div className="citation-dates">
          {showLookupDate && <span>Ngày tra cứu: {day ?? "Chưa xác định"}</span>}
          {start && (
            <span>
              Phiên bản từ {start}
              {end ? ` đến trước ${end}` : " · Chưa có ngày kết thúc trong dữ liệu"}
            </span>
          )}
        </div>
      )}
      {!note && hasQuote && <blockquote>{citation.quote}</blockquote>}
      <div className="citation-validity">
        {note && (
          <strong>
            <TriangleAlert aria-hidden="true" size={16} />
            {note}
          </strong>
        )}
        {!note && hasQuote && !citation.quoteGrounded && (
          <span>Trích dẫn cần được đối chiếu với văn bản gốc.</span>
        )}
        {!note && !hasQuote && <span>Chưa có nội dung trích dẫn.</span>}
        {documentStatus && <span>Trạng thái trong dữ liệu nguồn: {documentStatus}</span>}
        <span className={unverified ? "citation-unverified" : undefined}>
          {unverified
            ? "Chưa xác minh hiệu lực tại ngày tra cứu"
            : "Đã xác minh hiệu lực tại ngày tra cứu"}
        </span>
      </div>
      <CitationSource citation={citation} />
    </>
  );
}

function DocumentInfo({ doc }: { doc: LaborDocument }) {
  return (
    <>
      <strong>
        {doc.title} · {documentNumberLabel(doc.number)}
      </strong>
      <span>
        Hiệu lực văn bản từ {displayDay(doc.validFrom)}
        {doc.validTo
          ? ` đến trước ${displayDay(doc.validTo)}`
          : " · Chưa có ngày kết thúc trong dữ liệu"}
      </span>
      {doc.effectiveStatus && <span>Trạng thái trong dữ liệu nguồn: {doc.effectiveStatus}</span>}
    </>
  );
}

export function LookupSummary({
  document,
  day,
}: {
  document?: LaborDocument | null;
  day?: string;
}) {
  if (day === undefined && document === undefined) return null;
  return (
    <div className="legal-lookup-summary">
      {day !== undefined && <span>Ngày tra cứu: {displayDay(day) ?? "Chưa xác định"}</span>}
      {document ? (
        <>
          <DocumentInfo doc={document} />
          <span className="citation-unverified">Chưa xác minh hiệu lực từng điều khoản</span>
        </>
      ) : (
        document === null && <span>Chưa xác định được văn bản tại ngày tra cứu.</span>
      )}
    </div>
  );
}

export function HistoricalReferences({
  references,
  answer,
}: {
  references?: HistoricalReference[];
  answer?: string;
}) {
  if (!references?.length) return null;
  return (
    <section className="legal-history" aria-label="Tham khảo lịch sử">
      <strong>Tham khảo lịch sử</strong>
      <span>Văn bản lịch sử không dùng để kết luận cho ngày tra cứu.</span>
      {references.map((ref, i) => (
        <div key={i} className="legal-history-entry">
          <DocumentInfo doc={ref.document} />
          <strong>{ref.label}</strong>
          {answer?.includes(ref.quote) ? (
            <span>Đoạn trích đã có trong câu trả lời.</span>
          ) : (
            <blockquote>{ref.quote}</blockquote>
          )}
        </div>
      ))}
    </section>
  );
}
