# GuardianWork · Demo ứng dụng web tại buổi bảo vệ đồ án

**29 shot · 6 phút 49 giây dự kiến · giao diện web trên máy tính.** Video ghi trực tiếp trên ứng dụng production của nhóm với tài khoản và dữ liệu dành riêng cho buổi bảo vệ. Mở đầu, Minh đăng ký một tài khoản duy nhất để tìm việc và tuyển dụng. Hội đồng theo dõi một vị trí tuyển dụng từ bước xác minh doanh nghiệp đến khi ứng viên nhận kết quả. Sau đó, nhóm trình diễn cách rút đơn, từ chối ứng viên và gửi báo cáo về tin đăng. Phần quản lý tài khoản dùng một tình huống độc lập.

**Trọng tâm là người tìm việc và nhà tuyển dụng.** Trong 5 phút 23 giây dành cho hai vai chính, người tìm việc có 2 phút 40 giây và phía nhà tuyển dụng có 2 phút 43 giây. Nhân viên nền tảng xuất hiện trong 44 giây với đúng ba luồng. Phần mở đầu và tổng kết chiếm 42 giây.

- Kiểm duyệt hồ sơ công ty ở shot 03, 12 giây.
- Kiểm duyệt tin tuyển dụng ở shot 09, 12 giây.
- Quản lý tài khoản ở shot 26–27, 20 giây.

**Dựng theo từng giao dịch.** Khi bên gửi nhận xác nhận, chuyển ngay sang màn hình bên nhận đang hiển thị cùng hồ sơ, tin hoặc đơn. Đặt nhãn vai ngay trên cảnh mới, bỏ qua đoạn đăng nhập và mở menu. Mỗi thao tác chỉ trình diễn một lần. Cảnh đầu tiên của bên nhận phải cho thấy kết quả của bước vừa rồi.

- **02 → 03 → 04** · Minh gửi hồ sơ → nhân viên duyệt đúng công ty → Minh thấy kết quả và mời Linh.
- **04 → 05 → 06 → 07** · Minh mời → Linh nhận lời → Minh phân công → Linh mở bản nháp được giao.
- **08 → 09 → 10** · Linh gửi bản sửa → nhân viên duyệt → An tìm thấy tin vừa đăng.
- **15 → 16** · An nộp CV → Linh mở đơn từ thông báo.
- **18 → 19** · Linh xác nhận tuyển → An mở kết quả.
- **21 → 22 và 23 → 24** · An rút đơn B → Linh thấy trạng thái đã rút. Linh từ chối đơn C → An đọc phản hồi dành cho mình.

Kết thúc luồng báo cáo tại xác nhận gửi thành công. Cảnh quản lý tài khoản là tình huống riêng.

| Thời gian | Shot | Nội dung |
| --- | --- | --- |
| 0:00–0:55 | 01A–03 | Đăng ký một tài khoản, chuyển từ Tìm việc sang Tuyển dụng và xác minh công ty |
| 0:55–2:27 | 04–09 | Quản lý thành viên, phân công, AI phân tích mô tả và kiểm duyệt tin |
| 2:27–3:18 | 10–12 | Tìm việc, xem đánh giá và tra cứu pháp luật bằng AI |
| 3:18–5:19 | 13–20 | Từ hồ sơ ứng viên đến kết quả tuyển dụng |
| 5:19–6:04 | 21–24 | Rút đơn và từ chối ứng viên |
| 6:04–6:17 | 25 | Ứng viên gửi báo cáo tin đăng |
| 6:17–6:37 | 26–27 | Nhân viên nền tảng quản lý tài khoản |
| 6:37–6:49 | 28 | Tổng kết |

Quay từng shot riêng, dựng theo thứ tự dưới đây. Khi đổi vai, hiện nhãn vai và giữ tên công ty, tiêu đề tin hoặc tên ứng viên để hội đồng đối chiếu. Cột cuối là lời đọc dự kiến. Chốt lời theo kết quả ghi hình thực tế. Mỗi mốc đã bao gồm thời gian chuyển cảnh và khoảng hai giây giữ kết quả.

## 1. Đăng ký một tài khoản, chuyển từ Tìm việc sang Tuyển dụng và xác minh công ty

