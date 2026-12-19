import { ValidationSummary } from "@/components/ui/validation-summary";
import type { ScanFinding } from "@/services/jobScans";
import { useState, type ReactNode } from "react";
import { JobDescriptionEditor } from "./JobDescriptionEditor";
import { CircleAlert } from "lucide-react";
import type { JobContent } from "@/services/jobs";

import { employmentTypes, workArrangements, payPeriods } from "@/lib/job-content";

import { jobEditorIssues, basicJobFieldLabels } from "@/lib/job-content-validation";

function RequiredMark() {
  return (
    <span className="jp-required" aria-hidden="true">
      *
    </span>
  );
}

function localDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
export function JobContentEditor({
  content,
  onChange,
  disabled,
  step,
  invalidField,
  analysisFindings,
  analysisTargetRef,
  analysisActions,
}: {
  analysisFindings?: ScanFinding[];
  analysisTargetRef?: (node: HTMLDivElement | null) => void;
  analysisActions?: ReactNode;
  content: JobContent;
  onChange: (content: JobContent) => void;
  disabled: boolean;
  step?: number;
  invalidField?: string | null;
}) {
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const issues = jobEditorIssues(content, step);
  const errors = Object.fromEntries(issues.map(({ field, message }) => [field, message]));
  const labels = Object.fromEntries(issues.map(({ field, label }) => [field, label]));
  const visibleErrors = issues
    .filter(({ field }) => touched[field] || invalidField === field)
    .map(({ field }) => field);
  const fieldError = (field: string) => (visibleErrors.includes(field) ? errors[field] : undefined);
  const fieldAttributes = (field: string, hint?: string) => ({
    "data-job-field": field,
    "aria-invalid": Boolean(fieldError(field)) || undefined,
    "aria-describedby":
      [hint, fieldError(field) ? `job-${field}-error` : ""].filter(Boolean).join(" ") || undefined,
    onBlur: () => setTouched((previous) => ({ ...previous, [field]: true })),
  });
  const inlineError = (field: string) =>
    fieldError(field) ? (
      <span className="jp-field-error" id={`job-${field}-error`}>
        <CircleAlert size={16} className="jp-validation-icon" aria-hidden="true" />
        {fieldError(field)}
      </span>
    ) : null;
  const focusField = (field: string) => {
    document.querySelector<HTMLElement>(`[data-job-field="${CSS.escape(field)}"]`)?.focus();
  };
  const validationSummary = () => (
    <ValidationSummary
      heading="Vui lòng bổ sung các thông tin sau để tiếp tục."
      hidden={!visibleErrors.length}
    >
      {visibleErrors.map((field) => (
        <li key={field}>
          <button type="button" onClick={() => focusField(field)}>
            {labels[field]}
          </button>
        </li>
      ))}
    </ValidationSummary>
  );
  const update = (patch: Partial<JobContent>) => onChange({ ...content, ...patch });
  const compensation = content.compensation;
  return (
    <fieldset disabled={disabled} className="jp-editor-fields">
      {(step === undefined || step === 0) && (
        <section className="jp-form-section" aria-labelledby="job-basic-heading">
          <h3 id="job-basic-heading">Thông tin vị trí</h3>
          <label>
            <span>
              Chức danh công việc <RequiredMark />
            </span>
            <input
              {...fieldAttributes("title")}
              aria-required="true"
              aria-label="Chức danh công việc"
              name="title"
              value={content.title ?? ""}
              maxLength={200}
              onChange={(e) => update({ title: e.target.value })}
            />
            {inlineError("title")}
          </label>
          <div className="jp-field-grid">
            <label>
              <span>
                Loại công việc <RequiredMark />
              </span>
              <select
                {...fieldAttributes("employmentType")}
                aria-required="true"
                aria-label="Loại công việc"
                value={content.employmentType ?? ""}
                onChange={(e) => update({ employmentType: e.target.value || undefined })}
              >
                <option value="">Chọn loại công việc</option>
                {Object.entries(employmentTypes).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              {inlineError("employmentType")}
            </label>
            <label>
              <span>
                Hình thức làm việc <RequiredMark />
              </span>
              <select
                {...fieldAttributes("workArrangement")}
                aria-required="true"
                aria-label="Hình thức làm việc"
                value={content.workArrangement ?? ""}
                onChange={(e) => update({ workArrangement: e.target.value || undefined })}
              >
                <option value="">Chọn hình thức</option>
                {Object.entries(workArrangements).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              {inlineError("workArrangement")}
            </label>
            <label>
              <span>
                {content.workArrangement === "REMOTE"
                  ? "Khu vực có thể làm việc từ xa"
                  : "Địa điểm làm việc"}{" "}
                <RequiredMark />
              </span>
              <span className="jp-hint" id="job-location-hint">
                {content.workArrangement === "REMOTE"
                  ? "Ghi khu vực ứng viên được phép làm việc, ví dụ Việt Nam hoặc Toàn thế giới."
                  : "Ghi địa điểm làm việc tại văn phòng hoặc theo hình thức kết hợp."}
              </span>
              <input
                {...fieldAttributes("location", "job-location-hint")}
                aria-label={
                  content.workArrangement === "REMOTE"
                    ? "Khu vực có thể làm việc từ xa"
                    : "Địa điểm làm việc"
                }
                aria-required="true"
                value={content.location ?? ""}
                maxLength={1000}
                onChange={(e) => update({ location: e.target.value })}
              />
              {inlineError("location")}
            </label>
            <label>
              <span>
                Hạn ứng tuyển <RequiredMark />
              </span>
              <span className="jp-hint" id="job-deadline-hint">
                Nhận hồ sơ đến hết ngày đã chọn.
              </span>
              <input
                {...fieldAttributes("deadline", "job-deadline-hint")}
                aria-required="true"
                type="date"
                min={localDate(new Date().toISOString())}
                aria-label="Hạn ứng tuyển"
                value={localDate(content.deadline)}
                onChange={(e) =>
                  update({
                    deadline: e.target.value
                      ? new Date(`${e.target.value}T23:59:59.999`).toISOString()
                      : undefined,
                  })
                }
              />
              {inlineError("deadline")}
            </label>
          </div>
          {step !== undefined && validationSummary()}
        </section>
      )}
      {(step === undefined || step === 1) && (
        <section className="jp-form-section" aria-labelledby="job-content-heading">
          <div className="jp-description-heading-row">
            <h3 id="job-content-heading">
              Mô tả công việc <RequiredMark />
            </h3>
            {analysisActions}
          </div>
          <JobDescriptionEditor
            findings={analysisFindings}
            analysisTargetRef={analysisTargetRef}
            invalid={Boolean(fieldError("description"))}
            onBlur={() => setTouched((previous) => ({ ...previous, description: true }))}
            errorId={fieldError("description") ? "job-description-error" : undefined}
            value={content.description ?? ""}
            onChange={(description) => update({ description })}
            disabled={disabled}
          />
          {inlineError("description")}
          {step !== undefined && validationSummary()}
        </section>
      )}
      {(step === undefined || step === 2) && (
        <section className="jp-form-section" aria-labelledby="job-pay-heading">
          <h3 id="job-pay-heading">Thông tin bổ sung</h3>
          <label>
            Số lượng tuyển <span className="jp-optional">Không bắt buộc</span>
            <input
              {...fieldAttributes("headcount")}
              type="number"
              min={1}
              max={10000}
              step={1}
              aria-label="Số lượng tuyển"
              value={content.headcount ?? ""}
              onChange={(e) =>
                update({ headcount: e.target.value ? Number(e.target.value) : undefined })
              }
            />
            {inlineError("headcount")}
          </label>

          <label>
            Mức lương <span className="jp-optional">Không bắt buộc</span>
            <select
              data-job-field="compensation-disclosed"
              aria-label="Mức lương"
              value={compensation ? String(compensation.disclosed) : ""}
              onChange={(e) =>
                update({
                  compensation:
                    e.target.value === ""
                      ? undefined
                      : e.target.value === "true"
                        ? { disclosed: true, currency: "VND", payPeriod: "MONTH" }
                        : { disclosed: false },
                })
              }
            >
              <option value="">Chưa cung cấp thông tin lương</option>
              <option value="true">Công khai khoảng lương</option>
              <option value="false">Không công khai mức lương</option>
            </select>
          </label>
          {compensation?.disclosed && (
            <div className="jp-field-grid">
              <label>
                <span>
                  Lương tối thiểu <RequiredMark />
                </span>
                <input
                  {...fieldAttributes("compensation-minimum")}
                  type="number"
                  min={compensation.currency === "USD" ? "0.01" : "1"}
                  step={compensation.currency === "USD" ? "0.01" : "1"}
                  aria-required="true"
                  aria-label="Lương tối thiểu"
                  value={compensation.minimum ?? ""}
                  onChange={(e) =>
                    update({
                      compensation: {
                        ...compensation,
                        minimum: e.target.value ? Number(e.target.value) : undefined,
                      },
                    })
                  }
                />
                {inlineError("compensation-minimum")}
              </label>
              <label>
                <span>
                  Lương tối đa <RequiredMark />
                </span>
                <input
                  {...fieldAttributes("compensation-maximum")}
                  type="number"
                  min={compensation.minimum ?? 0.01}
                  step={compensation.currency === "USD" ? "0.01" : "1"}
                  aria-required="true"
                  aria-label="Lương tối đa"
                  value={compensation.maximum ?? ""}
                  onChange={(e) =>
                    update({
                      compensation: {
                        ...compensation,
                        maximum: e.target.value ? Number(e.target.value) : undefined,
                      },
                    })
                  }
                />
                {inlineError("compensation-maximum")}
              </label>
              <label>
                <span>
                  Đơn vị tiền tệ <RequiredMark />
                </span>
                <select
                  data-job-field="compensation-currency"
                  aria-required="true"
                  aria-label="Đơn vị tiền tệ"
                  value={compensation.currency ?? "VND"}
                  onChange={(e) =>
                    update({
                      compensation: { ...compensation, currency: e.target.value as "VND" | "USD" },
                    })
                  }
                >
                  <option>VND</option>
                  <option>USD</option>
                </select>
              </label>
              <label>
                <span>
                  Kỳ trả lương <RequiredMark />
                </span>
                <select
                  data-job-field="compensation-payPeriod"
                  aria-required="true"
                  aria-label="Kỳ trả lương"
                  value={compensation.payPeriod ?? "MONTH"}
                  onChange={(e) =>
                    update({
                      compensation: {
                        ...compensation,
                        payPeriod: e.target.value as NonNullable<
                          JobContent["compensation"]
                        >["payPeriod"],
                      },
                    })
                  }
                >
                  {Object.entries(payPeriods).map(([key, label]) => (
                    <option value={key} key={key}>
                      Theo {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {validationSummary()}
        </section>
      )}
    </fieldset>
  );
}
