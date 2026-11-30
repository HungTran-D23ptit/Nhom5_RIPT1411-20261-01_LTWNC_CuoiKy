# Xác thực và quyền báo cáo Analytics

## Đã triển khai

- AuthenticationGuard đăng ký toàn cục: controller mới mặc định cần xác thực.
- Chỉ `GET /`, `GET /health` được đánh dấu PublicRoute trong AppController.
- `GET /analytics/session` (qua Gateway: `/api/analytics/session`) kiểm tra phiên qua Auth,
  trả `{ id, accountRole }` trong envelope `data`. Đây không phải API kiểm tra quyền dự án.
- Swagger có nút Authorize dùng Bearer access token.
- AuthClient gọi `GET {AUTH_SERVICE_URL}/auth/verify`, đọc `data.valid` và `data.user` theo
  code Auth hiện tại, kiểm tra `tokenType === AccessToken`, id và role không rỗng.
- Không nhận danh tính từ body, query, x-user-id hoặc x-user-role.
- 401/403 từ Auth thành 401; lỗi hạ tầng, phản hồi không hợp lệ hoặc timeout thành 503.
  Không cho truy cập khi Auth không xác minh được. Tối đa hai lần gọi, timeout mỗi lần
  AUTH_TIMEOUT_MS; chỉ thử lại lỗi mạng/đọc phản hồi và HTTP 502/503/504, không thử lại 401.
  Không đi theo redirect và không ghi token vào log.

## Cấu hình

Chạy Analytics trên máy (nối Auth Docker map `9101:9001`): `AUTH_SERVICE_URL=http://localhost:9101` (mặc định; nếu chạy Auth trực tiếp không qua Docker thì đặt `http://localhost:9001`).
Chạy trong Docker: truyền AUTH_SERVICE_URL=http://auth-service:9001 vào environment
của analytics-service; không dùng localhost trong container để gọi Auth.
AUTH_TIMEOUT_MS mặc định 3000. Không cần sao chép JWT secret hoặc DB người dùng vào Analytics.
Compose của Analytics truyền MONGO_URI riêng (override bằng ANALYTICS_MONGO_URI),
AUTH_SERVICE_URL=http://auth-service:9001 và AUTH_TIMEOUT_MS=3000; chờ MongoDB healthy
và container Auth started. Started không bảo đảm Auth đã sẵn sàng; client vẫn xử lý lỗi 503.
Local npm run start:dev tiếp tục dùng .env trong analytics-service.

## Quyền động: chờ hợp đồng tích hợp từ Hưng

AnalyticsPermissionsService là nơi duy nhất cung cấp quyền hiệu lực theo tài khoản và dự án.
API kiểm tra permission codes; không suy quyền từ tên Owner/Member/Viewer hay accountRole.
Lớp ReportAccessService và ProjectMembershipReader cũ đã được bỏ để tránh nối nhầm.

Hiện tại chỉ development + ANALYTICS_DEV_MODE=true + projectId=demo-analytics cấp quyền thử
cho tài khoản đã xác thực. Dự án khác bị từ chối; khi chưa nối quyền thật thì trả 503.
Production không cho bật chế độ thử. Không bỏ AuthenticationGuard.

Khi có hợp đồng từ Hưng, thay phần resolve: kiểm tra thành viên đang hoạt động trong đúng
project, lấy quyền hiệu lực hiện tại và xử lý thu hồi quyền; không đọc DB dịch vụ khác.
Các quyền: analytics.view, report.create, report.read.all, report.read.own,
report.read.shared, report.read.project, report.read.draft, report.update, report.delete,
report.finalize, report.publish, report.export, report.share.

Đóng góp lịch sử vẫn tính theo assignee; đổi vai trò không tự giao lại hoặc loại task.
