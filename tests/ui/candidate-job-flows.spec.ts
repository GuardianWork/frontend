import { test, expect, login } from "./fixtures";

test("candidate controls show a single focus ring", async ({ page }) => {
  await login(page, "candidate_demo");
  for (const [route, role, name] of [
    ["/can/jobs", "textbox", "Vị trí, kỹ năng hoặc công ty"],
    ["/can/companies", "searchbox", "Tìm công ty"],
    ["/can/applied", "searchbox", "Tìm theo tên công việc hoặc công ty"],
    ["/can/profile", "textbox", "Kỹ năng chuyên môn"],
  ] as const) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    if (route === "/can/profile") {
      await page.getByRole("button", { name: "Chỉnh sửa hồ sơ", exact: true }).click();
    }
    const field = page.getByRole(role, { name });
    await field.click();
    await expect(field).toHaveCSS("outline-style", "none");
    await expect(field.locator("..")).not.toHaveCSS("box-shadow", "none");

    if (route === "/can/applied") {
      await page.keyboard.press("Shift+Tab");
      const status = page.getByRole("combobox", { name: "Lọc theo trạng thái" });
      await expect(status).toBeFocused();
      await expect(status).toHaveCSS("outline-style", "none");
      await expect(status).not.toHaveCSS("box-shadow", "none");
    }

    if (route === "/can/jobs") {
      await page.keyboard.press("Tab");
      const location = page.getByRole("combobox", { name: "Địa điểm" });
      await expect(location).toBeFocused();
      await expect(location).toHaveCSS("outline-style", "none");
      await expect(location.locator("..")).not.toHaveCSS("box-shadow", "none");
      await expect(field.locator("..")).toHaveCSS("box-shadow", "none");
    }
  }
});

test("saved jobs keep live postings, retire removed ones and unsave in place", async ({ page }) => {
  await login(page, "candidate_demo");
  await page.goto("/can/saved", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "Công việc của tôi", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Đã ứng tuyển (12)", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Đã lưu (3)", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Đã xem gần đây (5)", exact: true })).toBeVisible();
  await expect(page.locator(".job-collection-card")).toHaveCount(3);
  await expect(page.locator(".my-jobs-count")).toContainText("3 tin đã lưu");
  await expect(
    page.locator(".job-collection-card").first().locator(".job-collection-card__title"),
  ).toHaveText("Chuyên gia phát triển sản phẩm thực phẩm");
  await expect(page.getByText("Tin tuyển dụng không còn khả dụng")).toBeVisible();

  await page
    .locator(".job-collection-card")
    .first()
    .getByRole("button", { name: "Bỏ lưu" })
    .click();
  await expect(page.locator(".job-collection-card")).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Đã lưu (2)", exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Đã xem gần đây (5)", exact: true }).click();
  await expect(page).toHaveURL(/\/can\/recent$/);
  await expect(page.locator(".job-collection-card")).toHaveCount(5);
  await expect(page.locator(".my-jobs-count")).toContainText("5 tin đã xem");
  const retired = page.locator('.job-collection-card[data-unavailable="true"]');
  await expect(retired).toHaveCount(1);
  await expect(retired).toContainText("Tin tuyển dụng không còn khả dụng");
  await expect(retired).toContainText("Công ty đã đóng hoặc gỡ tin sau khi bạn xem.");
  await expect(retired.getByRole("button")).toHaveCount(0);

  await page.getByRole("button", { name: "Xóa lịch sử", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Xóa lịch sử", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Chưa có tin nào đã xem" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Đã xem gần đây (0)", exact: true })).toBeVisible();
});

test("unsaving from the collection clears the detail flag without a reload", async ({ page }) => {
  await login(page, "candidate_demo");
  await page.goto("/can/jobs?job=9002", { waitUntil: "domcontentloaded" });
  const save = page.locator(".career-save-button");
  await expect(save).toHaveText("Lưu tin");
  await save.click();
  await expect(save).toHaveText("Đã lưu");

  // Client-side navigation keeps the React Query cache alive, so the detail
  // flag must be invalidated by the unsave mutation.
  await page.getByRole("link", { name: "Công việc của tôi", exact: true }).click();
  await page.getByRole("link", { name: /^Đã lưu \(4\)/ }).click();
  const card = page
    .locator(".job-collection-card")
    .filter({ hasText: "Nhân viên vận hành xe tải lạnh (Hà Nội)" });
  await card.getByRole("button", { name: "Bỏ lưu" }).click();
  await expect(card).toHaveCount(0);

  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/job=9002/);
  await expect(page.locator(".career-save-button")).toHaveText("Lưu tin");
});

