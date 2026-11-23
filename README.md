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

Để khởi chạy toàn bộ 5 service bằng Docker Compose:

```bash
docker compose up --build
```

Để dừng các service:
```bash
docker compose down
```

---

## 4. TÀI LIỆU SWAGGER OPENAPI

Sau khi khởi chạy, truy cập tài liệu Swagger của từng service:
- **API Gateway**: [http://localhost:3000/docs](http://localhost:3000/docs)
- **Workspace Service**: [http://localhost:3001/docs](http://localhost:3001/docs)
- **Board Service**: [http://localhost:3002/docs](http://localhost:3002/docs)
- **Activity Service**: [http://localhost:3003/docs](http://localhost:3003/docs)
- **Analytics Service**: [http://localhost:3004/docs](http://localhost:3004/docs)
