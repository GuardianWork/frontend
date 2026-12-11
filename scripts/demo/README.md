# Demo recording

Quay video demo của GuardianWork theo kịch bản, rồi encode về dung lượng nhỏ để nhúng web.

Video được chụp qua CDP kèm mốc thời gian thật, nên phát đúng tốc độ thao tác. Không dùng `recordVideo` của Playwright: nó ghi cố định 25 fps, bỏ frame khi encode không theo kịp và làm video chạy nhanh hơn thực tế gần 2 lần.

Thuyết minh tiếng Việt là tuỳ chọn: đặt `narration/<flow>.json` là runner tự tổng hợp giọng đọc, kéo dài cảnh cho khớp câu nói, rồi ghép âm thanh và phụ đề vào bản `-voice.mp4`.

Luôn quay bằng API mock trên cổng riêng, không đọc tài khoản hay dữ liệu thật và không đụng server dev đang chạy ở `5137`.

## Yêu cầu

```sh
npx playwright install chromium   # nếu máy chưa có
ffmpeg -version                   # cần cả ffprobe trong PATH
uv --version                      # chỉ khi dùng thuyết minh (edge-tts)
ffmpeg -filters | grep ass        # build ffmpeg cần libass để burn phụ đề
fc-match "DejaVu Sans"            # font có đủ dấu tiếng Việt
```

