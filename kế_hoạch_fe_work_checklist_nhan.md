# Kế hoạch FE Work — Checklist và nhãn công việc

| Đầu việc | Kết quả cần có |
| --- | --- |
| Work – Checklist | Trong chi tiết công việc, người có quyền thêm, sửa tên, xóa và đánh dấu hoặc bỏ đánh dấu từng mục. Hiển thị số mục đã xong, tổng số và phần trăm từ API, hoặc “Chưa có checklist”. Ở mức 100%, hiển thị “Checklist đã xong. Công việc vẫn cần được nghiệm thu theo quy trình.” |
| Work – Nhãn | Trong Cài đặt dự án, người có quyền tạo, đổi tên, đổi màu và xóa nhãn. Form công việc cho phép chọn hoặc bỏ chọn nhiều nhãn cùng dự án. Cả hai màn hình có trạng thái tải, rỗng và lỗi. Khi tên trùng, báo ngay tại ô tên và giữ dữ liệu đang nhập. |

Kế hoạch dùng chung luồng chi tiết, phân quyền và đồng bộ task của các phần Work đã triển khai. [Kanban](kế_hoạch_fe_work_kanban.md) · [Dashboard tổng quan](kế_hoạch_fe_work_dashboard_tong_quan.md) · [Tạo, xem, sửa và phân công task](kế_hoạch_fe_work_task.md) · [Kéo thả Kanban](kế_hoạch_fe_work_kanban_keo_tha.md) · [Xóa và mở lại task](kế_hoạch_fe_work_xoa_mo_lai_task.md)

## 1. Hiện trạng và điểm tích hợp

| File hiện có | Phần việc FE |
| --- | --- |
| [TaskDialog.jsx](src/features/work-task/TaskDialog.jsx) · [PlanePeekOverview.jsx](src/app/pages/projects/components/PlanePeekOverview.jsx) | Checklist trong `TaskNotes` đang lấy `subtasks` và gọi thao tác cập nhật cục bộ. Thay bằng `TaskChecklist` dùng API trong phần chi tiết chung để xem nhanh, hộp thoại và toàn màn hình dùng cùng luồng. |
| [SettingsPage.jsx](src/app/pages/projects/SettingsPage.jsx) · [ProjectContext.jsx](src/app/pages/projects/context/ProjectContext.jsx) | Dùng tab **Nhãn** ở `/projects/settings`. Tạo và xóa đã có lời gọi API khi có dự án, nhưng lỗi đang bị bỏ qua và chưa có sửa nhãn. Danh mục đã tải nhiều trang. Bổ sung trạng thái riêng, thao tác thử lại và luồng cập nhật nhãn dùng chung. |
| [TaskForm.jsx](src/features/work-task/TaskForm.jsx) · [taskRequests.js](src/features/work-task/taskRequests.js) | Form đã có ô chọn nhãn và gọi `PUT` sau bước tạo hoặc cập nhật task. Dùng lại luồng này, bổ sung tìm nhãn theo tên, trạng thái tải/rỗng/lỗi, kiểm tra quyền và xử lý trường hợp nhãn bị xóa trong lúc sửa. |
| [board.api.js](src/api/board.api.js) · [axios.js](src/utils/axios.js) | Thêm bốn hàm checklist và `updateProjectLabelApi`. Dùng lại các hàm nhãn đã có, bổ sung `config` cho thao tác cần `skipToast` hoặc hủy request đọc. |
| [useKanbanPermissions.js](src/features/kanban/hooks/useKanbanPermissions.js) · [taskFields.js](src/features/work-task/taskFields.js) | Tính quyền sửa checklist, quyền gắn nhãn theo task và quyền quản lý danh mục theo dự án. Gắn với membership và trạng thái dự án đang mở. |
| [PlaneIssueCard.jsx](src/app/pages/projects/components/PlaneIssueCard.jsx) · [ListPage.jsx](src/app/pages/projects/ListPage.jsx) · [mappers.ts](src/features/kanban/mappers.ts) · [TaskHistory.jsx](src/features/work-task/TaskHistory.jsx) | Thay số checklist lấy từ `subtasks` bằng dữ liệu đã xác nhận từ API. Dùng `labelIds` để hiện nhãn trên thẻ và dòng. Bổ sung tên tiếng Việt cho các hành động checklist và nhãn trong lịch sử task. |

## 2. Kết nối FE, Docker và MongoDB Atlas

