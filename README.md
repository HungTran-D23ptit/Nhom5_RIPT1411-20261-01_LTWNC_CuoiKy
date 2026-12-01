# NESTJS MICROSERVICES BASE (ĐỀ 3: QUẢN LÝ DỰ ÁN NHÓM KANBAN)

Bộ khung Base / Skeleton kiến trúc NestJS Microservices thuần túy, phục vụ đóng gói Container và làm nền tảng để nhóm tự phát triển chức năng nghiệp vụ.

---

## 1. CẤU TRÚC 5 SERVICES TRONG HỆ THỐNG

| Service | Thư mục | Cổng | Vai trò |
| :--- | :--- | :--- | :--- |
| **API Gateway** | `api-gateway/` | 3000 | Điểm vào duy nhất, xác thực JWT tập trung, định tuyến request tới các service |
| **Workspace Service** | `workspace-service/` | 3001 | Quản lý Không gian làm việc, Tài khoản, Xác thực & Phiên làm việc |
| **Board Service** | `board-service/` | 3002 | Quản lý Bảng Kanban / Cột / Thẻ công việc |
| **Activity Service** | `activity-service/` | 3003 | Quản lý Nhật ký hoạt động / Lịch sử |
| **Analytics Service** | `analytics-service/` | 3004 | Quản lý Báo cáo Dashboard / Thống kê |

---

## 2. TÀI LIỆU CÁC API AUTHENTICATION & TÀI KHOẢN (WORKSPACE - TÀI KHOẢN)

Tất cả các API dưới đây được gọi qua **API Gateway** (`http://localhost:3000/api/auth/*`) hoặc trực tiếp qua **Workspace Service** (`http://localhost:3001/auth/*`):

### 2.1. Đăng ký tài khoản và lưu người dùng
- **Endpoint:** `POST /api/auth/register`
- **Quyền hạn:** Public
- **Body:**
```json
{
  "email": "user@ptit.edu.vn",
  "password": "Password123@",
  "name": "Nguyễn Văn A",
  "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb"
}
```

### 2.2. Xác thực đăng nhập, thu hồi phiên và xác thực JWT tại API Gateway
- **Đăng nhập:** `POST /api/auth/login`
  - **Quyền hạn:** Public
  - **Body:**
  ```json
  {
    "email": "user@ptit.edu.vn",
    "password": "Password123@"
  }
  ```
  - **Trả về:** `accessToken` (JWT), `tokenType`, `expiresIn`, `user` info.
- **Thu hồi phiên làm việc (Đăng xuất):** `POST /api/auth/logout` hoặc `POST /api/auth/revoke`
  - **Quyền hạn:** Yêu cầu `Authorization: Bearer <accessToken>`
- **Xác thực JWT tại API Gateway:**
  - `JwtAuthGuard` tại API Gateway tự động chặn và xác thực mọi request nội bộ (trừ Public routes).
  - Tự động kiểm tra trạng thái thu hồi phiên qua `GET /auth/verify`.
  - Tự động đính kèm `x-user-id`, `x-user-email`, `x-user-role` vào request chuyển tiếp đến các service con.

### 2.3. Yêu cầu quên mật khẩu, gửi email và đặt lại mật khẩu mới
- **Yêu cầu gửi email quên mật khẩu:** `POST /api/auth/forgot-password`
  - **Quyền hạn:** Public
  - **Body:**
  ```json
  {
    "email": "user@ptit.edu.vn"
  }
  ```
- **Đặt lại mật khẩu mới:** `POST /api/auth/reset-password`
  - **Quyền hạn:** Public
  - **Body:**
  ```json
  {
    "token": "<reset_token_nhan_duoc_qua_email>",
    "newPassword": "NewPassword123@"
  }
  ```

### 2.4. Đổi mật khẩu tài khoản đang đăng nhập
- **Endpoint:** `POST /api/auth/change-password`
- **Quyền hạn:** Yêu cầu `Authorization: Bearer <accessToken>`
- **Body:**
```json
{
  "oldPassword": "CurrentPassword123@",
  "newPassword": "BrandNewPassword123@"
}
```

---

## 3. HƯỚNG DẪN KHỞI CHẠY BẰNG DOCKER

Khởi chạy backend bằng Docker Compose với overlay Work để MongoDB chạy replica set.

```powershell
docker compose -f docker-compose.yml -f docker-compose.work.yml up -d --build
```

Dừng các service và giữ dữ liệu trong volume.

```powershell
docker compose -f docker-compose.yml -f docker-compose.work.yml down
```

---

## 4. TÀI LIỆU SWAGGER OPENAPI

