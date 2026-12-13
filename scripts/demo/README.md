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

Thuyết minh dùng [`edge-tts`](https://github.com/rany2/edge-tts) qua `uv run --with edge-tts`, nên không cần cài Python package thủ công. Lần tổng hợp đầu cần mạng; sau đó audio nằm trong cache `.demo-cache/tts/` (ngoài `demo-output/`) và quay lại được offline.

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
- `--start <tên-hoặc-URL>` — trang bắt đầu; nhận tên route trong `meta.routes` của flow, hoặc path/URL đầy đủ. Cùng tác dụng với biến `DEMO_START_URL`.
- `DEMO_WIDTH` / `DEMO_HEIGHT` — đổi khung quay; tên file có thêm kích thước.

Runner tự dựng mock API + Vite trên cổng `5199` và tự tắt khi xong. Tài khoản mẫu: `candidate_demo` / `Guardian123!`.

## Kịch bản bảo vệ 28 shot

`recording-script.md` chia buổi demo thành 8 phần. Mỗi phần dựng thành một flow riêng, quay lại phần hỏng mà không phải quay cả video:

| Phần | Lệnh | Shot | Nội dung | Trạng thái |
| --- | --- | --- | --- | --- |
| 1 | `npm run demo:part1` | 01A–03 | Đăng ký, chuyển phân hệ, doanh nghiệp gửi hồ sơ, nhân viên nền tảng duyệt | đã dựng |
| 2 | `demo:part2` | 04–09 | Mời thành viên, phân công, AI phân tích mô tả, duyệt tin | chưa dựng |
| 3 | `demo:part3` | 10–12 | Tìm việc, đánh giá doanh nghiệp, trợ lý pháp luật | chưa dựng |
| 4 | `demo:part4` | 13–20 | Hồ sơ ứng viên, CV, ứng tuyển, xử lý đơn, kết quả tuyển | chưa dựng |
| 5 | `demo:part5` | 21–24 | Rút đơn, từ chối ứng viên và phản hồi | chưa dựng |
| 6 | `demo:part6` | 25 | Ứng viên gửi báo cáo tin đăng | chưa dựng |
| 7 | `demo:part7` | 26–27 | Nhân viên nền tảng khóa/mở khóa tài khoản | chưa dựng |
| 8 | — | 28 | Tổng kết, dựng nối từ frame của shot 07/15/18/19 | dựng hậu kỳ |

Phần 1 là **một take liền mạch**: 01A đăng ký, 01B đăng nhập và chuyển phân hệ, 02 gửi hồ sơ, 03 nhân viên nền tảng duyệt. Production bắt buộc xác minh email trước khi mở không gian tuyển dụng, nên flow **tạm dừng ghi hình** trong lúc chờ mã xác minh rồi ghi tiếp — khoảng chờ bị cắt khỏi timeline, video không có đoạn đứng hình.

Shot 28 không quay mới: lấy frame từ các take đã có rồi ghép.

Giao phần 2–8 cho agent theo brief và quy trình ở mục **Bàn giao phần 2–8 cho agent** bên dưới.

Flow nhiều vai (như phần 1) khai báo `demo: true`. Khi đó runner dựng **một** API mock và **hai** Vite: public `5199`, Platform staff `5198` (đổi bằng `DEMO_PORT` / `DEMO_STAFF_PORT`). Hai portal dùng chung dữ liệu, nên công ty do chủ sở hữu gửi ở `/rec` hiện ngay trong hàng đợi `/staff`.

- Mỗi lần chạy, flow gọi `POST /api/mock/demo/reset` trước khi quay. Ở chế độ demo, API khởi động **không có công ty** để chủ sở hữu tự gửi hồ sơ trên hình. Test hiện tại không truyền `demo` nên giữ nguyên fixture cũ. Khi quay trên server đã triển khai thì không có endpoint reset: flow bỏ qua bước này và dùng dữ liệu thật đang có.
- Đổi vai bằng API (kịch bản không hiện form đăng nhập): recorder đăng nhập tài khoản demo rồi ghi `guardianwork_auth_session`, sau đó mới điều hướng. Tài khoản: `candidate_demo`, `recruiter_demo`, `owner_demo`, `admin_demo` / `Guardian123!`. Trên production xem mục dưới.
- `lib/overlay.mjs` vẽ **thanh địa chỉ giả lập** ở đầu khung hình: hiện đúng `host + path` của trang đang quay (bỏ query/hash để không lộ token mời hay xác nhận), cập nhật cả khi SPA đổi route. Kèm theo là nhãn "Vai: …", "Tình huống …", "Hệ thống đã triển khai · Dữ liệu demo", lưu trong `sessionStorage` nên giữ được khi chuyển trang.
- Giấy đăng ký doanh nghiệp cho ô tải tài liệu được sinh một lần vào `.demo-cache/assets/giay-dang-ky-doanh-nghiep.pdf`, có ghi rõ là tài liệu mô phỏng.

Chạy thủ công để soát selector:

```sh
npm run dev:mock -- --demo        # API + public 5199 + staff 5198
DEMO_NO_SERVER=1 DEMO_HEADED=1 npm run demo:part1
```

`npm run demo:part1` không kèm `DEMO_NO_SERVER` cũng chạy được: runner tự dựng mock, tự xác nhận email bằng mã mock rồi quay tiếp.

### Quay phần 1 trên production

Video bảo vệ quay trên hệ thống đã triển khai, có thanh địa chỉ hiện URL thật. Một lệnh cho cả phần:

```sh
cp scripts/demo/env.production.example .env.demo.production   # điền mật khẩu + email nhóm
npm run demo:part1:prod
```

Flow sẽ dừng ghi hình sau khi tạo tài khoản, gửi mã xác minh tới `DEMO_REGISTER_EMAIL`, in địa chỉ email và **hỏi mã 6 chữ số ngay trong terminal**. Bạn mở hộp thư nhóm, nhập mã, flow tự xác nhận rồi ghi tiếp 01B–03. Đoạn chờ và thao tác nhập mã không vào video.

File `.env.demo.production` (không commit) đặt:

```ini
DEMO_NO_SERVER=1
DEMO_BASE_URL=https://guardwork-public.onrender.com
DEMO_STAFF_URL=https://guardwork-staff.onrender.com
DEMO_API_URL=https://api.finnzxje.dev
DEMO_USERNAME=demo_candidate
DEMO_PASSWORD=GuardWork123!
DEMO_REGISTER_LAST_NAME=Lê
DEMO_REGISTER_FIRST_NAME=Minh
DEMO_REGISTER_EMAIL=minh+demo@<hộp-thư-nhóm>
DEMO_REGISTER_PASSWORD=GuardWork123!
DEMO_OWNER_USERNAME=demo_owner
DEMO_RECRUITER_USERNAME=demo_recruiter
DEMO_STAFF_USERNAME=demo_staff
DEMO_COMPANY_NAME=Công ty TNHH Giải Pháp Alpha
DEMO_COMPANY_TAX_CODE=0101234567
```

Lưu ý khi quay thật:

- `DEMO_API_URL` là origin API (không cần `/api`). Recorder đăng nhập ở phía Node nên không phụ thuộc CORS của portal.
- `DEMO_REGISTER_EMAIL` phải là hộp thư nhóm mở được: production gửi mã xác minh tới đó trong lúc flow đang tạm dừng. Email cố định được thêm plus-tag mỗi take (`minh+demo+<stamp>@…`) để không trùng; hộp thư không hỗ trợ plus addressing thì đặt `DEMO_REGISTER_EMAIL_UNIQUE=0` và dùng địa chỉ riêng. Để trống `DEMO_REGISTER_USERNAME` cho recorder tự sinh tên duy nhất; đặt cố định sẽ gặp `409` ở lần quay sau.
- Trong lúc chờ, chỉ nhập mã trong terminal; không bấm vào cửa sổ Chromium. Chạy headless hay headed đều được.
- Không muốn bước nhập mã: xác minh tài khoản bằng DB (`UPDATE users SET email_verified=true WHERE username='…'`) rồi đặt `DEMO_SKIP_EMAIL_VERIFICATION=1`. Nếu tài khoản thật sự chưa xác minh, 01B sẽ dừng với thông báo rõ.
- Máy chạy không có terminal (CI/agent) thì đặt `DEMO_EMAIL_CODE`; giá trị này chỉ dùng cho lần xác nhận kế tiếp.
- Mỗi lần quay tạo một user và một công ty thật. Công ty reset được bằng script SQL bên dưới; user giữ lại.
- Quay lại **cả phần 1**: chạy `sql/reset-demo-company.sql` (mặc định theo MST `0101234567`) trước khi quay, hoặc đổi `DEMO_COMPANY_NAME`/`DEMO_COMPANY_TAX_CODE` (kèm giấy đăng ký trong `lib/assets.mjs`).
- Bản quay trên môi trường ngoài tự thêm hậu tố `-prod` vào tên file, nên chạy mock cùng flow không ghi đè mất bản production.

### Reset dữ liệu demo bằng psql

Có quyền vào DB (container postgres hoặc external URL của Render) thì dùng `scripts/demo/sql/reset-demo-company.sql` để trả dữ liệu về "chưa có công ty", không cần rollback tay. Mặc định script tìm **theo mã số thuế** `0101234567`, nên không cần biết username của lần quay trước:

```sh
# Mặc định: reset công ty mang MST 0101234567
psql "$DATABASE_URL" -f scripts/demo/sql/reset-demo-company.sql

# Trong container postgres
docker cp scripts/demo/sql/reset-demo-company.sql <container>:/tmp/
docker exec -i <container> psql -U <user> -d <db> -f /tmp/reset-demo-company.sql

# Theo username (bỏ chọn theo MST)
psql "$DATABASE_URL" -v tax_code= -v employers=minh_demo_01 -f scripts/demo/sql/reset-demo-company.sql

# Nhiều username một lần
psql "$DATABASE_URL" -v tax_code= -v employers=minh_demo_01,minh_demo_02 -f scripts/demo/sql/reset-demo-company.sql
```

Script làm gì:

- Chọn công ty đang có **OWNER ACTIVE** khớp `tax_code` hoặc danh sách `employers`.
- Không xoá bằng chứng xác minh: trigger `trg_company_attempt_evidence` chặn DELETE vĩnh viễn.
- Đóng membership `ACTIVE` thành `LEFT`, gỡ `owner_user_id`, đổi mã số thuế công ty cũ thành `DEMO-ARCHIVE-<id>` và thêm hậu tố `[đã quay #<id>]` vào tên. Tên và mã số thuế gốc dùng lại được, video vẫn nhất quán.
- Chỉ tắt tạm `trg_prevent_owner_reassignment` trong đúng transaction của script và bật lại trước `COMMIT`; lỗi giữa đường thì rollback trả nguyên trạng.
- Chạy lại an toàn: không còn mục tiêu thì in "Không có gì để reset." và không đổi gì.
- In bảng trước/sau để kiểm tra.

Sau khi chạy, lần quay tiếp theo dùng lại được `0101234567`; tài khoản demo cũ vẫn tồn tại nhưng không còn công ty hoạt động.

## Bàn giao phần 2–8 cho agent

Mỗi phần còn lại là **một flow** trong `scripts/demo/flows/`. Giao việc bằng brief dưới đây; agent không cần đọc lại toàn bộ lịch sử trò chuyện.

### Brief mẫu (copy nguyên khối, chỉ sửa phần trong ngoặc nhọn)

```text
Đọc scripts/demo/README.md (mục "Bàn giao phần 2–8 cho agent") và
scripts/demo/recording-script.md phần <số> (shot <a>–<b>).

Môi trường: <mock | production, dùng DEMO_ENV_FILE=.env.demo.production>
Tạo: scripts/demo/flows/<part-name>.mjs, narration/<part-name>.json,
     đăng ký FLOWS trong scripts/demo/record.mjs và script npm demo:<part>.
Vai dùng: <candidate | recruiter | employer | owner | staff>, theo đúng cột "Vai" trong script.
Có ghi dữ liệu thật trên production không: <có/không>.
Nghiệm thu: <liệt kê màn hình + trạng thái bắt buộc thấy, ví dụ "giữ tiêu đề tin và trạng thái Chờ duyệt">.

Ràng buộc: không commit mật khẩu; không sửa src/ nếu không cần; không dùng
locator.click() trực tiếp; mỗi lần đổi vai phải cập nhật nhãn overlay.
```

### Quy trình 7 bước

1. **Chép kịch bản ra checklist.** Từ `recording-script.md`, ghi từng shot: route, trạng thái phải thấy, tên công ty/tin/ứng viên dùng để đối chiếu, câu thuyết minh.
2. **Soát selector trên mock, có cửa sổ thật.** Chạy `npm run dev:mock -- --demo`, rồi `DEMO_NO_SERVER=1 DEMO_HEADED=1 node scripts/demo/record.mjs <flow> --keep-frames`. Xem trực tiếp agent bấm gì; selector ưu tiên `getByRole`/`getByText` theo nhãn tiếng Việt, không dùng CSS kiểu `.css-1x2y3z`.
3. **Viết flow.** `startRecording()` gọi đúng một lần sau khi trang đầu render; mỗi cảnh đặt `cue(id)` trước thao tác và `holdFor(id, ms)` ở cuối.
4. **Viết narration.** File `narration/<meta.name>.json`, `id` trùng `cue`, câu bám sát lời đọc trong script (có thể rút gọn cho vừa nhịp).
5. **Đăng ký.** Thêm flow vào `FLOWS` (`record.mjs`) và script `demo:<part>` (`package.json`); cập nhật bảng shot ở trên.
6. **Quay lại và tự kiểm tra.** Trích frame từ video để đối chiếu đúng trạng thái, không chỉ tin log:
   ```sh
   ffprobe -v error -show_entries format=duration -of csv=p=0 demo-output/demo-<part>-voice.mp4
   for t in 3 12 25; do ffmpeg -y -loglevel error -ss $t -i demo-output/demo-<part>-voice.mp4 -frames:v 1 /tmp/f$t.png; done
   ```
   Mở từng frame, kiểm tra: đúng trang, đúng nhãn vai, đúng trạng thái cuối cảnh, không có skeleton, thanh địa chỉ hiện đúng host.
7. **Chỉ quay production khi mock đã đạt.** Chạy checklist dưới, xác nhận với người phụ trách dữ liệu demo, rồi mới `npm run demo:<part>:prod`.

### Checklist trước khi cho flow mới ghi lên production

- [ ] Liệt kê rõ thao tác **ghi** của flow: gửi hồ sơ, mời thành viên, tạo/gửi duyệt tin, ứng tuyển, đổi trạng thái đơn, rút đơn, từ chối, báo cáo, khóa/mở khóa tài khoản.
- [ ] Mỗi thao tác ghi đã có đường hoàn tác hoặc chấp nhận một lần: công ty đã duyệt thì dùng `sql/reset-demo-company.sql`; các loại khác phải có kịch bản riêng hoặc chỉ quay trên mock.
- [ ] Tài khoản nằm trong pool `DEMO_EMPLOYER_USERNAMES` / biến `DEMO_*_USERNAME`, không hardcode trong flow.
- [ ] `.env.demo.production` có `DEMO_NO_SERVER=1`, `DEMO_BASE_URL`, `DEMO_STAFF_URL`, `DEMO_API_URL`; file không bị commit.
- [ ] Chạy thử `DEMO_HEADED=1` một lần trên production, dừng trước bước ghi, để chắc selector còn đúng bản deploy.
- [ ] Đầu ra có hậu tố `-prod`; giữ lại bản `-voice.mp4` + `.vtt` duy nhất.

### Định nghĩa "xong" cho một phần

- Flow chạy lặp lại được trên mock không lỗi, video đúng thứ tự shot và đúng nhãn vai.
- Có narration và phụ đề burn sẵn; thời lượng khớp script (sai lệch do lời đọc là chấp nhận được).
- Frame kiểm tra cho thấy đúng màn hình/trạng thái nghiệm thu ở bước 6.
- Đã cập nhật bảng shot và ghi chú production (nếu phần đó có ghi dữ liệu thật).
- `npm test` và `npx eslint scripts/demo` sạch.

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

## Quay trên server thật (staging/production)

Mặc định runner dựng mock riêng ở `5199` và dùng tài khoản mẫu. Để quay một server đã chạy sẵn (staging hoặc production):

```sh
DEMO_NO_SERVER=1 \
DEMO_BASE_URL=https://app.example.com \
DEMO_USERNAME=demo_candidate \
DEMO_PASSWORD='mat-khau-demo' \
node scripts/demo/record.mjs login
```

- Phải có `DEMO_NO_SERVER=1`; nếu thiếu, runner báo lỗi ngay vì `DEMO_BASE_URL` trỏ ra ngoài. Với host đã triển khai, runner chờ tối đa 120 giây cho cold start.
- Portal public và staff khác origin: đặt `DEMO_STAFF_URL` và `DEMO_API_URL` (origin API, không cần `/api`). Recorder đăng nhập ở phía Node nên không phụ thuộc CORS.
- `DEMO_ENV_FILE` cho phép gom toàn bộ cấu hình vào một file riêng, ví dụ `.env.demo.production`; script `demo:part1:prod` đặt sẵn biến này.
- `DEMO_USERNAME` / `DEMO_PASSWORD` chỉ đọc từ biến môi trường, mặc định là tài khoản mock. Không đặt mật khẩu trong flow hay commit vào repo.
- Nên dùng tài khoản demo riêng, không dùng tài khoản cá nhân, để tránh lộ dữ liệu trong video và tránh làm bẩn số liệu thật.
- Nếu server bật CAPTCHA, 2FA hoặc chặn Chromium thì bước đăng nhập sẽ dừng ở form; khi đó cần tài khoản đã qua xác thực hoặc quay bằng phiên có sẵn.
- Layout production có thể khác mock: đặt `DEMO_WIDTH` / `DEMO_HEIGHT` cho khớp, và chạy `DEMO_HEADED=1` một lần để kiểm tra selector trước khi quay chính thức.

## Quay một chức năng, không quay cảnh đăng nhập

`DEMO_AUTH=auto` đăng nhập ngầm trước khi bắt đầu ghi: recorder mở một page phụ, đăng nhập bằng `DEMO_USERNAME` / `DEMO_PASSWORD`, đóng page đó rồi mới quay page thật. Cảnh login không bao giờ vào frame.

Flow tự khai báo deep link trong `meta.routes`, nên có thể bắt đầu ở trang khác mà không sửa code.

- Flow nhận `startUrl` trong `run()`; pattern chuẩn: `page.goto(startUrl ?? <trang mặc định của flow>)`.
- Flow đặt `recordsLogin: true` (như `login`) thì `DEMO_AUTH=auto` bị từ chối — cảnh đăng nhập là nội dung của chính nó.
- Với staging/production: thêm `DEMO_BASE_URL=https://...`; nếu API bật CAPTCHA/2FA, `auto` sẽ dừng ở form.
- `DEMO_AUTH=off` (mặc định) giữ nguyên hành vi cũ: flow tự mở trang login và tự đăng nhập.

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

| File                         | Khi nào có                                   | Nội dung                          |
| ---------------------------- | -------------------------------------------- | --------------------------------- |
| `demo-<flow>-voice.mp4`      | flow có narration (mặc định)                 | H.264 + track thuyết minh         |
| `demo-<flow>.vtt`            | flow có narration                            | phụ đề WebVTT theo mốc câu nói    |
| `demo-<flow>.mp4`            | chỉ với `--all` hoặc flow không có narration | bản giao web, H.264 + `faststart` |
| `demo-<flow>.av1.webm`       | chỉ với `--all`, khi AV1 nhỏ hơn             | nén AV1                           |
| `demo-<flow>-poster.jpg`     | chỉ với `--all`                              | ảnh bìa 768 px                    |
| `frames/<flow>-<timestamp>/` | chỉ khi dùng `--keep-frames`                 | frame JPEG gốc                    |
| `frames/.../timeline.json`   | chỉ khi giữ frame                            | mốc cue + timestamp frame         |

Cache giọng đọc nằm ngoài thư mục này, ở `.demo-cache/tts/` (đã gitignore).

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
    part1.mjs         phần 1: đăng ký, chuyển phân hệ, gửi hồ sơ, kiểm duyệt
  narration/
    login.json        câu thuyết minh theo cue id
    part1.json
  lib/
    auth.mjs          các bước đăng nhập dùng chung (form, submit, chờ app shell)
    browser.mjs       mock server, Chromium, cursor overlay, screencast, thao tác "người thật"
    encode.mjs        ffmpeg, chuỗi frame CFR, probe
    tts.mjs           tải narration, gọi edge-tts, cache mp3
    tts_synth.py      script Python chạy trong uv (gọi tuần tự, có retry)
    audio.mjs         đặt câu theo cue, xuất VTT, trộn và ghép âm thanh
    overlay.mjs       thanh địa chỉ + nhãn vai/tình huống vẽ đè lên trang
    roles.mjs         đăng nhập ngầm theo vai và chọn tài khoản đại diện còn trống
    assets.mjs        sinh giấy đăng ký doanh nghiệp mô phỏng để tải lên
  fixtures/
    copy.mjs          chuỗi dùng chung: công ty, người, nhãn vai, ghi chú demo
  sql/
    reset-demo-company.sql  trả tài khoản demo về "chưa có công ty" trên DB
  recording-script.md   kịch bản 28 shot kèm lời đọc (nguồn chuẩn)
  env.production.example  mẫu cấu hình quay trên server đã triển khai
```

## Thêm flow mới

Tạo `flows/part2-members-jobs.mjs`. Template dưới đây dùng đúng những gì part 1 đang chạy: đổi vai bằng API, nhãn overlay, và reset chỉ khi quay mock.

```js
/**
 * Phần 2 · shot 04–09: mời thành viên, phân công, duyệt tin.
 *
 *   npm run demo:part2          # mock cục bộ
 *   npm run demo:part2:prod     # server đã triển khai
 */
export const meta = {
  name: "part2-members-jobs",           // phải trùng tên file narration
  title: "Phần 2 · Mời thành viên và duyệt tin",
  description: "Chủ sở hữu mời thành viên, giao tin nháp và kiểm duyệt viên duyệt.",
  demo: true,                            // cần cả public + staff portal
  credentials: "owner",                  // vai chính, để người đọc biết tài khoản nào
  routes: {
    members: "/rec/members",
    draft: "/rec/jobs",
    staff: "/staff/jobs",
  },
};

export async function run({
  page, baseUrl, staffBaseUrl, remote, startUrl, account,
  clickHuman, typeHuman, moveTo, hold, holdFor, cue, startRecording,
  signInAs, signOut, setOverlay, resetDemo,
}) {
  // Chỉ mock mới reset được; production giữ nguyên dữ liệu đang có.
  if (resetDemo) await resetDemo();

  await signInAs("owner");
  await page.goto(`${baseUrl}${meta.routes.members}`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Thành viên công ty" }).waitFor();
  await setOverlay({ role: "Vai: Chủ sở hữu", scenario: "Mời thành viên tuyển dụng" });

  await startRecording();               // đúng một lần, sau khi trang đầu đã render
  await cue("s04");
  // ... thao tác shot 04 ...
  await holdFor("s04", 1_500);

  // Đổi vai: không gõ form đăng nhập, chỉ đổi phiên và nhãn.
  await signInAs("staff");
  await page.goto(`${staffBaseUrl}${meta.routes.staff}`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Quản lý tin tuyển dụng" }).waitFor();
  await setOverlay({ role: "Vai: Nhân viên nền tảng", scenario: "Duyệt tin vừa gửi" });
  await cue("s09");
  // ...
  await holdFor("s09", 1_500);
}
```

`meta` có các trường sau:

| Trường | Bắt buộc | Ý nghĩa |
| --- | --- | --- |
| `name` | có | Tên flow, cũng là tên file narration và tên video đầu ra |
| `title` | có | Dòng tiêu đề runner in ra và dùng trong log |
| `description` | không | Một câu mô tả nội dung phần |
| `demo` | có nếu có 2 portal | `true` để runner dựng/kiểm tra cả public và staff |
| `credentials` | không | Vai chính (`candidate`, `owner`, `staff`…) để người đọc biết cần tài khoản nào |
| `routes` | không | Bản đồ route cho `--start`/`DEMO_START_URL` |
| `recordsLogin` | chỉ flow quay màn đăng nhập | Chặn `DEMO_AUTH=auto` |

Đăng ký trong `record.mjs`:

```js
const FLOWS = {
  login: () => import("./flows/login.mjs"),
  part1: () => import("./flows/part1.mjs"),
  "part2-members-jobs": () => import("./flows/part2-members-jobs.mjs"),
};
```

Thêm script npm: `"demo:part2": "node scripts/demo/record.mjs part2-members-jobs"`.

### API truyền vào `run`

| Tham số / hàm                              | Công dụng                                            |
| ------------------------------------------ | ---------------------------------------------------- |
| `page`                                     | trang Playwright đang được ghi                       |
| `baseUrl`, `staffBaseUrl`                  | origin portal public và staff                        |
| `remote`                                   | `true` khi quay server đã triển khai                 |
| `startUrl`                                 | URL từ `--start` / `DEMO_START_URL`                  |
| `account`                                  | `DEMO_USERNAME`/`DEMO_PASSWORD` cho `DEMO_AUTH=auto` |
| `signInAs(role)`                           | đăng nhập ngầm theo vai, không hiện form             |
| `signOut()`                                | xoá phiên trên origin hiện tại                       |
| `setOverlay({ role, scenario, note })`     | cập nhật nhãn; truyền `null` để bỏ một nhãn          |
| `resetDemo()`                              | reset mock; `null` trên production, luôn `if (resetDemo)` |
| `clickHuman(page, locator, { settle })`    | di chuột có easing tới tâm phần tử rồi mới bấm       |
| `typeHuman(locator, text, { delay })`      | gõ từng ký tự, mặc định 55 ms                        |
| `moveTo(page, x, y, { steps, duration })`  | di chuyển chuột tự do                                |
| `hold(ms)`                                 | dừng có chủ đích                                     |
| `cue(id)`                                  | đánh dấu mốc bắt đầu câu thuyết minh `id`            |
| `holdFor(id, ms)`                          | giữ cảnh tới khi câu `id` đọc xong (tối thiểu `ms`)  |
| `startRecording()`                         | bắt đầu ghi; gọi sau khi trang đầu render            |
| `pauseRecording()` / `resumeRecording()`   | ẩn một bước ngoài khung hình; thời gian tạm dừng bị cắt khỏi timeline |

Vai có sẵn trong `lib/roles.mjs`: `candidate`, `recruiter`, `employer` (chưa có công ty), `owner`, `staff`. Trên mock: `candidate_demo`, `recruiter_demo`, `owner_demo`, `admin_demo` / `Guardian123!`. Trên production: xem mục production phía trên và pool `DEMO_EMPLOYER_USERNAMES`.

Nhãn overlay nên bám đúng cột "Vai" và "Tình huống" trong script, ví dụ `role: "Vai: Chủ sở hữu"`, `scenario: "Tình huống 2 · Rút đơn"`. Thanh địa chỉ do `lib/overlay.mjs` tự vẽ, không cần làm gì thêm.

Chuỗi phải khớp giữa các phần (tên công ty, tên người, nhãn vai, ghi chú demo) đặt trong `fixtures/copy.mjs` và import, đừng hardcode lại trong flow:

```js
import { COPY } from "../fixtures/copy.mjs";
await setOverlay({ role: COPY.roles.employer, scenario: COPY.scenarios.submitDossier });
```

Quy tắc để video không flaky:

- Chờ theo trạng thái UI (`waitFor`, `waitForURL`), không `sleep` để đợi dữ liệu.
- Sau điều hướng, chờ phần tử đặc trưng của trang đích rồi mới `hold`.
- Không dùng `locator.click()` trực tiếp: video sẽ không có chuyển động chuột.
- Nếu cuối video còn skeleton/loading, chờ thêm dữ liệu hoặc tăng `hold`.
- Bước ngoài khung hình (chờ email, đổi phiên, nạp dữ liệu) bọc trong `pauseRecording()` / `resumeRecording()`; thời gian chờ bị cắt khỏi timeline thay vì đứng hình.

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
- Giọng mặc định `vi-VN-HoaiMyNeural` (nữ). Đổi bằng `DEMO_VOICE=vi-VN-NamMinhNeural` (nam) hoặc sửa trực tiếp trong `record.mjs`; `rate` chỉnh tốc độ đọc.
- Audio được cache theo hash `voice + rate + text` trong `.demo-cache/tts/` (ngoài `demo-output/`, đã gitignore). Sửa câu chữ là sinh mp3 mới; xoá thư mục để tổng hợp lại từ đầu.
- `holdFor(id, ms)` giữ cảnh cho tới khi câu đọc xong cộng 0.35s lặng, nên cảnh tự dài ra theo lời nói. Không cần chỉnh tay `hold`.
- Mỗi câu được neo vào mốc cue của chính nó, không cộng dồn. Nếu hai câu chồng nhau, runner in `! ... chồng tiếng` và đẩy câu sau lùi lại.
- Phụ đề suy ra từ cùng dữ liệu nên luôn khớp bản `-voice.mp4`. Nếu câu cuối vượt video, runner cảnh báo và kéo dài khung cuối.
- Phụ đề được **burn thẳng vào hình** (máy chiếu/trình chiếu thường bỏ qua `.vtt` rời). File `.vtt` vẫn được giữ để upload YouTube hoặc bật/tắt trên web.
- Kiểu duy nhất: chữ trắng trên nền đen mờ 70%, canh giữa, font Noto Sans, cỡ `height/26` (~42 px ở 1080p), cách đáy `height/15` — giống phụ đề YouTube.
- Muốn tắt burn: `--no-subs`. Muốn chỉnh cỡ chữ, màu, lề: sửa `CAPTION_STYLE` trong `lib/audio.mjs`.

### Thêm phụ đề cho flow mới

Tên file narration phải trùng `meta.name` (ví dụ `flows/part2-members-jobs.mjs` ↔ `narration/part2-members-jobs.json`); lệch tên thì runner coi như flow không có thuyết minh.

1. Trong flow, đặt `cue("s04")` ngay khi cảnh đã hiện đúng nội dung, và `holdFor("s04", 1_500)` ở cuối cảnh. Dùng id theo số shot (`s04`, `s05`, …) để đối chiếu với `recording-script.md`.
2. Tạo `narration/<meta.name>.json`. `id` là tên cue, `text` là câu hiển thị và cũng là câu được đọc:

```json
[
  { "id": "s04", "text": "Chủ sở hữu mời thành viên phụ trách tuyển dụng." },
  { "id": "s05", "text": "Thành viên mở lời mời, kiểm tra tên công ty và xác nhận tham gia." }
]
```

3. Đăng ký flow trong `FLOWS` và thêm script npm như mục "Thêm flow mới".
4. Chạy `npm run demo:part2`; kết quả là `demo-output/demo-part2-members-jobs-voice.mp4` + `.vtt` (bản production thêm hậu tố `-prod`).

Quy tắc để phụ đề khớp hình:

- `cue` đặt **trước** thao tác của cảnh, ngay khi trang đã hiện đúng nội dung cần nói.
- `holdFor` đặt ở cuối cảnh; nó chờ đủ độ dài câu nói rồi mới sang cảnh sau.
- `id` không có trong file JSON thì bỏ qua; `id` trong JSON không có `cue` cũng bị bỏ qua. Cả hai trường hợp đều không báo lỗi, nên đối chiếu lại khi phụ đề thiếu câu.
- Sửa `text` thì lần chạy sau tự tổng hợp giọng mới; không cần xoá cache.
- Muốn video không chữ: thêm `--no-subs`. File `.vtt` vẫn được tạo.

### Cấu hình riêng trong `.env.demo`

Runner tự đọc `.env.demo` ở gốc repo nếu file tồn tại. Biến đã export trong shell luôn thắng file, nên có thể ghi đè cho một lần chạy.

```sh
# .env.demo — không commit (đã gitignore)
DEMO_WIDTH=1920
DEMO_HEIGHT=1080
DEMO_NO_SERVER=1
DEMO_BASE_URL=https://guardwork-public.onrender.com
DEMO_STAFF_URL=https://guardwork-staff.onrender.com
DEMO_API_URL=https://api.finnzxje.dev
DEMO_USERNAME=demo_candidate
DEMO_PASSWORD=...
DEMO_AUTH=auto
DEMO_START_URL=/can/jobs
```

Các biến nhận trong file: `DEMO_WIDTH`/`DEMO_HEIGHT`, `DEMO_NO_SERVER`, `DEMO_BASE_URL`, `DEMO_STAFF_URL`, `DEMO_API_URL`, `DEMO_USERNAME`, `DEMO_PASSWORD`, các `DEMO_*_USERNAME` theo vai, `DEMO_COMPANY_NAME`/`DEMO_COMPANY_TAX_CODE`, `DEMO_ENV_FILE`, `DEMO_PORT`, `DEMO_AUTH`, `DEMO_START_URL`. Xem mẫu `.env.demo` và `scripts/demo/env.production.example`.

`DEMO_ENV_FILE` cho phép chọn file cấu hình khác, ví dụ `DEMO_ENV_FILE=.env.demo.production npm run demo:part1`; script `demo:part1:prod` đặt sẵn biến này.

Lưu ý bảo mật: `.env.demo` có thể chứa mật khẩu production, đừng commit hay chép vào tài liệu. Nếu lỡ lộ, đổi mật khẩu và xoá file.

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
| `DEMO_STAFF_PORT` | `5198`                   | cổng Platform staff của stack `--demo` |
| `DEMO_BASE_URL`  | `http://127.0.0.1:<port>` | đổi khi muốn quay server khác |
| `DEMO_STAFF_URL` | `http://127.0.0.1:<staffPort>` | portal staff khi quay server khác |
| `DEMO_WIDTH`     | `1920`                    | bề rộng khung quay + đầu ra   |
| `DEMO_HEIGHT`    | `1080`                    | chiều cao khung quay + đầu ra |
| `DEMO_NO_SERVER` | (tắt)                     | `1` = dùng app đang chạy sẵn  |
| `DEMO_API_URL`   | `<base>/api`              | origin API khi portal gọi API khác origin (production) |
| `DEMO_ENV_FILE`  | `.env.demo`               | file cấu hình thay thế, ví dụ `.env.demo.production` |
| `DEMO_EMPLOYER_USERNAMES` | `DEMO_EMPLOYER_USERNAME` | pool tài khoản đại diện, recorder chọn cái chưa có công ty |
| `DEMO_VERIFY_TIMEOUT_MS` | `900000` | thời gian chờ xác minh email trước khi bỏ cuộc |
| `DEMO_EMAIL_CODE` | (hỏi terminal) | mã 6 số dùng một lần khi không có TTY |
| `DEMO_SKIP_EMAIL_VERIFICATION` | (tắt) | `1` = không gửi/hỏi mã; dùng khi tài khoản đã xác minh bằng DB hoặc kênh khác |
| `DEMO_REGISTER_USERNAME` | tự sinh `minh_demo_<stamp>` | tên đăng nhập cố định cho phần 1 (dễ trùng, gây `409`) |
| `DEMO_REGISTER_EMAIL` | `minh.<stamp>@demo.guardwork.test` | email đăng ký; production phải là hộp thư nhóm |
| `DEMO_REGISTER_EMAIL_UNIQUE` | `1` | thêm plus-tag `<stamp>` vào email cố định để không trùng; đặt `0` nếu hộp thư không hỗ trợ |
| `DEMO_REGISTER_PASSWORD` | `GuardWork123!` | mật khẩu tài khoản tạo ở phần 1A |
| `DEMO_REGISTER_LAST_NAME` / `..._FIRST_NAME` | `Lê` / `Minh` | họ tên hiển thị của Minh |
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
| `40101 INVALID_CREDENTIALS`     | sai tài khoản/mật khẩu cho môi trường đang trỏ tới                |
| `40335 EMAIL_VERIFICATION_REQUIRED` | tài khoản đại diện chưa xác minh email; đổi tài khoản       |
| `Pool DEMO_EMPLOYER_USERNAMES đã hết` | mọi tài khoản trong pool đã có công ty; reset hoặc thêm tài khoản |
| `406` khi gọi `/api` trên portal | thiếu `DEMO_API_URL`; API nằm ở origin khác với portal            |

## Lưu ý

- Không commit video: `demo-output/` đã nằm trong `.gitignore`.
- Mặc định quay mock. Quay production chỉ với tài khoản demo và sau khi đọc checklist ở mục "Bàn giao phần 2–8 cho agent"; bản production có hậu tố `-prod`.
- Không commit `.env.demo` / `.env.demo.production` (đã gitignore); mật khẩu chỉ nằm trong file local.
- Overlay con trỏ và thanh địa chỉ chỉ tồn tại lúc quay, không ảnh hưởng app.
- Chạy lại cùng flow trong cùng môi trường sẽ ghi đè file tương ứng; bản mock và production không ghi đè nhau nhờ hậu tố.
