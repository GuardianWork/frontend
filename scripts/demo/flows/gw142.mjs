/** GW-142 candidate flow: saved/recent jobs, reporting, and company reviews. */
export const meta = {
  name: "gw142",
  title: "GW-142 · Trải nghiệm ứng viên",
  description:
    "Việc đã lưu, việc đã xem, báo cáo tin tuyển dụng và đánh giá công ty có huy hiệu đã tuyển.",
};

const ACCOUNT = { username: "candidate_demo", password: "Guardian123!" };

export async function run({
  page,
  baseUrl,
  clickHuman,
  typeHuman,
  moveTo,
  hold,
  holdFor,
  cue,
  startRecording,
}) {
  // Login: start the take once the form is painted, not on a blank frame.
  await page.goto(`${baseUrl}/login?role=candidate`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Đăng nhập GuardianWork" }).waitFor();
  await startRecording();
  await cue("login");
  await hold(500);

  await clickHuman(page, page.locator("#login-identifier"));
  await typeHuman(page.locator("#login-identifier"), ACCOUNT.username);
  await clickHuman(page, page.locator("#login-password"), { settle: 120 });
  await typeHuman(page.locator("#login-password"), ACCOUNT.password, { delay: 65 });
  await hold(350);
  await clickHuman(page, page.getByRole("button", { name: "Đăng nhập", exact: true }));

  await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 20_000 });
  await page.locator("#login-identifier").waitFor({ state: "detached", timeout: 20_000 });
  await page.locator("main h1, main h2").first().waitFor({ state: "visible" });
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
  await hold(900);

  // Saved jobs: show the collection and counts, then unsave one in place.
  await cue("applied");
  await clickHuman(page, page.getByRole("link", { name: "Công việc của tôi", exact: true }));
  await page.waitForURL(/\/can\/applied$/);
  await page.getByRole("heading", { name: "Công việc của tôi", exact: true }).waitFor();
  await page.getByRole("link", { name: /^Đã lưu \(3\)/ }).waitFor();
  await holdFor("applied", 900);

  await cue("saved");
  await clickHuman(page, page.getByRole("link", { name: /^Đã lưu \(3\)/ }));
  await page.waitForURL(/\/can\/saved$/);
  await page.locator(".job-collection-card").first().waitFor();
  await holdFor("saved", 1_200);

  await cue("unsave");
  const unsave = page.getByRole("button", { name: "Bỏ lưu", exact: true }).first();
  await unsave.waitFor();
  await clickHuman(page, unsave);
  await page.getByRole("link", { name: /^Đã lưu \(2\)/ }).waitFor();
  await holdFor("unsave", 1_300);

  // Recently viewed: show the newest-first list and the retired posting, then clear it.
  await cue("recent");
  await clickHuman(page, page.getByRole("link", { name: /^Đã xem gần đây \(5\)/ }));
  await page.waitForURL(/\/can\/recent$/);
  await page.locator(".job-collection-card").nth(4).waitFor();
  await holdFor("recent", 1_200);

  const retired = page.locator('.job-collection-card[data-unavailable="true"]');
  await retired.scrollIntoViewIfNeeded();
  const retiredBox = await retired.boundingBox();
  if (retiredBox) {
    await moveTo(page, retiredBox.x + retiredBox.width / 2, retiredBox.y + retiredBox.height / 2, {
      duration: 420,
    });
  }
  await hold(600);

  await cue("clear");
  await clickHuman(page, page.getByRole("button", { name: "Xóa lịch sử", exact: true }));
  const clearDialog = page.getByRole("dialog");
  await clearDialog.waitFor();
  await hold(900);
  const confirmClear = clearDialog.getByRole("button", { name: "Xóa lịch sử", exact: true });
  await clickHuman(page, confirmClear);
  await page.getByRole("heading", { name: "Chưa có tin nào đã xem" }).waitFor();
  await holdFor("clear", 1_200);

  // Job detail: save the posting, then report it and keep the receipt visible.
  await cue("detail");
  await page.goto(`${baseUrl}/can/jobs?job=9002`, { waitUntil: "domcontentloaded" });
  const save = page.locator(".career-save-button");
  await save.waitFor();
  await page.getByRole("heading", { name: "Nhân viên vận hành xe tải lạnh (Hà Nội)" }).waitFor();
  await hold(900);
  await clickHuman(page, save);
  await page.locator(".career-save-button", { hasText: "Đã lưu" }).waitFor();
  await holdFor("detail", 1_000);

  await cue("report");
  await clickHuman(page, page.getByRole("button", { name: "Báo cáo tin tuyển dụng" }));
  const report = page.getByRole("dialog");
  await report.waitFor();
  await hold(800);
  await clickHuman(page, report.getByLabel("Lừa đảo hoặc thu phí ứng viên"));
  await hold(600);
  await clickHuman(page, report.getByRole("button", { name: "Gửi báo cáo" }));
  await report.getByRole("status").waitFor();
  await holdFor("report", 1_600);
  await clickHuman(page, report.getByRole("button", { name: "Đóng", exact: true }).first());
  await report.waitFor({ state: "detached" });

  // Company reviews: show the summary, the verified badge, and an edit that moves the score.
  await cue("reviews");
  await page.goto(`${baseUrl}/companies/203?tab=danh-gia`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Đánh giá từ ứng viên" }).waitFor();
  await page.locator(".company-review-summary__score > strong", { hasText: "3.8" }).waitFor();
  await hold(700);

  const badge = page.locator(".company-review-card__badge").first();
  const badgeBox = await badge.boundingBox();
  if (badgeBox) {
    await moveTo(page, badgeBox.x + badgeBox.width / 2, badgeBox.y + badgeBox.height / 2, {
      duration: 420,
    });
  }
  await page.getByRole("tooltip").waitFor();
  await holdFor("reviews", 1_800);
  await moveTo(page, 900, 980, { duration: 420 });

  await cue("edit");
  await clickHuman(page, page.getByRole("button", { name: "Sửa đánh giá" }));
  const form = page.locator(".company-review-form");
  await form.waitFor();
  await hold(800);
  await clickHuman(
    page,
    form.getByRole("group", { name: "Quản lý" }).locator("label.company-rating__star").nth(4),
  );
  await hold(700);
  await clickHuman(page, form.getByRole("button", { name: "Cập nhật đánh giá" }));
  await form.waitFor({ state: "detached" });
  await page.locator(".company-review-summary__score > strong", { hasText: "3.9" }).waitFor();
  await holdFor("edit", 2_200);
}
