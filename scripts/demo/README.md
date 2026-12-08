# Demo recording

Quay video demo của GuardianWork theo kịch bản, rồi encode về dung lượng nhỏ để nhúng web.

Video được chụp qua CDP kèm mốc thời gian thật, nên phát đúng tốc độ thao tác. Không dùng `recordVideo` của Playwright: nó ghi cố định 25 fps, bỏ frame khi encode không theo kịp và làm video chạy nhanh hơn thực tế gần 2 lần.

Luôn quay bằng API mock trên cổng riêng, không đọc tài khoản hay dữ liệu thật và không đụng server dev đang chạy ở `5137`.

## Yêu cầu

```sh
npx playwright install chromium   # nếu máy chưa có
ffmpeg -version                   # cần cả ffprobe trong PATH
```

## Chạy

Từ thư mục gốc repo:

```sh
npm run demo:login                                  # quay flow đăng nhập
node scripts/demo/record.mjs login --keep-frames    # giữ frame JPEG để encode lại
DEMO_PORT=5299 npm run demo:login                   # đổi cổng khi 5199 bận
```

Tham số đầu tiên là tên flow. Cờ duy nhất hiện có là `--keep-frames`.

Runner tự dựng mock API + Vite trên cổng `5199` và tự tắt khi xong. Tài khoản mẫu: `candidate_demo` / `Guardian123!`.

## Đọc kết quả

```
▶ Đăng nhập GuardianWork · 9.8s · 141 frame · 1440×1000 → 1440×1000
  Thời gian thực: 9.0s · lệch 11.5% (đã trừ 0.9s giữ khung cuối)
──────────────────────────────────────────────────────────────────
mp4 h264       439.0 KB    0.37 Mbps   45.0 KB/s
webm av1       277.8 KB    0.23 Mbps   28.4 KB/s
Tổng: 439.0 KB · 0.2 phút · ~2.6 MB/phút.
```

- `lệch` là sai khác giữa độ dài video và thời gian chạy thật. Trên 5% là capture bị nghẽn.
- Không có giới hạn dung lượng cứng; runner chỉ báo tổng và mức tiêu thụ mỗi phút.

Đầu ra nằm trong `demo-output/` ở gốc repo (đã gitignore):

| File                         | Nội dung                                     |
| ---------------------------- | -------------------------------------------- |
| `demo-<flow>.mp4`            | bản giao web, H.264 + `faststart`            |
| `demo-<flow>.av1.webm`       | chỉ xuất hiện khi AV1 thực sự nhỏ hơn H.264  |
| `demo-<flow>-poster.jpg`     | ảnh bìa 768 px                               |
| `.<flow>-frames.txt`         | playlist concat, để debug timing             |
| `frames/<flow>-<timestamp>/` | frame JPEG gốc, chỉ khi dùng `--keep-frames` |

## Luồng chạy

```
npm run demo:login
  └─ record.mjs
       1. ensureMockServer   dựng mock + Vite ở DEMO_PORT
       2. launchRecorder     Chromium 1440×1000, DPR 1, locale vi-VN
       3. installCursor      chèn overlay con trỏ vào mọi trang
       4. flows/login.mjs    kịch bản thao tác
       5. startScreencast    bắt JPEG mỗi lần UI repaint + timestamp thật
       6. encodeDemo         playlist từ timestamp → ffmpeg → MP4 (+ AV1 nếu thắng)
       7. report             dung lượng, bitrate, drift, MB/phút
```

Frame chỉ được ghi khi UI thay đổi, nên phần lớn thời lượng là ảnh tĩnh gần như miễn phí bitrate. Đó là lý do video 10 giây ở 1440×1000, 60 fps chỉ khoảng 440 KB.

## Cấu trúc

```
scripts/demo/
  record.mjs          CLI: chọn flow, quay, encode, báo cáo đầu ra
  flows/
    login.mjs         kịch bản đăng nhập
  lib/
    browser.mjs       mock server, Chromium, cursor overlay, screencast, thao tác "người thật"
    encode.mjs        ffmpeg, playlist theo timestamp, probe
```

## Thêm flow mới

Tạo `flows/apply-job.mjs`:

```js
export const meta = {
  name: "apply-job",
  title: "Ứng tuyển một việc làm",
  description: "Mở danh sách việc, lọc, mở chi tiết và gửi ứng tuyển.",
};

export async function run({ page, baseUrl, clickHuman, typeHuman, moveTo, hold, startRecording }) {
  await page.goto(`${baseUrl}/login?role=candidate`, { waitUntil: "domcontentloaded" });
  await page.locator("#login-identifier").waitFor({ state: "visible" });

  await startRecording(); // gọi đúng một lần, sau khi trang đầu đã render
  await hold(600);

  await clickHuman(page, page.locator("#login-identifier"));
  await typeHuman(page.locator("#login-identifier"), "candidate_demo");

  // Luôn chờ trạng thái UI thay vì sleep mù.
  await page.getByRole("heading", { name: "Tìm việc làm" }).waitFor();
  await hold(1500);
}
```

