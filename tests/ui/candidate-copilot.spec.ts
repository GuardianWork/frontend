import { laws, historical } from "../fixtures/legalTimeline";
import { test, expect, login } from "./fixtures";
import type { Page } from "@playwright/test";
const response = {
  schemaVersion: "1",
  mode: "crawler",
  profile: "jd-local-v1",
  legalSnapshot: "test-labor",
  asOfDate: "2026-11-14",
  model: "test-provider",
  status: "ANSWERED",
  answer: "Theo Điều 25, hãy đối chiếu điều kiện thử việc trong nguồn được truy xuất.",
  warnings: ["Cần đối chiếu hiệu lực điều khoản."],
  citations: [
    {
      nodeId: "doc:139264:art:25",
      label: "Điều 25",
      documentNumber: "45/2019/QH14",
      quote: "Chỉ được thử việc một lần đối với một công việc.",
      quoteGrounded: true,
      effectiveStatus: "Hết hiệu lực một phần",
      applicability: "UNVERIFIED",
    },
  ],
};
async function open(page: Page) {
  await login(page, "candidate_demo");
  await page.goto("/can/copilot");
  await expect(page.getByRole("heading", { name: "Trợ lý pháp lý", exact: true })).toBeVisible();
}
test("questions request real backend responses, show pending and attach only returned citations", async ({
  page,
}) => {
  await open(page);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  let calls = 0;
  await page.route("**/api/candidates/me/legal-chat", async (route) => {
    calls++;
    expect(route.request().postDataJSON().question).toContain("thử việc 3 tháng");
    expect(route.request().headers().authorization).toMatch(/^Bearer /);
    await pending;
    await route.fulfill({ json: { status: 200, data: response } });
  });
  await page.getByRole("button", { name: "Thử việc 3 tháng có đúng luật?", exact: true }).click();
  const answer = page.getByRole("article", { name: "Phản hồi AI", exact: true });
  await expect(answer).toHaveAttribute("aria-busy", "true");
  await expect(page.getByRole("button", { name: "Gửi câu hỏi" })).toBeDisabled();
  release();
  await expect(answer).toHaveAttribute("aria-busy", "false");
  await expect(answer).toContainText(response.answer);
  await answer.locator("summary").click();
  await expect(answer).toContainText(response.citations[0].quote);
  await expect(answer.getByRole("link", { name: /Xem văn bản gốc/ })).toHaveCount(0);
  const quoteWidth = await answer
    .locator("blockquote")
    .evaluate((element) => element.getBoundingClientRect().width);
  const answerWidth = await answer.evaluate((element) => element.getBoundingClientRect().width);
  expect(quoteWidth / answerWidth).toBeGreaterThan(0.8);
  await expect(answer).toContainText("Chưa xác minh hiệu lực tại ngày tra cứu");
  expect(calls).toBe(1);
  await expect(page.getByText("Phản hồi mẫu", { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});
test("provider failure retains the question and explicit retry uses the same exchange", async ({
  page,
}) => {
  await open(page);
  let calls = 0;
  await page.route("**/api/candidates/me/legal-chat", async (route) => {
    calls++;
    await route.fulfill(
      calls === 1
        ? { status: 503, json: { status: 503, message: "unavailable", data: null } }
        : { json: { status: 200, data: response } },
    );
  });
  const input = page.getByRole("textbox", { name: "Câu hỏi về hợp đồng hoặc thử việc" });
  await input.fill("Thử việc theo Điều 25?");
  await input.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Chưa thể nhận phản hồi");
  const notice = page.getByRole("alert");
  const layout = await notice.evaluate((element) => {
    const icon = getComputedStyle(element, "::before");
    const paragraph = element.querySelector("p")!;
    return {
      iconEnd:
        element.getBoundingClientRect().left + parseFloat(icon.left) + parseFloat(icon.width),
      textStart: paragraph.getBoundingClientRect().left,
      background: getComputedStyle(element).backgroundColor,
    };
  });
  expect(layout.textStart).toBeGreaterThanOrEqual(layout.iconEnd + 12);
  expect(layout.background).toBe("rgb(253, 239, 239)");
  await expect(page.locator(".legal-chat-answer-text")).toHaveCount(0);
  await expect(page.locator(".legal-chat-question")).toContainText("Thử việc theo Điều 25?");
  await page.getByRole("button", { name: "Thử lại câu hỏi", exact: true }).click();
  await expect(page.getByRole("article", { name: "Phản hồi AI" })).toContainText(response.answer);
  await expect(page.getByRole("article", { name: "Phản hồi AI" })).toHaveCount(1);
  expect(calls).toBe(2);
});
test("conversation switching preserves drafts and late responses stay with their question", async ({
  page,
}) => {
  await open(page);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/candidates/me/legal-chat", async (route) => {
    await pending;
    await route.fulfill({ json: { status: 200, data: response } });
  });
  const input = page.getByRole("textbox", { name: "Câu hỏi về hợp đồng hoặc thử việc" });
  await input.fill("Thử việc theo Điều 25?");
  await input.press("Enter");
  await expect(page.getByRole("article", { name: "Phản hồi AI" })).toHaveAttribute(
    "aria-busy",
    "true",
  );
  await page.getByRole("button", { name: "Cuộc trò chuyện mới", exact: true }).click();
  await input.fill("Bản nháp mới");
  await input.press("Shift+Enter");
  await input.type("Dòng hai");
  release();
  await expect(page.getByRole("article", { name: "Phản hồi AI" })).toHaveCount(0);
  const history = page.getByRole("complementary", { name: "Cuộc trò chuyện và chủ đề" });
  await history.getByRole("button", { name: "Thử việc theo Điều 25?", exact: true }).click();
  await expect(page.getByRole("article", { name: "Phản hồi AI" })).toContainText(response.answer);
  await history.getByRole("button", { name: "Bản nháp mới Dòng hai" }).click();
  await expect(input).toHaveValue("Bản nháp mới\nDòng hai");
});

test("history can be hidden and formatted answers keep the composer visible", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Ẩn lịch sử trò chuyện" }).click();
  await expect(page.getByRole("complementary", { name: "Cuộc trò chuyện và chủ đề" })).toBeHidden();
  await page.getByRole("button", { name: "Hiện lịch sử trò chuyện" }).click();
  await expect(
    page.getByRole("complementary", { name: "Cuộc trò chuyện và chủ đề" }),
  ).toBeVisible();
  const answerText =
    "### Nội dung cần kiểm tra\n\n**Điều kiện trong hợp đồng**\n\n- Thời gian thử việc\n- Mức lương thỏa thuận\n\n[Đọc nguồn](https://vbpl.vn)\n\n" +
    "Nội dung giải thích để kiểm tra khả năng cuộn và giữ ô nhập câu hỏi.\n\n".repeat(30);
  await page.route("**/api/candidates/me/legal-chat", (route) =>
    route.fulfill({ json: { status: 200, data: { ...response, answer: answerText } } }),
  );
  await page.getByRole("button", { name: "Thử việc 3 tháng có đúng luật?", exact: true }).click();
  const answer = page.getByRole("article", { name: "Phản hồi AI" });
  await expect(answer.getByRole("heading", { name: "Nội dung cần kiểm tra" })).toHaveCount(1);
  await expect(answer.locator("strong").first()).toHaveText("Điều kiện trong hợp đồng");
  await expect(answer.locator(".legal-chat-answer-text li")).toHaveCount(2);
  await expect(answer.getByRole("link", { name: "Đọc nguồn" })).toHaveAttribute("target", "_blank");
  const input = page.getByRole("textbox", { name: "Câu hỏi về hợp đồng hoặc thử việc" });
  await expect(input).toBeInViewport();
  await expect(page.getByRole("button", { name: "Gửi câu hỏi" })).toBeInViewport();
  const transcript = page.getByRole("region", { name: "Nội dung cuộc trò chuyện" });
  expect(await transcript.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(
    true,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test("clipboard failure notice aligns with the composer and does not obscure controls", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw new Error("Clipboard unavailable");
        },
      },
      configurable: true,
    });
  });
  await open(page);
  await page.route("**/api/candidates/me/legal-chat", (route) =>
    route.fulfill({ json: { status: 200, data: response } }),
  );
  await page.getByRole("button", { name: "Thử việc 3 tháng có đúng luật?", exact: true }).click();
  await page.getByRole("button", { name: "Sao chép câu trả lời", exact: true }).click();
  const notice = page.getByRole("alert");
  await expect(notice).toContainText("Không thể sao chép tự động");
  const box = (await notice.boundingBox())!;
  const composer = (await page.locator(".legal-chat-composer").boundingBox())!;
  expect(Math.abs(box.x - composer.x)).toBeLessThan(1);
  expect(Math.abs(box.width - composer.width)).toBeLessThan(1);
  expect(box.y + box.height).toBeLessThanOrEqual(composer.y);
  await expect(
    page.getByRole("textbox", { name: "Câu hỏi về hợp đồng hoặc thử việc" }),
  ).toBeInViewport();
  await expect(page.getByRole("button", { name: "Gửi câu hỏi" })).toBeInViewport();
  await page.getByRole("button", { name: "Cuộc trò chuyện mới", exact: true }).click();
  await expect(notice).toHaveCount(0);
});