```mermaid
flowchart LR
  FE["React / Vite trên trình duyệt"] -->|"HTTP + Bearer JWT"| GW["API Gateway :3000"]
  subgraph Docker
    GW -->|"/api/auth"| AUTH["auth-service"]
    GW -->|"/api/work"| BOARD["board-service :3002"]
    BOARD -->|"Thành viên, quyền và trạng thái dự án"| WS["workspace-service :3001"]
  end
  BOARD -->|"WORK_MONGO_URI"| DB[("MongoDB Atlas · Work DB")]
```

### 2.1 Chuẩn bị Atlas và cấu hình backend

1. Dùng database dev/test trên Atlas hỗ trợ transaction. Thêm IP công cộng mà Docker dùng để ra Internet vào **IP Access List**. Tạo database user có quyền đọc, ghi và tạo index trong Work DB. Sao chép URI từ **Connect → Drivers** và mã hóa ký tự đặc biệt trong username/password. Board dùng transaction khi sửa checklist, gắn nhãn và xóa nhãn trên nhiều task. [Kết nối Atlas](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/) · [Transaction MongoDB](https://www.mongodb.com/docs/manual/core/transactions/)
2. Tạo `group-work-backend/.env.atlas`. Với bài kiểm thử này, cấu hình tối thiểu đưa **Work DB** lên Atlas và dùng Auth/Workspace của stack dev đang chạy. Nếu sao chép cấu hình dev, giữ các thiết lập JWT và token nội bộ đang dùng. Nếu dùng `.env.example` làm mẫu, bỏ các URI local chứa `localhost:27017` để Compose dùng mặc định qua hostname `mongodb` trong Docker, rồi điền URI Atlas cho Work. [Biến mẫu BE](../group-work-backend/.env.example) · [Compose chính](../group-work-backend/docker-compose.yml) · [Compose Work](../group-work-backend/docker-compose.work.yml)

   ```dotenv
   WORK_MONGO_URI=mongodb+srv://<board-user>:<encoded-password>@<cluster>/ptit_groupwork_work?retryWrites=true&w=majority
   ```

3. Nếu cả stack dev dùng Atlas, điền thêm `AUTH_MONGO_URI`, `WORKSPACE_MONGO_URI`, `ACTIVITY_MONGO_URI` và `ANALYTICS_MONGO_URI` với database tương ứng. Đồng bộ `TASK_REPORTS_DB` với tên Analytics DB nếu kiểm thử thêm luồng báo cáo. Dùng tài khoản và cơ sở dữ liệu của cùng môi trường để `projectId` và membership khớp với task. Giữ các URI có thông tin đăng nhập trong file riêng của BE. Biến cùng tên trong PowerShell được ưu tiên hơn `--env-file`. [Cấu hình kết nối Board](../group-work-backend/board-service/src/app.module.ts) · [TaskStore](../group-work-backend/board-service/src/modules/tasks/task-store.service.ts) · [Ưu tiên biến Compose](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)

### 2.2 Chạy Docker và FE

Mở Docker Desktop rồi chạy từ thư mục `group-work-backend` để `build.context` trỏ đúng các service.

```powershell
Set-Location 'D:\ÔN TẬP\WEBNC\group-work-backend'
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml config --quiet
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml up -d --build
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml ps -a
Invoke-RestMethod 'http://localhost:3000/health'
Invoke-RestMethod 'http://localhost:3002/health'
```

MongoDB local vẫn có thể chạy do các phụ thuộc trong Compose. Board dùng URI được truyền vào `WORK_MONGO_URI`. Để kiểm thử bằng MongoDB local, dùng hai file Compose với cấu hình local mặc định để Work chạy trên replica set `rs0`. Nếu dùng stack fixture riêng ở cổng `13000`, đặt cả `base_url` của Postman và `VITE_API_URL` về cổng đó. Lấy tài khoản, project và task từ đúng stack. [Compose Work](../group-work-backend/docker-compose.work.yml) · [Stack và tài khoản Postman](../group-work-backend/huong_dan_test_be_postman.md)

Đặt dòng sau trong `group-work-frontend/.env.local`. Trình duyệt gọi Gateway qua địa chỉ cổng đã publish. Vite đưa biến `VITE_*` vào mã client, nên URI Atlas và mật khẩu thuộc cấu hình BE. Khởi động lại Vite sau khi đổi URL. [Biến mẫu FE](.env.example) · [Biến môi trường Vite](https://vite.dev/guide/env-and-mode.html)

```dotenv
VITE_API_URL=http://localhost:3000
```

```powershell
Set-Location 'D:\ÔN TẬP\WEBNC\group-work-frontend'
npm ci
npm run dev
```

### 2.3 Xác nhận đường ghi trước khi làm UI

1. Import `postman_collection.json`, đặt `base_url=http://localhost:3000` cho stack Atlas ở trên, đăng nhập qua mục **1.2** và lấy `project_id` từ một dự án `ACTIVE` của tài khoản. Tạo task thử qua mục **7.1** hoặc dùng task đang ở `TODO`/`IN_PROGRESS`. Lấy `task_id` và `task_version` từ phản hồi. Dùng ID thật của stack thay cho ID fixture trong hướng dẫn. [Postman collection](../group-work-backend/postman_collection.json) · [Hướng dẫn Postman checklist và nhãn](../group-work-backend/huong_dan_postman_work_checklist_nhan_binh_luan_loc_task.md)
2. Trong thư mục **8. Work - Checklist, nhãn, bình luận và lọc task**, đọc rồi thêm một mục, đánh dấu hoàn thành, tạo nhãn và gắn nhãn vào task. Lấy phiên bản mới nhất sau mỗi lần ghi và đọc lại task. Thử tạo trùng tên để thấy `409 LABEL_NAME_CONFLICT`. Board có Swagger tại `http://localhost:3002/docs`. Các request nghiệp vụ đi qua Gateway và mang Bearer token. [Định tuyến Gateway](../group-work-backend/api-gateway/src/proxy.controller.ts)
3. Trên Atlas Data Explorer, kiểm tra `tasks.checklistItems`, `tasks.labelIds`, `tasks.version` và nhãn trong `project_labels`. Tìm `CHECKLIST_ITEM_ADDED`, `CHECKLIST_ITEM_TOGGLED` và `LABELS_UPDATED` trong `task_history` theo `taskId`, đối chiếu `actorId` và `occurredAt`. Khi lọc task, dùng đúng kiểu BSON cho `projectId` và `_id` của bản ghi. Gửi DELETE nhãn rồi đọc task để xác nhận task còn và chỉ mất ID nhãn vừa xóa. [Checklist service](../group-work-backend/board-service/src/modules/tasks/checklist.service.ts) · [Labels service](../group-work-backend/board-service/src/modules/labels/labels.service.ts) · [TaskStore](../group-work-backend/board-service/src/modules/tasks/task-store.service.ts)
4. Nếu health lỗi hoặc không thấy dữ liệu trên Atlas, chạy `docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml logs --tail 100 api-gateway board-service workspace-service`. Đối chiếu database trong URI, IP Access List, DNS SRV/TLS và quyền database user. Nếu GET được nhưng ghi báo lỗi transaction, kiểm tra Board đang dùng Atlas hay MongoDB local và local đã có primary của `rs0` chưa. [Xử lý lỗi kết nối Atlas](https://www.mongodb.com/docs/atlas/troubleshoot-connection/)

## 3. Hợp đồng API và phân quyền

Các đường dẫn bên dưới có tiền tố `/api/work/projects/:projectId`. Dùng Axios sẵn có để gắn JWT và làm mới phiên. Đọc payload bằng `unwrapData(response.data)`, trừ DELETE nhãn xác nhận bằng `response.status === 204`. Dùng `skipToast: true` ở các thao tác có lỗi hiển thị trong form. [Axios](src/utils/axios.js) · [Tiện ích response](src/features/shared/types/api.ts) · [Định dạng lỗi Board](../group-work-backend/board-service/src/common/filters/http-exception.filter.ts)

| Request | Dữ liệu gửi | Phản hồi thành công |
| --- | --- | --- |
| `GET /tasks/:taskId` | — | `200` chi tiết gồm `status`, `createdBy`, `assigneeId`/`assigneeIds`, `labelIds` và `version`. |
| `GET /tasks/:taskId/checklist` | — | `200` với `{ items, progress: { completed, total, percent }, version }`. |
| `POST /tasks/:taskId/checklist` | `{ title, version }` | `201` với toàn bộ checklist, tiến độ và phiên bản task. Mục mới bắt đầu với `completed: false`. |
| `PATCH /tasks/:taskId/checklist/:itemId` | `{ version, title }` hoặc `{ version, completed }`. Có thể gửi cả hai trường. | `200` với toàn bộ checklist, tiến độ và phiên bản task. |
| `DELETE /tasks/:taskId/checklist/:itemId?version=4` | `version` ở query. | `200` với toàn bộ checklist, tiến độ và phiên bản task. |
| `GET /labels?page=1&limit=100` | `limit` tối đa 100 mỗi trang. | `200` với `{ items, meta }`. Đọc đến hết `meta.totalPages` khi tải danh mục dùng chung. |
| `POST /labels` | `{ name, color? }` | `201` với bản ghi nhãn, có `id`, `projectId`, `name`, `color` và trường theo dõi người/thời điểm. |
| `PATCH /labels/:labelId` | `{ name?, color? }`. Gửi ít nhất một trường. | `200` với bản ghi nhãn mới theo cùng ID. |
| `DELETE /labels/:labelId` | — | `204 No Content`. BE gỡ nhãn khỏi các task chưa bị xóa, tăng phiên bản của các task bị ảnh hưởng và ghi lịch sử. |
| `PUT /tasks/:taskId/labels` | `{ version, labelIds }`. Mảng gồm tối đa 100 ID nhãn của dự án. Gửi `[]` để gỡ hết. | `200` với `{ labelIds, version }`. API thay thế toàn bộ tập nhãn của task. |
| `GET /tasks/:taskId/history?page=1&limit=20` | — | `200` với `{ items, meta }`. Mỗi mốc có `action`, `version`, `actorId` và `occurredAt`. |

Mục checklist có `id`, `title`, `completed`, `createdBy`, `createdAt`, `updatedBy`, `updatedAt`. Tiêu đề dài tối đa 200 ký tự sau khi trim, mỗi task có tối đa 100 mục. Tên nhãn dài tối đa 100 ký tự sau khi trim. Màu theo định dạng `#RRGGBB`, mặc định `#3B82F6`. `version` dùng chung trên task và là số nguyên dương. Ghi cùng giá trị có thể trả lại phiên bản hiện tại. [Checklist controller](../group-work-backend/board-service/src/modules/tasks/checklist.controller.ts) · [Checklist DTO](../group-work-backend/board-service/src/modules/tasks/checklist.dto.ts) · [Labels controller](../group-work-backend/board-service/src/modules/labels/labels.controller.ts) · [Label DTO](../group-work-backend/board-service/src/modules/labels/label.dto.ts) · [Task DTO](../group-work-backend/board-service/src/modules/tasks/task.dto.ts)

| Thao tác | Quy tắc FE |
| --- | --- |
| Xem checklist và danh mục nhãn | Thành viên có quyền xem dự án, kể cả Viewer. Dự án đã đóng vẫn hiển thị dữ liệu ở chế độ chỉ xem. |
| Thêm, sửa, xóa, đánh dấu mục checklist | Dự án `ACTIVE`, task `TODO` hoặc `IN_PROGRESS`. Owner sửa được task đủ điều kiện. Member sửa được task đang được giao cho mình hoặc task chưa giao do mình tạo. Dùng chung điều kiện vai trò, người phụ trách và trạng thái từ `taskPermissions`, rồi tính quyền checklist riêng theo kiểm tra của `ChecklistService`. |
| Gắn/gỡ nhãn trên task | Cùng điều kiện vai trò, người phụ trách và trạng thái task. Dùng `canWriteTasks` hiện có vì endpoint gắn nhãn có `task.update`. Khóa thao tác khi dự án chưa xác nhận `ACTIVE`. |
| Tạo, sửa, xóa nhãn dự án | Dùng quyền `label.manage` của membership dự án. Owner có quyền mặc định. Guard BE cũng xét `label.manage` nếu quyền này được cấp qua vai trò tùy chỉnh. Quyền này độc lập với quyền sửa task. FE chỉ bật quản lý khi dự án đã xác nhận `ACTIVE`. |

Chờ kết quả membership trước khi bật các nút ghi. BE luôn quyết định quyền cuối cùng. FE áp dụng chế độ chỉ xem cho cả checklist và nhãn khi dự án đã đóng. Checklist có thêm kiểm tra `ACTIVE` ở BE. Với nhãn, kiểm thử việc khóa ghi trên UI khi dự án đã đóng. [Quyền sửa task](../group-work-backend/board-service/src/modules/tasks/task-permissions.ts) · [Guard dự án](../group-work-backend/board-service/src/common/guards/project-membership.guard.ts) · [Quyền dự án Workspace](../group-work-backend/workspace-service/src/projects/project-permissions.constants.ts)

## 4. Giao diện checklist và tiến độ

1. Mở chi tiết task, tải `GET /tasks/:taskId/checklist` theo `projectId` và `taskId`. Phần checklist có trạng thái đang tải, lỗi với **Thử lại**, rỗng **Chưa có checklist** và có dữ liệu. Chỉ hiện trạng thái rỗng khi GET thành công và `total === 0`. Nếu tải thất bại sau khi đã có dữ liệu, giữ số liệu vừa đọc kèm thông báo tải lại.
2. Khi có mục, hiển thị **Tiến độ checklist**, ví dụ **2/3 mục đã xong · 66%**, kèm thanh tiến độ có nhãn cho trình đọc màn hình. Dùng `progress.percent` do BE trả về. Khi đủ 100%, hiện dòng giải thích ở đầu kế hoạch. Mọi thao tác duyệt và nộp kết quả tiếp tục qua phần **Kết quả**. [Cách BE tính tiến độ](../group-work-backend/board-service/src/modules/tasks/checklist.service.ts)
3. Với người có quyền, đặt ô **Thêm mục**, nút **Sửa**, **Xóa** và checkbox trên mỗi dòng. Sửa tên tại dòng với **Lưu/Hủy**. Checkbox gửi `completed: true` hoặc `false` đúng với trạng thái người dùng vừa chọn. Xóa dùng xác nhận có tên mục. Tất cả thao tác có trạng thái đang lưu, chặn gửi lặp và giữ nội dung đang nhập khi báo lỗi. Dùng label của checkbox, tên truy cập cho nút chỉ có biểu tượng và `role="alert"` cho lỗi.
4. Khi API ghi thành công, thay `items` và `progress` theo phản hồi. Cập nhật `version` trong chi tiết và luồng làm mới dữ liệu task theo mục 6. Lịch sử hiện người và thời điểm với nhãn tiếng Việt cho `CHECKLIST_ITEM_ADDED`, `CHECKLIST_ITEM_UPDATED`, `CHECKLIST_ITEM_TOGGLED` và `CHECKLIST_ITEM_DELETED`.
5. API chi tiết task, Kanban và List hiện thiếu số liệu checklist. Giai đoạn này, thẻ Kanban và cột Checklist trong List dùng kết quả đã tải cho task theo khóa dự án/task và phiên bản đã xác nhận. Với task chưa tải hoặc dữ liệu đã cũ, List cho mở chi tiết để xem, còn thẻ Kanban ẩn số đếm. Cách này giữ việc đọc checklist theo task được mở và tránh gọi một GET cho mỗi thẻ khi tải bảng. Nếu sau này cần hiển thị tiến độ của toàn bộ thẻ ngay lần tải đầu, bổ sung `checklistProgress` vào hợp đồng đọc Kanban/List trước. [Chi tiết task](../group-work-backend/board-service/src/modules/tasks/tasks.service.ts) · [Dữ liệu dòng task](../group-work-backend/board-service/src/modules/tasks/task-row.ts) · [Dữ liệu Kanban](../group-work-backend/board-service/src/modules/kanban/kanban.store.ts)

## 5. Giao diện danh mục nhãn và nhãn trên task

### 5.1 Quản lý nhãn trong Cài đặt dự án

- Đặt danh mục dùng chung trong `ProjectContext`, có trạng thái tải, lỗi và hàm tải lại riêng để lỗi danh mục hiển thị độc lập với danh sách thành viên. Nạp đủ trang theo `meta.totalPages`. Tại tab **Nhãn**, hiển thị spinner khi tải lần đầu, **Dự án chưa có nhãn** khi tải thành công với danh sách rỗng, và **Thử lại** khi lỗi. Dùng cùng nguồn danh mục cho Settings, form task, thẻ, List và bộ lọc.
- Form **Tạo nhãn/Sửa nhãn** có tên và màu. Kiểm tra tên bắt buộc, độ dài và màu trước khi gửi. Có thể báo trùng sớm trên danh mục đã tải đủ. So sánh theo quy tắc BE gồm trim, gộp khoảng trắng liên tiếp, chuẩn hóa Unicode NFC, chuyển chữ thường rồi chuẩn hóa NFC lại. Khi sửa, loại ID của chính nhãn khỏi phép so sánh. Máy chủ quyết định cuối cùng để xử lý hai người cùng tạo. Khi nhận `409 LABEL_NAME_CONFLICT`, đặt lỗi “Tên nhãn đã tồn tại trong dự án.” ngay dưới ô tên, đưa focus về ô đó và giữ tên/màu đã nhập. [Chuẩn hóa tên và index duy nhất](../group-work-backend/board-service/src/modules/labels/labels.service.ts)
- Khi xóa, hiện tên nhãn và nội dung “Nhãn này sẽ được gỡ khỏi các công việc đang sử dụng. Các công việc vẫn được giữ lại.” Có nút **Hủy** và **Xóa nhãn**. Chờ `204` rồi cập nhật danh mục, tải lại task bị ảnh hưởng và bỏ ID nhãn đã xóa khỏi bộ lọc đang chọn. Nếu đang đổi dự án, reset form và xác nhận theo `activeProjectId`. Bảo đảm tab **Nhãn** lấy đúng dự án từ Context, kể cả khi Settings đang đồng bộ bộ chọn dự án.
- Sau khi tạo hoặc sửa, dùng đối tượng BE trả về để cập nhật danh mục theo ID và tải lại khi cần. Việc đổi tên/màu hiển thị ngay trên các chip dùng chung. Nếu ghi đã thành công nhưng tải lại lỗi, giữ dữ liệu đã xác nhận và cung cấp nút tải lại danh mục.

### 5.2 Gắn và gỡ nhiều nhãn trên công việc

- Giữ điểm thao tác trong form **Tạo công việc** và **Chỉnh sửa** hiện có. Tách phần chọn nhãn để dùng chung, hiển thị tên và màu của các lựa chọn, có tìm theo tên và nút bỏ chọn. Phân biệt **Đang tải nhãn**, **Dự án chưa có nhãn**, **Không tìm thấy nhãn phù hợp**, lỗi tải và **Chưa có nhãn** trên task. Khi đang tải hoặc lỗi, khóa thay đổi lựa chọn và giữ `labelIds` đã biết. Các trường task khác vẫn có thể lưu nếu tập nhãn chưa được sửa.
- Giữ lựa chọn nhãn ở dạng danh sách ID duy nhất. Chỉ gọi PUT nếu tập ID đổi. Khi tạo task, gọi POST task trước, rồi dùng ID và `version` vừa nhận để gửi PUT nhãn. Nếu PUT lỗi, giữ task đã tạo và bản nháp, lần lưu sau tiếp tục từ bước còn thiếu. Khi chỉnh sửa nhiều trường, dùng phiên bản trả về từ bước ghi trước cho bước gắn nhãn kế tiếp. [Luồng lưu task hiện có](src/features/work-task/taskRequests.js)
- Kết quả `{ labelIds, version }` được hợp nhất vào task. Hiển thị chip tên/màu trong chi tiết, Kanban và List theo ID. Nếu gặp ID chưa có trong danh mục trong lúc tải lại, hiện trạng thái nhãn chưa xác định cho đến khi đối chiếu xong. Nếu nhãn biến mất khi đang sửa, đánh dấu lựa chọn không còn hợp lệ, tải lại danh mục và task rồi để người dùng rà lại trước khi lưu. Dùng lại bộ lọc nhãn hiện có, đối chiếu theo ID để nhãn đổi tên tiếp tục lọc đúng. Lịch sử hiển thị `LABELS_UPDATED` và `LABEL_REMOVED`.

## 6. Đồng bộ dữ liệu, phiên bản và lỗi

1. Sau khi mở chi tiết, đối chiếu phiên bản từ GET checklist với chi tiết task đang giữ trước khi bật thao tác ghi. Nếu hai phiên bản lệch, đọc lại snapshot cần thiết để lấy cả quyền, trạng thái và dữ liệu mới nhất. Khi đóng hoặc chuyển task, dự án hay tài khoản, hủy GET cũ và bỏ qua phản hồi đến muộn ngoài phạm vi đang mở.
2. Trong cùng chi tiết, dùng chung trạng thái bận cho các thao tác ghi theo `version`, gồm checklist, sửa task, gắn nhãn và các thao tác đổi trạng thái liên quan. Chỉ hợp nhất các trường nhận được từ phản hồi theo đúng task. Dùng luồng cập nhật chi tiết và `refreshBoard`/`boardRevision` trong Context để đồng bộ bảng, List và lịch sử. Tách dữ liệu tiến độ đã tải khỏi đối tượng thẻ vì phản hồi bảng chưa chứa checklist.
3. Khi xóa nhãn dự án, phản hồi 204 xác nhận việc xóa nhưng không cung cấp danh sách task hoặc phiên bản mới. Tải lại bảng/List và chi tiết task đang mở có liên quan. Với form đang nhập, giữ bản nháp, tải snapshot mới và yêu cầu xác nhận lại tập nhãn nếu có khác biệt. Đọc lại lịch sử khi `version` thay đổi. [Luồng đồng bộ trong Context](src/app/pages/projects/context/ProjectContext.jsx) · [BE gỡ nhãn và cập nhật phiên bản](../group-work-backend/board-service/src/modules/tasks/task-store.service.ts)

| Phản hồi | Xử lý trên FE |
| --- | --- |
| `409 TASK_VERSION_CONFLICT` | Đọc mã qua `errorCode` và `detail.currentVersion` để chẩn đoán. Tải lại task và checklist hoặc danh mục liên quan. Giữ tên mục/danh sách nhãn đang sửa. Hiện dữ liệu mới, đối chiếu mục hoặc tập nhãn đã đổi rồi cho người dùng xác nhận lần lưu tiếp theo. |
| `409 LABEL_NAME_CONFLICT` | Báo trùng tại ô tên trong cả form tạo và sửa nhãn. Giữ tên và màu đã nhập. |
| `409 CHECKLIST_LIMIT_REACHED` | Hiển thị “Công việc đã có tối đa 100 mục checklist.” Tải lại checklist nếu dữ liệu đang cũ. |
| `409 PROJECT_NOT_ACTIVE`, `409 TASK_STATE_CONFLICT`, `403` | Tải lại quyền, dự án hoặc chi tiết tùy lỗi. Khóa thao tác khi quyền hoặc trạng thái không còn cho phép, giữ phần dữ liệu xem được. Với lỗi trạng thái, dùng thông báo theo ngữ cảnh checklist/nhãn thay cho thông báo kéo thả. |
| `404` | Nếu task còn, tải lại checklist hoặc danh mục để tìm mục/nhãn vừa mất. Nếu task đã bị xóa hoặc không thuộc dự án, hiển thị lỗi chi tiết và làm mới danh sách. |
| `400`, `401` | Đưa lỗi dữ liệu về trường liên quan. Nếu phiên hết hạn sau bước refresh của Axios, dùng luồng đăng nhập chung. |
| Mất mạng, timeout hoặc `5xx` khi ghi | Giữ bản nháp và đọc lại dữ liệu trước khi cho gửi lại, vì MongoDB có thể đã ghi trước khi phản hồi bị gián đoạn. Đặc biệt kiểm tra thao tác thêm mục để tránh tạo hai mục. |

## 7. Thứ tự triển khai dự kiến

| Bước | Việc cần làm | Điểm bàn giao | Ước lượng |
| --- | --- | --- | --- |
| 1 | Chạy Docker, nối Work DB vào Atlas và chạy bộ request Postman cho checklist/nhãn. | Xác nhận mã HTTP, cấu trúc lỗi, `version` và các bản ghi thực trên Atlas. | 0,5 ngày |
| 2 | Bổ sung wrapper API, quyền và trạng thái tải danh mục trong Context. | API dùng qua Gateway. Các màn hình dùng cùng danh mục và quyền theo dự án. | 0,5 ngày |
| 3 | Làm `TaskChecklist`, trạng thái và tiến độ. Nối cập nhật `version` và lịch sử. | Thêm/sửa/xóa/đánh dấu lưu được khi mở chi tiết từ Kanban và List. | 1 ngày |
| 4 | Hoàn thiện tab quản lý nhãn và phần chọn nhiều nhãn trong form task. | CRUD danh mục, báo trùng tại ô tên, gắn/gỡ nhãn và đồng bộ các chip. | 1 ngày |
| 5 | Kiểm thử xung đột, phân quyền, tải/rỗng/lỗi và hồi quy luồng lưu task. | Chạy Vitest, build FE và kiểm tra từ trình duyệt đến Atlas. | 0,5–1 ngày |

Tổng ước lượng **3,5–4 ngày làm việc** khi stack Docker và quyền truy cập Atlas đã sẵn sàng.

## 8. Kiểm thử và tiêu chí nghiệm thu

Chuẩn bị hai dự án `ACTIVE` có dữ liệu riêng để thử cô lập danh mục và tạo cùng tên ở hai dự án. Dùng thêm một dự án đã đóng để thử chế độ chỉ xem. Trong dự án chính, dùng Owner, hai Member, Viewer, một task `TODO` chưa giao do Member tạo, một task đã giao, một task `REVIEW` hoặc `DONE` và hai nhãn để thử gắn đồng thời.

| Ca kiểm thử | Kết quả cần thấy |
| --- | --- |
| Checklist rỗng, thêm ba mục, đánh dấu hai mục | Hiển thị “Chưa có checklist” khi rỗng. Sau khi đánh dấu, hiển thị `2/3` và `66%` đúng phản hồi API. Mở lại chi tiết hoặc tải lại trang có dữ liệu đã lưu. |
| Sửa tên, bỏ đánh dấu và xóa mục cuối | Hiển thị nội dung mới cùng số đếm chính xác. Lịch sử có người/thời điểm và hành động tương ứng. Checklist rỗng sau khi xóa hết. |
| Đánh dấu đủ 100% | Hiển thị dòng giải thích về nghiệm thu. So sánh `status`, `completedAt`, `approvedAt` trước/sau, cả ba giữ nguyên. Khu vực Kết quả vẫn theo quy trình riêng. |
| Nhãn tải chậm, rỗng, lỗi, hoặc có hơn 100 mục trong danh mục | Hiển thị đúng trạng thái, cho thử lại và có thể tìm nhãn từ các trang tiếp theo. Đổi dự án khi đang tải rồi kiểm tra danh mục khớp dự án mới. |
| Tạo nhãn trùng hoặc đổi tên thành tên đã có | Thử “Tài liệu” và “  TÀI   LIỆU  ”, kể cả Unicode NFD. Báo trùng ngay tại ô tên. Hai dự án khác nhau tạo được cùng tên. |
| Gắn hai nhãn, gỡ một nhãn, gỡ hết | Kiểm tra body PUT gửi toàn bộ tập được chọn, kể cả `[]`. Chip trong chi tiết, Kanban và List phản ánh kết quả đã lưu. |
| Đổi màu/tên và xóa nhãn đã gắn vào hai task | Hai task hiển thị tên/màu mới theo cùng ID. Sau DELETE 204, cả hai task vẫn mở được và chỉ mất nhãn bị xóa, lịch sử có `LABEL_REMOVED`. |
| Hai tab sửa cùng task hoặc xóa nhãn khi tab kia đang chỉnh sửa | Tab dùng phiên bản cũ nhận lỗi hoặc bị yêu cầu tải lại. Bản nháp còn, dữ liệu mới được đối chiếu trước lần lưu tiếp theo. |
| Phân quyền và giới hạn | Owner, Member được giao và Member tự tạo task chưa giao có thao tác phù hợp. Member khác và Viewer chỉ xem task đó. Kiểm tra quyền quản lý danh mục riêng, dự án đã đóng, task đang duyệt/đã hoàn thành, tiêu đề dài quá giới hạn và mục checklist thứ 101. |
| Lỗi PUT nhãn sau khi POST tạo task thành công | Form cho tiếp tục với task đã tạo. Sau lần thử lại chỉ có một task và tập nhãn được lưu đúng. |
| Tải lại trang và khởi động lại Board | Dữ liệu checklist/nhãn vẫn có qua Gateway. Đối chiếu `tasks`, `project_labels` và `task_history` trong đúng Work DB trên Atlas. |

Dùng Vitest và Testing Library hiện có để bao phủ các hồi quy dễ xảy ra. Ưu tiên ca checklist 100% và checkbox gửi boolean, DELETE mục dùng query `version`, lỗi trùng tên giữ form, lỗi PUT sau khi tạo task, và phản hồi danh mục cũ đến sau khi đổi dự án. Có thể mở rộng các test quyền và luồng tạo task đã có rồi chạy các lệnh sau từ FE. [Test quyền và lưu task hiện có](src/features/kanban/components/TaskDetailPermissions.test.tsx) · [Test tạo task từ Kanban](src/features/kanban/createIssue.test.tsx) · [Ca tích hợp phía BE](../group-work-backend/board-service/test/integration/work-tasks.test.cjs)

```powershell
npm test
npm run build
```
