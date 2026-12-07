# Analytics / Reports (Báo cáo dự án & cá nhân)

Phân hệ Báo cáo (mục 60–69) của GROUPWORK. Module Dashboard tổng quan dự án nằm cùng service.

## Chạy thử

- Chạy cả hệ thống bằng Docker Compose ở gốc `group-work-backend`: `docker compose up -d --build`.
- Cổng 3004, Swagger `/docs`. Đăng nhập qua Auth để có access token.
- Frontend: trang `/projects/reports` lấy dự án đang chọn ở thanh bên, gọi Analytics theo
  `VITE_ANALYTICS_API_URL` (mặc định http://localhost:3004).

## Nguồn dữ liệu và quyền

- Quyền theo dự án lấy từ workspace `GET /projects/:projectId/members/me` (permission codes động);
  xem `AUTH-INTEGRATION.md`.
- Số liệu công việc lấy qua API nội bộ của board `GET /internal/projects/:projectId/report-source`
  (header `x-internal-token`): task, kết quả nộp/duyệt, minh chứng, mô tả, checklist và yêu cầu dự án
  liên kết qua minh chứng. Analytics không đọc thẳng DB của service khác.
- Tên dự án và tên thành viên lấy từ workspace lúc chụp số liệu, lưu trong snapshot để hiển thị.

## Đã có

- Báo cáo PROJECT và PERSONAL; snapshot toàn bộ hoặc theo khoảng ngày (giờ Việt Nam).
- Tạo/sửa/làm mới/xóa nháp, kiểm tra revision, phiên bản riêng.
- Chốt (`finalize`) và công bố (`publish`); nhận xét chung và nhận xét theo từng thành viên.
- Chia sẻ báo cáo cá nhân cho thành viên khác (chỉ xem khi đã công bố).
- Chỉ số tiến độ, đúng hạn, quá hạn/sắp hạn, phân bổ theo thành viên, điểm từng công việc đã duyệt
  (đúng hạn 10, trễ ≤24h 9, 24–48h 8, 48–72h 7, >72h 6) và số minh chứng đã duyệt/tổng.
- Xuất Excel (.xlsx) và PDF (Noto Sans, giữ tiếng Việt); ẩn chi tiết theo quyền.

## Kiểm thử

`npm test`: build rồi chạy unit/HTTP/quyền/phiên bản/xuất file.

## Chưa làm

- Điểm tổng kết cuối đợt và trợ lý AI.