test("Article 17 links only to the official document and leaves unsafe sources as text", async ({
  page,
}, info) => {
  await open(page);
  const sourceUrl = "https://vbpl.vn/van-ban/chi-tiet/139264";
  const article = {
    ...response.citations[0],
    nodeId: "doc:139264:art:17",
    label: "Điều 17",
    quote: "Giữ bản chính giấy tờ tùy thân, văn bằng, chứng chỉ của người lao động.",
    htmlId: "de39de50-315d-11f1-88bf-c3003d76fa60",
    sourceUrl,
  };
  await page.route("**/api/candidates/me/legal-chat", (route) =>
    route.fulfill({
      json: {
        data: {
          ...response,
          document: laws[2],
          answer: "Xem Điều 17 Bộ luật Lao động 2019.",
          warnings: [],
          citations: [
            article,
            {
              ...article,
              versionId: article.nodeId,
              availability: "AVAILABLE",
              versionValidFrom: "2026-01-01",
              quote: undefined,
              quoteGrounded: undefined,
              effectiveStatus: undefined,
              sourceUrl: undefined,
            },
            ...[
              null,
              "javascript:alert(1)",
              "https://vbpl.vn.example.com/van-ban/chi-tiet/139264",
            ].map((sourceUrl) => ({ ...response.citations[0], sourceUrl, htmlId: null })),
          ],
        },
      },
    }),
  );
  const input = page.getByRole("textbox", { name: "Câu hỏi về hợp đồng hoặc thử việc" });
  await input.fill(
    "Theo Điều 17 Bộ luật Lao động 2019, người sử dụng lao động có được giữ bản chính giấy tờ tùy thân của người lao động không?",
  );
  await input.press("Enter");
  const sources = page.locator(".legal-chat-citations");
  await sources.locator("summary").press("Enter");
  await expect(sources.locator("blockquote")).toHaveCount(4);
  await expect(sources).toContainText("Điều 17 · Bộ luật Lao động 2019");
  const reference = sources.locator("li").nth(1);
  await expect(reference).toContainText("Chưa có nội dung trích dẫn.");
  await expect(reference).toContainText("Phiên bản từ 01/01/2026");
  await expect(sources.locator(".citation-unverified")).toHaveCount(5);
  const link = sources.getByRole("link");
  await expect(link).toHaveAttribute("href", sourceUrl);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  await page.screenshot({ path: info.outputPath("copilot-source.png") });
  await page.context().route(sourceUrl, (route) => route.fulfill({ body: "VBPL" }));
  const [tab] = await Promise.all([page.waitForEvent("popup"), link.press("Enter")]);
  await tab.waitForURL(sourceUrl);
  expect(await tab.evaluate(() => window.opener === null)).toBe(true);
  await tab.close();
});

