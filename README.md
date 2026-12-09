# PTIT Groupwork — Nền tảng Quản lý Làm việc Nhóm & Kanban Dự án

[![NestJS](https://img.shields.io/badge/Backend-NestJS%2010-E0234E?logo=nestjs&logoColor=white)](https://nestjs.com/)
[![React](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Redux Toolkit](https://img.shields.io/badge/State-Redux%20Toolkit-764ABC?logo=redux&logoColor=white)](https://redux-toolkit.js.org/)
[![Socket.IO](https://img.shields.io/badge/Realtime-Socket.IO-010101?logo=socket.io&logoColor=white)](https://socket.io/)
[![MongoDB](https://img.shields.io/badge/Database-MongoDB%207-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Redis](https://img.shields.io/badge/Cache-Redis%207-DC382D?logo=redis&logoColor=white)](https://redis.io/)
[![Docker](https://img.shields.io/badge/Deploy-Docker%20Compose-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)

Hệ thống quản lý không gian làm việc nhóm, bảng Kanban, quy trình nộp – duyệt kết quả/minh chứng, phân quyền RBAC theo từng dự án, báo cáo phân tích và đồng bộ thời gian thực, được xây dựng theo kiến trúc **Microservices** cho bài tập lớn cuối kỳ môn **Lập trình Web nâng cao (`RIPT1411-20261-01`) — Học viện Công nghệ Bưu chính Viễn thông (PTIT)**.

---

## Mục lục

1. [Thông tin nhóm thực hiện](#1-thông-tin-nhóm-thực-hiện)
2. [Kiến trúc hệ thống](#2-kiến-trúc-hệ-thống)
3. [Tính năng & Đáp ứng yêu cầu kỹ thuật](#3-tính-năng--đáp-ứng-yêu-cầu-kỹ-thuật)
4. [Cấu trúc thư mục](#4-cấu-trúc-thư-mục)
5. [Yêu cầu môi trường & Hướng dẫn cài đặt](#5-yêu-cầu-môi-trường--hướng-dẫn-cài-đặt)
6. [Tạo dữ liệu mẫu (Seed) & Tài khoản Demo](#6-tạo-dữ-liệu-mẫu-seed--tài-khoản-demo)
7. [Kiểm thử tự động & Đánh giá hiệu năng](#7-kiểm-thử-tự-động--đánh-giá-hiệu-năng)
8. [Tài liệu API & Cổng dịch vụ](#8-tài-liệu-api--cổng-dịch-vụ)

---

## 1. Thông tin nhóm thực hiện

- **Môn học:** Lập trình Web nâng cao (`RIPT1411-20261-01`)
- **Nhóm:** Nhóm 5
- **Repository nộp bài:** `Nhom5_RIPT1411-20261-01_LTWNC_CuoiKy`

| STT | Họ và tên | Mã sinh viên | Vai trò / Phụ trách |
| :-: | :--- | :---: | :--- |
| 1 | *(Điền tên thành viên 1)* | *(MSV)* | *(Nhóm trưởng / Kiến trúc & Board/Kanban)* |
| 2 | *(Điền tên thành viên 2)* | *(MSV)* | *(Auth, RBAC & Workspace)* |
| 3 | *(Điền tên thành viên 3)* | *(MSV)* | *(Activity, Notifications & Realtime)* |
| 4 | *(Điền tên thành viên 4)* | *(MSV)* | *(Analytics, Reports & Frontend UI)* |

---

## 2. Kiến trúc hệ thống

Hệ thống áp dụng kiến trúc **Microservices** tách biệt theo miền nghiệp vụ, giao tiếp qua **API Gateway** (HTTP/REST) kết hợp **WebSocket / Socket.IO** cho đồng bộ bảng Kanban thời gian thực.

```mermaid
flowchart LR
    Client["Frontend SPA\n(React + Redux Toolkit + Vite)\n:5173"]
    GW["API Gateway\n(NestJS)\n:3000"]
    Auth["Auth Service\n(JWT + RBAC + Redis)\n:9101"]
    WS["Workspace Service\n(Workspaces, Projects, Roles)\n:3001"]
    Board["Board Service\n(Kanban, Tasks, Checklist,\nSocket.IO Gateway /board)\n:3002"]
    Act["Activity Service\n(Audit Log & Notifications)\n:3003"]
    Ana["Analytics Service\n(Dashboard & Reports Export)\n:3004"]
    Mongo[("MongoDB 7\n:27017")]
    Redis[("Redis 7\n:6379")]

    Client -->|"REST /api/*"| GW
    Client -.->|"WebSocket /board"| Board
    GW --> Auth
    GW --> WS
    GW --> Board
    GW --> Act
    GW --> Ana

    Auth --> Mongo
    Auth --> Redis
    WS --> Mongo
    WS --> Redis
    Board --> Mongo
    Board --> Act
    Act --> Mongo
    Ana --> Mongo
```

### Danh sách Microservices

| Service | Cổng (Host) | Trách nhiệm chính |
| :--- | :---: | :--- |
| `api-gateway` | `3000` | Định tuyến tập trung `/api/*`, chuẩn hóa CORS, kiểm tra sức khỏe hệ thống |
| `auth-service` | `9101` | Đăng ký, đăng nhập, JWT Access/Refresh Token, thu hồi phiên trên Redis, quản trị người dùng & vai trò hệ thống |
| `workspace-service` | `3001` | Quản lý Workspace, Dự án, Thành viên, Lời mời, Chính sách minh chứng và Vai trò RBAC cấp dự án |
| `board-service` | `3002` | Bảng Kanban, Cột trạng thái, Công việc, Checklist, Nhãn dán, Phụ thuộc, Minh chứng, Kết quả, **WebSocket Gateway (`/board`)** và **Lịch nhắc việc sắp đến hạn** |
| `activity-service` | `3003` | Lưu trữ Nhật ký hoạt động (Audit Log) tập trung và quản lý Hộp thư thông báo (`Notifications`) |
| `analytics-service` | `3004` | Phân tích tiến độ dự án, tổng hợp đóng góp cá nhân, tạo phiên bản báo cáo & xuất Excel/PDF |

---

## 3. Tính năng & Đáp ứng yêu cầu kỹ thuật

### A. Yêu cầu kỹ thuật bắt buộc

| Hạng mục | Hiện thực trong hệ thống | Vị trí mã nguồn chính |
| :--- | :--- | :--- |
| **Redux Toolkit chuẩn hóa (`createEntityAdapter`) & Memoized Selectors (`createSelector`)** | Chuẩn hóa `columns` và `tasks` bằng `createEntityAdapter`, quản lý thứ tự thẻ theo cột (`columnTaskOrder`), snapshot rollback và lịch sử undo/redo; các selector `selectTasksByColumnMap`, `makeSelectColumnTasks`, `selectKanbanCounts`, `selectCanUndo`, `selectCanRedo` dùng `createSelector`. | `frontend/src/states/modules/kanban/index.ts` |
| **Kéo thả Optimistic Update + Rollback & báo lỗi** | Giao diện và Redux cập nhật vị trí thẻ ngay lập tức khi thả; nếu API thất bại, hệ thống tự động hoàn tác chính xác về cột/thứ tự ban đầu và hiển thị thông báo lỗi qua `Toast` (`sonner`). | `frontend/src/features/kanban/hooks/useKanbanBoard.js` |
| **Hiệu năng 500 thẻ: không re-render thẻ anh em + List View Virtualization** | Tách `PlaneIssueCardView` và `KanbanCardSlot` bọc `React.memo`, ổn định hóa callback bằng `useCallback` và `boardContext` qua `useMemo` nên kéo 1 thẻ không làm re-render các thẻ còn lại. Trang danh sách (`ListPage`) dùng hook ảo hóa `useVirtualList`, chỉ render các dòng nằm trong viewport. | `frontend/src/app/pages/projects/components/PlaneIssueCard.jsx`, `frontend/src/app/pages/projects/KanbanPage.jsx`, `frontend/src/features/shared/hooks/useVirtualList.ts`, `frontend/src/app/pages/projects/ListPage.jsx` |
| **NestJS Guard phân quyền theo `projectId`** | `ProjectMembershipGuard` đọc `projectId` từ request, xác thực thành viên & vai trò trong đúng dự án đó (`OWNER`, `MEMBER`, `VIEWER`); mọi yêu cầu ghi/sửa/xóa từ `VIEWER` đều bị chặn và trả về **HTTP 403**. | `backend/board-service/src/common/guards/project-membership.guard.ts` |
| **Nhật ký hoạt động ghi bằng Interceptor** | `ActivityLogInterceptor` kết hợp decorator `@LogActivity(...)` tự động ghi nhận sự kiện thao tác và đẩy về `activity-service` tập trung, không viết rải rác trong từng handler. | `backend/board-service/src/common/interceptors/activity-log.interceptor.ts` |
| **Bộ kiểm thử tự động (Unit + Component + Rollback)** | Kiểm thử reducer kéo thả & memoized selector (`kanbanSlice.test.ts`), kiểm thử component thẻ bằng **RTL + `@testing-library/user-event`** và chứng minh không re-render thẻ anh em (`PlaneIssueCard.test.tsx`), kiểm thử optimistic update & rollback khi API lỗi (`useKanbanBoard.test.ts`), và kiểm thử virtualization 500 dòng (`useVirtualList.test.ts`). | `frontend/src/states/modules/kanban/kanbanSlice.test.ts`, `frontend/src/features/kanban/components/PlaneIssueCard.test.tsx`, `frontend/src/features/kanban/hooks/useKanbanBoard.test.ts` |

### B. Tính năng nâng cao (cộng điểm)

1. **Cập nhật thời gian thực qua WebSocket / Socket.IO (NestJS Gateway):**
   - `BoardRealtimeGateway` (`backend/board-service/src/modules/realtime/board-realtime.gateway.ts`) tổ chức phòng theo từng dự án (`project:<projectId>`) trên namespace `/board`.
   - Khi một thành viên thay đổi bảng/thẻ, `ActivityLogInterceptor` tự động broadcast sự kiện `board:changed`; các thành viên khác đang mở dự án sẽ tự động đồng bộ lại bảng và nhận thông báo trực tuyến (`useBoardRealtime.ts`).
2. **Hoàn tác / Làm lại (`Undo / Redo`) cho kéo thả Kanban:**
   - Hỗ trợ nút **Hoàn tác** / **Làm lại** trên thanh công cụ Kanban và phím tắt **`Ctrl + Z`** / **`Ctrl + Y`** (`Ctrl + Shift + Z`), gọi API di chuyển thật xuống server và đồng bộ Redux.
3. **Thông báo tự động thẻ sắp đến hạn (`TASK_DUE_SOON`):**
   - `DueSoonReminderService` (`backend/board-service/src/modules/tasks/due-soon-reminder.service.ts`) định kỳ quét các công việc chưa hoàn thành có hạn chót trong vòng 48 giờ tới và gửi thông báo idempotent (`due-soon:<taskId>:<dueDay>`) tới hộp thư Thông báo của người phụ trách thông qua `activity-service`.

---

## 4. Cấu trúc thư mục

```text
Nhom5_RIPT1411-20261-01_LTWNC_CuoiKy/
├── README.md                          # Tài liệu hướng dẫn tổng quan & chạy hệ thống
├── backend/                           # Toàn bộ hệ thống Microservices (NestJS)
│   ├── docker-compose.yml             # Khởi chạy MongoDB, Redis và 6 services
│   ├── .env.example                   # Mẫu biến môi trường backend
│   ├── scripts/
│   │   └── seed.mjs                   # Script khởi tạo dữ liệu mẫu & benchmark 500 thẻ
│   ├── api-gateway/                   # Cổng API tập trung (:3000)
│   ├── auth-service/                  # Xác thực JWT & RBAC hệ thống (:9101)
│   ├── workspace-service/             # Workspace, Dự án, Thành viên & RBAC dự án (:3001)
│   ├── board-service/                 # Kanban, Công việc, Socket.IO Gateway & Nhắc hạn (:3002)
│   ├── activity-service/              # Nhật ký hoạt động & Thông báo (:3003)
│   └── analytics-service/             # Dashboard thống kê & Báo cáo Excel/PDF (:3004)
└── frontend/                          # Ứng dụng Web SPA (React 19 + Vite + Redux Toolkit)
    ├── package.json
    └── src/
        ├── api/                       # Tầng gọi API chuẩn hóa với Axios & Toast
        ├── app/pages/projects/        # Các trang Kanban, List, Timeline, Dashboard, Reports, Settings...
        ├── features/                  # Các module nghiệp vụ kèm bộ test tự động
        └── states/modules/kanban/     # Redux Toolkit normalized slice & memoized selectors
```

---

## 5. Yêu cầu môi trường & Hướng dẫn cài đặt

### Yêu cầu trước khi chạy
- **Docker Desktop** (khuyên dùng Docker Engine `>= 24.x` và Docker Compose v2)
- **Node.js** `>= 20.x` và **npm** `>= 10.x`
- Các cổng mạng chưa bị chiếm dụng: `5173`, `3000`, `3001`, `3002`, `3003`, `3004`, `9101`, `27017`, `6379`.

### Bước 1: Clone repository
```bash
git clone https://github.com/HungTran-D23ptit/Nhom5_RIPT1411-20261-01_LTWNC_CuoiKy.git
cd Nhom5_RIPT1411-20261-01_LTWNC_CuoiKy
```

### Bước 2: Khởi chạy Backend bằng Docker Compose
```bash
cd backend
cp .env.example .env
docker compose up -d --build
```
*(Trên Windows PowerShell, thay `cp .env.example .env` bằng `Copy-Item .env.example .env`.)*

Kiểm tra các container đã khởi động khỏe mạnh:
```bash
docker compose ps
```
Khi `api-gateway` phản hồi `{"service":"api-gateway","status":"ok",...}` tại `http://localhost:3000/health` là backend đã sẵn sàng.

### Bước 3: Cài đặt và khởi chạy Frontend
Mở một cửa sổ terminal mới từ thư mục gốc repository:
```bash
cd frontend
npm install
npm run dev
```
Truy cập ứng dụng tại: **http://localhost:5173**

*(Tùy chọn cấu hình biến môi trường Frontend trong `frontend/.env` nếu chạy trên host/port khác:)*
```env
VITE_API_URL=http://localhost:3000
VITE_BOARD_WS_URL=http://localhost:3002
```

---

## 6. Tạo dữ liệu mẫu (Seed) & Tài khoản Demo

### Chạy script tạo dữ liệu mẫu
Đảm bảo Backend Docker đang chạy, sau đó chạy lệnh từ thư mục `backend/`:

- **Chế độ tiêu chuẩn** (tạo 3 tài khoản theo 3 vai trò + 1 Workspace + 1 Dự án mẫu với 6 nhãn dán, 3 yêu cầu dự án và 10 công việc trải đủ 4 trạng thái `To Do`, `In Progress`, `Review`, `Done`):
  ```bash
  cd backend
  node scripts/seed.mjs
  ```

- **Chế độ kèm Benchmark 500 thẻ** (tạo thêm dự án `"Benchmark Hiệu năng 500 Thẻ"` với 500 thẻ để kiểm thử độ mượt Kanban, ListView Virtualization và chụp ảnh React Profiler):
  ```bash
  cd backend
  node scripts/seed.mjs --cards=500
  ```

*(Script hỗ trợ chạy lại nhiều lần an toàn — idempotent, không tạo trùng tài khoản hay dự án.)*

### Danh sách tài khoản Demo theo từng vai trò

| Vai trò trong dự án | Họ và tên | Email đăng nhập | Mật khẩu | Phạm vi quyền demo |
| :--- | :--- | :--- | :---: | :--- |
| **OWNER (Chủ dự án)** | Nguyễn Minh Quân | `owner.demo@ptit.edu.vn` | `Ptit@2026` | Toàn quyền dự án: quản lý cột Kanban, mời/đổi vai trò thành viên, tạo/sửa/xóa công việc, duyệt kết quả & minh chứng, cấu hình nhãn/chính sách, xuất báo cáo |
| **MEMBER (Thành viên)** | Trần Thu Hà | `member.demo@ptit.edu.vn` | `Ptit@2026` | Tạo công việc tự nhận, kéo thả và cập nhật công việc được giao, thêm checklist/bình luận, nộp kết quả & minh chứng; không được duyệt kết quả của chính mình hoặc quản lý cột |
| **VIEWER (Người xem)** | Lê Hoàng Nam | `viewer.demo@ptit.edu.vn` | `Ptit@2026` | Chỉ xem bảng Kanban, danh sách, tiến độ, tài liệu, nhật ký; **mọi thao tác gọi API tạo/sửa/kéo thả/xóa đều bị Backend Guard chặn với mã `403 Forbidden`** |

---

## 7. Kiểm thử tự động & Đánh giá hiệu năng

### Chạy toàn bộ bộ test Frontend (Vitest + RTL + userEvent)
```bash
cd frontend
npm test -- --run
```
Kết quả bao gồm **42 test suites / 221 test cases**, nổi bật:
- `src/states/modules/kanban/kanbanSlice.test.ts` — Kiểm thử `createEntityAdapter`, `createSelector` memoization, reducer kéo thả đổi cột/đổi thứ tự, rollback và undo/redo.
- `src/features/kanban/components/PlaneIssueCard.test.tsx` — Kiểm thử tương tác component bằng `@testing-library/react` + `@testing-library/user-event` và kiểm chứng thẻ anh em không bị re-render.
- `src/features/kanban/hooks/useKanbanBoard.test.ts` — Kiểm thử optimistic update, rollback hoàn tác khi API trả lỗi `403`/`409`/`500` và đồng bộ Undo/Redo.
- `src/features/shared/hooks/useVirtualList.test.ts` — Kiểm thử ảo hóa danh sách 500 dòng.

### Kiểm tra build production Frontend
```bash
cd frontend
npm run build
```

### Hướng dẫn kiểm chứng React Profiler với 500 thẻ
1. Chạy `node scripts/seed.mjs --cards=500` trong `backend/`.
2. Đăng nhập tài khoản **Owner** (`owner.demo@ptit.edu.vn` / `Ptit@2026`) và mở dự án **Benchmark Hiệu năng 500 Thẻ**.
3. Mở Chrome DevTools → tab **React Profiler** → bật *"Record why each component rendered while profiling"*.
4. Bấm **Record**, kéo 1 thẻ trên bảng Kanban rồi bấm **Stop**: các thẻ anh em (`KanbanCardSlot` / `PlaneIssueCardView`) sẽ hiển thị trạng thái **"Did not render"**.
5. Chuyển sang chế độ xem **Danh sách (List View)** và kiểm tra DOM trong Elements: chỉ có khoảng `25–35` thẻ `<tr>` được mount tại một thời điểm dù danh sách có 500 công việc.

---

## 8. Tài liệu API & Cổng dịch vụ

Khi backend chạy qua Docker Compose, có thể truy cập trực tiếp Swagger OpenAPI của từng dịch vụ:

| Dịch vụ | Swagger UI / Health Endpoint |
| :--- | :--- |
| API Gateway (Health) | http://localhost:3000/health |
| Workspace Service Docs | http://localhost:3001/docs |
| Board Service Docs | http://localhost:3002/docs |
| Activity Service Docs | http://localhost:3003/docs |
| Analytics Service Docs | http://localhost:3004/docs |
| WebSocket Board Namespace | `ws://localhost:3002/board` |