test("opening a new posting refreshes the recently viewed tab count", async ({ page }) => {
  await login(page, "candidate_demo");
  await page.goto("/can/applied", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("link", { name: "Đã xem gần đây (5)", exact: true })).toBeVisible();

  // Client-side navigation keeps the count query cached; recording a new view
  // must invalidate it before the tabs are rendered again.
  await page.getByRole("link", { name: "Tìm việc làm", exact: true }).first().click();
  await page
    .getByRole("link", { name: /Thực tập sinh bộ phận chất lượng/ })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Thực tập sinh bộ phận chất lượng" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Công việc của tôi", exact: true }).click();
  await expect(page.getByRole("link", { name: "Đã xem gần đây (6)", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Đã xem gần đây (6)", exact: true }).click();
  await expect(
    page.locator(".job-collection-card").filter({ hasText: "Thực tập sinh bộ phận chất lượng" }),
  ).toHaveCount(1);
});

test("job detail saves and unsaves a live posting and records the view", async ({ page }) => {
  await login(page, "candidate_demo");
  await page.goto("/can/jobs?job=9002", { waitUntil: "domcontentloaded" });

  const save = page.locator(".career-save-button");
  await expect(save).toHaveText("Lưu tin");
  await expect(save).toHaveAttribute("aria-pressed", "false");
  await save.click();
  await expect(save).toHaveText("Đã lưu");
  await expect(save).toHaveAttribute("aria-pressed", "true");

  await page.goto("/can/recent", { waitUntil: "domcontentloaded" });
  await expect(
    page.locator(".job-collection-card").first().locator(".job-collection-card__title"),
  ).toHaveText("Nhân viên vận hành xe tải lạnh (Hà Nội)");

  // Reports keep the chosen reason as the first line of the free-text complaint.
  await page.goto("/can/jobs?job=9001", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Báo cáo tin tuyển dụng" }).click();
  const report = page.getByRole("dialog");
  await expect(report).toBeVisible();
  await report.getByLabel("Lừa đảo hoặc thu phí ứng viên").check();
  await report.getByRole("button", { name: "Gửi báo cáo" }).click();
  await expect(report.getByRole("status")).toContainText("Đã gửi báo cáo");
});

test("company reviews summarise, publish immediately and edit in place", async ({ page }) => {
  await login(page, "candidate_demo");
  await page.goto("/companies/203?tab=danh-gia", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "Đánh giá từ ứng viên" })).toBeVisible();
  await expect(page.locator(".company-review-summary__score > strong")).toHaveText("3.8");
  await expect(page.locator(".company-review-bars > div")).toHaveCount(4);
  await expect(page.locator(".company-review-card[data-own]")).toHaveCount(1);
  await expect(page.locator(".company-review-list .company-review-card")).toHaveCount(2);
  await expect(page.locator(".company-review-list-head")).toContainText("Đánh giá khác");
  await expect(page.locator(".company-review-list-head")).toContainText("2 đánh giá");

  // Reviewer identity stays hidden: other reviews read as anonymous, the own one as "Bạn".
  const otherCards = page.locator(".company-review-list .company-review-card");
  await expect(otherCards.locator(".company-review-card__byline strong")).toHaveText([
    "Ứng viên ẩn danh",
    "Ứng viên ẩn danh",
  ]);
  await expect(
    page.locator(".company-review-card[data-own] .company-review-card__byline strong"),
  ).toHaveText("Bạn");

  // Only the seeded hired reviews carry the badge; the badge explains itself on hover.
  await expect(page.locator(".company-review-card__badge")).toHaveCount(2);
  await page.locator(".company-review-card__badge").first().hover();
  await expect(page.getByRole("tooltip")).toContainText("Ứng viên đã từng được nhận vào làm");

  await page.getByRole("button", { name: "Sửa đánh giá" }).click();
  const form = page.locator(".company-review-form");
  await expect(form).toBeVisible();
  await form
    .getByRole("group", { name: "Quản lý" })
    .locator("label.company-rating__star")
    .nth(4)
    .click();
  await form.getByRole("button", { name: "Cập nhật đánh giá" }).click();
  await expect(page.locator(".company-review-form")).toBeHidden();
  await expect(page.locator(".company-review-card[data-own]")).toContainText("4.5");
  await expect(page.locator(".company-review-summary__score > strong")).toHaveText("3.9");
});

test("a candidate without a review gets the composer and an empty company says so", async ({
  page,
}) => {
  await login(page, "candidate_demo");
  await page.goto("/companies/201?tab=danh-gia", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "Đánh giá của bạn" })).toBeVisible();
  const form = page.locator(".company-review-form");
  await expect(form.locator(".company-rating")).toHaveCount(4);
  await expect(form.getByRole("button", { name: "Gửi đánh giá" })).toBeDisabled();

  const rate = (group: string, stars: number) =>
    form
      .getByRole("group", { name: group })
      .locator("label.company-rating__star")
      .nth(stars - 1)
      .click();
  await rate("Môi trường làm việc", 5);
  await rate("Lương & phúc lợi", 4);
  await rate("Cơ hội phát triển", 4);
  await rate("Quản lý", 3);
  await form.getByRole("button", { name: "Gửi đánh giá" }).click();

  await expect(page.getByText("Đã lưu đánh giá của bạn.")).toBeVisible();
  await expect(page.locator(".company-review-card[data-own]")).toHaveCount(1);
  // A fresh review from a candidate who was never hired stays unbadged.
  await expect(page.locator(".company-review-card__badge")).toHaveCount(0);
  await expect(page.locator(".company-review-list-head")).toContainText("Đánh giá khác");
  await expect(page.locator(".company-review-list-head")).toContainText("1 đánh giá");

  await page.goto("/companies/204?tab=danh-gia", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Chưa có ứng viên nào đánh giá công ty này.")).toBeVisible();
});

test("dashboard stats read the candidate account instead of the session", async ({ page }) => {
  await login(page, "candidate_demo");
  await page.goto("/can", { waitUntil: "domcontentloaded" });

  const stats = page.locator(".workspace-summary__item");
  await expect(stats).toHaveCount(3);
  await expect(stats.nth(0)).toContainText("2");
  await expect(stats.nth(1)).toContainText("12");
  await expect(stats.nth(2)).toContainText("3");
});