Đăng ký trong `record.mjs`:

```js
const FLOWS = {
  login: () => import("./flows/login.mjs"),
  "apply-job": () => import("./flows/apply-job.mjs"),
};
```

Thêm script npm nếu cần: `"demo:apply": "node scripts/demo/record.mjs apply-job"`.

### API truyền vào `run`

| Hàm                                       | Công dụng                                      |
| ----------------------------------------- | ---------------------------------------------- |
| `clickHuman(page, locator, { settle })`   | di chuột có easing tới tâm phần tử rồi mới bấm |
| `typeHuman(locator, text, { delay })`     | gõ từng ký tự, mặc định 55 ms                  |
| `moveTo(page, x, y, { steps, duration })` | di chuyển chuột tự do                          |
| `hold(ms)`                                | dừng có chủ đích                               |
| `startRecording()`                        | bắt đầu ghi; gọi sau khi trang đầu render      |

Quy tắc để video không flaky:

- Chờ theo trạng thái UI (`waitFor`, `waitForURL`), không `sleep` để đợi dữ liệu.
- Sau điều hướng, chờ phần tử đặc trưng của trang đích rồi mới `hold`.
- Không dùng `locator.click()` trực tiếp: video sẽ không có chuyển động chuột.
- Nếu cuối video còn skeleton/loading, chờ thêm dữ liệu hoặc tăng `hold`.

## Chỉnh chất lượng và dung lượng

`record.mjs`:

```js
const VIEWPORT = { width: 1440, height: 1000 }; // khung quay
const TAIL_SECONDS = 0.9; // giữ khung cuối

// trong lời gọi encodeDemo
width: 1440,
height: 1000, // kích thước xuất

// trong startScreencast
{ quality: 100 } // chất lượng frame JPEG nguồn
```

`lib/encode.mjs`:

```js
// MP4
("-crf", "18", "-preset", "slow", "-tune", "stillimage");
// AV1
("-crf", "46", "-preset", "6");
```

`Page.startScreencast` giới hạn frame nguồn theo viewport, nên 2× DPR không làm frame to hơn. Bản GW-142 45 giây ở 1440×1000, 60 fps, CRF 18 nặng khoảng 2.5 MB.

Không có giới hạn dung lượng cứng. Nếu sau này cần chặn trong CI, thêm lại một hằng số ngân sách và `process.exitCode = 1` khi vượt. Lưu ý 100 MB là giới hạn cứng của GitHub cho một file, và quá lớn để nhúng autoplay trên web.

## Biến môi trường

| Biến            | Mặc định                  | Ý nghĩa                       |
| --------------- | ------------------------- | ----------------------------- |
| `DEMO_PORT`     | `5199`                    | cổng mock + Vite của bản quay |
| `DEMO_BASE_URL` | `http://127.0.0.1:<port>` | đổi khi muốn quay server khác |

## Sự cố

| Triệu chứng                     | Cách xử lý                                               |
| ------------------------------- | -------------------------------------------------------- |
| `Port 5199 is already in use`   | còn tiến trình cũ; `DEMO_PORT=5299 npm run demo:login`   |
| `Unknown demo flow`             | tên flow chưa có trong `FLOWS`                           |
| Thiếu Chromium                  | `npx playwright install chromium`                        |
| `ffmpeg: not found`             | cài ffmpeg, kiểm tra cả `ffprobe`                        |
| Video nhanh/chậm bất thường     | xem dòng `lệch`; trên 5% thì giảm thao tác nặng mỗi cảnh |
| Kết thúc ở màn loading/skeleton | thêm `waitFor` cho dữ liệu rồi `hold` dài hơn            |
| Không thấy con trỏ chuột        | flow quên `startRecording()` hoặc dùng `locator.click()` |
| Không có file `.av1.webm`       | bình thường: AV1 lớn hơn H.264 nên bị bỏ                 |
| Đầy đĩa `demo-output/frames/`   | do `--keep-frames`; xoá thủ công                         |

## Lưu ý

- Không commit video: `demo-output/` đã nằm trong `.gitignore`.
- Chỉ quay dữ liệu mock; không trỏ `DEMO_BASE_URL` vào backend thật.
- Overlay con trỏ chỉ tồn tại lúc quay, không ảnh hưởng app.
- Chạy lại cùng flow sẽ ghi đè file trong `demo-output/`.
