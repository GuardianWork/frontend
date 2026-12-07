import { test, expect, login } from "./fixtures";

const origin = process.env.STAFF_UI_BASE_URL || "http://localhost:5138";

test("staff inbox reads server reports, filters them and records triage", async ({ page }) => {
  await login(page, "admin_demo");
  await page.goto(`${origin}/staff/reports`, { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "Báo cáo vi phạm", exact: true })).toBeVisible();
  await expect(page.locator(".staff-reports-title > span")).toContainText("4 báo cáo");
  await expect(page.locator(".staff-reports-table tbody tr")).toHaveCount(4);
  await expect(page.locator(".staff-reports-source")).toContainText("Dữ liệu từ hệ thống");

  const firstRow = page.locator(".staff-reports-table tbody tr").first();
  await expect(firstRow).toContainText("Chuyên viên điều phối kho lạnh");
  await expect(firstRow).toContainText("Lừa đảo hoặc thu phí ứng viên");
  await expect(firstRow.locator(".admin-record-status")).toHaveText("Mới tiếp nhận");

  const statusFilter = page.locator(".staff-reports-toolbar select").first();
  await statusFilter.selectOption({ label: "Mới tiếp nhận" });
  await expect(page.locator(".staff-reports-table tbody tr")).toHaveCount(1);
  await statusFilter.selectOption({ label: "Tất cả trạng thái" });
  await expect(page.locator(".staff-reports-table tbody tr")).toHaveCount(4);

  await page.locator(".staff-reports-toolbar select").nth(1).selectOption({ label: "Công ty" });
  await expect(page.locator(".staff-reports-table tbody tr")).toHaveCount(2);
  await page
    .locator(".staff-reports-toolbar select")
    .nth(1)
    .selectOption({ label: "Tất cả đối tượng" });

  await firstRow.getByRole("button", { name: /Xem chi tiết/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Lừa đảo hoặc thu phí ứng viên");
  await expect(dialog).toContainText(
    "Nhà tuyển dụng yêu cầu đặt cọc 2.000.000đ trước khi phỏng vấn.",
  );
  await expect(dialog).toContainText("Nguyễn An");
  await expect(dialog).toContainText("bien-lai-dat-coc.pdf");

  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: /Tải tệp/ }).click();
  await expect((await download).suggestedFilename()).toBe("bien-lai-dat-coc.pdf");

  await dialog.getByRole("button", { name: "Đang xem xét", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText(/đang xem xét/i);
  await expect(dialog.locator(".staff-report-processing .admin-record-status")).toHaveText(
    "Đang xem xét",
  );
  await expect(dialog.getByRole("button", { name: "Đang xem xét", exact: true })).toHaveCount(0);

  await dialog.getByRole("button", { name: "Đóng chi tiết", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator(".staff-reports-table tbody tr").first()).toContainText("Đang xem xét");

  await statusFilter.selectOption({ label: "Đang xem xét" });
  await expect(page.locator(".staff-reports-table tbody tr")).toHaveCount(2);
  await page
    .locator(".staff-reports-table tbody tr")
    .first()
    .getByRole("button", {
      name: /Xem chi tiết/,
    })
    .click();
  await expect(dialog).toContainText("Kết quả xử lý");
  await dialog.getByRole("button", { name: "Đã xử lý", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText(/đã xử lý/i);
  await expect(dialog.locator(".staff-report-processing .admin-record-status")).toHaveText(
    "Đã xử lý",
  );
});

test("a report submitted by a candidate appears in the staff inbox", async ({ page }) => {
  await login(page, "candidate_demo");
  await page.goto("/jobs?job=9003", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Báo cáo tin tuyển dụng" }).click();
  const report = page.getByRole("dialog");
  await report.getByLabel("Thông tin sai sự thật").check();
  await report
    .getByLabel("Chi tiết (không bắt buộc)")
    .fill("Mức lương trong tin không đúng với trao đổi.");
  await report.getByRole("button", { name: "Gửi báo cáo" }).click();
  await expect(report.getByRole("status")).toContainText("Đã gửi báo cáo");

  await login(page, "admin_demo");
  await page.goto(`${origin}/staff/reports`, { waitUntil: "domcontentloaded" });
  await expect(page.locator(".staff-reports-title > span")).toContainText("5 báo cáo");
  const newest = page.locator(".staff-reports-table tbody tr").first();
  await expect(newest).toContainText("Chuyên gia phát triển sản phẩm thực phẩm");
  await expect(newest).toContainText("Thông tin sai sự thật");
  await newest.getByRole("button", { name: /Xem chi tiết/ }).click();
  const detail = page.getByRole("dialog");
  await expect(detail).toContainText("Mức lương trong tin không đúng với trao đổi.");
  await expect(detail).toContainText("Nguyễn An");
});

test("report triage appears in the system activity history", async ({ page }) => {
  await page.route("**/api/staff/me/activities?*", (route) =>
    route.fulfill({
      json: {
        data: {
          content: [
            {
              id: 91,
              occurredAt: "2026-12-06T03:10:00Z",
              category: "REPORT_MANAGEMENT",
              action: "RESOLVE_REPORT",
              targetType: "REPORT",
              targetId: "1041",
              revisionId: null,
              changes: [{ field: "status", before: "IN_REVIEW", after: "RESOLVED" }],
              reason: "Đã liên hệ công ty và xác minh",
            },
          ],
          pageNumber: 0,
          pageSize: 20,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        },
      },
    }),
  );
  await login(page, "admin_demo");
  await page.goto(`${origin}/staff/audit-logs`, { waitUntil: "domcontentloaded" });
  const row = page.locator(".activity-table tbody tr").first();
  await expect(row).toContainText("Đã đánh dấu báo cáo đã xử lý");
  await expect(row).toContainText("Báo cáo vi phạm");
  await expect(row).toContainText("#1041");
  await expect(row).toContainText("Đang xem xét");
  await expect(row).toContainText("Đã xử lý");
  await expect(row).toContainText("Đã liên hệ công ty và xác minh");
  await page
    .locator(".audit-toolbar select")
    .first()
    .selectOption({ label: "Xử lý báo cáo vi phạm" });
  await expect(page.locator(".activity-table tbody tr")).toHaveCount(1);
});
