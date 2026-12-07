# Kế hoạch FE xóa và mở lại công việc (Work – Task)

| Đầu việc | Kết quả cần có |
|---|---|
| Xóa công việc | Người dùng xác nhận trước khi gửi DELETE. Nếu API từ chối, hộp thoại giữ nguyên và liệt kê các ràng buộc về công việc phụ thuộc, yêu cầu, minh chứng, kết quả và báo cáo. |
| Mở lại công việc | Owner nhập lý do cho task đã hoàn thành. Sau khi lưu, chi tiết và Kanban hiển thị trạng thái mới, lịch sử có lý do, các task phụ thuộc hiển thị tình trạng bị chặn theo API. |

Kế hoạch dùng chung luồng chi tiết Work Task và các nguồn dữ liệu hiện có của Kanban, Danh sách và Tổng quan. [Kế hoạch FE Work Task](kế_hoạch_fe_work_task.md) · [Kế hoạch FE Kanban](kế_hoạch_fe_work_kanban.md) · [Kế hoạch FE kéo thả Kanban](kế_hoạch_fe_work_kanban_keo_tha.md) · [Kế hoạch FE Tổng quan](kế_hoạch_fe_work_dashboard_tong_quan.md)

## 1. Hiện trạng và điểm tích hợp

| File hiện có | Phần việc FE |
|---|---|
| [board.api.js](src/api/board.api.js) và [taskRequests.js](src/features/work-task/taskRequests.js) | Giữ `deleteProjectTaskApi` và bổ sung `config`. Thêm `reopenProjectTaskApi`. Dùng lại `readTask` để lấy chi tiết và `version` trước khi xác nhận. |
| [TaskDialog.jsx](src/features/work-task/TaskDialog.jsx), [PlanePeekOverview.jsx](src/app/pages/projects/components/PlanePeekOverview.jsx) và [TaskHistory.jsx](src/features/work-task/TaskHistory.jsx) | Thêm thao tác xóa và mở lại vào chi tiết dùng chung cho xem nhanh, modal và toàn màn hình. Dùng lại luồng đóng chi tiết và bỏ tham số `task` khỏi URL sau khi xóa thành công. Lịch sử đã biết nhãn `REOPENED`, hiển thị lý do và tải theo phiên bản task. |
| [PlaneIssueCard.jsx](src/app/pages/projects/components/PlaneIssueCard.jsx), [ListPage.jsx](src/app/pages/projects/ListPage.jsx) và [ProjectContext.jsx](src/app/pages/projects/context/ProjectContext.jsx) | Menu Kanban, nút xóa từng dòng và nút xóa nhiều dòng đang đi tới luồng xóa trực tiếp. Chuyển cả ba điểm gọi sang bước xác nhận. Thay nhánh bỏ qua lỗi trong `deleteIssue` bằng kết quả chuyển về giao diện. Với task lấy từ API, chờ phản hồi DELETE trước khi bỏ task khỏi danh sách. |
| [useKanbanPermissions.js](src/features/kanban/hooks/useKanbanPermissions.js) và [errors.ts](src/features/kanban/errors.ts) | Dùng `canDeleteTasks` hiện có, thêm `canReopenTasks` và truyền qua `ProjectContext`. Dùng lại `errorCode` và `errorStatus`, bổ sung hiển thị dữ liệu chi tiết cho hai lỗi nghiệp vụ. |
| [useKanbanBoard.js](src/features/kanban/hooks/useKanbanBoard.js), [useProjectTaskRows.js](src/features/kanban/hooks/useProjectTaskRows.js) và [useWorkTaskBadges.js](src/app/pages/projects/components/work-task/useWorkTaskBadges.js) | Dùng lại `refreshBoard` và `boardRevision` để tải lại bảng, dòng danh sách và nhãn bị chặn. |

## 2. Kết nối FE, Docker và MongoDB Atlas