| Shot | Mốc | Vai | Thao tác và kết quả cần thấy | Lời thuyết minh |
| --- | --- | --- | --- | --- |
| 01A | 0:00–0:18 | Minh · Đăng ký | Mở /register?role=candidate, giữ tên miền và nhãn “Hệ thống đã triển khai · Dữ liệu demo”. Dừng ở dòng “Một tài khoản cho cả tìm việc và tuyển dụng.” Tua nhanh phần điền họ tên, tên đăng nhập, email, mật khẩu và xác nhận mật khẩu. Chọn “Tạo tài khoản”. Giữ “Tạo tài khoản thành công!” cùng lời chào Minh. | Kính thưa hội đồng, trên GuardianWork, một người có thể vừa là ứng viên, vừa là nhà tuyển dụng. Để minh họa, nhóm em sẽ tạo một tài khoản duy nhất cho Minh và dùng tài khoản này ở cả hai vai trò. |
| 01B | 0:18–0:30 | Minh · Người tìm việc → Nhà tuyển dụng | Chọn “Đến trang đăng nhập”, đăng nhập một lần bằng tài khoản vừa tạo. Tại /can/jobs, giữ tên Minh và danh sách việc làm. Quay liền mạch thao tác “Chuyển phân hệ” → “Sang tuyển dụng”. Giữ tên Minh và nút “Sang tìm việc” trên giao diện mới. | Minh đăng nhập và bắt đầu ở trang tìm việc. Khi cần tuyển người cho công ty, Minh chọn “Sang tuyển dụng” ngay trong cùng phiên đăng nhập. |
| 02 | 0:30–0:43 | Minh · Đại diện doanh nghiệp | Tiếp tục từ shot 01B tại /rec/verification. Minh kiểm tra thông tin và tài liệu đính kèm rồi xác nhận gửi. Giữ tên công ty và “Chờ xác minh” trong hai giây cuối, cắt thẳng sang dòng hồ sơ cùng tên ở shot 03. | Để đăng tin đầu tiên, Minh gửi hồ sơ công ty kèm giấy đăng ký doanh nghiệp. Hồ sơ vừa chuyển sang trạng thái chờ xác minh. |
| 03 | 0:43–0:55 | Nhân viên nền tảng | Mở đầu ngay trên dòng hồ sơ Minh vừa gửi ở /staff/verifications. Mở chi tiết, đối chiếu tên và mã số thuế với giấy đăng ký, phê duyệt. Giữ tên công ty và “Đã xác minh”. | Đây là hồ sơ của Minh bên phía kiểm duyệt. Nhân viên đối chiếu tên công ty và mã số thuế rồi phê duyệt. |

## 2. Mời thành viên, phân công, phân tích AI và duyệt tin

| Shot | Mốc | Vai | Thao tác và kết quả cần thấy | Lời thuyết minh |
| --- | --- | --- | --- | --- |
| 04 | 0:55–1:06 | Minh · Chủ sở hữu | Trở lại phiên của Minh, giữ kết quả xác minh của cùng công ty. Cắt sang /rec/members với email của Linh đã điền. Minh gửi lời mời, giữ tên Linh và trạng thái chờ. | Minh thấy công ty đã được xác minh. Bây giờ, Minh mời Trần Linh cùng phụ trách tuyển dụng. |
| 05 | 1:06–1:15 | Linh · Nhà tuyển dụng | Cắt từ lời mời đang chờ sang trang lời mời Linh vừa mở từ email. Đối chiếu tên công ty, chấp nhận và giữ xác nhận tham gia. | Linh nhận được lời mời của Minh, kiểm tra tên công ty và xác nhận tham gia. |
| 06 | 1:15–1:36 | Minh · Chủ sở hữu | Tại /rec/jobs, tạo “[DEMO] Kỹ sư nền tảng (Go)”. Chọn Hà Nội, hình thức làm việc và hạn ứng tuyển. Giữ khoảng lương đã điền, lưu nháp rồi phân công Trần Linh. Dừng ở tên người phụ trách. | Linh đã tham gia đội tuyển dụng. Minh tạo tin tuyển kỹ sư nền tảng tại Hà Nội, chọn hình thức làm việc, kiểm tra mức lương và hạn ứng tuyển. Minh lưu bản nháp rồi giao tin này cho Linh. |
| 07 | 1:36–2:03 | Nhân viên tuyển dụng | Mở đúng tin Minh vừa phân công, giữ tiêu đề và tên Linh trên bản nháp. Chờ AI phân tích, mở giải thích tại câu “Chỉ tuyển nam” nếu được đánh dấu. Giữ cảnh báo đủ lâu để đọc. Thay bằng “Có kinh nghiệm lập trình Go”, dừng ở đoạn vừa sửa. | Để kiểm tra cách AI hỗ trợ người soạn tin, nhóm em đưa một yêu cầu về giới tính vào bản nháp. AI đánh dấu đoạn này và giải thích lý do. Linh thay câu đó bằng yêu cầu về kinh nghiệm lập trình Go. |
| 08 | 2:03–2:15 | Linh · Nhà tuyển dụng | Lưu bản sửa, chờ phân tích mới. Chọn “Kiểm tra và gửi duyệt”, kiểm tra câu đã sửa và nhãn demo rồi chọn “Xác nhận gửi duyệt”. Giữ tiêu đề tin và trạng thái chờ duyệt. | Linh kiểm tra lại yêu cầu về kinh nghiệm Go rồi gửi phiên bản vừa sửa cho nhân viên nền tảng kiểm duyệt. |
| 09 | 2:15–2:27 | Nhân viên nền tảng | Bắt đầu trên tin cùng tiêu đề tại /staff/jobs. Mở đúng phiên bản Linh vừa gửi, đối chiếu câu “Có kinh nghiệm lập trình Go” rồi duyệt. Cắt từ tiêu đề tin đã duyệt sang ô tìm kiếm của An. | Nhân viên nền tảng mở bản Linh vừa gửi, kiểm tra yêu cầu về kinh nghiệm Go và duyệt đăng tin. |

