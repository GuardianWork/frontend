import { ApiError } from "@/services/api";
import { jobEditorIssues } from "@/lib/job-content-validation";
import { useCallback, useEffect, useRef, useState } from "react";
import { scanProcessing, type ScanView } from "@/services/jobScans";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useBlocker } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Eye,
  FileText,
  History,
  Pause,
  Play,
  RotateCw,
  Save,
  Send,
  Users,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { AdminPagination } from "@/components/admin/AdminPagination";
import {
  changeJobStatus,
  createJob,
  deriveJob,
  getJob,
  jobError,
  jobHistory,
  jobStatusLabels,
  latestJobRevision,
  previewJob,
  revisionLabels,
  saveJob,
  submitJob,
  withdrawJob,
  type Job,
  type JobContent,
  type JobPreview,
  type RevisionHistory,
} from "@/services/jobs";
import { JobScanPanel } from "./JobScanPanel";
import { JobContentEditor } from "./JobContentEditor";
import { JobContentView } from "./JobContentView";
import { JobReviewSectionDialog } from "./JobReviewSectionDialog";
import { formatJobDate, textSections } from "@/lib/job-content";
import { JobResponsibility } from "./JobResponsibility";
import { SuspendedJobDetails } from "./SuspendedJobDetails";
import "./job-detail.css";