```mermaid
flowchart LR
  FE["React / Vite trên trình duyệt"] -->|"HTTP + Bearer JWT"| GW["API Gateway :3000"]
  subgraph Docker
    GW -->|"/api/work"| BOARD["board-service :3002"]
    GW -->|"Đăng nhập"| AUTH["auth-service"]
    BOARD -->|"Quyền và trạng thái dự án"| WS["workspace-service :3001"]
    GW -->|"/api/analytics"| ANALYTICS["analytics-service :3004"]
  end
  BOARD -->|"Task, lịch sử và liên kết"| WORK[("Atlas Work DB")]
  BOARD -->|"Đọc reports qua TASK_REPORTS_DB"| REPORTS[("Atlas Analytics DB")]
  ANALYTICS -->|"Lưu báo cáo"| REPORTS
```

### 2.1 Cấu hình Atlas cho backend

1. Dùng cluster dev/test hỗ trợ transaction. Thêm IP công cộng đi ra Internet của máy chạy Docker vào **IP Access List** của Atlas. Tạo database user cho các service, lấy URI từ **Connect → Drivers**, mã hóa ký tự đặc biệt trong phần thông tin đăng nhập. Board cần quyền đọc, ghi, tạo index ở Work DB và quyền đọc collection `reports` ở Analytics DB. [Kết nối Atlas](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/) · [Yêu cầu triển khai cho transaction MongoDB](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/)
2. Tạo `group-work-backend/.env.atlas` từ cấu hình dev hoặc `.env.example`, giữ các thiết lập JWT và token nội bộ của stack. Ví dụ dưới đây dùng cùng một cluster dev. Thay các giá trị trong dấu `< >` bằng cấu hình thực tế. [Biến mẫu của BE](../group-work-backend/.env.example) · [Compose chính](../group-work-backend/docker-compose.yml) · [Compose Work](../group-work-backend/docker-compose.work.yml)

   ```dotenv
   AUTH_MONGO_URI=mongodb+srv://<auth-user>:<encoded-password>@<cluster>/ptit_groupwork_auth?retryWrites=true&w=majority
   WORKSPACE_MONGO_URI=mongodb+srv://<workspace-user>:<encoded-password>@<cluster>/ptit_groupwork_workspace?retryWrites=true&w=majority
   WORK_MONGO_URI=mongodb+srv://<board-user>:<encoded-password>@<cluster>/ptit_groupwork_work?retryWrites=true&w=majority
   ACTIVITY_MONGO_URI=mongodb+srv://<activity-user>:<encoded-password>@<cluster>/ptit_groupwork_activity?retryWrites=true&w=majority
   ANALYTICS_MONGO_URI=mongodb+srv://<analytics-user>:<encoded-password>@<cluster>/ptit_groupwork_analytics?retryWrites=true&w=majority
   TASK_REPORTS_DB=ptit_groupwork_analytics
   ```

   Đặt `TASK_REPORTS_DB` trùng tên database trong `ANALYTICS_MONGO_URI`. Board đọc báo cáo qua **chính MongoDB client của Work**, nên Work và Analytics DB cần nằm trên cùng deployment khi kiểm tra ràng buộc báo cáo. Đặt URI và credentials trong file riêng của BE. Nếu đã có biến trùng tên trong PowerShell, Compose sẽ ưu tiên biến của shell. [TaskStore và kết nối báo cáo](../group-work-backend/board-service/src/modules/tasks/task-store.service.ts) · [Thứ tự ưu tiên biến Compose](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)

3. Chạy Docker Desktop và thực hiện lệnh trong `group-work-backend` để các `build.context` trỏ đúng thư mục service.

   ```powershell
   Set-Location 'D:\ÔN TẬP\WEBNC\group-work-backend'
   docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml config --quiet
   docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml up -d --build
   docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml ps -a
   Invoke-RestMethod 'http://localhost:3000/health'
   Invoke-RestMethod 'http://localhost:3002/health'
   ```

   MongoDB local vẫn có thể khởi động do phụ thuộc trong Compose. Các ứng dụng dùng URI đã cấu hình. Nếu muốn chạy riêng với MongoDB local, dùng hai file Compose với mặc định MongoDB replica set `rs0` của Work và giữ `TASK_REPORTS_DB` trùng database Analytics local.

### 2.2 Chạy FE và kiểm tra đường ghi