## 3. Tìm việc, xem đánh giá và tra cứu pháp luật bằng AI

| Shot | Mốc | Vai | Thao tác và kết quả cần thấy | Lời thuyết minh |
| --- | --- | --- | --- | --- |
| 10 | 2:27–2:45 | Ứng viên | /can/jobs → tìm “Kỹ sư nền tảng”, lọc Hà Nội. Mở tin vừa duyệt, đối chiếu tên công ty, khoảng lương và yêu cầu Go với bản Linh đã sửa. Bấm “Lưu tin” và giữ trạng thái “Đã lưu”. | An tìm việc kỹ sư nền tảng tại Hà Nội. Đây là tin Linh vừa đăng. An xem mức lương và thấy yêu cầu lập trình Go phù hợp với kinh nghiệm của mình nên lưu tin để tìm hiểu thêm. |
| 11 | 2:45–2:55 | Ứng viên | Từ tin vừa lưu, mở hồ sơ doanh nghiệp → “Đánh giá từ ứng viên”. Giữ phần đánh giá hoặc trạng thái chưa có đánh giá. | Từ tin tuyển dụng, An mở hồ sơ doanh nghiệp để tìm hiểu công ty và xem các đánh giá nếu có. |
| 12 | 2:55–3:18 | Ứng viên | /can/copilot → gửi “Tôi ứng tuyển vị trí kỹ sư ở Việt Nam. Thời gian thử việc tối đa là bao lâu?” Chờ phản hồi, mở “Căn cứ được truy xuất” và dừng ở tên văn bản cùng đoạn trích liên quan. | Trước khi ứng tuyển, An hỏi trợ lý AI về thời gian thử việc. Sau khi đọc câu trả lời, nhóm em mở phần căn cứ để hội đồng có thể đối chiếu câu trả lời tham khảo với đoạn văn bản được trích dẫn. |

## 4. Từ hồ sơ ứng viên đến kết quả tuyển dụng