Thuyết minh dùng [`edge-tts`](https://github.com/rany2/edge-tts) qua `uv run --with edge-tts`, nên không cần cài Python package thủ công. Lần tổng hợp đầu cần mạng; sau đó audio nằm trong cache `demo-output/.tts-cache/` và quay lại được offline.

## Chạy

Từ thư mục gốc repo:

```sh
npm run demo:login                                  # quay flow đăng nhập (1920×1080)
node scripts/demo/record.mjs login --all           # thêm bản không tiếng, AV1, poster
node scripts/demo/record.mjs login --keep-frames    # giữ frame JPEG để encode lại
DEMO_PORT=5299 npm run demo:login                   # đổi cổng khi 5199 bận
DEMO_WIDTH=1440 DEMO_HEIGHT=810 npm run demo:login  # bản 16:9 chữ to hơn
```

Tham số đầu tiên là tên flow. Cờ:

- `--keep-frames` — giữ frame JPEG nguồn để encode lại hoặc debug timing.
- `--all` — xuất đủ bản không tiếng, AV1 và poster. Mặc định flow có thuyết minh chỉ xuất `-voice.mp4` (kèm `.vtt`).
- `--no-subs` — không burn phụ đề vào hình; vẫn giữ file `.vtt` rời.
- `DEMO_WIDTH` / `DEMO_HEIGHT` — đổi khung quay; tên file có thêm kích thước.

Runner tự dựng mock API + Vite trên cổng `5199` và tự tắt khi xong. Tài khoản mẫu: `candidate_demo` / `Guardian123!`.

## Chạy thủ công

Dùng khi muốn tự giữ server, xem trình duyệt thao tác, hoặc chạy lại riêng từng bước.

```sh
# 1. Cài đặt một lần
npx playwright install chromium
ffmpeg -version && ffprobe -version
uv --version                      # chỉ cần khi có thuyết minh

# 2. Terminal 1 — mock API + Vite, dữ liệu chỉ nằm trong RAM
PUBLIC_FRONTEND_PORT=5199 npm run dev:mock

# 3. Terminal 2 — quay, không tự dựng server nữa
DEMO_NO_SERVER=1 node scripts/demo/record.mjs login

# Xem cửa sổ Chromium thao tác trực tiếp trong lúc quay
DEMO_NO_SERVER=1 DEMO_HEADED=1 node scripts/demo/record.mjs login
```

- `DEMO_NO_SERVER=1` bắt buộc app đã chạy sẵn ở `DEMO_BASE_URL` (mặc định `http://127.0.0.1:5199`); không thấy thì runner báo lỗi ngay thay vì chờ timeout.
- `DEMO_HEADED=1` mở cửa sổ Chromium thật. Video vẫn được quay và encode y như chế độ headless.
- Khởi động lại `dev:mock` để đặt lại dữ liệu mẫu. Không trỏ `DEMO_BASE_URL` vào backend thật.
- Muốn đổi cổng thủ công: `PUBLIC_FRONTEND_PORT=5299 npm run dev:mock` rồi `DEMO_NO_SERVER=1 DEMO_BASE_URL=http://127.0.0.1:5299 node scripts/demo/record.mjs login`.

## Đọc kết quả

Mặc định, flow có thuyết minh chỉ để lại một file video:

```
▶ Đăng nhập GuardianWork · 12.3s · 139 frame · 1920×1080
  Thời gian thực: 12.2s · lệch 0.3%
──────────────────────────────────────────────────────────────────────────
mp4 + voice    534.1 KB    0.36 Mbps   43.6 KB/s
──────────────────────────────────────────────────────────────────────────
Nguồn: 139 ảnh JPEG, 23.4 MB (172.5 KB/frame).
Thuyết minh: 2 câu, 8.2s nói.
Tổng: 534.1 KB · 0.2 phút · ~2.3 MB/phút.
```

Chạy `--all` thì bảng có thêm `mp4 h264` (không tiếng) và `webm av1`, và thư mục đầu ra có thêm poster.

- `lệch` là sai khác giữa độ dài video và thời gian chạy thật. Trên 5% là capture bị nghẽn.
- Không có giới hạn dung lượng cứng; runner chỉ báo tổng và mức tiêu thụ mỗi phút.

Đầu ra nằm trong `demo-output/` ở gốc repo (đã gitignore):

| File                         | Khi nào có                                   | Nội dung                             |
| ---------------------------- | -------------------------------------------- | ------------------------------------ |
| `demo-<flow>-voice.mp4`      | flow có narration (mặc định)                 | H.264 + track thuyết minh            |
| `demo-<flow>.vtt`            | flow có narration                            | phụ đề WebVTT theo mốc câu nói       |
| `demo-<flow>.mp4`            | chỉ với `--all` hoặc flow không có narration | bản giao web, H.264 + `faststart`    |
| `demo-<flow>.av1.webm`       | chỉ với `--all`, khi AV1 nhỏ hơn             | nén AV1                              |
| `demo-<flow>-poster.jpg`     | chỉ với `--all`                              | ảnh bìa 768 px                       |
| `.tts-cache/`                | flow có narration                            | mp3 từng câu, dùng lại giữa lần quay |
| `frames/<flow>-<timestamp>/` | chỉ khi dùng `--keep-frames`                 | frame JPEG gốc                       |
| `frames/.../timeline.json`   | chỉ khi giữ frame                            | mốc cue + timestamp frame            |

## Luồng chạy

```
npm run demo:login
  └─ record.mjs
       1. synthesizeNarration  edge-tts cho narration/<flow>.json, có cache
       2. ensureMockServer     dựng mock + Vite ở DEMO_PORT (bỏ qua khi DEMO_NO_SERVER=1)
       3. launchRecorder       Chromium 1920×1080, DPR 1, locale vi-VN
       4. installCursor        chèn overlay con trỏ vào mọi trang
       5. flows/login.mjs      kịch bản thao tác, phát cue + holdFor
       6. startScreencast      bắt JPEG mỗi lần UI repaint + timestamp thật
       7. encodeDemo           frame → chuỗi CFR → ffmpeg → MP4 (+ AV1 nếu thắng)
       8. placeNarration       đặt từng câu vào đúng mốc cue, xuất VTT
       9. mix/mux              trộn âm thanh rồi ghép vào bản -voice.mp4
      10. report               dung lượng, bitrate, drift, MB/phút
```

Frame chỉ được ghi khi UI thay đổi, nên phần lớn thời lượng là ảnh tĩnh gần như miễn phí bitrate. Đó là lý do video 12 giây ở 1920×1080, 60 fps chỉ khoảng 500 KB.

Frame được giãn thành chuỗi ảnh đều 60 fps (symlink) trước khi encode. Không dùng concat demuxer: nó làm tròn thời lượng từng ảnh và cộng dồn thành video chậm khoảng 10%.

## Cấu trúc

```
scripts/demo/
  record.mjs          CLI: chọn flow, quay, encode, thuyết minh, báo cáo
  flows/
    login.mjs         kịch bản đăng nhập
    gw142.mjs         việc đã lưu/đã xem, báo cáo tin, đánh giá công ty
  narration/
    login.json        câu thuyết minh theo cue id
    gw142.json
  lib/
    browser.mjs       mock server, Chromium, cursor overlay, screencast, thao tác "người thật"
    encode.mjs        ffmpeg, chuỗi frame CFR, probe
    tts.mjs           tải narration, gọi edge-tts, cache mp3
    tts_synth.py      script Python chạy trong uv (gọi tuần tự, có retry)
    audio.mjs         đặt câu theo cue, xuất VTT, trộn và ghép âm thanh
```

## Thêm flow mới

Tạo `flows/apply-job.mjs`:

```js
export const meta = {
  name: "apply-job",
  title: "Ứng tuyển một việc làm",
  description: "Mở danh sách việc, lọc, mở chi tiết và gửi ứng tuyển.",
};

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
  await page.goto(`${baseUrl}/login?role=candidate`, { waitUntil: "domcontentloaded" });
  await page.locator("#login-identifier").waitFor({ state: "visible" });

  await startRecording(); // gọi đúng một lần, sau khi trang đầu đã render
  await cue("form"); // câu "form" trong narration bắt đầu từ đây

  await clickHuman(page, page.locator("#login-identifier"));
  await typeHuman(page.locator("#login-identifier"), "candidate_demo");

  // Luôn chờ trạng thái UI thay vì sleep mù.
  await page.getByRole("heading", { name: "Tìm việc làm" }).waitFor();
  await holdFor("form", 1_500); // giữ cảnh ít nhất 1.5s, hoặc tới khi câu nói xong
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

| Hàm                                       | Công dụng                                           |
| ----------------------------------------- | --------------------------------------------------- |
| `clickHuman(page, locator, { settle })`   | di chuột có easing tới tâm phần tử rồi mới bấm      |
| `typeHuman(locator, text, { delay })`     | gõ từng ký tự, mặc định 55 ms                       |
| `moveTo(page, x, y, { steps, duration })` | di chuyển chuột tự do                               |
| `hold(ms)`                                | dừng có chủ đích                                    |
| `cue(id)`                                 | đánh dấu mốc bắt đầu câu thuyết minh `id`           |
| `holdFor(id, ms)`                         | giữ cảnh tới khi câu `id` đọc xong (tối thiểu `ms`) |
| `startRecording()`                        | bắt đầu ghi; gọi sau khi trang đầu render           |

Quy tắc để video không flaky:

- Chờ theo trạng thái UI (`waitFor`, `waitForURL`), không `sleep` để đợi dữ liệu.
- Sau điều hướng, chờ phần tử đặc trưng của trang đích rồi mới `hold`.
- Không dùng `locator.click()` trực tiếp: video sẽ không có chuyển động chuột.
- Nếu cuối video còn skeleton/loading, chờ thêm dữ liệu hoặc tăng `hold`.

## Thuyết minh và phụ đề

Tạo `narration/<flow>.json` để bật thuyết minh cho flow đó. Không có file thì video không tiếng như trước.

```json
[
  { "id": "form", "text": "Đăng nhập bằng tài khoản mẫu và chọn không gian tìm việc." },
  { "id": "done", "text": "Xong. Ứng viên vào thẳng danh sách việc làm đang tuyển." }
]
```

- `id` phải trùng với `cue("...")` trong flow; câu không có cue tương ứng sẽ bị bỏ qua (không báo lỗi).
- Khi flow có narration, đầu ra mặc định chỉ còn `demo-<flow>-voice.mp4` và `.vtt`. Bản không tiếng được encode tạm rồi xoá sau khi ghép; dùng `--all` nếu vẫn cần nó, AV1 và poster.
- Giọng mặc định `vi-VN-HoaiMyNeural`. Đổi trong `record.mjs` qua `synthesizeNarration(..., { voice })`, hoặc `rate` cho tốc độ.
- Audio được cache theo hash `voice + rate + text` trong `demo-output/.tts-cache/`. Sửa câu chữ là sinh mp3 mới; xoá thư mục để tổng hợp lại từ đầu.
- `holdFor(id, ms)` giữ cảnh cho tới khi câu đọc xong cộng 0.35s lặng, nên cảnh tự dài ra theo lời nói. Không cần chỉnh tay `hold`.
- Mỗi câu được neo vào mốc cue của chính nó, không cộng dồn. Nếu hai câu chồng nhau, runner in `! ... chồng tiếng` và đẩy câu sau lùi lại.
- Phụ đề suy ra từ cùng dữ liệu nên luôn khớp bản `-voice.mp4`. Nếu câu cuối vượt video, runner cảnh báo và kéo dài khung cuối.
- Phụ đề được **burn thẳng vào hình** (máy chiếu/trình chiếu thường bỏ qua `.vtt` rời). File `.vtt` vẫn được giữ để upload YouTube hoặc bật/tắt trên web.
- Kiểu duy nhất: chữ trắng trên nền đen mờ 70%, canh giữa, font Noto Sans, cỡ `height/26` (~42 px ở 1080p), cách đáy `height/15` — giống phụ đề YouTube.
- Muốn tắt burn: `--no-subs`. Muốn chỉnh cỡ chữ, màu, lề: sửa `CAPTION_STYLE` trong `lib/audio.mjs`.

### Thêm phụ đề cho flow mới

Ví dụ flow `apply-job`. Tên file narration phải trùng `meta.name`, nếu lệch thì runner coi như flow không có thuyết minh.

1. Tạo `flows/apply-job.mjs`:

```js
export const meta = {
  name: "apply-job", // phải trùng tên file trong narration/
  title: "Ứng tuyển một việc làm",
  description: "Mở danh sách việc, xem chi tiết rồi gửi ứng tuyển.",
};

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
  await page.goto(`${baseUrl}/login?role=candidate`, { waitUntil: "domcontentloaded" });
  await page.locator("#login-identifier").waitFor({ state: "visible" });
  await startRecording();

  await cue("open"); // câu "open" bắt đầu từ đây
  await page.getByRole("heading", { name: "Tìm việc làm" }).waitFor();
  await holdFor("open", 1_500); // giữ cảnh tới khi câu đọc xong

  await cue("detail"); // câu tiếp theo có mốc riêng, không cộng dồn
  await clickHuman(page, page.locator(".job-card").first());
  await holdFor("detail", 1_800);
}
```

2. Tạo `narration/apply-job.json`. `id` là tên cue, `text` là câu hiển thị và cũng là câu được đọc:

```json
[
  { "id": "open", "text": "Mở danh sách việc làm đang tuyển." },
  { "id": "detail", "text": "Chọn một tin để xem chi tiết." }
]
```

3. Đăng ký flow trong `FLOWS` (`record.mjs`), thêm script npm nếu muốn:

```js
const FLOWS = {
  login: () => import("./flows/login.mjs"),
  "apply-job": () => import("./flows/apply-job.mjs"),
};
```

```json
"demo:apply": "node scripts/demo/record.mjs apply-job"
```

4. Chạy:

```sh
npm run demo:apply
# hoặc
node scripts/demo/record.mjs apply-job
```

Kết quả trong `demo-output/`: `demo-apply-job-voice.mp4` (đã burn phụ đề) và `demo-apply-job.vtt`.

Quy tắc để phụ đề khớp hình:

- `cue` đặt **trước** thao tác của cảnh, ngay khi trang đã hiện đúng nội dung cần nói.
- `holdFor` đặt ở cuối cảnh; nó chờ đủ độ dài câu nói rồi mới sang cảnh sau.
- `id` không có trong file JSON thì bỏ qua; `id` trong JSON không có `cue` cũng bị bỏ qua. Cả hai trường hợp đều không báo lỗi, nên đối chiếu lại khi phụ đề thiếu câu.
- Sửa `text` thì lần chạy sau tự tổng hợp giọng mới; không cần xoá cache.
- Muốn video không chữ: thêm `--no-subs`. File `.vtt` vẫn được tạo.

edge-tts dùng mạng của Microsoft và có thể ngắt kết nối; `tts_synth.py` tổng hợp tuần tự, thử lại 3 lần cho mỗi câu. File được ghi ra `.part` rồi mới đổi tên, nên cache không bao giờ chứa mp3 dở dang.

## Chỉnh chất lượng và dung lượng

`record.mjs`:

```js
const VIEWPORT = {
  width: Number(process.env.DEMO_WIDTH ?? 1920),
  height: Number(process.env.DEMO_HEIGHT ?? 1080),
}; // khung quay, cũng là kích thước xuất
const TAIL_SECONDS = 0.9; // giữ khung cuối