test("Article 154 historical evidence distinguishes reconstructed and missing text", async ({
  page,
}, info) => {
  await open(page);
  const citation = {
    ...response.citations[0],
    nodeId: "doc:139264:art:154",
    label: "Điều 154 · Khoản 8a",
    versionId: "doc:139264:art:154@2026-01-01",
    versionValidFrom: "2026-01-01",
    versionValidTo: null,
    availability: "RECONSTRUCTED",
    sourceUrl: "https://vbpl.vn/van-ban/chi-tiet/139264",
  };
  await page.route("**/api/candidates/me/legal-chat", (route) =>
    route.fulfill({
      json: {
        data: {
          ...response,
          asOfDate: "2026-01-01",
          answer: "Cần đối chiếu nguồn của khoản 8a Điều 154.",
          warnings: [],
          citations: [
            citation,
            { ...citation, availability: "NEEDS_CONSOLIDATION" },
            {
              ...citation,
              versionValidFrom: "2025-01-01",
              versionValidTo: "2026-01-01",
              availability: "AVAILABLE",
            },
          ],
        },
      },
    }),
  );
  const input = page.getByRole("textbox", { name: "Câu hỏi về hợp đồng hoặc thử việc" });
  await input.fill("Tra cứu khoản 8a Điều 154 ngày 01/01/2026");
  await input.press("Enter");
  const sources = page.locator(".legal-chat-citations");
  await sources.locator("summary").press("Enter");
  const first = sources.locator("li").first();
  await expect(first).toContainText("Ngày tra cứu: 01/01/2026");
  await expect(first).toContainText("Phiên bản từ 01/01/2026");
  await expect(first).toContainText("Nội dung dựng lại từ văn bản sửa đổi");
  await expect(first).toContainText("Chưa xác minh hiệu lực tại ngày tra cứu");
  await expect(sources).toContainText("Chưa có nội dung hợp nhất");
  await expect(sources.locator("li").last()).toContainText("Dữ liệu phiên bản không nhất quán");
  await expect(sources.locator("li").last()).not.toContainText("Phiên bản từ");
  await expect(sources.locator("blockquote")).toHaveCount(0);
  await first.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("historical-citation.png") });
});