| Shot | Mốc | Vai | Thao tác và kết quả cần thấy | Lời thuyết minh |
| --- | --- | --- | --- | --- |
| 13 | 3:18–3:30 | Ứng viên | /can/profile → thêm kỹ năng Go, mở phần kinh nghiệm và học vấn đã điền, lưu thay đổi. Giữ kỹ năng mới. | Trong hồ sơ cá nhân, ứng viên có thể cập nhật kỹ năng, quá trình làm việc và học vấn. Nhóm em thêm kỹ năng Go cho vị trí đang xét. |
| 14 | 3:30–3:41 | Ứng viên | /can/cvs → tải An-Go.pdf, đặt làm mặc định. Giữ tên tệp. | Ứng viên tải CV lên và chọn bản dùng mặc định khi ứng tuyển. |
| 15 | 3:41–4:07 | An · Người tìm việc | /can/saved → mở tin A và chọn ứng tuyển. Kiểm tra An-Go.pdf cùng thông tin liên hệ, nhập một câu giới thiệu về kinh nghiệm Go. Xem lại hồ sơ, tích xác nhận, bấm “Gửi hồ sơ ứng tuyển”. Giữ tên vị trí và tên CV trên xác nhận rồi cắt ngay sang thông báo của Linh. | An mở lại vị trí đã lưu. Bản CV mặc định đã được chọn. An kiểm tra thông tin liên hệ, giới thiệu ngắn gọn về dự án từng dùng Go rồi gửi hồ sơ. Đây là xác nhận gửi thành công, kèm tên vị trí và bản CV An vừa chọn. |
| 16 | 4:07–4:27 | Linh · Nhà tuyển dụng | Mở đầu bằng thông báo đơn mới ở /rec/notifications. Linh mở đúng đơn của Nguyễn An cho tin A, đối chiếu tên tệp An-Go.pdf rồi mở CV và dừng ở kinh nghiệm Go. | Ở phía nhà tuyển dụng, Linh vừa nhận được thông báo có đơn mới. Linh mở đơn của Nguyễn An và xem đúng tệp An-Go.pdf vừa gửi để đối chiếu kinh nghiệm của An với yêu cầu công việc. |
| 17 | 4:27–4:44 | Nhân viên tuyển dụng | Trên đơn của An, chuyển từ Đã ứng tuyển sang Đang xem xét, Tiềm năng rồi Phỏng vấn. Chờ từng lần lưu và giữ trạng thái mới trên cùng hồ sơ. | Linh bắt đầu xem xét đơn của An. Sau khi đối chiếu kinh nghiệm trong CV với yêu cầu của vị trí, Linh đưa An vào nhóm tiềm năng rồi chuyển hồ sơ sang vòng phỏng vấn. |
| 18 | 4:44–4:54 | Linh · Nhà tuyển dụng | Hiện “Tình huống demo · Sau phỏng vấn”. Chọn Đã tuyển và xác nhận trên đơn của Nguyễn An. Giữ tên vị trí và trạng thái mới rồi chuyển ngay sang thông báo của An. | Sau buổi phỏng vấn, Linh xác nhận tuyển An cho vị trí kỹ sư nền tảng. |
| 19 | 4:54–5:06 | An · Người tìm việc | Từ /can/notifications, An mở thông báo kết quả vừa nhận. Giữ đúng đơn ở /can/applied, đối chiếu tên vị trí và trạng thái “Đã tuyển” với màn hình của Linh. | An mở thông báo và thấy đơn của mình trong Công việc của tôi. Kết quả “Đã tuyển” trùng với quyết định Linh vừa xác nhận. |
| 20 | 5:06–5:19 | Ứng viên | Từ tin đã tuyển, mở trang đánh giá của doanh nghiệp demo. Gửi đánh giá ghi rõ mục đích thử nghiệm, rê lên huy hiệu của An. Chỉ quay khi có thể tách đánh giá demo khỏi uy tín doanh nghiệp thật. | An quay lại trang đánh giá của doanh nghiệp. Huy hiệu trên đánh giá cho biết hệ thống đã ghi nhận kết quả tuyển dụng của An tại công ty này. |

## 5. Rút đơn và từ chối ứng viên

| Shot | Mốc | Vai | Thao tác và kết quả cần thấy | Lời thuyết minh |
| --- | --- | --- | --- | --- |
| 21 | 5:19–5:30 | Ứng viên | Hiện “Tình huống 2 · Rút đơn”. Chọn đơn B còn đủ điều kiện, bấm Rút đơn ứng tuyển và xác nhận. Giữ Đã rút. | Tiếp theo là hai tình huống khác. Với đơn đang được xem xét, ứng viên có thể chủ động rút đơn. |
| 22 | 5:30–5:38 | Nhân viên tuyển dụng | Mở đơn B từ thông báo rút đơn. Giữ trạng thái Đã rút và phần thao tác bị giới hạn. | Phía doanh nghiệp thấy trạng thái đã rút và không thể tiếp tục xét tuyển đơn này. |
| 23 | 5:38–5:53 | Nhân viên tuyển dụng | Hiện “Tình huống 3 · Từ chối”. Mở đơn C, chọn lý do nội bộ, nhập “Cần bổ sung kinh nghiệm Go” vào Phản hồi cho ứng viên. Xác nhận. | Khi từ chối một đơn, nhân viên phải chọn lý do nội bộ. Ở trường riêng bên dưới, nhân viên có thể viết phản hồi để gửi cho ứng viên. |
| 24 | 5:53–6:04 | Ứng viên | Mở đơn C từ Công việc của tôi. Chỉ vào trạng thái và câu phản hồi, đối chiếu với hai trường vừa nhập. | Ứng viên nhìn thấy kết quả và phản hồi về kinh nghiệm Go. Lý do nội bộ chỉ hiển thị ở phía doanh nghiệp. |

