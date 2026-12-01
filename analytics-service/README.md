# Analytics / Reports — mốc cơ bản

Analytics đọc task Board cho Dashboard và nguồn snapshot báo cáo. Task đang mở được tính cho người đang phụ trách. Task hoàn thành được tính cho người nộp kết quả đã duyệt khi xác định được người đó. Quyền hiệu lực của API báo cáo cho dự án thật vẫn theo tiến độ tích hợp riêng. [Tích hợp quyền báo cáo](AUTH-INTEGRATION.md)

Khi lưu snapshot thật, Analytics kiểm tra các task còn hoạt động trong cùng giao dịch ghi báo cáo. Board và Analytics dùng cùng MongoDB replica set. `TASK_REPORTS_DB` phải khớp tên database trong `MONGO_URI` của Analytics. [Cấu hình Work](../kế_hoạch_work_task_api.md)

## Chạy thử

- Node 20.16 trở lên; MongoDB và Auth đang chạy theo Docker Compose.
- Trong analytics-service: npm ci; copy .env.example thành .env; đặt
  ANALYTICS_DEV_MODE=true chỉ khi NODE_ENV=development. Chạy npm run start:dev.
- Nếu chạy Analytics bằng Docker: đặt ANALYTICS_DEV_MODE=true trong .env ở gốc BE
  (không commit), rồi docker compose up -d --build analytics-service.
- Cổng 3004, Swagger /docs. Đăng nhập qua Auth để có access token.
- Quyền thử chỉ áp dụng project demo-analytics. Mặc định Compose không bật bypass.
- Frontend ở repo group-work-frontend, cùng nhánh tính năng; npm ci; npm run dev.
  Trang /projects/reports gọi Analytics theo VITE_ANALYTICS_API_URL (mặc định http://localhost:3004).

## Đã có

- Xác thực qua Auth; permission codes, không hardcode Owner/Member/Viewer.
- PROJECT và PERSONAL, snapshot toàn bộ hoặc khoảng ngày theo giờ Việt Nam.
- Tạo/sửa/làm mới/xóa nháp; kiểm tra revision; phiên bản riêng, chặn xóa bản nguồn.
- Chỉ số tiến độ, đúng hạn, quá hạn/sắp hạn, phân bổ công việc và chi tiết cá nhân.
- Nhận xét thủ công; Excel/CSV/PDF từ số liệu đã lưu. PDF nhúng Noto Sans (OFL),
  giữ tiếng Việt và xuống dòng/phân trang nhận xét dài.
- Đọc báo cáo cũ chỉ tính chỉ số từ snapshot cũ, không chèn metadata fixture hiện tại.

## Kiểm thử

npm test: unit/HTTP/quyền/version/race/migration/PDF Unicode và redaction.
npm run test:smoke: cần Auth, Gateway, Analytics, Mongo đang chạy; dùng tài khoản
mẫu qua SMOKE_EMAIL / SMOKE_PASSWORD nếu khác cấu hình demo. Chỉ dọn dữ liệu test tạo.

## Chưa thuộc mốc này

Điểm tổng kết cuối đợt, AI, API chốt/công bố/chia sẻ và dữ liệu dự án thật.
Các enum/permission cho các bước sau chưa đồng nghĩa endpoint đã có.
Phân tích FE vẫn dùng seed trình duyệt, Báo cáo dùng fixture BE riêng.
RBAC mới trên `develop` hiện là quyền cấp tài khoản và danh mục vai trò ở `auth-service`; quyền hiệu lực theo dự án cho Báo cáo vẫn chờ contract riêng từ Hưng.
