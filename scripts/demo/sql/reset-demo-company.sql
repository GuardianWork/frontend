-- Trả dữ liệu demo phần 1 về trạng thái "chưa có công ty" để quay lại.
--
-- Vì sao cần: hồ sơ VERIFIED là trạng thái cuối (Staff chỉ duyệt được PENDING) và
-- mỗi lần quay tạo một tài khoản + công ty mới. Bằng chứng xác minh thì bất biến
-- (trigger chặn DELETE), nên script không xoá công ty. Nó "lưu trữ" công ty cũ:
-- gỡ chủ sở hữu, đóng membership ACTIVE và đổi mã số thuế sang DEMO-ARCHIVE-<id>
-- để mã cũ dùng lại được ở lần quay sau. Tên công ty cũng được gắn hậu tố.
--
-- Chọn mục tiêu bằng mã số thuế (mặc định 0101234567) hoặc theo username:
--   psql -U <user> -d <db> -f reset-demo-company.sql
--   psql -U <user> -d <db> -v tax_code= -v employers=minh_demo_abc -f reset-demo-company.sql
--   psql -U <user> -d <db> -v tax_code= -v employers=minh_demo_01,minh_demo_02 -f reset-demo-company.sql
--
-- Chỉ dùng cho dữ liệu demo. Không chạy khi còn hồ sơ đang chờ duyệt thật.

\set ON_ERROR_STOP on

\if :{?employers}
\else
  \set employers ''
\endif
\if :{?tax_code}
\else
  \set tax_code 0101234567
\endif

BEGIN;

CREATE TEMP TABLE demo_targets AS
SELECT u.id                  AS user_id,
       u.username            AS username,
       m.id                  AS membership_id,
       c.id                  AS company_id,
       c.name                AS company_name,
       c.tax_code            AS old_tax_code,
       c.verification_status AS old_status
FROM companies c
JOIN company_memberships m
  ON m.company_id = c.id AND m.status = 'ACTIVE' AND m.role = 'OWNER'
JOIN users u ON u.id = m.user_id
WHERE (:'tax_code' <> '' AND c.tax_code = :'tax_code')
   OR (:'employers' <> '' AND u.username = ANY (string_to_array(:'employers', ',')));

\echo '--- Trước khi reset ---'
SELECT username, company_id, company_name, old_tax_code, old_status
FROM demo_targets
ORDER BY username;

SELECT CASE WHEN count(*) > 0 THEN 'true' ELSE 'false' END AS had_targets
FROM demo_targets
\gset

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM demo_targets) THEN
    RAISE NOTICE 'Không có công ty demo đang hoạt động khớp mã số thuế/username. Không cần reset.';
  END IF;
END
$$;

-- Chỉ trigger chặn đổi owner_user_id cần tắt. Hai trigger nhất quán owner vẫn bật:
-- trạng thái cuối hợp lệ vì công ty không còn owner và không còn membership OWNER.
ALTER TABLE companies DISABLE TRIGGER trg_prevent_owner_reassignment;

UPDATE company_memberships m
SET status = 'LEFT',
    ended_at = now(),
    ended_by_user_id = t.user_id
FROM demo_targets t
WHERE m.id = t.membership_id;

UPDATE companies c
SET owner_user_id = NULL,
    tax_code = 'DEMO-ARCHIVE-' || c.id,
    name = c.name || ' [đã quay #' || c.id || ']',
    updated_at = now()
FROM demo_targets t
WHERE c.id = t.company_id;

-- Chạy các ràng buộc owner (deferred) ngay bây giờ: trạng thái đã nhất quán, và
-- ALTER TABLE không được phép khi còn trigger event đang chờ.
SET CONSTRAINTS ALL IMMEDIATE;

ALTER TABLE companies ENABLE TRIGGER trg_prevent_owner_reassignment;

\echo '--- Sau khi reset ---'
SELECT t.username,
       t.company_id,
       c.tax_code AS archived_tax_code,
       c.verification_status,
       m.status AS membership_status
FROM demo_targets t
JOIN companies c ON c.id = t.company_id
JOIN company_memberships m ON m.id = t.membership_id
ORDER BY t.username;

\if :had_targets
\echo 'Xong. Mã số thuế gốc đã được trả lại cho lần quay sau.'
\echo 'Tài khoản demo cũ vẫn tồn tại (không xoá user), chỉ không còn công ty hoạt động.'
\else
\echo 'Không có gì để reset.'
\endif

COMMIT;