test("timeline selects each law and keeps historical fallback separate without duplicating quotes", async ({
  page,
}) => {
  await open(page);
  const picker = page.getByLabel("Ngày tra cứu");
  expect(await picker.inputValue()).toBe(await picker.getAttribute("max"));
  for (const [index, day] of ["1998-06-01", "2018-06-01", "2023-06-01"].entries()) {
    const doc = laws[index];
    const fallback = index === 2;
    await page.route(
      "**/api/candidates/me/legal-chat",
      (route) => {
        expect(route.request().postDataJSON().asOfDate).toBe(day);
        return route.fulfill({
          json: {
            data: {
              ...response,
              asOfDate: day,
              document: doc,
              answer: fallback ? "Chỉ tham khảo lịch sử. " + historical.quote : "Kết quả tra cứu",
              status: fallback ? "INSUFFICIENT_CONTEXT" : "ANSWERED",
              citations: fallback
                ? []
                : [
                    {
                      ...response.citations[0],
                      nodeId: doc.id + ":art:25",
                      documentNumber: doc.number,
                    },
                  ],
              historicalReferences: fallback ? [historical] : [],
            },
          },
        });
      },
      { times: 1 },
    );
    await picker.fill(day);
    await page.locator("#legal-chat-input").fill("Tra cứu thử việc");
    await page.getByRole("button", { name: "Gửi câu hỏi" }).click();
    const answer = page.locator(".legal-lookup-summary").nth(index);
    await expect(answer).toContainText(doc.title);
    await expect(answer).toContainText(doc.number);
    await expect(answer).toContainText(day.split("-").reverse().join("/"));
  }
  const last = page.getByRole("article", { name: "Phản hồi AI" }).last();
  await expect(page.getByText(response.warnings[0])).toHaveCount(0);
  await expect(
    page.getByText("Hãy bổ sung tình huống hoặc điều khoản để tra cứu lại."),
  ).toHaveCount(0);
  await expect(page.locator(".legal-chat-disclaimer")).toHaveCount(0);
  await expect(last.locator(".legal-chat-citations")).toHaveCount(0);
  await expect(last.locator(".legal-history")).toContainText("Điều 163");
  await expect(last.locator(".legal-history")).toContainText("đến trước 01/05/2013");
  await expect(last.getByText(historical.quote)).toHaveCount(1);
});