const creationSteps = [
  "Thông tin vị trí",
  "Mô tả công việc",
  "Thông tin bổ sung",
  "Kiểm tra và gửi duyệt",
];
function readProgress(scope: string, id?: number) {
  try {
    const value = JSON.parse(sessionStorage.getItem(`job-creation:${scope}:${id}`) ?? "null");
    return value &&
      Number.isInteger(value.step) &&
      value.step >= 0 &&
      value.step <= 3 &&
      Number.isInteger(value.completed) &&
      value.completed >= value.step &&
      value.completed <= 3
      ? value
      : null;
  } catch {
    return null;
  }
}
type View = "latest" | "edit" | "preview" | "published" | "history";
const fieldLabels: Record<string, string> = {
  title: "Chức danh",
  location: "Địa điểm",
  employmentType: "Loại công việc",
  workArrangement: "Hình thức làm việc",
  deadline: "Hạn ứng tuyển",
  headcount: "Số lượng tuyển",
  compensation: "Mức lương",
  responsibility: "Người phụ trách",
  company: "Xác thực công ty",
  job: "Trạng thái tin",
  ...Object.fromEntries(textSections.map(([key, label]) => [key, label])),
};
function issueLabel(field: string, code: string) {
  const key = field.replace(/^content\./, "").split(/[.[]/)[0];
  const reason: Record<string, string> = {
    REQUIRED: "cần bổ sung",
    DEADLINE_PASSED: "phải ở tương lai",
    RANGE_INVALID: "khoảng lương chưa hợp lệ",
    WHOLE_NUMBER_REQUIRED: "lương VND phải là số nguyên",
    NOT_ALLOWED: "có thông tin không phù hợp với lựa chọn hiện tại",
    COMPANY_NOT_VERIFIED: "công ty chưa được xác thực",
    COMPANY_SUSPENDED: "công ty đang bị tạm ngưng",
    RESPONSIBILITY_REQUIRED: "cần được phân công",
    TERMINAL_STATE: "tin đã đóng hoặc hết hạn",
  };
  return `${fieldLabels[key] ?? field}: ${reason[code] ?? "cần kiểm tra lại"}.`;
}
async function findPublished(job: Job) {
  for (let page = 0; ; page++) {
    const result = await jobHistory(job.id, page, 100);
    const published = result.content.find((revision) => revision.id === job.publishedRevisionId);
    if (published) return published;
    if (page + 1 >= result.totalPages) throw new Error("Published revision unavailable");
  }
}
export function JobWorkspace({
  initialJob,
  scope,
  owner,
  onBack,
  onCreated,
  onReload,
}: {
  initialJob: Job | null;
  scope: string;
  owner: boolean;
  onBack: () => void;
  onCreated?: (job: Job) => void;
  onReload?: () => void;
}) {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState(() => readProgress(scope, initialJob?.id));
  const guided =
    (!initialJob || Boolean(progress)) &&
    (!initialJob || initialJob.workingRevision?.state === "DRAFT");
  const step = progress?.step ?? 0;
  const completed = progress?.completed ?? 0;
  const moveStep = (next: number, id = job?.id) => {
    const value = { step: next, completed: Math.max(completed, next) };
    try {
      if (id) sessionStorage.setItem(`job-creation:${scope}:${id}`, JSON.stringify(value));
    } catch {
      // A storage restriction must not turn a successful API save into an error.
    }
    setProgress(value);
    setView(next === 3 ? "preview" : "edit");
    setError("");
    setInvalidField(null);
    requestAnimationFrame(() => headingRef.current?.focus());
  };
  const [job, setJob] = useState(initialJob);
  const [content, setContent] = useState<JobContent>(initialJob?.workingRevision?.content ?? {});
  const savedContent = useRef(JSON.stringify(content));
  const dirty = JSON.stringify(content) !== savedContent.current;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const [view, setView] = useState<View>(!initialJob || guided ? "edit" : "latest");
  const [analysisActionTarget, setAnalysisActionTarget] = useState<HTMLDivElement | null>(null);
  const [editorAnalysisTarget, setEditorAnalysisTarget] = useState<HTMLDivElement | null>(null);
  const [scanEditSequence, setScanEditSequence] = useState(0);
  const [analysis, setAnalysis] = useState<{
    scan: ScanView | null;
    outdated: boolean;
    historical?: boolean;
    viewedVersion?: number;
  }>({
    scan: null,
    outdated: false,
  });
  const receiveAnalysis = useCallback(
    (scan: ScanView | null, outdated: boolean, viewedVersion?: number, historical?: boolean) =>
      setAnalysis({ scan, outdated, viewedVersion, historical }),
    [],
  );
  const [dialogDirty, setDialogDirty] = useState(false);
  const [editSection, setEditSection] = useState<number | null>(null);
  const editTrigger = useRef<HTMLElement | null>(null);
  const [editFocusField, setEditFocusField] = useState<string | undefined>();
  const editDirtyRef = useRef(false);
  const [preview, setPreview] = useState<JobPreview | null>(null);
  const [error, setError] = useState("");
  const [invalidField, setInvalidField] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const latest = useQuery({
    queryKey: ["job-latest-revision", scope, job?.id, job?.version],
    queryFn: () => latestJobRevision(job!.id),
    enabled: Boolean(job && job.status !== "SUSPENDED" && !job.workingRevision),
    retry: false,
  });
  const busyRef = useRef(false);
  const [confirmUnanalyzed, setConfirmUnanalyzed] = useState(false);
  const submitTrigger = useRef<HTMLButtonElement>(null);
  const [confirmation, setConfirmation] = useState<"close" | "withdraw" | "reload" | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const blocker = useBlocker({
    shouldBlockFn: () => busyRef.current || dirtyRef.current || editDirtyRef.current,
    enableBeforeUnload: () => busyRef.current || dirtyRef.current || editDirtyRef.current,
    withResolver: true,
  });
  const editable =
    !job || (job.status !== "SUSPENDED" && job.availableActions.includes("SAVE_DRAFT"));
  const newestRevision = job?.workingRevision ?? latest.data;
  const analysisCurrent =
    analysis.scan?.status === "COMPLETED" &&
    !analysis.outdated &&
    !analysis.scan.outdated &&
    !dirty &&
    !dialogDirty &&
    analysis.scan.revisionId === newestRevision?.id &&
    analysis.viewedVersion === newestRevision?.version &&
    analysis.scan.mode !== "stub";
  const currentFindings = analysisCurrent ? (analysis.scan?.report?.findings ?? []) : [];
  const can = (action: string) =>
    job?.status !== "SUSPENDED" && job?.availableActions.includes(action);
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["publishing-jobs", scope] });
    void queryClient.invalidateQueries({ queryKey: ["job-latest-revision", scope] });
    void queryClient.invalidateQueries({ queryKey: ["job-history", scope] });
  };
  const accept = (updated: Job) => {
    setJob(updated);
    setPreview(null);
    invalidate();
    if (view === "preview")
      setView(updated.workingRevision?.state === "DRAFT" ? "edit" : "history");
    // Assignment/lifecycle responses must not replace unsaved text.
  };
  const run = async (operation: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setInvalidField(null);
    setError("");
    setNotice("");
    try {
      await operation();
    } catch (cause) {
      setError(jobError(cause));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const persist = async () => {
    const updated = job ? await saveJob(job, content) : await createJob(content);
    accept(updated);
    const saved = updated.workingRevision?.content ?? content;
    setContent(saved);
    savedContent.current = JSON.stringify(saved);
    dirtyRef.current = false;
    return updated;
  };
  const save = () =>
    run(async () => {
      const updated = await persist();
      setNotice("Đã lưu bản nháp.");
      if (!job) {
        if (guided) moveStep(step, updated.id);
        busyRef.current = false;
        onCreated?.(updated);
      }
    });
  const showPreview = () =>
    run(async () => {
      // Always preview the exact persisted revision, with server validation and versions.
      const updated = dirty || !job ? await persist() : job;
      const result = await previewJob(updated.id);
      setPreview(result);
      setView("preview");
      headingRef.current?.focus();
    });
  useEffect(() => {
    if (!guided || step !== 3 || !initialJob) return;
    let active = true;
    void previewJob(initialJob.id)
      .then((result) => {
        if (active) {
          setPreview(result);
          setView("preview");
        }
      })
      .catch((cause) => {
        if (active) setError(jobError(cause));
      });
    return () => {
      active = false;
    };
  }, [guided, step, initialJob]);
  const continueStep = (form: HTMLFormElement | null) => {
    const issue = jobEditorIssues(content, step)[0];
    if (issue) {
      setInvalidField(issue.field);
      setError("");
      requestAnimationFrame(() => {
        form?.querySelector<HTMLElement>(`[data-job-field="${CSS.escape(issue.field)}"]`)?.focus();
      });
      return;
    }
    if (!form?.reportValidity()) return;
    void run(async () => {
      const updated = step === 1 && job && !dirty ? job : await persist();
      if (step === 2) {
        const result = await previewJob(updated.id);
        setPreview(result);
      }
      moveStep(step + 1, updated.id);
      setNotice("Đã lưu tiến trình.");
      if (!job) {
        busyRef.current = false;
        onCreated?.(updated);
      }
    });
  };
  const openReviewSection = (section: number, field?: string) => {
    setEditFocusField(field);
    editTrigger.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    editDirtyRef.current = false;
    setEditSection(section);
  };
  const closeReviewSection = () => {
    editDirtyRef.current = false;
    setDialogDirty(false);
    setEditSection(null);
  };
  const saveReviewSection = async (next: JobContent) => {
    if (!job || busyRef.current) throw new Error("Vui lòng đợi thao tác hiện tại hoàn tất.");
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      let updated: Job;
      try {
        updated = await saveJob(job, next);
      } catch (cause) {
        throw new Error(jobError(cause));
      }
      const saved = updated.workingRevision?.content ?? next;
      setJob(updated);
      setContent(saved);
      savedContent.current = JSON.stringify(saved);
      dirtyRef.current = false;
      invalidate();
      try {
        setPreview(await previewJob(updated.id));
      } catch {
        throw new Error("Đã lưu thay đổi nhưng chưa tải được bản xem trước. Vui lòng thử lưu lại.");
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const previewCurrent = Boolean(
    preview &&
    job &&
    preview.jobVersion === job.version &&
    preview.revisionVersion === job.workingRevision?.version,
  );
  const sendForReview = () => {
    if (!preview || !previewCurrent || !preview.submissionEligible) return;
    void run(async () => {
      const updated = await submitJob(job!, preview);
      accept(updated);
      try {
        sessionStorage.removeItem(`job-creation:${scope}:${updated.id}`);
      } catch {
        // Submission has already succeeded; cleanup is best effort.
      }
      setConfirmUnanalyzed(false);
      setProgress(null);
      setView("history");
      setNotice("Đã gửi bản tin để xét duyệt.");
    });
  };
  const reload = () => {
    setConfirmation(null);
    dirtyRef.current = false;
    onReload?.();
  };
  const changeView = (next: View) => {
    setView(next);
    headingRef.current?.focus();
  };
  const scanPanel = (editable || newestRevision) && (
    <JobScanPanel
      job={job}
      revision={newestRevision}
      busy={busy}
      editable={editable}
      localEdits={dialogDirty || dirty}
      editSequence={scanEditSequence}
      onResult={receiveAnalysis}
      editorMode={guided || view === "edit"}
      actionTarget={analysisActionTarget}
      editorTarget={editorAnalysisTarget}
      autoReady={Boolean(content.description?.trim())}
      saveForScan={
        guided && step === 1 && job && dirty
          ? (onSaved) =>
              run(async () => {
                const updated = await persist();
                if (updated.workingRevision) onSaved(updated.workingRevision);
              })
          : undefined
      }
      compact={!guided && view === "latest"}
      recover={async (id, signal) => {
        const fresh = await getJob(id);
        if (signal.aborted) return fresh;
        setJob(fresh);
        setPreview(null);
        if (!dirtyRef.current) {
          const next = fresh.workingRevision?.content ?? {};
          setContent(next);
          savedContent.current = JSON.stringify(next);
        }
        invalidate();
        return fresh;
      }}
    />
  );
  if (job?.status === "SUSPENDED") return <SuspendedJobDetails job={job} scope={scope} />;
  return (
    <div className={guided ? "jp-job-creation" : "jp-job-detail"}>
      <button className="jp-back" onClick={onBack}>
        <ArrowLeft size={17} aria-hidden="true" />
        Quay lại danh sách
      </button>
      <header className="jp-page-header">
        <div>
          <h1 ref={headingRef} tabIndex={-1}>
            {job
              ? content.title || latest.data?.content.title || `Tin tuyển dụng #${job.id}`
              : "Đăng tin tuyển dụng"}
          </h1>
          {!job && <p>Soạn nội dung, xem trước và gửi tin để xét duyệt.</p>}
        </div>
        <div className="jp-actions">
          {job && (
            <Link className="jp-button" to="/rec/applications" search={{ jobId: job.id }}>
              Xem đơn ứng tuyển
            </Link>
          )}
          {job && (
            <button
              className="jp-button"
              disabled={busy}
              onClick={() => (dirty ? setConfirmation("reload") : reload())}
            >
              <RotateCw size={16} aria-hidden="true" />
              Tải dữ liệu mới
            </button>
          )}
        </div>
      </header>
      {error && !confirmation && !confirmUnanalyzed && (
        <div id="job-workspace-error" className="jp-feedback jp-error" role="alert">
          <strong>Chưa hoàn tất thao tác</strong>
          <p>{error}</p>
        </div>
      )}
      {notice && notice !== "Đã lưu tiến trình." && (
        <p className="jp-feedback jp-success" role="status">
          <Check size={17} aria-hidden="true" />
          {notice}
        </p>
      )}
      {job?.workingRevision?.state === "PENDING_REVIEW" && (
        <div className="jp-feedback">
          <strong>Bản v{job.workingRevision.revisionNumber} đang chờ duyệt</strong>
          <p>
            {job.publishedRevisionId
              ? "Bản đang công khai không bị thay thế cho đến khi bản sửa được duyệt."
              : "Tin chưa hiển thị cho ứng viên. Bạn có thể rút bản gửi nếu cần thay đổi."}
          </p>
        </div>
      )}
      {guided && (
        <nav aria-label="Các bước tạo tin" className="jp-creation-steps">
          <ol>
            {creationSteps.map((label, index) => (
              <li key={label}>
                <button
                  type="button"
                  disabled={busy || index > completed}
                  aria-current={step === index ? "step" : undefined}
                  onClick={() => {
                    if (index === 3) {
                      void showPreview();
                    }
                    moveStep(index);
                  }}
                >
                  <span aria-hidden="true">{index + 1}</span>
                  <span>{label}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div
        className={`jp-workspace-grid${guided ? ` jp-guided${step < 3 ? " jp-guided-writing" : ""}` : ""}`}
      >
        <div className="jp-workspace-main">
          <nav hidden={guided} className="jp-tabs" aria-label="Nội dung tin tuyển dụng">
            {job && (
              <button
                aria-current={view === "latest" ? "page" : undefined}
                onClick={() => changeView("latest")}
              >
                <Eye size={17} aria-hidden="true" />
                Bản mới nhất
              </button>
            )}
            {editable && (
              <button
                aria-current={view === "edit" ? "page" : undefined}
                onClick={() => (guided ? moveStep(2) : changeView("edit"))}
              >
                <FileText size={17} aria-hidden="true" />
                Soạn tin
              </button>
            )}
            {preview && (
              <button
                aria-current={view === "preview" ? "page" : undefined}
                onClick={() => changeView("preview")}
              >
                <Eye size={17} aria-hidden="true" />
                Xem trước
              </button>
            )}
            {job?.publishedRevisionId && (
              <button
                aria-current={view === "published" ? "page" : undefined}
                onClick={() => changeView("published")}
              >
                <Eye size={17} aria-hidden="true" />
                Bản đã duyệt
              </button>
            )}
            {job && (
              <button
                aria-current={view === "history" ? "page" : undefined}
                onClick={() => changeView("history")}
              >
                <History size={17} aria-hidden="true" />
                Lịch sử xét duyệt
              </button>
            )}
          </nav>
          <div
            className="jp-detail-scan-slot"
            hidden={guided || view === "edit" || view === "history"}
          >
            {view !== "published" && scanPanel}
          </div>
          {view === "latest" && job && (
            <div className="jp-preview">
              {newestRevision ? (
                <>
                  <div className="jp-current-heading">
                    <div>
                      <h2>Nội dung JD hiện tại</h2>
                      <p>
                        Bản v{newestRevision.revisionNumber} ·{" "}
                        {revisionLabels[newestRevision.state]}
                      </p>
                    </div>
                    <span
                      className={`jp-analysis-count${analysisCurrent && currentFindings.length ? " jp-analysis-count--findings" : ""}`}
                      role="status"
                    >
                      {analysis.historical && analysis.scan?.status === "COMPLETED"
                        ? "Tra cứu quá khứ"
                        : analysisCurrent
                          ? `${currentFindings.length} phát hiện`
                          : scanProcessing(analysis.scan)
                            ? "Đang phân tích"
                            : analysis.scan?.status === "FAILED"
                              ? "Phân tích thất bại"
                              : analysis.scan?.mode === "stub"
                                ? "Chế độ thử nghiệm"
                                : analysis.scan
                                  ? "Kết quả cần cập nhật"
                                  : "Chưa phân tích"}
                    </span>
                  </div>
                  <JobContentView
                    content={newestRevision.content}
                    showTitle={false}
                    findings={currentFindings}
                  />
                </>
              ) : latest.isPending ? (
                <p className="jp-empty" role="status">
                  Đang tải nội dung JD mới nhất…
                </p>
              ) : (
                <div className="jp-empty">
                  <h3>{latest.isError ? "Chưa tải được nội dung JD" : "Chưa có nội dung JD"}</h3>
                  <p role={latest.isError ? "alert" : undefined}>
                    {latest.isError
                      ? jobError(latest.error)
                      : "Tin này chưa có phiên bản nội dung được lưu."}
                  </p>
                  <button className="jp-button" onClick={() => void latest.refetch()}>
                    <RotateCw size={16} aria-hidden="true" />
                    Thử lại
                  </button>
                </div>
              )}
            </div>
          )}
          {view === "edit" && editable && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
              <JobContentEditor
                analysisFindings={currentFindings}
                analysisActions={<div ref={setAnalysisActionTarget} />}
                analysisTargetRef={setEditorAnalysisTarget}
                invalidField={invalidField}
                step={guided ? step : undefined}
                content={content}
                onChange={(next) => {
                  setContent(next);
                  if (JSON.stringify(next) !== JSON.stringify(content)) {
                    setNotice("");
                    setScanEditSequence((value) => value + 1);
                  }
                  setPreview(null);
                  if (
                    invalidField &&
                    next[invalidField as keyof JobContent] !==
                      content[invalidField as keyof JobContent]
                  ) {
                    setInvalidField(null);
                    setError("");
                  }
                }}
                disabled={busy}
              />
              <div
                className={`jp-editor-footer jp-writing-footer${guided ? " jp-creation-footer" : ""}`}
              >
                <div className="jp-actions">
                  {(!guided || step === 1) && (
                    <button
                      type="submit"
                      formNoValidate
                      className="jp-button"
                      disabled={busy || (guided && !dirty)}
                    >
                      <Save size={16} aria-hidden="true" />
                      Lưu bản nháp
                    </button>
                  )}
                  {guided && step > 0 && (
                    <button
                      type="button"
                      className="jp-button"
                      disabled={busy}
                      onClick={() => moveStep(step - 1)}
                    >
                      <ArrowLeft size={16} aria-hidden="true" />
                      Quay lại
                    </button>
                  )}
                  {guided && (
                    <button
                      type="button"
                      className="jp-button jp-primary"
                      disabled={busy}
                      onClick={(event) => continueStep(event.currentTarget.form)}
                    >
                      {step === 2
                        ? content.headcount || content.compensation
                          ? "Lưu và xem trước"
                          : "Bỏ qua và xem trước"
                        : "Tiếp tục"}
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  )}
                  {!guided && job && (
                    <button
                      type="button"
                      className="jp-button jp-primary"
                      disabled={busy}
                      onClick={(event) => {
                        if (event.currentTarget.form?.reportValidity()) void showPreview();
                      }}
                    >
                      <Eye size={16} aria-hidden="true" />
                      Lưu và xem trước
                    </button>
                  )}
                </div>
              </div>
            </form>
          )}
          {view === "preview" && preview && (
            <div className="jp-preview">
              <div className="jp-preview-heading">
                <h3>Xem trước bản gửi duyệt</h3>
                <p>Kiểm tra nội dung và xác nhận gửi để bộ phận xét duyệt xử lý.</p>
              </div>
              {!preview.submissionEligible && (
                <div className="jp-feedback jp-warning" role="alert">
                  <strong>Cần hoàn tất trước khi gửi</strong>
                  <ul>
                    {preview.validationIssues.map((issue, index) => (
                      <li key={`${issue.field}:${index}`}>{issueLabel(issue.field, issue.code)}</li>
                    ))}
                  </ul>
                </div>
              )}
              <JobContentView
                content={preview.content}
                findings={previewCurrent ? currentFindings : []}
                onEdit={guided && editable ? openReviewSection : undefined}
                editDisabled={busy}
              />
              {!previewCurrent && (
                <div className="jp-feedback jp-warning" role="alert">
                  <p>Bản xem trước cần được cập nhật trước khi gửi duyệt.</p>
                  <button className="jp-button" disabled={busy} onClick={() => void showPreview()}>
                    Tải lại bản xem trước
                  </button>
                </div>
              )}{" "}
              <div
                className={`jp-editor-footer jp-writing-footer${guided ? " jp-creation-footer" : ""}`}
              >
                {!guided && (
                  <button className="jp-button" onClick={() => changeView("edit")}>
                    Tiếp tục chỉnh sửa
                  </button>
                )}
                <button
                  className="jp-button jp-primary"
                  ref={submitTrigger}
                  disabled={busy || !preview.submissionEligible || !previewCurrent}
                  onClick={() => {
                    if (!analysisCurrent || analysis.historical) setConfirmUnanalyzed(true);
                    else sendForReview();
                  }}
                >
                  <Send size={16} aria-hidden="true" />
                  Xác nhận gửi duyệt
                </button>
              </div>
            </div>
          )}
          {view === "published" && job && (
            <PublishedContent key={job.publishedRevisionId} job={job} scope={scope} />
          )}
          {view === "history" && job && <JobReviewHistory job={job} scope={scope} />}
        </div>
        <aside
          className="jp-workspace-side"
          aria-label="Quản lý tin"
          tabIndex={guided ? undefined : 0}
        >
          <details className="jp-detail-tools" open>
            <summary>
              Quản lý tin tuyển dụng <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <section className="jp-side-section">
              <h3>
                <Users size={18} aria-hidden="true" />
                Người phụ trách
              </h3>
              {job ? (
                <JobResponsibility
                  job={job}
                  owner={owner}
                  scope={scope}
                  busy={busy}
                  onChange={accept}
                  run={run}
                />
              ) : (
                <p>
                  Lưu bản nháp để quản lý phân công.{" "}
                  {owner
                    ? "Bạn sẽ được ghi nhận là chủ sở hữu phụ trách tin."
                    : "Bạn sẽ được tự động phân công vào tin do mình tạo."}
                </p>
              )}
            </section>
            {!guided && (
              <section className="jp-side-section">
                <h3>Xuất bản và cập nhật</h3>
                {job && (
                  <div className="jp-badges" aria-label="Trạng thái tin tuyển dụng">
                    <span className={`jp-badge jp-status-${job.status.toLowerCase()}`}>
                      {jobStatusLabels[job.status]}
                    </span>
                    {job.workingRevision && (
                      <span
                        className={`jp-badge jp-revision-${job.workingRevision.state.toLowerCase()}`}
                      >
                        {revisionLabels[job.workingRevision.state]} · v
                        {job.workingRevision.revisionNumber}
                      </span>
                    )}
                  </div>
                )}
                <p>Thay đổi nội dung cần được xét duyệt trước khi xuất bản.</p>
                {job?.approvedDeadline && (
                  <p>
                    Hạn đã duyệt: <strong>{formatJobDate(job.approvedDeadline)}</strong>
                  </p>
                )}
                {can("CREATE_DRAFT") && (
                  <button
                    className="jp-button jp-primary"
                    disabled={busy}
                    onClick={() => {
                      void run(async () => {
                        const updated = await deriveJob(job!);
                        accept(updated);
                        const next = updated.workingRevision!.content;
                        setContent(next);
                        savedContent.current = JSON.stringify(next);
                        setView("edit");
                        setNotice("Đã tạo bản nháp mới từ bản gần nhất.");
                      });
                    }}
                  >
                    Tạo bản chỉnh sửa
                  </button>
                )}
                {can("WITHDRAW") && (
                  <button
                    className="jp-button"
                    disabled={busy}
                    onClick={() => setConfirmation("withdraw")}
                  >
                    Rút bản gửi duyệt
                  </button>
                )}
                {can("PAUSE") && (
                  <button
                    className="jp-button"
                    disabled={busy || dirty}
                    onClick={() => {
                      void run(async () => {
                        accept(await changeJobStatus(job!, "pause"));
                        setNotice("Đã tạm dừng tin tuyển dụng.");
                      });
                    }}
                  >
                    <Pause size={16} aria-hidden="true" />
                    Tạm dừng tin
                  </button>
                )}
                {can("RESUME") && (
                  <button
                    className="jp-button"
                    disabled={busy || dirty}
                    onClick={() => {
                      void run(async () => {
                        accept(await changeJobStatus(job!, "resume"));
                        setNotice("Tin đã được đăng trở lại.");
                      });
                    }}
                  >
                    <Play size={16} aria-hidden="true" />
                    Tiếp tục đăng tin
                  </button>
                )}
                {can("CLOSE") && (
                  <button
                    className="jp-button jp-danger"
                    disabled={busy || dirty}
                    onClick={() => setConfirmation("close")}
                  >
                    Đóng tin tuyển dụng
                  </button>
                )}
                {dirty && job && (
                  <p className="jp-hint">Lưu nội dung trước khi thay đổi trạng thái xuất bản.</p>
                )}
                {job && ["CLOSED", "EXPIRED"].includes(job.status) && (
                  <p>Tin đã kết thúc. Không thể tiếp tục đăng hoặc tạo bản chỉnh sửa.</p>
                )}
              </section>
            )}
          </details>
        </aside>
      </div>
      {editSection !== null && (
        <JobReviewSectionDialog
          key={editSection}
          content={content}
          step={editSection}
          focusField={editFocusField}
          title={creationSteps[editSection]}
          onClose={closeReviewSection}
          onSave={saveReviewSection}
          onDirtyChange={(value) => {
            editDirtyRef.current = value;
            setDialogDirty(value);
            if (value) setScanEditSequence((sequence) => sequence + 1);
          }}
          returnFocus={editTrigger.current}
        />
      )}
      <AlertDialog
        open={confirmUnanalyzed}
        onOpenChange={(open) => {
          if (!busy) setConfirmUnanalyzed(open);
        }}
      >
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            submitTrigger.current?.focus();
          }}
        >
          <AlertDialogTitle>Gửi duyệt khi chưa có kết quả phân tích AI?</AlertDialogTitle>
          <AlertDialogDescription>
            Phiên bản JD này chưa có kết quả phân tích AI hiện hành. Bạn có thể quay lại chỉnh sửa
            và kiểm tra nội dung, hoặc gửi nguyên bản cho đội ngũ nền tảng xét duyệt.
          </AlertDialogDescription>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={busy}
              onClick={() => {
                if (guided) moveStep(1);
                else changeView("edit");
              }}
            >
              Quay lại chỉnh sửa
            </AlertDialogCancel>
            <button
              className="jp-button jp-primary"
              disabled={busy || !previewCurrent || !preview?.submissionEligible}
              onClick={sendForReview}
            >
              {busy ? "Đang gửi duyệt…" : "Vẫn gửi duyệt"}
            </button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={confirmation !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmation(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogTitle>
            {confirmation === "close"
              ? "Đóng tin tuyển dụng?"
              : confirmation === "withdraw"
                ? "Rút bản đang chờ duyệt?"
                : "Tải lại và bỏ thay đổi chưa lưu?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {confirmation === "close"
              ? "Tin sẽ ngừng công khai và không thể mở lại. Các bản sửa cũng không thể tiếp tục gửi duyệt."
              : confirmation === "withdraw"
                ? "Bản gửi sẽ được lưu trong lịch sử. Bạn cần tạo bản chỉnh sửa mới để gửi duyệt lại."
                : "Nội dung đang nhập sẽ được thay thế bằng dữ liệu mới từ máy chủ."}
          </AlertDialogDescription>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Quay lại</AlertDialogCancel>
            <button
              className="jp-button jp-primary"
              disabled={busy}
              onClick={() => {
                if (confirmation === "reload") {
                  reload();
                  return;
                }
                void run(async () => {
                  const updated =
                    confirmation === "close"
                      ? await changeJobStatus(job!, "close")
                      : await withdrawJob(job!);
                  accept(updated);
                  setView("history");
                  setConfirmation(null);
                  setNotice(
                    confirmation === "close" ? "Đã đóng tin tuyển dụng." : "Đã rút bản gửi duyệt.",
                  );
                });
              }}
            >
              {busy
                ? "Đang xử lý…"
                : confirmation === "close"
                  ? "Xác nhận đóng tin"
                  : confirmation === "withdraw"
                    ? "Xác nhận rút bản gửi"
                    : "Tải lại dữ liệu"}
            </button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={blocker.status === "blocked"}
        onOpenChange={(open) => {
          if (!open) blocker.reset?.();
        }}
      >
        <AlertDialogContent>
          <AlertDialogTitle>
            {busy ? "Đang xử lý yêu cầu" : "Rời trang khi chưa lưu?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {busy
              ? "Vui lòng chờ yêu cầu hoàn tất trước khi rời trang."
              : "Các thay đổi chưa lưu sẽ bị mất. Bạn có thể ở lại để lưu bản nháp."}
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>Ở lại</AlertDialogCancel>
            {!busy && (
              <button className="jp-button jp-primary" onClick={() => blocker.proceed?.()}>
                Bỏ thay đổi và rời trang
              </button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
function PublishedContent({ job, scope }: { job: Job; scope: string }) {
  const [scan, setScan] = useState<ScanView | null>(null);
  const published = useQuery({
    queryKey: ["job-published", scope, job.id, job.publishedRevisionId],
    queryFn: () => findPublished(job),
    retry: false,
  });
  return (
    <div className="jp-preview">
      <div className="jp-preview-heading">
        <h3>Bản đã duyệt</h3>
        <p>
          {job.status === "PUBLISHED"
            ? "Đây là nội dung đang công khai cho ứng viên."
            : "Đây là bản được duyệt gần nhất. Tin hiện không công khai."}
        </p>
      </div>
      {published.isPending ? (
        <p className="jp-loading" role="status">
          Đang tải nội dung…
        </p>
      ) : published.isError ? (
        <div className="jp-feedback jp-error">
          <p role="alert">Không thể tải bản đã duyệt.</p>
          <button
            className="jp-button"
            onClick={() => {
              void published.refetch();
            }}
          >
            Thử lại
          </button>
        </div>
      ) : (
        <>
          <JobScanPanel
            compact
            job={job}
            revision={published.data}
            busy={published.isFetching}
            editable={false}
            localEdits={false}
            editSequence={0}
            recover={() => published.refetch()}
            onResult={setScan}
          />
          <JobContentView
            content={published.data.content}
            findings={
              scan?.revisionId === published.data.id &&
              scan.revisionVersion === published.data.version &&
              scan.mode === "crawler" &&
              !scan.outdated
                ? scan.report?.findings
                : undefined
            }
          />
        </>
      )}
    </div>
  );
}
function JobReviewHistory({ job, scope }: { job: Job; scope: string }) {
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<RevisionHistory | null>(null);
  const history = useQuery({
    queryKey: ["job-history", scope, job.id, job.version, page],
    queryFn: () => jobHistory(job.id, page),
    retry: false,
  });
  return (
    <section className="jp-history">
      {history.isPending ? (
        <p className="jp-loading" role="status">
          Đang tải lịch sử…
        </p>
      ) : history.isError ? (
        <div className="jp-feedback jp-error">
          <p role="alert">{jobError(history.error)}</p>
          <button
            className="jp-button"
            onClick={() => {
              void history.refetch();
            }}
          >
            Thử lại
          </button>
        </div>
      ) : (
        <>
          <ol className="jp-history-list">
            {history.data.content.map((revision) => (
              <li key={revision.id}>
                <div className="jp-row">
                  <button
                    className="jp-history-link"
                    aria-pressed={selected?.id === revision.id}
                    onClick={() => setSelected(selected?.id === revision.id ? null : revision)}
                  >
                    Bản v{revision.revisionNumber} · {revision.content.title || "Chưa có chức danh"}
                  </button>
                  <span className={`jp-badge jp-revision-${revision.state.toLowerCase()}`}>
                    {revisionLabels[revision.state]}
                  </span>
                </div>
                <p>
                  Tạo {formatJobDate(revision.createdAt)}
                  {revision.submittedAt && ` · Gửi ${formatJobDate(revision.submittedAt)}`}
                  {revision.decidedAt && ` · Xét duyệt ${formatJobDate(revision.decidedAt)}`}
                  {revision.withdrawnAt && ` · Rút ${formatJobDate(revision.withdrawnAt)}`}
                </p>
                {revision.id === job.publishedRevisionId && (
                  <p className="jp-hint">Bản được duyệt đang áp dụng cho tin.</p>
                )}
                {revision.rejectionReason && (
                  <p className="jp-rejection">
                    <strong>Lý do từ chối:</strong> {revision.rejectionReason}
                  </p>
                )}
              </li>
            ))}
          </ol>
          <AdminPagination
            page={page}
            pageSize={20}
            totalItems={history.data.totalElements}
            onPageChange={(next) => {
              setPage(next);
              setSelected(null);
            }}
            itemLabel="phiên bản"
          />
          {selected && (
            <div className="jp-history-content">
              <div className="jp-row">
                <h3>Nội dung bản v{selected.revisionNumber}</h3>
                <button className="jp-button" onClick={() => setSelected(null)}>
                  Đóng nội dung
                </button>
              </div>
              <JobContentView content={selected.content} />
            </div>
          )}
        </>
      )}
    </section>
  );
}