## 6. Ứng viên gửi báo cáo tin đăng

| Shot | Mốc | Vai | Thao tác và kết quả cần thấy | Lời thuyết minh |
| --- | --- | --- | --- | --- |
| 25 | 6:04–6:17 | Ứng viên | Mở tin D do nhóm quản lý, chọn báo cáo, ghi “[DEMO] Kiểm tra chức năng gửi báo cáo” và gửi. Giữ xác nhận trên màn hình của An rồi kết thúc cảnh. | Khi phát hiện thông tin cần kiểm tra, An có thể gửi phản ánh ngay trên tin đăng. Màn hình xác nhận hệ thống đã tiếp nhận báo cáo. |

## 7. Nhân viên nền tảng quản lý tài khoản

| Shot | Mốc | Vai | Thao tác và kết quả cần thấy | Lời thuyết minh |
| --- | --- | --- | --- | --- |
| 26 | 6:17–6:29 | Nhân viên nền tảng | Hiện “Tình huống độc lập · Quản lý tài khoản”. Tại /staff/accounts, mở kết quả tìm kiếm đã chuẩn bị. Đối chiếu mã tài khoản phụ, chọn khóa tạm thời. Cắt phần nhập liệu, giữ lý do, thời hạn, bước xác nhận và trạng thái “Đã khóa”. | Trong một tình huống riêng, nhân viên nền tảng kiểm tra mã tài khoản thử nghiệm, ghi lý do và chọn thời hạn khóa. |
| 27 | 6:29–6:37 | Nhân viên nền tảng | Trên cùng tài khoản phụ, chọn mở khóa. Giữ lý do, bước xác nhận và trạng thái “Không bị khóa”. | Nhân viên mở khóa trước thời hạn. Trạng thái chuyển về “Không bị khóa”. |

## 8. Tổng kết

| Shot | Mốc | Vai | Thao tác và kết quả cần thấy | Lời thuyết minh |
| --- | --- | --- | --- | --- |
| 28 | 6:37–6:49 | Tổng kết | Dựng nối cảnh Linh sửa yêu cầu ở shot 07, An gửi CV ở shot 15, Linh xác nhận tuyển ở shot 18 và An nhận kết quả ở shot 19. Dừng trên tên vị trí và “Đã tuyển”. | Từ yêu cầu Go trong bản tin của Linh đến CV của An, cả hai bên đã theo dõi cùng một vị trí cho đến khi có kết quả tuyển dụng. |

## Chuẩn bị trên production

1. Quay màn hình trình duyệt trên máy tính tại tên miền nhóm đã triển khai. Giữ tên miền ở shot mở đầu. Che tham số liên kết mời, mã xác nhận, thông tin liên hệ và dữ liệu của người ngoài nhóm. Công cụ quay trong thư mục này dùng API mô phỏng, không trỏ công cụ đó vào production.
2. Mở bốn phiên trình duyệt độc lập cho Minh đại diện doanh nghiệp kiêm chủ sở hữu, nhân viên tuyển dụng Trần Linh, ứng viên Nguyễn An và nhân viên nền tảng. Minh, Linh và An là tên hiển thị dành cho demo. Dùng hộp thư nhóm kiểm soát, CV tự tạo và tài liệu doanh nghiệp được phép sử dụng. Kiểm tra điều kiện xác minh trước khi gửi hồ sơ.
   - Trước shot 01A, chuẩn bị tên đăng nhập và email chưa đăng ký cho Minh. Bắt đầu ở trạng thái đăng xuất. Che mật khẩu và email khi quay. Giữ nguyên tài khoản Minh từ shot 01A đến hết shot 02. Nếu hệ thống yêu cầu xác minh email, hoàn tất trước khi gửi hồ sơ công ty. Đến shot 10 mới chuyển sang tài khoản riêng của An để ứng tuyển.
