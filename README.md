# NESTJS MICROSERVICES BASE (ĐỀ 3: QUẢN LÝ DỰ ÁN NHÓM KANBAN)

Bộ khung Base / Skeleton kiến trúc NestJS Microservices thuần túy, phục vụ đóng gói Container và làm nền tảng để nhóm tự phát triển chức năng nghiệp vụ.

---

## 1. CẤU TRÚC 5 SERVICES TRONG HỆ THỐNG

| Service | Thư mục | Cổng | Vai trò |
| :--- | :--- | :--- | :--- |
| **API Gateway** | `api-gateway/` | 3000 | Điểm vào duy nhất, định tuyến request tới các service |
| **Workspace Service** | `workspace-service/` | 3001 | Base service quản lý Không gian làm việc / Người dùng |
| **Board Service** | `board-service/` | 3002 | Base service quản lý Bảng Kanban / Cột / Thẻ công việc |
| **Activity Service** | `activity-service/` | 3003 | Base service quản lý Nhật ký hoạt động / Lịch sử |
| **Analytics Service** | `analytics-service/` | 3004 | Base service quản lý Báo cáo Dashboard / Thống kê |

---

## 2. CẤU TRÚC MỖI SERVICE (CHUẨN NESTJS BASE)

Mỗi service chỉ giữ lại cấu trúc khung tối giản, không chứa code logic nghiệp vụ:

```
<service-name>/
├── src/
│   ├── app.controller.ts    # Root ping & Health check (GET /, GET /health)
│   ├── app.service.ts       # Service trạng thái uptime
│   ├── app.module.ts        # Root module
│   └── main.ts              # Khởi tạo NestJS, Swagger docs (/docs), CORS
├── Dockerfile               # Đóng gói container độc lập
├── package.json             # Danh sách dependencies
├── tsconfig.json            # Cấu hình TypeScript
└── nest-cli.json            # Cấu hình Nest CLI
```

Riêng `api-gateway` có thêm `proxy.controller.ts` để định tuyến các tiền tố `/api/*` tới service con tương ứng.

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