// trong startScreencast
{
  quality: 100;
} // chất lượng frame JPEG nguồn
```

`lib/encode.mjs`:

```js
// MP4
("-crf", "18", "-preset", "slow", "-tune", "stillimage");
// AV1
("-crf", "46", "-preset", "6");
```

`Page.startScreencast` giới hạn frame nguồn theo viewport, nên 2× DPR không làm frame to hơn. Mặc định 1920×1080 ở 60 fps, CRF 18 cho khoảng 2.3 MB/phút vì phần lớn frame là ảnh tĩnh.

Không có giới hạn dung lượng cứng. Nếu sau này cần chặn trong CI, thêm lại một hằng số ngân sách và `process.exitCode = 1` khi vượt. Lưu ý 100 MB là giới hạn cứng của GitHub cho một file, và quá lớn để nhúng autoplay trên web.

## Biến môi trường

| Biến             | Mặc định                  | Ý nghĩa                       |
| ---------------- | ------------------------- | ----------------------------- |
| `DEMO_PORT`      | `5199`                    | cổng mock + Vite của bản quay |
| `DEMO_BASE_URL`  | `http://127.0.0.1:<port>` | đổi khi muốn quay server khác |
| `DEMO_WIDTH`     | `1920`                    | bề rộng khung quay + đầu ra   |
| `DEMO_HEIGHT`    | `1080`                    | chiều cao khung quay + đầu ra |
| `DEMO_NO_SERVER` | (tắt)                     | `1` = dùng app đang chạy sẵn  |
| `DEMO_HEADED`    | (tắt)                     | `1` = hiện cửa sổ Chromium    |