Sau khi khởi chạy, truy cập tài liệu Swagger của từng service:
- **API Gateway**: [http://localhost:3000/docs](http://localhost:3000/docs)
- **Workspace Service**: [http://localhost:3001/docs](http://localhost:3001/docs)
- **Board Service**: [http://localhost:3002/docs](http://localhost:3002/docs)
- **Activity Service**: [http://localhost:3003/docs](http://localhost:3003/docs)
- **Analytics Service**: [http://localhost:3004/docs](http://localhost:3004/docs)

## 5. WORK – DASHBOARD TỔNG QUAN DỰ ÁN

Gọi `GET /api/analytics/projects/:projectId/dashboard` qua cổng `3000` với header `Authorization: Bearer <accessToken>`. Analytics xác minh quyền qua Workspace Service trước khi đọc task. Thành viên có vai trò `OWNER`, `MEMBER` hoặc `VIEWER` được xem dashboard. API trả `401` nếu xác thực thất bại và `403` nếu người dùng không có quyền trong dự án.

Workspace Service đọc collection `project_members` trong cơ sở dữ liệu `MONGO_URI`. Mỗi thành viên đang hoạt động cần một bản ghi `{ projectId, userId, role, deletedAt: null }`. `userId` là ID tài khoản từ Auth Service. Cả hai ID có thể là chuỗi hoặc `ObjectId`. Tạo và phân quyền thành viên thuộc luồng quản lý dự án.

Analytics đọc collection `tasks` qua `WORK_MONGO_URI`. Mỗi task chưa bị xóa được tính một lần trong `totalTasks` và `tasksByStatus`. Trạng thái thiếu hoặc ngoài bốn nhóm được tính vào `todo`. `completionRate` là phần trăm task đã hoàn thành và bằng `0` khi dự án chưa có task.

`overdueTasks` liệt kê task chưa xong có `dueDate` trước `generatedAt`. `completedLateTasks` liệt kê task `DONE` hoặc `COMPLETED` có `completedAt` sau `dueDate`. Các mốc thời gian task dùng kiểu BSON Date. Số ngày trễ làm tròn lên theo khoảng 24 giờ. Chỉ Owner nhận `tasksByMember`. Task mở được tính theo người đang phụ trách và task hoàn thành được tính theo người nộp kết quả đã duyệt khi xác định được. Với Member và Viewer, trường này trả `[]`.

## 6. WORK – CHECKLIST, NHÃN, BÌNH LUẬN VÀ LỌC TASK

Các API dùng tiền tố `/api/work/projects/:projectId`. Workspace xác thực thành viên trước khi Board đọc task hoặc ghi dữ liệu. Để cho phép ghi checklist, dữ liệu quản lý dự án cần có bản ghi `{ _id: projectId, status: "ACTIVE" }` trong collection `projects` của cơ sở dữ liệu Workspace (`MONGO_URI`). Với dự án đã có, đồng bộ trạng thái từ dữ liệu quản lý thực tế trước khi sử dụng các thao tác ghi checklist.

- `/tasks/:taskId/checklist` đọc và cập nhật checklist. Thay đổi lưu người thực hiện, thời điểm và lịch sử task.
- `/labels` quản lý danh mục nhãn theo dự án. `PUT /tasks/:taskId/labels` chọn các nhãn gắn với task.
- `/tasks/:taskId/comments` đọc và ghi bình luận theo quyền thành viên và quyền tác giả.
- `GET /tasks` lọc theo mã hoặc tên, người phụ trách, nhãn, trạng thái và hạn chót.

[Hợp đồng API Work](kế_hoạch_work_checklist_nhãn_bình_luận_lọc_task_api.md) · [Hướng dẫn kiểm thử Postman](huong_dan_test_be_postman.md)

## 7. WORK – MY TASKS VÀ TIMELINE

- `GET /api/work/my-tasks` trả task giao cho người gọi trong các dự án còn quyền, có thể thu hẹp bằng `workspaceId`. `GET /api/work/projects/:projectId/my-tasks` giới hạn trong một dự án. Cả hai hỗ trợ lọc kết hợp, sắp xếp theo hạn và trả chỉ số cá nhân theo phạm vi.
- `GET /api/work/projects/:projectId/timeline` trả lịch dự kiến và tiền đề của task theo tuần, tháng hoặc khoảng ngày. Task chưa có lịch có nhóm phân trang riêng. Hai route theo dự án kiểm tra membership và dự án chưa xóa.

Chạy stack theo mục Docker ở trên và gửi request qua Gateway ở cổng `3000` với Bearer token.

[Hợp đồng API, lệnh Docker và ca kiểm thử](kế_hoạch_work_my_tasks_timeline_api.md)

## 8. WORK – CẢNH BÁO, TỔNG QUAN VÀ TIẾN ĐỘ

Gọi qua Gateway bằng Bearer token. Workspace kiểm tra membership và dự án còn tồn tại ở mỗi lần đọc bốn endpoint.

| Endpoint | Phạm vi |
| --- | --- |
| `GET /api/work/projects/:projectId/alerts` | Owner, Member và Viewer đọc cảnh báo task. Owner có thêm cảnh báo yêu cầu chưa có task. Có `type`, `dueSoonDays`, `page` và `limit`. |
| `GET /api/activities/projects/:projectId?page=1&limit=10` | Thành viên hiện tại đọc 10 hoạt động mới nhất của dự án. |
| `GET /api/work/projects/:projectId/progress` | Owner đọc tiến độ và khối lượng theo người phụ trách. Member và Viewer nhận `403`. |
| `GET /api/work/projects/:projectId/progress/me` | Owner và Member đọc số liệu task của chính mình. Viewer nhận `403`. |

Task chung và người phụ trách được đọc qua List và Kanban. Dùng hai file Compose ghi ở mục Docker để chạy MongoDB replica set. [Quy tắc nghiệp vụ, lệnh Docker và ca kiểm thử](kế_hoạch_work_cảnh_báo_tổng_quan_tiến_độ_api.md) · [Postman](postman_collection.json)
