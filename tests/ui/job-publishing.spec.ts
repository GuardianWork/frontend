import { laws } from "../fixtures/legalTimeline";
import { test, expect, login } from "./fixtures";
import type { Page } from "@playwright/test";
import type { Job, JobContent, RevisionHistory } from "../../src/services/jobs";

const completeContent: JobContent = {
  title: "Chuyên viên kinh doanh",
  description:
    "Phát triển khách hàng doanh nghiệp.\n\nTrách nhiệm\nTư vấn và theo dõi hợp đồng.\n\nYêu cầu\nGiao tiếp rõ ràng.\n\nQuyền lợi\nBảo hiểm và đào tạo chuyên môn.",
  location: "Hà Nội",
  employmentType: "FULL_TIME",
  workArrangement: "ONSITE",
  deadline: "2099-12-01T10:00:00Z",
};
const stamp = "2026-10-27T01:00:00Z";
function makeJob(content: JobContent = completeContent): Job {
  return {
    applicationCount: 12,
    id: 83,
    companyId: 101,
    creatorUserId: 3,
    status: "DRAFT",
    version: 2,
    ownerResponsible: true,
    needsReassignment: false,
    workingRevision: {
      id: 91,
      revisionNumber: 1,
      state: "DRAFT",
      version: 3,
      content: structuredClone(content),
    },
    publishedRevisionId: null,
    approvedDeadline: null,
    assignments: [],
    availableActions: ["PREVIEW", "SAVE_DRAFT", "SUBMIT"],
    createdAt: stamp,
    updatedAt: stamp,
  };
}
function paged<T>(content: T[], page = 0, size = 20) {
  return {
    content: content.slice(page * size, (page + 1) * size),
    pageNumber: page,
    pageSize: size,
    totalElements: content.length,
    totalPages: Math.ceil(content.length / size),
    first: page === 0,
    last: (page + 1) * size >= content.length,
  };
}
async function mockJobs(page: Page, initial: Job[] = [makeJob()]) {
  await page.route("**/api/companies/me/verification", (route) =>
    route.fulfill({
      json: {
        status: 200,
        data: {
          id: 101,
          name: "Alpha",
          taxCode: "0101234567",
          verificationStatus: "VERIFIED",
          version: 1,
        },
      },
    }),
  );
  await page.route("**/api/companies/101", (route) =>
    route.fulfill({
      json: {
        status: 200,
        data: {
          id: 101,
          name: "Alpha",
          taxCode: "0101234567",
          verificationStatus: "VERIFIED",
          version: 1,
        },
      },
    }),
  );
  await page.route("**/api/companies/me", (route) =>
    route.fulfill({ json: { status: 200, data: { companyId: 101, companyRole: "RECRUITER" } } }),
  );
  const jobs = structuredClone(initial);
  let conflict = false;
  const writes: { path: string; method: string; body: Record<string, unknown> | null }[] = [];
  const histories = new Map<number, RevisionHistory[]>();
  for (const job of jobs)
    if (job.workingRevision)
      histories.set(job.id, [
        {
          ...structuredClone(job.workingRevision),
          createdAt: stamp,
          submittedAt: null,
          decidedAt: null,
          withdrawnAt: null,
          rejectionReason: null,
        },
      ]);
  await page.route("**/api/companies/me/members?**", (route) =>
    route.fulfill({
      json: {
        status: 200,
        data: paged([
          {
            membershipId: 7,
            userId: 2,
            firstName: "Linh",
            lastName: "Trần",
            email: "linh@example.test",
            companyRole: "RECRUITER",
            status: "ACTIVE",
            joinedAt: stamp,
          },
        ]),
      },
    }),
  );
  await page.route("**/api/companies/me/jobs**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname.endsWith("/scans/latest"))
      return route.fulfill({ json: { status: 200, data: null } });
    const path = url.pathname;
    const method = request.method();
    const body = request.postDataJSON() as Record<string, unknown> | null;
    const reply = (data: unknown, status = 200, message = "OK") =>
      route.fulfill({ status, json: { status, data, message } });
    if (method !== "GET") writes.push({ path, method, body });
    expect(request.headers().authorization).toMatch(/^Bearer /);
    if (path === "/api/companies/me/jobs") {
      if (method === "POST") {
        const job = makeJob(body!.content as JobContent);
        jobs.push(job);
        return reply(job, 201);
      }
      let filtered = jobs;
      if (url.searchParams.get("status"))
        filtered = filtered.filter((job) => job.status === url.searchParams.get("status"));
      if (url.searchParams.get("needsReassignment"))
        filtered = filtered.filter((job) => job.needsReassignment);
      return reply(paged(filtered, Number(url.searchParams.get("page") || 0)));
    }
    const id = Number(path.split("/")[5]);
    const job = jobs.find((job) => job.id === id);
    if (!job) return reply(null, 404, "NOT_FOUND");
    if (
      method !== "GET" &&
      (conflict ||
        (body?.expectedJobVersion ?? Number(url.searchParams.get("expectedJobVersion"))) !==
          job.version)
    )
      return reply(null, 409, "40022 CONCURRENT_MODIFICATION");
    if (path.endsWith("/draft/preview")) {
      const issues = [
        "title",
        "description",
        "location",
        "employmentType",
        "workArrangement",
        "deadline",
      ]
        .filter((key) => !job.workingRevision?.content[key as keyof JobContent])
        .map((field) => ({ field: `content.${field}`, code: "REQUIRED" }));
      if (job.needsReassignment)
        issues.push({ field: "responsibility", code: "RESPONSIBILITY_REQUIRED" });
      return reply({
        content: job.workingRevision!.content,
        jobVersion: job.version,
        revisionVersion: job.workingRevision!.version,
        submissionEligible: issues.length === 0,
        validationIssues: issues,
      });
    }
    if (method === "POST" && path.endsWith("/draft")) {
      const previous = histories.get(id)!.at(-1)!;
      job.workingRevision = {
        id: previous.id + 1,
        revisionNumber: previous.revisionNumber + 1,
        version: 0,
        state: "DRAFT",
        content: structuredClone(previous.content),
      };
      job.version++;
      job.availableActions = ["SAVE_DRAFT", "PREVIEW", "SUBMIT"];
    } else if (method === "PUT" && path.endsWith("/draft")) {
      expect(body!.expectedRevisionVersion).toBe(job.workingRevision!.version);
      job.workingRevision!.content = body!.content as JobContent;
      job.workingRevision!.version++;
      job.version++;
    } else if (path.endsWith("/submit")) {
      expect(body!.confirmed).toBe(true);
      expect(body!.expectedRevisionVersion).toBe(job.workingRevision!.version);
      job.workingRevision!.state = "PENDING_REVIEW";
      job.workingRevision!.version++;
      job.version++;
      job.availableActions = ["WITHDRAW"];
    } else if (path.endsWith("/withdraw")) {
      job.workingRevision = null;
      job.version++;
      job.availableActions = ["CREATE_DRAFT"];
    } else if (path.endsWith("/owner-responsibility")) {
      job.ownerResponsible = Boolean(body!.responsible);
      job.version++;
    } else if (path.includes("/assignments/")) {
      if (method === "PUT")
        job.assignments.push({
          id: 1,
          membershipId: 7,
          membershipJoinedAt: stamp,
          assignedAt: stamp,
        });
      else job.assignments = [];
      job.version++;
    } else if (path.endsWith("/pause")) {
      job.status = "PAUSED";
      job.availableActions = ["CREATE_DRAFT", "RESUME", "CLOSE"];
      job.version++;
    } else if (path.endsWith("/resume")) {
      job.status = "PUBLISHED";
      job.availableActions = ["CREATE_DRAFT", "PAUSE", "CLOSE"];
      job.version++;
    } else if (path.endsWith("/close")) {
      job.status = "CLOSED";
      job.availableActions = [];
      job.version++;
    } else if (path.endsWith("/revisions")) {
      if (job.workingRevision)
        histories.set(id, [
          {
            ...structuredClone(job.workingRevision),
            createdAt: stamp,
            submittedAt: job.workingRevision.state === "PENDING_REVIEW" ? stamp : null,
            decidedAt: null,
            withdrawnAt: null,
            rejectionReason: null,
          },
        ]);
      return reply(
        paged(
          histories.get(id) ?? [],
          Number(url.searchParams.get("page") || 0),
          Number(url.searchParams.get("size") || 20),
        ),
      );
    }
    job.needsReassignment = !job.ownerResponsible && !job.assignments.length;
    return reply(job);
  });
  return {
    writes,
    clearConflict: () => {
      conflict = false;
    },
    setConflict: () => {
      conflict = true;
    },
    getJobs: () => jobs,
    histories,
  };
}
async function noOverflow(page: Page) {
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth > innerWidth + 1 ||
        document.querySelector("main")!.scrollWidth >
          document.querySelector("main")!.clientWidth + 1,
    ),
  ).toBe(false);
}