Đặt `VITE_API_URL=http://localhost:3000` trong `group-work-frontend/.env.local`. Trình duyệt gọi Gateway bằng địa chỉ này. Vite đưa biến `VITE_*` vào mã client, nên thông tin kết nối Atlas đặt ở BE. Khởi động lại Vite sau khi đổi URL. [Cấu hình FE mẫu](.env.example) · [Biến môi trường của Vite](https://vite.dev/guide/env-and-mode.html)

```powershell
Set-Location 'D:\ÔN TẬP\WEBNC\group-work-frontend'
npm ci
npm run dev
```

1. Đăng nhập bằng tài khoản thuộc stack đang chạy. Tạo hoặc chọn dự án `ACTIVE` có Owner, Member và Viewer. Trong Postman hoặc DevTools, kiểm tra `GET /api/projects/:projectId/members/me?includeProjectStatus=true&requireExistingProject=true` và `GET /api/work/projects/:projectId/tasks?limit=1` qua Gateway. Có thể xem Swagger Board ở `http://localhost:3002/docs`. [Hướng dẫn kiểm thử Postman](../group-work-backend/huong_dan_test_be_postman.md) · [Định tuyến Gateway](../group-work-backend/api-gateway/src/proxy.controller.ts)
2. Dùng task thử nghiệm. Gửi **7.8 Xóa mềm task** cho task sạch và **7.7 Mở lại task** cho một task đã được nộp, duyệt. Kiểm tra `204` và `200`. Trên Atlas Data Explorer, lọc `tasks` theo `projectId` và `_id`, dùng đúng kiểu BSON của dữ liệu. Xác nhận `deletedAt`, `deletedBy` ở ca xóa và `status`, `columnId`, `version` ở ca mở lại. Trong `task_history`, tìm `DELETED` hoặc `REOPENED` theo `projectId`, `taskId` và đối chiếu `reason` của lần mở lại. [Postman collection](../group-work-backend/postman_collection.json)
3. Nếu API không đọc hoặc ghi được, xem log với `docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml logs --tail 100 board-service workspace-service analytics-service`. Kiểm tra IP Access List, DNS SRV/TLS, quyền database user và database thực tế. Nếu ca báo cáo thiếu blocker `REPORTS`, đối chiếu thêm `TASK_REPORTS_DB`, `projectId`, `snapshot.tasks[].id` và `snapshot.dataSource` của tài liệu báo cáo.

## 3. Hợp đồng API và phân quyền

Tiền tố đường dẫn Work trong bảng là `/api/work/projects/:projectId`. Dùng Axios hiện có để gắn Bearer token và làm mới phiên. Với hai thao tác ghi, dùng `skipToast: true` để hiển thị lỗi ngay trong hộp thoại. Với phản hồi có dữ liệu, đọc `unwrapData(response.data)`. `version` là số nguyên dương từ chi tiết task đang được xác nhận. [Axios](src/utils/axios.js) · [Tiện ích response](src/features/shared/types/api.ts) · [Controller](../group-work-backend/board-service/src/modules/tasks/tasks.controller.ts) · [DTO](../group-work-backend/board-service/src/modules/tasks/task.dto.ts)

| Request | Dữ liệu gửi và nhận |
|---|---|
| `GET /tasks/:taskId` | Đọc `id`, `code`, `title`, `status`, `version`, `dependsOnTaskIds`, `blockedByTaskIds`. Dùng để mở form và kiểm tra lại khi có xung đột. |
| `DELETE /tasks/:taskId?version=4` | Gửi `version` qua query. Thành công trả `204 No Content`. BE xóa mềm và ghi `DELETED`. |
| `POST /tasks/:taskId/reopen` | Body `{ "version": 4, "reason": "Cần bổ sung kết quả kiểm thử" }`. Trả `200` với task đã cập nhật, gồm `status`, `columnId`, `position`, `version` và `affectedTaskIds`. |
| `GET /tasks/:taskId/history?page=1&limit=20` | Lịch sử có `REOPENED` kèm lý do, người thực hiện và thời điểm. Owner có thể dùng API này để kiểm tra `DELETED` sau khi chi tiết trả `404`. |
| `GET /alerts?type=BLOCKED` | Tải lại cảnh báo của dự án theo cơ chế phân trang hiện có. Chi tiết từng task dùng `blockedByTaskIds` để hiển thị tiền đề đang chặn. |

- Trên FE, chỉ Owner của dự án `ACTIVE` thấy hai thao tác theo `task.delete` và `task.reopen`. Bật nút khi quyền đã tải xong. Nút **Mở lại công việc** dành cho `DONE` và giá trị cũ `COMPLETED`. Áp dụng cùng quy tắc cho menu thẻ, List và link mở chi tiết.
- BE kiểm tra Owner cho cả hai thao tác. Controller hiện gắn `@RequireActiveProject()` cho reopen. DELETE hiện thiếu kiểm tra tương đương. Giữ dự án đã đóng ở chế độ chỉ xem trên FE và ghi nhận điểm lệch hợp đồng nếu cần bảo đảm quy tắc trên mọi client. [Controller](../group-work-backend/board-service/src/modules/tasks/tasks.controller.ts) · [Guard dự án](../group-work-backend/board-service/src/common/guards/project-membership.guard.ts)

## 4. Giao diện xóa công việc

1. Khi người dùng chọn **Xóa công việc**, mở hộp thoại xác nhận có mã, tiêu đề, nút **Hủy** và **Xóa công việc**. Đặt focus ban đầu vào nút Hủy. Từ Kanban hoặc List, tải chi tiết để lấy phiên bản trước khi bật nút xác nhận. Trong chi tiết dùng phiên bản đang hiển thị.
2. Khi xác nhận, khóa gửi lặp và hiển thị trạng thái đang xóa. Nếu nhận `204`, đóng hộp thoại và chi tiết của task đó, làm mới bảng và thông báo thành công. Nếu đang mở bằng link `?task=...`, dùng luồng đóng hiện có để bỏ link của task đã xóa.
3. Nếu nhận `409 TASK_DELETE_BLOCKED`, giữ hộp thoại và dữ liệu task. Hiển thị tất cả mục có trong `error.detail.blockers`. Với task phụ thuộc, ưu tiên mã/tiêu đề nếu đã có, dùng ID khi thiếu dữ liệu và cho mở chi tiết trong cùng dự án. Với các nhóm chỉ có số đếm, hiển thị số lượng API trả về. Hướng người dùng đến phần quản lý liên kết tương ứng khi có màn hình và quyền phù hợp. [Kiểm tra ràng buộc trong BE](../group-work-backend/board-service/src/modules/tasks/tasks.service.ts) · [Định dạng lỗi](../group-work-backend/board-service/src/common/filters/http-exception.filter.ts)

| `blockers[].type` | Cách hiển thị |
|---|---|
| `DEPENDENT_TASKS` | “Có {count} công việc phụ thuộc”. Liệt kê `taskIds` BE trả về. |
| `REQUIREMENTS` | “Có {count} tham chiếu yêu cầu”. BE có thể cộng các bản ghi và liên kết liên quan, nên dùng từ “tham chiếu”. |
| `EVIDENCE` | “Có {count} minh chứng liên quan”. |
| `TASK_RESULTS` | “Có {count} kết quả công việc đã nộp”. |
| `REPORTS` | “Công việc có trong {count} báo cáo”. |
| Mã mới hoặc chưa nhận diện | Hiển thị ràng buộc chung và số lượng nếu có để người dùng biết vì sao chưa thể xóa. |

Ví dụ một phản hồi Gateway có cả task phụ thuộc và báo cáo.

```json
{
  "status": 409,
  "success": false,
  "message": "The task has references that prevent deletion",
  "detail": {
    "code": "TASK_DELETE_BLOCKED",
    "blockers": [
      { "type": "DEPENDENT_TASKS", "count": 1, "taskIds": ["id-task-phu-thuoc"] },
      { "type": "REPORTS", "count": 2 }
    ]
  }
}
```

**Xóa nhiều task từ List.** Dùng cùng bước xác nhận và hiển thị danh sách đã chọn. BE hiện cung cấp DELETE theo từng task. Gửi lần lượt theo các phiên bản đã xác nhận, tổng hợp kết quả theo từng task và tải lại bảng một lần sau đợt xử lý. Bỏ chọn các task đã xóa, giữ các task bị chặn hoặc chưa gửi cùng lý do. Khi gặp lỗi mạng khiến kết quả chưa rõ hoặc mất phiên, dừng gửi các mục còn lại và đối chiếu những mục đã gửi. Nếu hai task được chọn có quan hệ phụ thuộc, kết quả mỗi lần xóa vẫn theo ràng buộc của BE tại thời điểm gửi.

## 5. Giao diện mở lại và quy tắc xử lý tiền đề

### 5.1 Form mở lại

- Mở form từ chi tiết task. Tái sử dụng nút **Mở chi tiết** từ lỗi kéo thả `TASK_REOPEN_REQUIRED` để tới cùng thao tác. Form có ô **Lý do mở lại** bắt buộc, trim trước khi gửi và giới hạn 1.000 ký tự sau trim. Hiển thị lỗi tại ô nhập, giữ lý do đã gõ nếu BE từ chối và khóa gửi lặp trong lúc chờ.
- Luồng trong chi tiết gửi `version` và `reason`. BE đưa task xuống cuối cột đầu tiên thuộc nhóm `IN_PROGRESS`. Nếu sau này cần giữ đúng vị trí vừa thả, API đã hỗ trợ `placement: { targetColumnId, beforeTaskId }` trong cùng request. Với `placement`, cột đích phải thuộc `IN_PROGRESS` và `beforeTaskId: null` có nghĩa là chèn cuối cột. [DTO mở lại](../group-work-backend/board-service/src/modules/tasks/task.dto.ts) · [Cách BE đặt vị trí](../group-work-backend/board-service/src/modules/kanban/kanban.store.ts)
- Khi `200`, đóng form và giữ chi tiết đang mở. Cập nhật task theo payload, gồm trạng thái `IN_PROGRESS`, vị trí và phiên bản mới. BE đặt `completedAt`, `completedByUserId`, `approvedAt` và `approvedBy` về `null`. Kết quả đã nộp vẫn xem được. Tải lại lịch sử để thấy lý do **Mở lại công việc**. Nếu có `affectedTaskIds`, thông báo số công việc phụ thuộc bị ảnh hưởng.

### 5.2 Quy tắc áp dụng theo BE hiện tại

Giả sử **B phụ thuộc A** và **C phụ thuộc B**. Khi mở lại A, BE kiểm tra tiền đề của A và các task phụ thuộc A theo cả chuỗi. [Luồng mở lại trong BE](../group-work-backend/board-service/src/modules/tasks/tasks.service.ts) · [Ca kiểm thử BE](../group-work-backend/board-service/test/integration/work-tasks.test.cjs)

| Tình huống | Kết quả và cách hiển thị |
|---|---|
| A chưa hoàn thành | `409 TASK_REOPEN_BLOCKED` không kèm danh sách ID. Tải lại chi tiết và thông báo chỉ mở lại được task đã hoàn thành. |
| A có tiền đề chưa hoàn thành, đã xóa hoặc thiếu | `409 TASK_REOPEN_BLOCKED` kèm `blockedByTaskIds`. Hiển thị danh sách và yêu cầu xử lý các tiền đề trước. Giữ lý do đang nhập. |
| B hoặc C đang `DONE`/`COMPLETED` | `409 TASK_REOPEN_BLOCKED` kèm `completedDependentTaskIds`. Hiển thị các task hoàn thành đang cản thao tác, kể cả task gián tiếp. Người dùng mở lại theo thứ tự từ cuối chuỗi về trước, khi từng task đủ điều kiện theo BE. |
| A hợp lệ và B chưa hoàn thành | A thành `IN_PROGRESS`, `affectedTaskIds` chứa B. B giữ `status` và `version` hiện tại. Khi đọc lại, B có A trong `blockedByTaskIds` và hiển thị “Bị chặn”. |
| B đang `REVIEW` và có kết quả `PENDING` | B tiếp tục chờ duyệt và giữ kết quả đã nộp. Khi A chưa hoàn thành, API chặn duyệt kết quả của B. Người dùng có thể tiếp tục duyệt B khi các tiền đề đã đạt. |

`affectedTaskIds` chỉ liệt kê task phụ thuộc **trực tiếp**. FE dùng dữ liệu này để tải lại tình trạng bị chặn và để nhắc người dùng. Nếu C chỉ phụ thuộc B, FE lấy tình trạng của C theo API. Quy tắc này cũng áp dụng khi tiền đề hoàn thành lần nữa, để dấu “Bị chặn” biến mất khi các tiền đề đều đã xong. [Cách BE tính tiền đề](../group-work-backend/board-service/src/modules/tasks/task-store.service.ts) · [Cách BE tính cảnh báo](../group-work-backend/board-service/src/modules/tasks/project-alerts.service.ts)

## 6. Đồng bộ dữ liệu và xử lý lỗi

- Với xóa thành công, có thể gỡ task khỏi dữ liệu đang hiển thị sau `204`. Với reopen thành công, cập nhật chi tiết từ response. Sau đó gọi `refreshBoard` để lấy lại vị trí, tổng số thẻ và dữ liệu phân trang. `boardRevision` hiện kích hoạt tải lại List, Việc của tôi, Lịch và badge Kanban.
- Dùng cảnh báo `BLOCKED` cấp dự án để hiển thị cùng nhãn “Bị chặn” trên Kanban và List. Tái sử dụng `WorkTaskBadges` cho dòng List, dùng một lần tải theo dự án khi màn hình cần hiển thị nhãn. Nếu chi tiết task phụ thuộc đã được tải trước đó, làm mới `blockedByTaskIds` theo `projectId` và `taskId` khi mở lại chi tiết. [Component nhãn Work Task](src/app/pages/projects/components/work-task/WorkTaskBadges.jsx)
- Trang Tổng quan có `refreshKey` riêng. Khi trang đang mở cùng dự án, nối tín hiệu sau thao tác vào tải lại dashboard và nhóm cảnh báo `BLOCKED`. Trong bảng kết quả của task, hiển thị lý do bị chặn cho thao tác nộp hoặc duyệt nếu trạng thái tiền đề tương ứng đã tải. BE quyết định khi người dùng thực sự gửi yêu cầu. [Trang Tổng quan](src/features/project-overview/pages/ProjectOverviewPage.tsx) · [Panel kết quả](src/features/task-results/components/TaskResultsPanel.tsx)
- Ràng buộc cập nhật theo `projectId + taskId`. Nếu người dùng đổi dự án trong lúc request đang xử lý, chỉ áp dụng kết quả cho dự án của request. Phân biệt lỗi ghi với lỗi tải lại. Sau khi API đã xác nhận ghi thành công, lỗi tải lại chỉ cần thông báo và cho thử tải dữ liệu.

| Lỗi | Hành vi FE |
|---|---|
| `400` | Hiển thị lỗi trường nhập cho lý do không hợp lệ. Với `version` thiếu hoặc không hợp lệ, tải lại chi tiết trước khi bật xác nhận. |
| `409 TASK_VERSION_CONFLICT` | Dùng `currentVersion` làm tín hiệu tải lại chi tiết và kiểm tra quyền, trạng thái. Giữ lý do của form, yêu cầu xác nhận lại sau khi xem dữ liệu mới. |
| `409 TASK_DELETE_BLOCKED` / `TASK_REOPEN_BLOCKED` | Hiển thị theo các mảng trong `error.detail` và giữ form. Khi xử lý xong ràng buộc, người dùng gửi lại với phiên bản đã kiểm tra. |
| `401` / `403` / `PROJECT_NOT_ACTIVE` | Làm mới quyền và trạng thái dự án hoặc theo luồng đăng nhập hiện có. Khóa thao tác khi phiên hay quyền không còn hợp lệ. |
| `404` | Báo công việc không còn khả dụng trong dự án hiện tại và tải lại danh sách. |
| Mất mạng, timeout, `5xx` | Báo chưa xác nhận được kết quả. GET chi tiết, lịch sử hoặc bảng để đối chiếu trước khi cho gửi lại. Một `404` sau mất mạng chỉ cho biết task không còn đọc được ở thời điểm kiểm tra. Owner có thể dùng lịch sử để xác minh có lần xóa hay chưa. |

## 7. Thứ tự thực hiện và nghiệm thu

| Bước | Công việc và mốc hoàn thành |
|---|---|
| 1 | Chạy Docker và Vite. Dùng Postman qua Gateway xác nhận `204`, `200`, các payload `409` và dữ liệu ghi xuống Atlas. |
| 2 | Hoàn thiện wrapper API, xử lý `version`, đọc `error.detail` và quyền cho hai thao tác. |
| 3 | Gắn hộp thoại xóa vào chi tiết, Kanban, List và luồng chọn nhiều. Kiểm tra từng nhóm ràng buộc và kết quả xóa một phần. |
| 4 | Gắn form mở lại, lịch sử và xử lý tác động theo chuỗi phụ thuộc. Nối điểm mở từ Kanban và cập nhật dữ liệu các màn hình liên quan. |
| 5 | Chạy kiểm thử và build FE với `npm test` và `npm run build`. Đối chiếu Network và Atlas theo các ca dưới đây trước khi bàn giao. |

| Ca nghiệm thu | Kết quả mong đợi |
|---|---|
| Hủy xác nhận xóa từ chi tiết, menu Kanban, List hoặc thanh chọn nhiều | DevTools không có request DELETE. |
| Owner xóa task không có ràng buộc | `204`, task biến mất khỏi dữ liệu đang xem, chi tiết trực tiếp trả `404`, Atlas có dấu xóa mềm và lịch sử `DELETED`. |
| Xóa task có tham chiếu | Lần lượt thử đủ `DEPENDENT_TASKS`, `REQUIREMENTS`, `EVIDENCE`, `TASK_RESULTS` và `REPORTS`. Thử một task có nhiều nhóm để kiểm tra hiển thị đồng thời. Dùng báo cáo có snapshot chứa ID task và nguồn `BOARD` để kiểm tra `REPORTS`. |
| Xóa nhiều task với một task sạch và một task bị chặn | Dòng xóa thành công biến mất, dòng bị chặn giữ lựa chọn và thông tin lỗi. |
| Mở lại với lý do rỗng, toàn dấu cách, đúng 1.000 hoặc hơn 1.000 ký tự sau trim | FE chặn dữ liệu không hợp lệ. Lý do đúng giới hạn gửi được và hết khoảng trắng thừa. |
| Mở lại task hợp lệ, kể cả dữ liệu cũ `COMPLETED` | Task về `IN_PROGRESS`, đúng cột và phiên bản BE trả về. Lịch sử có lý do. Kết quả cũ vẫn xem được. |
| A có tiền đề chưa xong, hoặc C đã hoàn thành trong chuỗi C phụ thuộc B và B phụ thuộc A | API trả đúng mảng ID của lý do chặn. Form giữ lý do đã nhập. Trạng thái task giữ nguyên. |
| B đang `REVIEW` khi A được mở lại | B giữ trạng thái và kết quả chờ duyệt, có dấu bị chặn. Sau khi A hoàn thành lại và dữ liệu được tải lại, B có thể tiếp tục luồng duyệt nếu các điều kiện khác đã đạt. |
| Member, Viewer, Owner ở dự án đóng | FE không hiện hai thao tác. Kiểm tra API reopen từ chối dự án đóng theo hợp đồng. |
| Hai phiên thao tác cùng task, hoặc mất mạng khi gửi | Hiển thị xung đột hoặc trạng thái chưa xác định đúng cách. Giao diện tải lại và chờ người dùng xác nhận trước khi gửi lại. |

Ưu tiên Vitest cho render ràng buộc từ `detail.blockers`, điều kiện quyền, kiểm tra và giữ lý do reopen, cùng luồng chỉ cập nhật danh sách sau khi ghi được xác nhận. Dùng ca thủ công để kiểm chứng transaction và database thực tế. [Test FE quyền task hiện có](src/features/kanban/components/TaskDetailPermissions.test.tsx) · [Test tích hợp Work Tasks ở BE](../group-work-backend/board-service/test/integration/work-tasks.test.cjs)

Kế hoạch đã được đối chiếu với mã nguồn FE và BE. Hai file Compose đã qua `config --quiet` với cấu hình mặc định của repo. Các ca chạy trên Atlas và kiểm thử giao diện ở trên là phần nghiệm thu khi triển khai tính năng.