3. Chỉ dùng doanh nghiệp và tin do nhóm quản lý, trong phạm vi được phép thử nghiệm. Gắn “[DEMO]” vào tiêu đề và ghi rõ “Phục vụ bảo vệ đồ án, không tuyển dụng thực tế” ở đầu mô tả. Chỉ đưa câu thử nghiệm ở shot 07 vào bản nháp. Kiểm tra đã xóa câu này trước khi gửi duyệt.
4. Quay theo thứ tự phát sinh dữ liệu. Ghi riêng mã công ty, mã tin, phiên bản, mã đơn và mã báo cáo do hệ thống cấp. Sau shot 05, khi Linh đã tham gia công ty, chuẩn bị các đơn B, C và tin D ngoài khung hình. Đợi thông báo tương ứng xuất hiện trước khi quay phía nhận.

| Dữ liệu | Shot | Dữ liệu và điểm đối chiếu |
| --- | --- | --- |
| A | 06–20 | Tạo tin “[DEMO] Kỹ sư nền tảng (Go)” ở shot 06. An có một CV trước shot 14, chưa nộp đơn cho tin A và chưa đánh giá doanh nghiệp. Dùng An-Go.pdf làm CV thứ hai. Theo dõi cùng một đơn từ lúc gửi đến khi nhận kết quả. |
| B | 21–22 | An đã nộp đơn cho một tin khác do Linh phụ trách. Đưa đơn sang Đang xem xét và kiểm tra còn quyền rút. |
| C | 23–24 | Chọn một vị trí khác của Linh còn quyền từ chối đơn của An. Dùng lý do nội bộ khác với phản hồi gửi cho ứng viên. |
| Tin D | 25 | Dùng tin riêng còn hạn của nhóm. An chỉ gửi báo cáo và xem xác nhận. |
| Tài khoản phụ | 26–27 | Dùng tài khoản người dùng riêng được phép khóa thử, do nhóm quản lý, chưa bị khóa và không liên quan đến An, tin D hay báo cáo. Ghi trước mã tài khoản, chuẩn bị lý do “[DEMO] Kiểm tra khóa tạm thời” và “[DEMO] Kết thúc kiểm tra”. |

## Kiểm tra trước khi dựng

- **AI ở shot 07 và 12.** Ghi phản hồi thực tế. Nếu câu thử nghiệm không được đánh dấu, chỉ trình bày kết quả quan sát được và thao tác sửa thủ công. Nếu thiếu trích dẫn, bỏ lời dẫn mở nguồn. Khi dịch vụ lỗi hoặc trả dữ liệu dự phòng, quay lại lúc dịch vụ hoạt động hoặc nêu rõ giới hạn trên hình.
- **Dữ liệu công khai.** Nếu phải dùng doanh nghiệp đã xác minh, kết thúc phần minh họa của Minh ở shot 01B. Hiện nhãn “Tài khoản chủ sở hữu đã xác minh” khi đổi phiên, dùng hồ sơ và lịch sử xét duyệt thực tế cho shot 02–03 và đổi lời dẫn sang xem lại kết quả. Nếu đánh giá thử có thể ảnh hưởng doanh nghiệp thật, dùng shot 20 để xem trạng thái Đã tuyển và giải thích huy hiệu trên một đánh giá hợp lệ được phép trình chiếu. Nếu chưa có huy hiệu, chỉ trình bày kết quả tuyển dụng.
- **Tách hai tình huống cuối.** Kết thúc shot 25 trên xác nhận gửi báo cáo. Mở shot 26 bằng nhãn tình huống độc lập và danh sách tài khoản. Không dựng cảnh khóa tài khoản như hệ quả của việc An gửi báo cáo.
- **Kiểm tra tài khoản phụ.** Trước khi khóa, đối chiếu đúng mã tài khoản, chọn thời điểm hết hạn gần nhất phù hợp với buổi quay và kiểm tra múi giờ thiết bị. Sau shot 27, tải lại chi tiết để xác nhận tài khoản đã được mở khóa. Nếu dừng quay giữa chừng, ưu tiên mở khóa và kiểm tra ngay.
- **Quay lại.** Dùng bản ghi mới cho các bước đã kết thúc như rút đơn, từ chối hoặc xác nhận tuyển. Kiểm tra kết quả lần thao tác gần nhất rồi mới gửi lại.
- **Hoàn tất.** Sau khi ghi đủ cảnh, đóng các tin demo còn công khai, kiểm tra lại trên trang tìm việc và xử lý dữ liệu thử theo quy trình của nhóm. Giữ các bước xác nhận, kết quả và một khoảng chờ tự nhiên khi dựng. Đo lại sau khi ghép lời, rút ngắn đoạn nhập liệu hoặc chờ tải để giữ video trong 6–7 phút.