test("owner creates a guided draft, resumes progress, recovers failed save and submits the persisted revision", async ({
  page,
}, info) => {
  const mock = await mockJobs(page, []);
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs");
  await expect(
    page.getByRole("heading", { name: "Bắt đầu với tin tuyển dụng đầu tiên" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Đăng tin tuyển dụng" }).first().click();
  await page.getByLabel("Chức danh công việc", { exact: true }).fill("Chuyên viên kinh doanh");
  const continueButton = page.getByRole("button", { name: "Tiếp tục", exact: true });
  await expect(page.getByRole("textbox", { name: "Mô tả công việc", exact: true })).toBeHidden();
  await continueButton.click();
  await expect(page.getByText("Vui lòng bổ sung các thông tin sau để tiếp tục.")).toBeVisible();
  expect(mock.writes).toHaveLength(0);
  await expect(page.getByRole("combobox", { name: "Loại công việc", exact: true })).toBeFocused();
  await expect(page.getByRole("combobox", { name: "Loại công việc", exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await page
    .getByRole("textbox", { name: "Địa điểm làm việc", exact: true })
    .fill(completeContent.location!);
  await page
    .getByRole("combobox", { name: "Loại công việc", exact: true })
    .selectOption("FULL_TIME");
  await page
    .getByRole("combobox", { name: "Hình thức làm việc", exact: true })
    .selectOption("ONSITE");
  const deadline = page.getByLabel("Hạn ứng tuyển", { exact: true });
  await deadline.fill("2000-01-01");
  expect(await deadline.evaluate((input: HTMLInputElement) => input.validity.rangeUnderflow)).toBe(
    true,
  );
  await deadline.fill("2099-12-01");
  await continueButton.click();
  await expect(page).toHaveURL(/jobId=83/);
  await expect(page.getByRole("textbox", { name: "Mô tả công việc", exact: true })).toBeVisible();
  await continueButton.click();
  await expect(page.getByRole("textbox", { name: "Mô tả công việc", exact: true })).toBeFocused();
  await expect(page.getByRole("textbox", { name: "Mô tả công việc", exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Mô tả công việc", exact: true })).toBeVisible();
  await page
    .getByRole("textbox", { name: "Mô tả công việc", exact: true })
    .fill(completeContent.description!);
  mock.setConflict();
  await continueButton.click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Mô tả công việc", exact: true })).toHaveText(
    completeContent.description!.replace(/\n/g, ""),
  );
  mock.clearConflict();
  await continueButton.click();
  await expect(page.getByRole("button", { name: "Bỏ qua và xem trước" })).toBeVisible();
  await expect(page.getByLabel("Trách nhiệm công việc", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Yêu cầu bắt buộc", { exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await noOverflow(page);
  await page.screenshot({ path: "/tmp/job-creation-mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: `/tmp/job-publishing-${info.project.name}-editor.png`,
    fullPage: true,
  });
  await noOverflow(page);
  await page.getByRole("button", { name: "Bỏ qua và xem trước" }).click();
  await expect(page.getByRole("button", { name: "Xác nhận gửi duyệt" })).toBeEnabled();
  await page.screenshot({
    path: `/tmp/job-publishing-${info.project.name}-preview.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Xác nhận gửi duyệt" }).click();
  await page.getByRole("button", { name: "Vẫn gửi duyệt" }).click();
  await expect(page.getByText("Đã gửi bản tin để xét duyệt.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Rút bản gửi duyệt", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Bản v1 đang chờ duyệt", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Rút bản gửi duyệt", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận rút bản gửi" }).click();
  await expect(page.getByRole("button", { name: "Tạo bản chỉnh sửa" })).toBeVisible();
  const saved = mock.writes.findLast(
    (write) => write.method === "PUT" && write.path.endsWith("/draft"),
  );
  expect(Object.keys(saved!.body!.content as JobContent).sort()).toEqual(
    ["title", "description", "employmentType", "workArrangement", "location", "deadline"].sort(),
  );
});

test("a saved draft remains successful when the browser cannot store step progress", async ({
  page,
}) => {
  const mock = await mockJobs(page, []);
  await login(page, "owner_demo", true);
  await page.goto("/recruiter/jobs?create=true");
  await page.getByLabel("Chức danh công việc", { exact: true }).fill("Chuyên viên vận hành");
  await page
    .getByRole("combobox", { name: "Loại công việc", exact: true })
    .selectOption("FULL_TIME");
  await page
    .getByRole("combobox", { name: "Hình thức làm việc", exact: true })
    .selectOption("ONSITE");
  await page.getByLabel("Địa điểm làm việc", { exact: true }).fill(completeContent.location!);
  await page.getByLabel("Hạn ứng tuyển", { exact: true }).fill("2099-12-01");
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("job-creation:"))
        throw new DOMException("Storage unavailable", "QuotaExceededError");
      original.call(this, key, value);
    };
  });
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(page).toHaveURL(/jobId=83/);
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(mock.writes.filter((write) => write.method === "POST")).toHaveLength(1);
  expect(mock.getJobs()[0].workingRevision?.content.title).toBe("Chuyên viên vận hành");
});

test("assignment preserves typed content and stale edits never report success", async ({
  page,
}, info) => {
  const mock = await mockJobs(page);
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await page.getByRole("button", { name: "Soạn tin", exact: true }).click();
  await page.getByLabel("Chức danh công việc", { exact: true }).fill("Bản sửa chưa lưu");
  await page.getByLabel("Tôi chịu trách nhiệm với tư cách trưởng ban tuyển dụng").click();
  await expect(
    page.getByText("Chưa có người phụ trách. Cần phân công trước khi gửi duyệt.", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Linh Trần").click();
  await expect(page.getByLabel("Linh Trần")).toBeChecked();
  await expect(page.getByLabel("Chức danh công việc", { exact: true })).toHaveValue(
    "Bản sửa chưa lưu",
  );
  await expect(
    page.getByText("Chưa có người phụ trách. Cần phân công trước khi gửi duyệt.", { exact: true }),
  ).toHaveCount(0);
  mock.setConflict();
  await page.getByRole("button", { name: "Lưu bản nháp", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("đã được người khác cập nhật");
  await expect(page.getByLabel("Chức danh công việc", { exact: true })).toHaveValue(
    "Bản sửa chưa lưu",
  );
  await page.screenshot({
    path: `/tmp/job-publishing-${info.project.name}-conflict.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Quay lại danh sách" }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("button", { name: "Ở lại", exact: true }).click();
  await expect(page.getByLabel("Chức danh công việc", { exact: true })).toHaveValue(
    "Bản sửa chưa lưu",
  );
  await noOverflow(page);
});

test("list filters reach the API and publication controls require explicit closing confirmation", async ({
  page,
}, info) => {
  const job = makeJob();
  job.status = "PUBLISHED";
  job.publishedRevisionId = 91;
  job.approvedDeadline = completeContent.deadline!;
  job.workingRevision!.state = "APPROVED";
  const mock = await mockJobs(page, [
    job,
    { ...makeJob(), id: 84, needsReassignment: true, ownerResponsible: false },
  ]);
  job.workingRevision = null;
  mock.getJobs()[0].workingRevision = null;
  mock.getJobs()[0].availableActions = ["CREATE_DRAFT", "PAUSE", "CLOSE"];
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs");
  await expect(page.locator(".jp-job-list > li")).toHaveCount(2);
  await page.screenshot({
    path: `/tmp/job-publishing-${info.project.name}-list.png`,
    fullPage: true,
  });
  await noOverflow(page);
  await page.getByLabel("Cần phân công lại", { exact: true }).check();
  await expect(page.locator(".jp-job-list > li")).toHaveCount(1);
  await page.getByLabel("Cần phân công lại", { exact: true }).uncheck();
  await page.getByLabel("Trạng thái xuất bản").selectOption("PUBLISHED");
  await expect(page.locator(".jp-job-list > li")).toHaveCount(1);
  await page.getByRole("link", { name: /^Quản lý Chuyên viên/ }).click();
  await page.getByRole("button", { name: "Bản đã duyệt", exact: true }).click();
  await expect(
    page.getByText("Đây là nội dung đang công khai cho ứng viên.", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".jp-content-view")).toContainText(completeContent.description!);
  await page.getByRole("button", { name: "Tạm dừng tin", exact: true }).click();
  await expect(page.getByRole("button", { name: "Tiếp tục đăng tin", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Tiếp tục đăng tin", exact: true }).click();
  await expect(page.getByRole("button", { name: "Tạm dừng tin", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Đóng tin tuyển dụng", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toContainText("không thể mở lại");
  await page.getByRole("button", { name: "Xác nhận đóng tin", exact: true }).click();
  await expect(page.getByText("Đã đóng tin tuyển dụng.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tiếp tục đăng tin", exact: true })).toHaveCount(0);
});

test("assigned recruiter cannot change responsibility; request failure has a retry state", async ({
  page,
}) => {
  await mockJobs(page);
  await login(page, "owner_demo", true);
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      json: {
        status: 200,
        data: {
          id: 3,
          username: "owner_demo",
          email: "owner@example.test",
          firstName: "Minh",
          lastName: "Lê",
          role: "USER",
          emailVerified: true,
          recruitingEmailEligible: true,
          activeMembership: {
            companyId: 101,
            companyName: "Alpha",
            companyRole: "RECRUITER",
            joinedAt: stamp,
          },
        },
      },
    }),
  );
  await page.goto("/rec/jobs?jobId=83");
  await expect(
    page.getByText("Chủ sở hữu công ty đang chịu trách nhiệm với tin này.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Tôi chịu trách nhiệm với tư cách trưởng ban tuyển dụng"),
  ).toHaveCount(0);
  await page.route("**/api/companies/me/jobs?**", (route) =>
    route.fulfill({ status: 503, json: { status: 503, message: "Unavailable", data: null } }),
  );
  await page.getByRole("button", { name: "Quay lại danh sách" }).click();
  await expect(page.getByRole("heading", { name: "Chưa tải được danh sách" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Thử lại", exact: true })).toBeVisible();
});

test("rejection reasons remain readable and a replacement draft starts from the rejected content", async ({
  page,
}) => {
  const seed = makeJob();
  const mock = await mockJobs(page, [seed]);
  const rejected = mock.histories.get(83)![0];
  rejected.state = "REJECTED";
  rejected.rejectionReason = "Vui lòng làm rõ quyền lợi của vị trí.";
  rejected.decidedAt = stamp;
  mock.getJobs()[0].workingRevision = null;
  mock.getJobs()[0].availableActions = ["CREATE_DRAFT"];
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await expect(
    page.getByRole("heading", { level: 1, name: completeContent.title!, exact: true }),
  ).toBeVisible();
  await expect(page.locator(".jp-content-view")).toContainText(completeContent.description!);
  await page.getByRole("button", { name: "Lịch sử xét duyệt", exact: true }).click();
  await expect(page.getByText(rejected.rejectionReason, { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Bản v1 · Chuyên viên kinh doanh", exact: true }).click();
  await expect(page.locator(".jp-history-content")).toContainText(completeContent.description!);
  await page.getByRole("button", { name: "Tạo bản chỉnh sửa", exact: true }).click();
  await expect(page.getByLabel("Chức danh công việc", { exact: true })).toHaveValue(
    completeContent.title!,
  );
  await expect(page.getByText("Bản nháp · v2", { exact: true })).toBeVisible();
});

test("expired jobs with unfinished revisions open in readable preview without an editor", async ({
  page,
}) => {
  const job = makeJob();
  job.status = "EXPIRED";
  job.availableActions = [];
  await mockJobs(page, [job]);
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await expect(page.locator(".jp-content-view")).toBeVisible();
  await expect(page.getByText("Tin đã kết thúc.", { exact: false })).toBeVisible();
  await expect(page.getByLabel("Chức danh công việc", { exact: true })).toHaveCount(0);
});

test("remote jobs keep multiline descriptions and optional values can be added then omitted", async ({
  page,
}) => {
  const mock = await mockJobs(page);
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await page.getByRole("button", { name: "Soạn tin", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Hình thức làm việc", exact: true })
    .selectOption("REMOTE");
  await page.getByLabel("Khu vực có thể làm việc từ xa", { exact: true }).fill("Toàn thế giới");
  await page.setViewportSize({ width: 390, height: 844 });
  await noOverflow(page);
  await page.screenshot({ path: "/tmp/job-publishing-mobile-editor.png", fullPage: true });
  await page.getByLabel("Số lượng tuyển", { exact: true }).fill("2");
  await page.getByRole("combobox", { name: "Mức lương", exact: true }).selectOption("true");
  await page.getByLabel("Lương tối thiểu", { exact: true }).fill("15000000");
  await page.getByLabel("Lương tối đa", { exact: true }).fill("25000000");
  await expect(page.getByRole("button", { name: "Thêm câu hỏi" })).toHaveCount(0);
  await page.getByRole("button", { name: "Lưu và xem trước" }).click();
  await expect(page.getByRole("button", { name: "Xác nhận gửi duyệt" })).toBeEnabled();
  await expect(page.locator(".jp-content-view")).toContainText(
    "Khu vực làm việc từ xa: Toàn thế giới",
  );
  await expect(page.locator(".jp-content-view")).toContainText(completeContent.description!);
  await page.getByRole("button", { name: "Tiếp tục chỉnh sửa" }).click();
  await page.getByLabel("Số lượng tuyển", { exact: true }).fill("");
  await page.getByRole("combobox", { name: "Mức lương", exact: true }).selectOption("false");
  await page.getByRole("button", { name: "Lưu và xem trước" }).click();
  await expect(page.locator(".jp-content-view")).toContainText("Không công khai mức lương");
  await page.getByRole("button", { name: "Tiếp tục chỉnh sửa" }).click();
  await page.getByRole("combobox", { name: "Mức lương", exact: true }).selectOption("");
  await page.getByRole("button", { name: "Lưu và xem trước" }).click();
  await expect(page.getByRole("button", { name: "Xác nhận gửi duyệt" })).toBeEnabled();
  await expect(page.locator(".jp-content-view")).toContainText("Chưa có thông tin lương");
  const saved = mock.writes
    .filter((write) => write.path.endsWith("/draft") && write.method === "PUT")
    .at(-1)!;
  expect(saved.body!.content).not.toHaveProperty("compensation");
  expect(saved.body!.content).not.toHaveProperty("headcount");
  expect(saved.body!.content).not.toHaveProperty("screeningQuestions");
});

test("description formatting survives save, refresh and review without interpreting legacy HTML", async ({
  page,
}) => {
  const mock = await mockJobs(page);
  await login(page, "owner_demo", true);
  await page.goto("/recruiter/jobs?jobId=83");
  await page.getByRole("button", { name: "Soạn tin", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Mô tả công việc", exact: true });
  await editor.fill("Công việc mới");
  await editor.press("ControlOrMeta+a");
  await page.getByRole("button", { name: "In đậm", exact: true }).click();
  await page.getByRole("button", { name: "In nghiêng", exact: true }).click();
  await page.getByRole("button", { name: "Danh sách dấu đầu dòng", exact: true }).click();
  await page.getByRole("button", { name: "Lưu và xem trước" }).click();
  await expect(
    page.locator(".jp-content-view .job-description :is(strong em, em strong)"),
  ).toHaveText("Công việc mới");
  await expect(page.locator(".jp-content-view .job-description li")).toHaveCount(1);
  expect(mock.getJobs()[0].workingRevision!.content.description).toContain("guardwork:markdown:v1");
  await page.reload();
  await page.getByRole("button", { name: "Soạn tin", exact: true }).click();
  await expect(editor.locator(":is(strong em, em strong)")).toHaveText("Công việc mới");
  await editor.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "/tmp/job-description-editor-desktop.png", fullPage: true });
  const writesBeforeBlankDescription = mock.writes.length;
  await editor.fill(" ");
  await page.getByRole("button", { name: "Lưu và xem trước" }).click();
  await expect(editor).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Vui lòng nhập mô tả công việc.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Xác nhận gửi duyệt" })).toHaveCount(0);
  expect(mock.writes).toHaveLength(writesBeforeBlankDescription);
  await editor.fill('<script>alert("x")</script>');
  await page.getByRole("button", { name: "Lưu và xem trước" }).click();
  await expect(page.locator(".job-description")).toContainText('<script>alert("x")</script>');
  await expect(page.locator(".job-description script")).toHaveCount(0);
});

test("public descriptions render saved formatting and ignore executable markup", async ({
  page,
}) => {
  await page.route("**/api/jobs/42", (route) =>
    route.fulfill({
      json: {
        status: 200,
        data: {
          content: {
            ...completeContent,
            description:
              "<!-- guardwork:markdown:v1 -->\n**Công việc** và *quyền lợi*\n\n- Đào tạo\n\n<script>alert(1)</script><img src=x onerror=alert(1)>",
          },
        },
      },
    }),
  );
  await page.goto("/jobs?job=42");
  await expect(page.locator(".job-description strong")).toHaveText("Công việc");
  await expect(page.locator(".job-description em")).toHaveText("quyền lợi");
  await expect(page.locator(".job-description li")).toHaveText("Đào tạo");
  await expect(page.locator(".job-description script, .job-description img")).toHaveCount(0);
});

test("job title search submits with filters and survives reload and job navigation", async ({
  page,
}) => {
  await mockJobs(page);
  let fail = false;
  await page.route("**/api/companies/me/jobs?**", async (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (fail) return route.fulfill({ status: 503, json: { status: 503, message: "Unavailable" } });
    const content = params.get("keyword") === "Không có" ? [] : [makeJob()];
    await route.fulfill({ json: { status: 200, data: paged(content) } });
  });
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?page=2&status=DRAFT");
  const input = page.getByLabel("Tìm theo tiêu đề tin");
  await input.fill("kinh doanh");
  expect(new URL(page.url()).searchParams.has("keyword")).toBe(false);
  const request = page.waitForRequest(
    (request) =>
      new URL(request.url()).pathname === "/api/companies/me/jobs" &&
      new URL(request.url()).searchParams.get("keyword") === "kinh doanh",
  );
  await input.press("Enter");
  const params = new URL((await request).url()).searchParams;
  expect(params.get("page")).toBe("0");
  expect(params.get("status")).toBe("DRAFT");
  await expect(page.locator(".jp-search-results")).toHaveText("1 tin tuyển dụng cho “kinh doanh”");
  await page.reload();
  await expect(input).toHaveValue("kinh doanh");
  await page.screenshot({ path: "/tmp/recruiter-job-search.png", fullPage: true });
  await noOverflow(page);
  await page.getByRole("link", { name: /^Quản lý Chuyên viên/ }).click();
  await page.goBack();
  await expect(input).toHaveValue("kinh doanh");
  await input.fill("Không có");
  await page.getByRole("button", { name: "Tìm kiếm", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Không có tin phù hợp" })).toBeVisible();
  fail = true;
  await input.fill("Kế toán");
  await input.press("Enter");
  await expect(page.getByRole("heading", { name: "Chưa tải được danh sách" })).toBeVisible();
  await expect(input).toHaveValue("Kế toán");
  fail = false;
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(page.locator(".jp-job-list > li")).toHaveCount(1);
  await page.getByRole("button", { name: "Xóa bộ lọc", exact: true }).click();
  await expect(input).toHaveValue("");
  await expect(page.getByLabel("Trạng thái xuất bản")).toHaveValue("");
});

test("job rows show application totals with scoped links, zero and unavailable states", async ({
  page,
}) => {
  await mockJobs(page, [
    makeJob(),
    { ...makeJob(), id: 84, applicationCount: 0 },
    { ...makeJob(), id: 85, status: "SUSPENDED", applicationCount: null },
  ]);
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs");
  const count = page.getByRole("link", {
    name: "12 ứng viên cho Chuyên viên kinh doanh",
    exact: true,
  });
  await expect(count).toHaveAttribute("href", /jobId=83/);
  await expect(
    page.getByRole("link", { name: "0 ứng viên cho Chuyên viên kinh doanh", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".jp-job-row").last().locator(".jp-job-candidates a")).toHaveCount(0);
  await noOverflow(page);
  await page.screenshot({ path: "/tmp/recruiter-job-candidates.png", fullPage: true });
  // Column labels must line up with their corresponding job-row cells.
  const alignment = await page.evaluate(() => {
    const header = [...document.querySelectorAll(".jp-job-columns > span")];
    const cells = [...document.querySelector(".jp-job-row")!.children];
    return header.map((label, index) =>
      Math.abs(label.getBoundingClientRect().left - cells[index].getBoundingClientRect().left),
    );
  });
  for (const offset of alignment) expect(offset).toBeLessThanOrEqual(1);
  const search = await page.locator(".jp-search").boundingBox();
  const row = await page.locator(".jp-job-row").first().boundingBox();
  expect(search!.x).toBe(row!.x);
  await expect(page.locator(".jp-search")).toHaveCSS("padding-left", "24px");
  await expect(count.locator("strong")).toHaveCSS("font-size", "22px");
  await count.click();
  await expect(page).toHaveURL(/rec\/applications\?jobId=83/);
});

for (const state of ["DRAFT", "PENDING_REVIEW", "APPROVED", "REJECTED"] as const) {
  test(`opening a ${state} job shows the newest JD automatically`, async ({ page }) => {
    const job = makeJob();
    job.workingRevision!.revisionNumber = 2;
    job.workingRevision!.state = state;
    const mock = await mockJobs(page, [job]);
    if (state === "APPROVED" || state === "REJECTED") {
      mock.getJobs()[0].workingRevision = null;
      mock.getJobs()[0].availableActions = ["CREATE_DRAFT"];
    }
    await login(page, "owner_demo", true);
    await page.goto("/rec/jobs?jobId=83");
    await expect(page.getByRole("button", { name: "Bản mới nhất", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.locator(".jp-content-view")).toContainText(completeContent.description!);
    await expect(page.getByLabel("Chức danh công việc", { exact: true })).toHaveCount(0);
    expect(mock.writes).toEqual([]);
    await noOverflow(page);
    if (state === "DRAFT") {
      await page.screenshot({ path: "/tmp/job-detail-preview-after.png", fullPage: true });
      await page.getByRole("button", { name: "Soạn tin", exact: true }).click();
      await expect(page.getByLabel("Chức danh công việc", { exact: true })).toHaveValue(
        completeContent.title!,
      );
    }
  });
}

test("latest JD loading failure offers retry without changing the job", async ({ page }) => {
  const mock = await mockJobs(page);
  mock.getJobs()[0].workingRevision = null;
  mock.getJobs()[0].availableActions = ["CREATE_DRAFT"];
  await login(page, "owner_demo", true);
  let unavailable = true;
  await page.route("**/api/companies/me/jobs/83/revisions?**", async (route) => {
    if (unavailable) {
      await route.fulfill({
        status: 503,
        json: { status: 503, message: "Unavailable", data: null },
      });
    } else {
      await route.fallback();
    }
  });
  await page.goto("/rec/jobs?jobId=83");
  await expect(
    page.getByRole("heading", { name: "Chưa tải được nội dung JD", exact: true }),
  ).toBeVisible();
  unavailable = false;
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(page.locator(".jp-content-view")).toContainText(completeContent.description!);
  expect(mock.writes).toEqual([]);
});

const scanFixture = (status = "COMPLETED", revisionVersion = 3) => ({
  revisionId: 91,
  revisionVersion,
  status,
  mode: "crawler",
  outdated: false,
  analysisText: status === "COMPLETED" ? "Mô tả: 😀 Chỉ tuyển nam dưới 30 tuổi." : null,
  asOfDate: "2026-11-12",
  completedAt: status === "COMPLETED" ? stamp : null,
  report:
    status === "COMPLETED"
      ? {
          schemaVersion: "1",
          outcome: "POTENTIAL_RISKS",
          warnings: ["Cần đối chiếu hoàn cảnh tuyển dụng thực tế."],
          findings: [
            {
              spanText: "Chỉ tuyển nam",
              start: 9,
              end: 22,
              riskType: "DISCRIMINATION",
              severity: "high",
              verdict: "NEEDS_REVIEW",
              explanation: "Yêu cầu về giới tính cần được kiểm tra trong ngữ cảnh công việc.",
              citations: [
                {
                  nodeId: "8",
                  versionValidFrom: "2026-01-01",
                  availability: "AVAILABLE",
                  label: "Điều 8",
                  documentNumber: "45/2019/QH14",
                  sourceUrl: "https://vbpl.vn/van-ban/chi-tiet/139264",
                  quote: "Phân biệt đối xử trong lao động.",
                  quoteGrounded: true,
                  effectiveStatus: "UNKNOWN",
                  applicability: "UNVERIFIED",
                },
              ],
            },
          ],
        }
      : null,
});

test("recruiter follows another user's analysis without requesting a scan", async ({
  page,
}, info) => {
  await mockJobs(page, [
    makeJob({ ...completeContent, description: "Chỉ tuyển nam dưới 30 tuổi." }),
  ]);
  let reads = 0;
  let requests = 0;
  await page.route("**/api/jobs/83/revisions/91/scans", (route) => {
    requests++;
    return route.abort();
  });
  await page.route("**/api/jobs/83/revisions/91/scans/latest?*", (route) => {
    expect(route.request().method()).toBe("GET");
    return route.fulfill({
      json: { data: ++reads === 1 ? null : scanFixture(reads === 2 ? "RUNNING" : "COMPLETED") },
    });
  });
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await expect(page.getByRole("button", { name: "Kiểm tra nội dung với AI" })).toBeEnabled();
  await expect(page.locator(".jp-analysis-count")).toContainText("Đang phân tích", {
    timeout: 15000,
  });
  await expect(page.getByRole("button", { name: "Xem kết quả" })).toBeVisible();
  await expect(page.locator(".jp-content-view mark, .jp-inline-finding")).toHaveCount(0);
  await expect(page.locator(".jp-scan-toggle")).toBeVisible();
  await page.screenshot({ path: info.outputPath("shared-report-desktop.png") });
  await page.reload();
  await expect(page.getByRole("button", { name: "Xem kết quả" })).toBeVisible();
  await expect(page.locator(".jp-content-view mark, .jp-inline-finding")).toHaveCount(0);
  await page.getByRole("button", { name: "Xem kết quả" }).press("Enter");
  await expect(page.locator(".jp-inline-finding")).toBeVisible();
  await expect(page.locator(".jp-content-view mark")).toHaveText("Chỉ tuyển nam");
  await page.getByRole("button", { name: "Ẩn kết quả" }).click();
  await expect(page.locator(".jp-content-view mark, .jp-inline-finding")).toHaveCount(0);
  await expect(page.locator(".jp-analysis-count")).toBeHidden();
  expect(requests).toBe(0);
  await page.route("**/api/jobs/83/revisions/91/scans", (route) => {
    expect(route.request().method()).toBe("POST");
    requests++;
    return route.fulfill({ json: { data: scanFixture() } });
  });
  await page.getByRole("button", { name: "Phân tích lại" }).click();
  await expect.poll(() => requests).toBe(1);
  await expect(page.getByRole("button", { name: "Xem kết quả" })).toBeVisible();
});

test("current JD shows inline AI results without a right-side analysis panel", async ({
  page,
}, testInfo) => {
  await mockJobs(page, [
    makeJob({
      ...completeContent,
      description:
        "Phát triển khách hàng doanh nghiệp.\n\nChỉ tuyển nam dưới 30 tuổi.\n\nTư vấn, theo dõi hợp đồng và chăm sóc khách hàng.",
    }),
  ]);
  await page.route("**/revisions/91/scans", (route) =>
    route.fulfill({ json: { status: 200, data: scanFixture() } }),
  );
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await expect(page.locator(".jp-content-view")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("jd-analysis.png") });
  const button = page.getByRole("button", { name: "Kiểm tra nội dung với AI", exact: true });
  await expect(button).toBeInViewport();
  async function checkActions() {
    const title = (await page
      .getByRole("heading", { name: "Mô tả công việc", exact: true })
      .boundingBox())!;
    for (const action of await page.locator(".jp-scan-actions button").all()) {
      const box = (await action.boundingBox())!;
      expect(Math.abs(title.y + title.height / 2 - box.y - box.height / 2)).toBeLessThan(2);
      expect(box.x).toBeGreaterThan(title.x + title.width);
    }
  }
  await checkActions();
  await expect(page.getByLabel("Ngày tra cứu")).toHaveCount(0);
  await expect(page.locator(".jp-workspace-main .jp-scan")).toHaveCount(1);
  await expect(page.locator(".jp-workspace-side .jp-scan")).toHaveCount(0);
  await expect(page.locator(".jp-scan h3, .jp-scan-revision, .jp-scan-hint")).toHaveCount(0);
  await button.click();
  await expect(page.getByRole("button", { name: "Xem kết quả" })).toBeVisible();
  await expect(page.locator(".jp-analysis-count")).toBeHidden();
  await expect(page.locator(".jp-content-view mark, .jp-inline-finding")).toHaveCount(0);
  await expect(page.locator(".jp-content-view")).toBeInViewport();
  await checkActions();
  await page.screenshot({ path: testInfo.outputPath("jd-default.png") });
  await page.getByRole("button", { name: "Xem kết quả" }).click();
  await expect(page.locator(".jp-inline-finding")).toHaveCount(1);
  await checkActions();
  await expect(
    page.locator(".jp-scan-result, .jp-analysis-count, .legal-lookup-summary"),
  ).toHaveCount(0);
  await expect(page.getByText(/Yêu cầu về giới tính cần được kiểm tra/)).toHaveCount(1);
  await page.screenshot({ path: testInfo.outputPath("jd-results.png") });
  await page.locator(".jp-inline-finding").scrollIntoViewIfNeeded();
  await expect(page.locator(".jp-inline-finding")).toBeInViewport();
  await expect(page.locator(".jp-content-view mark")).toHaveText("Chỉ tuyển nam");
  const inline = page.locator(".jp-inline-finding");
  await expect(inline.getByRole("link", { name: /Xem văn bản gốc/ })).toHaveAttribute(
    "href",
    "https://vbpl.vn/van-ban/chi-tiet/139264",
  );
  await expect(inline).not.toContainText("Ngày tra cứu:");
  await expect(inline).toContainText("Phiên bản từ 01/01/2026");
  const highlight = (await page.locator(".jp-content-view mark").boundingBox())!;
  const expand = (await inline.boundingBox())!;
  expect(expand.y + expand.height).toBeLessThanOrEqual(highlight.y);
  expect(highlight.y - expand.y - expand.height).toBeLessThan(24);
  await expect(inline).toHaveAttribute("open", "");
  await expect(inline.locator(".jp-inline-finding-explanation")).toContainText(
    "Yêu cầu về giới tính cần được kiểm tra",
  );
  await inline.locator("summary").first().press("Enter");
  await expect(inline).not.toHaveAttribute("open");
  await expect(inline.locator(".jp-inline-finding-explanation")).toBeHidden();
  await inline.locator("summary").first().press("Enter");
  await expect(inline.locator(".jp-inline-finding-explanation")).toBeVisible();
  await expect(inline.locator("blockquote")).toBeVisible();
  await inline.locator(".jp-inline-citation summary").click();
  await expect(inline.locator("blockquote")).toBeHidden();
  await inline.locator(".jp-inline-citation summary").press("Enter");
  await expect(inline.locator("blockquote")).toBeVisible();
  await expect(page.getByText("Xem báo cáo phân tích đầy đủ", { exact: true })).toHaveCount(0);
  await expect(page.locator(".jp-scan").getByRole("button")).toHaveCount(2);
  await page.screenshot({ path: testInfo.outputPath("jd-analysis-result.png") });
  await page.getByRole("button", { name: "Soạn tin", exact: true }).click();
  await page.getByLabel("Chức danh công việc", { exact: true }).fill("Nội dung đang sửa");
  await page.getByRole("button", { name: "Bản mới nhất", exact: true }).click();
  await expect(page.locator(".jp-content-view mark")).toHaveCount(0);
  await expect(page.locator(".jp-analysis-count")).toHaveText("Kết quả cần cập nhật");
});

test("inline results expand independently above each highlighted paragraph", async ({ page }) => {
  const description = "Chỉ tuyển nam dưới 30 tuổi.\n\nThử việc 90 ngày.";
  await mockJobs(page, [makeJob({ ...completeContent, description })]);
  const scan = scanFixture();
  const base = scan.report!.findings[0];
  scan.analysisText = description;
  scan.report!.findings = [
    { ...base, start: 0, end: Array.from(base.spanText).length },
    {
      ...base,
      spanText: "Thử việc 90 ngày",
      start: Array.from(description.split("Thử việc")[0]).length,
      end: Array.from(description).length - 1,
      explanation: "Thời gian thử việc cần được kiểm tra theo tính chất công việc.",
      severity: "medium",
      citations: [],
    },
  ];
  await page.route("**/revisions/91/scans", (route) =>
    route.fulfill({ json: { status: 200, data: scan } }),
  );
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await page.getByRole("button", { name: "Kiểm tra nội dung với AI", exact: true }).click();
  await page.getByRole("button", { name: "Xem kết quả" }).click();
  await expect(page.locator(".jp-inline-finding")).toHaveCount(2);
  const passages = page.locator(".jp-inline-passage");
  await expect(passages).toHaveCount(2);
  for (const passage of await passages.all()) {
    const mark = (await passage.locator("mark").boundingBox())!;
    const summary = (await passage.locator(".jp-inline-finding").boundingBox())!;
    expect(summary.y + summary.height).toBeLessThanOrEqual(mark.y);
    expect(mark.y - summary.y - summary.height).toBeLessThan(24);
    await expect(passage.locator(".jp-inline-finding")).toHaveAttribute("open", "");
    await expect(passage.locator(".jp-inline-finding-explanation")).toBeVisible();
  }
  await passages.first().locator(".jp-inline-finding > summary").press("Enter");
  await expect(passages.first().locator(".jp-inline-finding-explanation")).toBeHidden();
  await expect(passages.last().locator(".jp-inline-finding-explanation")).toBeVisible();
});

test("each finding in one paragraph is preceded immediately by its own result and open quotation", async ({
  page,
}, testInfo) => {
  const first = "Ứng viên phải nộp bản chính CCCD và công ty giữ trong suốt thời gian làm việc.";
  const second =
    "Trước khi nhận việc, ứng viên phải đặt cọc 3.000.000 đồng để bảo đảm thực hiện hợp đồng.";
  const description = `Tuyển nhân viên bảo vệ làm việc tại Hồ Chí Minh. ${first} ${second}`;
  await mockJobs(page, [makeJob({ title: "Nhân viên bảo vệ", description })]);
  const scan = scanFixture();
  const base = scan.report!.findings[0];
  scan.analysisText = description;
  scan.report!.findings = [first, second].map((spanText, index) => ({
    ...base,
    spanText,
    start: Array.from(description.slice(0, description.indexOf(spanText))).length,
    end: Array.from(description.slice(0, description.indexOf(spanText) + spanText.length)).length,
    explanation:
      index === 0
        ? "Cần kiểm tra yêu cầu giữ bản chính CCCD theo điều khoản được truy xuất."
        : "Cần kiểm tra yêu cầu đặt cọc để bảo đảm thực hiện hợp đồng theo điều khoản được truy xuất.",
    citations: [
      {
        ...base.citations[0],
        nodeId: `article-17-${index}`,
        label: "Điều 17",
        quote:
          index === 0
            ? "1. Giữ bản chính giấy tờ tùy thân, văn bằng, chứng chỉ của người lao động."
            : "2. Yêu cầu người lao động phải thực hiện biện pháp bảo đảm bằng tiền hoặc tài sản khác cho việc thực hiện hợp đồng lao động.",
      },
    ],
  }));
  await page.route("**/revisions/91/scans", (route) =>
    route.fulfill({ json: { status: 200, data: scan } }),
  );
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await page.getByRole("button", { name: "Kiểm tra nội dung với AI", exact: true }).click();
  await page.getByRole("button", { name: "Xem kết quả" }).click();
  await expect(page.locator(".jp-inline-finding")).toHaveCount(2);
  const passages = page.locator(".jp-inline-passage");
  await expect(passages).toHaveCount(2);
  for (const [index, passage] of (await passages.all()).entries()) {
    await expect(passage.locator("mark")).toHaveText(index === 0 ? first : second);
    await expect(passage.locator(".jp-inline-finding")).toHaveCount(1);
    await expect(passage.locator(".jp-inline-finding-explanation")).toBeVisible();
    await expect(passage.locator(".jp-inline-citation")).toHaveAttribute("open", "");
    await expect(passage.locator("blockquote")).toBeVisible();
  }
  const firstResult = (await passages.first().locator(".jp-inline-finding").boundingBox())!;
  const secondPassage = (await passages.last().locator(".jp-inline-passage-text").boundingBox())!;
  expect(firstResult.y + firstResult.height).toBeLessThanOrEqual(secondPassage.y);
  await page.screenshot({
    path: testInfo.outputPath("same-paragraph-results.png"),
    animations: "disabled",
  });
  await passages.last().scrollIntoViewIfNeeded();
  await page.screenshot({
    path: testInfo.outputPath("second-passage-result.png"),
    animations: "disabled",
  });
});

test("inline AI annotations preserve emphasis and keep legacy HTML literal", async ({ page }) => {
  await mockJobs(page, [
    makeJob({
      ...completeContent,
      description: "<!-- guardwork:markdown:v1 -->\nYêu cầu: Chỉ **tuyển** nam dưới 30 tuổi.",
    }),
  ]);
  await page.route("**/revisions/91/scans", (route) =>
    route.fulfill({ json: { status: 200, data: scanFixture() } }),
  );
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await page.getByRole("button", { name: "Kiểm tra nội dung với AI", exact: true }).click();
  await page.getByRole("button", { name: "Xem kết quả" }).click();
  await expect(page.locator(".jp-inline-finding")).toHaveCount(1);
  expect((await page.locator(".jp-content-view mark").allTextContents()).join("")).toBe(
    "Chỉ tuyển nam",
  );
  await expect(page.locator(".jp-content-view strong mark")).toHaveText("tuyển");
  await page.route("**/api/companies/me/jobs/83", (route) =>
    route.fulfill({
      json: {
        status: 200,
        data: makeJob({
          ...completeContent,
          description: "Chỉ tuyển nam dưới 30 tuổi. <img src=x onerror=alert(1)>",
        }),
      },
    }),
  );
  await page.getByRole("button", { name: "Tải dữ liệu mới", exact: true }).click();
  await page.getByRole("button", { name: "Kiểm tra nội dung với AI", exact: true }).click();
  await page.getByRole("button", { name: "Xem kết quả" }).click();
  await expect(page.locator(".jp-content-view mark")).toHaveText("Chỉ tuyển nam");
  await expect(page.locator(".jp-content-view")).toContainText("<img src=x onerror=alert(1)>");
  await expect(page.locator(".jp-content-view img")).toHaveCount(0);
});

test("revision analysis polls with POST, shows findings without report notes or a duplicate snapshot, then stops", async ({
  page,
}, info) => {
  await mockJobs(page);
  const calls: string[] = [];
  await page.route("**/api/jobs/83/revisions/91/scans", (route) => {
    expect(route.request().method()).toBe("POST");
    calls.push(route.request().postData()!);
    const scan = scanFixture(
      calls.length === 1 ? "QUEUED" : calls.length === 2 ? "RUNNING" : "COMPLETED",
    );
    return route.fulfill({ json: { data: scan } });
  });
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  expect(calls).toEqual([]);
  await page.getByRole("button", { name: "Kiểm tra nội dung với AI", exact: true }).click();
  await expect(page.locator(".jp-analysis-count")).toContainText("Đang phân tích");
  await expect(page.locator(".jp-scan-toggle")).toBeVisible({ timeout: 10000 });
  await page.locator(".jp-scan-toggle").press("Enter");
  await expect(page.locator(".jp-inline-finding")).toContainText("Yêu cầu về giới tính");
  await expect(page.locator(".jp-inline-citation")).toHaveAttribute("open", "");
  await expect(page.locator(".jp-inline-citation")).not.toContainText("Ngày tra cứu:");
  await expect(page.locator(".jp-inline-citation a")).toHaveAttribute(
    "href",
    "https://vbpl.vn/van-ban/chi-tiet/139264",
  );
  await expect(page.locator(".jp-scan-disclosure, .jp-scan-warnings")).toHaveCount(0);
  await expect(page.locator(".jp-inline-finding")).not.toContainText(
    "Cần đối chiếu hoàn cảnh tuyển dụng thực tế.",
  );
  await page.screenshot({ path: info.outputPath("revision-post-report-desktop.png") });
  await page.waitForTimeout(2200);
  expect(calls).toEqual(Array(3).fill('{"expectedRevisionVersion":3}'));
});

for (const status of [400, 403, 404, 503]) {
  test(`analysis HTTP ${status} stops polling and keeps job content available`, async ({
    page,
  }) => {
    await mockJobs(page);
    let requests = 0;
    await page.route("**/api/jobs/83/revisions/91/scans", (route) => {
      requests++;
      return route.fulfill({ status, json: { message: "unavailable" } });
    });
    await login(page, "owner_demo", true);
    await page.goto("/rec/jobs?jobId=83");
    await page.getByRole("button", { name: "Kiểm tra nội dung với AI", exact: true }).click();
    await expect(page.locator(".jp-analysis-count[role=alert]")).toBeVisible();
    await expect(page.locator(".jp-content-view")).toBeVisible();
    await page.waitForTimeout(2200);
    expect(requests).toBe(1);
  });
}

test("409 discards analysis and reloads JD without automatically requesting a new analysis", async ({
  page,
}) => {
  await mockJobs(page);
  let requests = 0;
  await page.route("**/api/jobs/83/revisions/91/scans", (route) => {
    requests++;
    if (requests === 1) return route.fulfill({ status: 409, json: { message: "conflict" } });
    expect(route.request().postDataJSON()).toEqual({ expectedRevisionVersion: 8 });
    return route.fulfill({ json: { data: scanFixture("COMPLETED", 8) } });
  });
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await expect(page.locator(".jp-content-view")).toBeVisible();
  await page.route("**/api/companies/me/jobs/83", (route) =>
    route.fulfill({
      json: {
        data: { ...makeJob(), workingRevision: { ...makeJob().workingRevision, version: 8 } },
      },
    }),
  );
  await page.getByRole("button", { name: "Kiểm tra nội dung với AI", exact: true }).click();
  await expect(page.locator(".jp-scan-toggle")).toHaveCount(0);
  await page.waitForTimeout(2200);
  expect(requests).toBe(1);
  await page.getByRole("button", { name: "Kiểm tra nội dung với AI", exact: true }).click();
  await expect(page.locator(".jp-scan-toggle")).toBeVisible();
});

test("failed scans stop polling and show a single failure status", async ({ page }, info) => {
  await mockJobs(page);
  let requests = 0;
  await page.route("**/api/jobs/83/revisions/91/scans", (route) => {
    requests++;
    return route.fulfill({ json: { data: scanFixture("FAILED") } });
  });
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await page.getByRole("button", { name: "Kiểm tra nội dung với AI", exact: true }).click();
  await expect(page.locator(".jp-analysis-count")).toHaveText("Phân tích thất bại");
  await expect(page.getByText("Phân tích thất bại", { exact: true })).toHaveCount(1);
  await expect(page.locator(".jp-scan-result, .jp-scan-status")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("jd-failed.png") });
  await page.waitForTimeout(2200);
  expect(requests).toBe(1);
  await page.getByRole("button", { name: "Kiểm tra trạng thái phân tích", exact: true }).click();
  await expect.poll(() => requests).toBe(2);
});

test("stub and outdated results remain labeled and never annotate current JD", async ({ page }) => {
  await mockJobs(page);
  await page.route("**/api/jobs/83/revisions/91/scans", (route) =>
    route.fulfill({ json: { data: { ...scanFixture(), mode: "stub", outdated: true } } }),
  );
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await page.getByRole("button", { name: "Kiểm tra nội dung với AI", exact: true }).click();
  await expect(page.locator(".jp-analysis-count")).toHaveText("Chế độ thử nghiệm");
  await page.locator(".jp-scan-toggle").click();
  await expect(page.locator(".jp-scan-result")).toContainText("Kết quả thuộc phiên bản");
  await expect(page.locator(".jp-content-view mark")).toHaveCount(0);
});

test("a late response cannot restore analysis after another revision is loaded", async ({
  page,
}) => {
  await mockJobs(page);
  let release!: () => void;
  let started = false;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/jobs/83/revisions/91/scans", async (route) => {
    started = true;
    await pending;
    await route.fulfill({ json: { data: scanFixture() } }).catch(() => {});
  });
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await page.getByRole("button", { name: "Kiểm tra nội dung với AI", exact: true }).click();
  await expect.poll(() => started).toBe(true);
  await page.route("**/api/companies/me/jobs/83", (route) =>
    route.fulfill({
      json: {
        data: {
          ...makeJob(),
          workingRevision: {
            ...makeJob().workingRevision,
            id: 92,
            version: 1,
            content: { ...completeContent, title: "Phiên bản khác" },
          },
        },
      },
    }),
  );
  await page.getByRole("button", { name: "Tải dữ liệu mới", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Phiên bản khác", exact: true, level: 1 }),
  ).toBeVisible();
  release();
  await expect(page.locator(".jp-scan-result")).toHaveCount(0);
  await expect(page.locator(".jp-scan-toggle")).toHaveCount(0);
});

test("leaving the JD cancels queued analysis polling", async ({ page }) => {
  await mockJobs(page);
  let requests = 0;
  await page.route("**/api/jobs/83/revisions/91/scans", (route) => {
    requests++;
    return route.fulfill({ json: { data: scanFixture("RUNNING") } });
  });
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await page.getByRole("button", { name: "Kiểm tra nội dung với AI", exact: true }).click();
  await expect(page.locator(".jp-analysis-count")).toContainText("Đang phân tích");
  await page.getByRole("button", { name: "Quay lại danh sách", exact: true }).click();
  const stoppedAt = requests;
  await page.waitForTimeout(2400);
  expect(requests).toBe(stoppedAt);
});

test("guided description keeps analysis beside the title and feedback inside the editor", async ({
  page,
}, info) => {
  const mock = await mockJobs(page, []);
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?create=true");
  await page.getByLabel("Chức danh công việc", { exact: true }).fill("Chuyên viên vận hành");
  await page
    .getByRole("combobox", { name: "Loại công việc", exact: true })
    .selectOption("FULL_TIME");
  await page
    .getByRole("combobox", { name: "Hình thức làm việc", exact: true })
    .selectOption("ONSITE");
  await page.getByLabel("Địa điểm làm việc", { exact: true }).fill(completeContent.location!);
  await page.getByLabel("Hạn ứng tuyển", { exact: true }).fill("2099-12-01");
  let requests = 0;
  await page.route("**/api/jobs/83/revisions/91/scans/latest?*", (route) =>
    route.fulfill({ json: { data: null } }),
  );
  await page.route("**/api/jobs/83/revisions/91/scans", (route) => {
    const revision = mock.getJobs()[0].workingRevision!;
    const version = revision.version;
    expect(route.request().postDataJSON().expectedRevisionVersion).toBe(version);
    expect(revision.content.description).toContain("Chỉ tuyển nam");
    return route.fulfill({
      json: { data: scanFixture(++requests === 1 ? "FAILED" : "COMPLETED", version) },
    });
  });
  const next = page.getByRole("button", { name: "Tiếp tục", exact: true });
  await next.click();
  const row = page.locator(".jp-description-heading-row");
  const action = row.getByRole("button");
  const field = page.locator(".job-description-field");
  await expect(action).toBeDisabled();
  await field.getByRole("textbox").fill("Chỉ tuyển nam dưới 30 tuổi.");
  await expect(action).toBeEnabled();
  expect(mock.writes).toHaveLength(1);
  expect(requests).toBe(0);
  mock.setConflict();
  await action.click();
  await expect(page.getByRole("alert")).toContainText("đã được người khác cập nhật");
  await expect(field.getByRole("textbox")).toContainText("Chỉ tuyển nam dưới 30 tuổi.");
  expect(requests).toBe(0);
  mock.clearConflict();
  await action.press("Enter");
  await expect(field.getByRole("status")).toContainText("Phân tích thất bại");
  expect(mock.writes).toHaveLength(3);
  await expect(page.getByText(/Phân tích thất bại/)).toHaveCount(1);
  await expect(page.locator(".jp-scan")).toHaveCount(0);
  const title = (await row.locator("h3").boundingBox())!;
  const button = (await action.boundingBox())!;
  expect(Math.abs(title.y + title.height / 2 - button.y - button.height / 2)).toBeLessThan(2);
  await page.screenshot({ path: info.outputPath("guided-analysis.png") });
  await action.click();
  await page.getByRole("button", { name: "Xem kết quả" }).click();
  await expect(field.locator(".jp-editor-mark")).toHaveText("Chỉ tuyển nam");
  await expect(field.locator(".jp-scan-finding")).toHaveCount(1);
  await expect(field).not.toContainText("1 phát hiện");
  await next.click();
  await expect(page.locator(".jp-scan, .jp-editor-analysis-slot")).toHaveCount(0);
  expect(requests).toBe(2);
});

test("saved editor analysis starts only on request and exposes its complete report", async ({
  page,
}, info) => {
  await mockJobs(page, [
    makeJob({ ...completeContent, description: "Chỉ tuyển nam dưới 30 tuổi." }),
  ]);
  let requests = 0;
  await page.route("**/api/jobs/83/revisions/91/scans", (route) => {
    requests++;
    return route.fulfill({ json: { data: scanFixture() } });
  });
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await page.getByRole("button", { name: "Soạn tin", exact: true }).click();
  await expect(page.locator(".jp-editor-analysis-status")).toBeVisible();
  await page.waitForTimeout(5200);
  expect(requests).toBe(0);
  await page.getByRole("button", { name: "Kiểm tra nội dung với AI", exact: true }).click();
  await expect(page.locator(".jp-editor-analysis-slot .jp-scan-full-report")).toBeVisible();
  await page.getByRole("button", { name: "Xem kết quả" }).click();
  const mark = page.locator(".jp-editor-mark");
  await mark.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await mark.hover();
  const popup = page.locator(".jp-editor-analysis-popup");
  await expect(popup).toBeVisible();
  const box = (await popup.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual((await mark.boundingBox())!.y);
  await expect(page.locator(".jp-scan-result")).toContainText("Yêu cầu về giới tính");
  await expect(page.locator(".jp-scan-disclosure, .jp-scan-warnings")).toHaveCount(0);
  await expect(page.locator(".jp-scan-result")).not.toContainText(
    "Cần đối chiếu hoàn cảnh tuyển dụng thực tế.",
  );
  await page.screenshot({ path: info.outputPath("editor-analysis-report-desktop.png") });
  await page.locator(".tiptap").fill("Nội dung chưa lưu");
  await expect(page.locator(".jp-editor-analysis-status")).toContainText(
    "Lưu thay đổi trước khi phân tích",
  );
  await expect(page.getByRole("button", { name: "Phân tích lại", exact: true })).toBeDisabled();
  expect(requests).toBe(1);
});

test("seeded recruiter JD reveals findings on request and hides them after reruns", async ({
  page,
}) => {
  await login(page, "jd_demo", true);
  await page.goto("/rec/jobs");
  await page.getByText("Nhân viên bảo vệ · JD mẫu", { exact: true }).first().click();
  const toggle = page.getByRole("button", { name: "Xem kết quả" });
  await expect(toggle).toBeVisible();
  await expect(page.locator(".jp-analysis-count")).toBeHidden();
  await expect(page.locator(".jp-content-view mark, .jp-inline-finding")).toHaveCount(0);
  await toggle.click();
  await expect(page.locator(".jp-inline-passage")).toHaveCount(2);
  await expect(page.locator(".jp-inline-citation blockquote")).toHaveCount(2);
  await expect(page.locator(".jp-inline-finding")).toHaveCount(2);
  const response = page.waitForResponse(
    (r) => r.url().endsWith("/9119/scans") && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Phân tích lại" }).click();
  expect((await response).status()).toBe(200);
  await expect(toggle).toBeVisible();
  await expect(page.locator(".jp-content-view mark, .jp-inline-finding")).toHaveCount(0);
  await page.reload();
  await expect(toggle).toBeVisible();
  await expect(page.locator(".jp-content-view mark, .jp-inline-finding")).toHaveCount(0);
});

for (const analyzed of [false, true]) {
  test(`submission ${analyzed ? "accepts a current zero-finding analysis" : "asks before sending an unanalyzed JD"}`, async ({
    page,
  }, info) => {
    const mock = await mockJobs(page);
    if (analyzed)
      await page.route("**/api/jobs/83/revisions/91/scans/latest?*", (route) => {
        const scan = scanFixture();
        scan.report!.findings = [];
        scan.report!.outcome = "NO_RISKS_DETECTED";
        return route.fulfill({ json: { data: scan } });
      });
    await login(page, "owner_demo", true);
    await page.goto("/rec/jobs?jobId=83");
    await page.getByRole("button", { name: "Soạn tin", exact: true }).click();
    await page.getByRole("button", { name: "Lưu và xem trước" }).click();
    if (analyzed) {
      // Saving changes the fixture version but not its content.
      await expect(page.locator(".jp-scan-toggle")).toBeVisible();
    }
    await page.getByRole("button", { name: "Xác nhận gửi duyệt" }).click();
    if (!analyzed) {
      const dialog = page.getByRole("alertdialog");
      await expect(dialog).toContainText("chưa có kết quả phân tích AI");
      expect(mock.writes.filter((w) => w.path.endsWith("/submit"))).toHaveLength(0);
      await expect(dialog.getByRole("button", { name: "Quay lại chỉnh sửa" })).toBeFocused();
      await page.screenshot({ path: info.outputPath("unanalyzed-jd-confirmation-desktop.png") });
      await dialog.getByRole("button", { name: "Quay lại chỉnh sửa" }).click();
      await expect(page.getByRole("button", { name: "Lưu và xem trước" })).toBeVisible();
      await page.getByRole("button", { name: "Lưu và xem trước" }).click();
      await page.getByRole("button", { name: "Xác nhận gửi duyệt" }).click();
      await page.getByRole("button", { name: "Vẫn gửi duyệt" }).click();
    }
    await expect(page.getByText("Đã gửi bản tin để xét duyệt.", { exact: true })).toBeVisible();
    expect(mock.writes.filter((w) => w.path.endsWith("/submit"))).toHaveLength(1);
  });
}

test("published analysis stays separate from the recruiter's newer draft", async ({ page }) => {
  const job = makeJob({ ...completeContent, description: "Chỉ tuyển nam dưới 30 tuổi." });
  job.status = "PUBLISHED";
  job.publishedRevisionId = 91;
  job.workingRevision!.state = "APPROVED";
  const mock = await mockJobs(page, [job]);
  mock.getJobs()[0].workingRevision = { ...makeJob().workingRevision!, id: 92, revisionNumber: 2 };
  await page.route("**/api/companies/me/jobs/83/revisions?*", (route) =>
    route.fulfill({ json: { data: paged(mock.histories.get(83)!) } }),
  );
  await page.route("**/api/jobs/83/revisions/91/scans/latest?*", (route) =>
    route.fulfill({ json: { data: scanFixture() } }),
  );
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await expect(page.locator(".jp-content-view")).toContainText(completeContent.description!);
  await page.getByRole("button", { name: "Bản đã duyệt", exact: true }).click();
  await expect(page.getByRole("button", { name: "Xem kết quả" })).toBeVisible();
  await expect(page.locator(".jp-content-view mark, .jp-inline-finding")).toHaveCount(0);
  await page.getByRole("button", { name: "Xem kết quả" }).click();
  await expect(page.locator(".jp-content-view mark")).toHaveText("Chỉ tuyển nam");
  await expect(page.locator(".jp-inline-finding")).toContainText("Yêu cầu về giới tính");
});

test("employer loads the default report without a lookup date or report notes", async ({
  page,
}) => {
  await mockJobs(page, [makeJob(completeContent)]);
  await page.route("**/revisions/91/scans/latest?*", (route) => {
    expect(new URL(route.request().url()).searchParams.has("asOfDate")).toBe(false);
    return route.fulfill({
      json: {
        data: {
          ...scanFixture(),
          report: {
            schemaVersion: "1",
            document: null,
            outcome: "NEEDS_REVIEW",
            findings: [],
            warnings: ["Không có văn bản phù hợp."],
          },
        },
      },
    });
  });
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  await page.getByRole("button", { name: "Xem kết quả" }).click();
  await expect(page.getByLabel("Ngày tra cứu")).toHaveCount(0);
  await expect(page.locator(".jp-scan-result")).not.toContainText("Ngày tra cứu:");
  await expect(page.locator(".jp-scan-result")).toContainText("Cần kiểm tra thêm");
  await expect(page.locator(".jp-scan-result")).not.toContainText("Không có văn bản phù hợp.");
  await expect(page.locator(".jp-scan-finding")).toHaveCount(0);
});

test("employer renders the document returned by each default scan", async ({ page }) => {
  await mockJobs(page, [makeJob(completeContent)]);
  await login(page, "owner_demo", true);
  await page.goto("/rec/jobs?jobId=83");
  for (const [index, day] of ["1998-06-01", "2018-06-01", "2023-06-01"].entries()) {
    const doc = laws[index];
    await page.route(
      "**/revisions/91/scans",
      (route) => {
        expect(route.request().postDataJSON()).toEqual({
          expectedRevisionVersion: 3,
        });
        const scan = scanFixture();
        const finding = scan.report!.findings[0];
        return route.fulfill({
          json: {
            data: {
              ...scan,
              outdated: true,
              asOfDate: day,
              report: {
                ...scan.report,
                document: doc,
                findings: [
                  {
                    ...finding,
                    citations: [
                      {
                        ...finding.citations[0],
                        versionValidFrom: doc.validFrom,
                        documentNumber: doc.number,
                        sourceUrl: null,
                      },
                    ],
                  },
                ],
              },
            },
          },
        });
      },
      { times: 1 },
    );
    await page
      .getByRole("button", {
        name: index ? "Phân tích lại" : "Kiểm tra nội dung với AI",
        exact: true,
      })
      .click();
    await page.getByRole("button", { name: "Xem kết quả", exact: true }).click();
    await expect(page.locator(".legal-lookup-summary")).toHaveCount(0);
    await expect(page.locator(".jp-scan-citation summary")).toContainText(doc.number);
    await expect(page.locator(".jp-scan-finding")).toHaveCount(1);
  }
});