Mặc định là 1920×1080 (16:9). Đổi khung quay thì tên file có thêm kích thước, để bản mặc định không bị ghi đè:

```sh
DEMO_WIDTH=1440 DEMO_HEIGHT=1000 npm run demo:login
# → demo-output/demo-login-1440x1000-voice.mp4
```

Mặc định 1920×1080 vì video dùng để thuyết trình: đúng 16:9 của máy chiếu/slide 1080p, chi tiết đầy đủ khi phát to. So với 1440×1000 bản này chỉ nặng hơn ~6% (484 KB so với 467 KB cho cùng 12 s) vì phần thêm vào chủ yếu là nền trắng. Nếu chỉ nhúng README/landing và muốn chữ trong khung to hơn, quay `DEMO_WIDTH=1440 DEMO_HEIGHT=810`.

## Sự cố

| Triệu chứng                     | Cách xử lý                                                        |
| ------------------------------- | ----------------------------------------------------------------- |
| `Port 5199 is already in use`   | còn tiến trình cũ; `DEMO_PORT=5299 npm run demo:login`            |
| `Unknown demo flow`             | tên flow chưa có trong `FLOWS`                                    |
| Thiếu Chromium                  | `npx playwright install chromium`                                 |
| `ffmpeg: not found`             | cài ffmpeg, kiểm tra cả `ffprobe`                                 |
| `uv: not found`                 | cài uv, hoặc xoá file `narration/<flow>.json` để quay không tiếng |
| TTS lỗi mạng / `Invalid data`   | chạy lại (đã có retry); cache lỗi tự bị xoá và tổng hợp lại       |
| Video nhanh/chậm bất thường     | xem dòng `lệch`; trên 5% thì giảm thao tác nặng mỗi cảnh          |
| Kết thúc ở màn loading/skeleton | thêm `waitFor` cho dữ liệu rồi `hold` dài hơn                     |
| Không thấy con trỏ chuột        | flow quên `startRecording()` hoặc dùng `locator.click()`          |
| Câu nói bị đẩy / `chồng tiếng`  | hai câu quá sát nhau; thêm `holdFor` cho cảnh trước               |
| Không có file `.av1.webm`       | bình thường: AV1 lớn hơn H.264 nên bị bỏ                          |
| Đầy đĩa `demo-output/frames/`   | do `--keep-frames`; xoá thủ công                                  |

## Lưu ý

- Không commit video: `demo-output/` đã nằm trong `.gitignore`.
- Chỉ quay dữ liệu mock; không trỏ `DEMO_BASE_URL` vào backend thật.
- Overlay con trỏ chỉ tồn tại lúc quay, không ảnh hưởng app.
- Chạy lại cùng flow sẽ ghi đè file trong `demo-output/`.
