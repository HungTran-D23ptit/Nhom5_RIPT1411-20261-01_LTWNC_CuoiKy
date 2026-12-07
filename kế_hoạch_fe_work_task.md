# Kế hoạch FE Work Task — Tạo, xem, sửa và phân công công việc

| Đầu việc | Kết quả cần có trên FE |
|---|---|
| Tạo, xem và sửa task | Một form dùng chung cho tạo và sửa, một màn hình chi tiết mở được từ các trang dự án. Hiển thị đủ tên, mô tả, trạng thái, ưu tiên, người phụ trách, ngày bắt đầu, hạn hoàn thành, nhãn và phụ thuộc. Kiểm tra `dueDate >= startDate` và giữ bản nháp khi xung đột phiên bản. |
| Phân công và bàn giao | Owner chọn người đủ điều kiện, Member tự nhận trong trường hợp được phép. Chi tiết hiển thị người đang phụ trách và thời điểm được giao. Lịch sử hiển thị người trước, người sau, người thực hiện và thời điểm bàn giao. |

Kế hoạch bám theo controller, DTO và service trong mã nguồn hiện tại. `TasksService.create()` mặc định giao task cho người tạo và cho phép Owner truyền `assigneeId`. Xác nhận hành vi này qua Gateway ở bước đầu vì tài liệu BE cũ mô tả Member tạo task chưa giao. [Kế hoạch BE Work Task](../group-work-backend/kế_hoạch_work_task_api.md) · [TasksService](../group-work-backend/board-service/src/modules/tasks/tasks.service.ts) · [Mẫu kế hoạch Kanban](kế_hoạch_fe_work_kanban.md) · [Mẫu kế hoạch tổng quan](kế_hoạch_fe_work_dashboard_tong_quan.md)

## 1. Hiện trạng và điểm cần sửa

| Điểm tích hợp | Công việc FE |
|---|---|
| [PlaneIssueModal](src/app/pages/projects/components/PlaneIssueModal.jsx) và [PlanePeekOverview](src/app/pages/projects/components/PlanePeekOverview.jsx) | Hai vỏ giao diện đang lặp trường và logic lưu. Rút phần trường và kiểm tra dữ liệu vào `TaskForm`. Dùng chung nội dung chi tiết khi chuyển giữa xem nhanh, modal và toàn màn hình. |
| [PlaneLayout](src/app/pages/projects/layout/PlaneLayout.jsx) | Đã hỗ trợ link dạng `/projects/:projectId/kanban?task=:taskId`. Tái sử dụng phần tải chi tiết cho cả luồng mở bằng thẻ Kanban, List, My Tasks và lịch. Sửa điều kiện phụ thuộc vào việc task đã có trong mảng thẻ Kanban. |
| [ProjectContext](src/app/pages/projects/context/ProjectContext.jsx) | `createIssue` đang tạo trước rồi gọi phân công. Chuyển người nhận hợp lệ vào POST tạo. `updateIssue` đang cập nhật UI trước, lấy `version` từ dữ liệu bảng và chỉ gửi một phần trường. Dùng bản chi tiết làm dữ liệu gốc cho chỉnh sửa, lưu xong mới đồng bộ. |
| [board.api.js](src/api/board.api.js) và [api/work](src/api/work/index.js) | Tái sử dụng API tạo, chi tiết, cập nhật, giao việc, đặt vị trí và API phụ thuộc/gia hạn. Bổ sung wrapper lịch sử, cập nhật nhãn của task và lịch dự án. |
| [useKanbanPermissions](src/features/kanban/hooks/useKanbanPermissions.js) | Tái sử dụng kết quả `/members/me` cho quyền hiệu lực. Bổ sung kiểm tra theo từng task và từng thao tác. `ProjectContext` cần giữ `role` và `roleName` riêng để lọc chính xác người nhận khi dự án có vai trò tùy chỉnh. |
| [WorkTaskPanel](src/app/pages/projects/components/WorkTaskPanel.jsx) và [CalendarPage](src/app/pages/projects/CalendarPage.jsx) | Gắn lại các phần gia hạn và phụ thuộc đã có trong `WorkTaskPanel` vào chi tiết dùng chung, áp dụng quyền từng thao tác. Lịch hiện lấy từ thẻ Kanban đã nạp. Thay nguồn dữ liệu lịch bằng API theo dự án và theo khoảng ngày đang xem. |

## 2. Kết nối Docker, Gateway và MongoDB Atlas

```mermaid
flowchart LR
  FE[React và Vite trên trình duyệt] -->|HTTP và Bearer token| GW[Gateway trong Docker cổng 3000]
  GW -->|/api/work| BOARD[Board Service]
  GW -->|/api/projects| WS[Workspace Service]
  GW -->|/api/auth| AUTH[Auth Service]
  BOARD -->|Xác minh thành viên| WS
  BOARD -->|Task và lịch sử| ATLAS[(MongoDB Atlas)]
  WS --> ATLAS
  AUTH --> ATLAS
```

### 2.1 Chuẩn bị Atlas và cấu hình BE

1. Chọn cluster và các database dành cho dev/test. Tạo database user cho các service với quyền đọc/ghi phù hợp trên database cần dùng. Board cần chạy được bước tạo index và điền mã, phiên bản cho dữ liệu task cũ khi khởi động. Thêm IP đi ra Internet của máy chạy Docker vào Atlas IP Access List. Lấy chuỗi kết nối từ **Connect → Drivers** và mã hóa ký tự đặc biệt trong thông tin đăng nhập đặt trong URI. [Kết nối Atlas](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/) · [Xử lý lỗi kết nối Atlas](https://www.mongodb.com/docs/atlas/troubleshoot-connection/)
2. Tạo `group-work-backend/.env.atlas` từ cấu hình dev đang dùng hoặc `.env.example`. Ví dụ dưới đây dùng năm database trên cùng cluster dev. Thay các giá trị trong dấu `< >` bằng cấu hình Atlas thực tế và giữ các biến hiện có cho JWT, nội bộ và dịch vụ phụ trợ. Tên database trong URI là dữ liệu thực mà service sẽ dùng.

   ```dotenv
   AUTH_MONGO_URI=mongodb+srv://<auth-user>:<encoded-password>@<cluster>/ptit_groupwork_auth?retryWrites=true&w=majority
   WORKSPACE_MONGO_URI=mongodb+srv://<workspace-user>:<encoded-password>@<cluster>/ptit_groupwork_workspace?retryWrites=true&w=majority
   WORK_MONGO_URI=mongodb+srv://<board-user>:<encoded-password>@<cluster>/ptit_groupwork_work?retryWrites=true&w=majority
   ACTIVITY_MONGO_URI=mongodb+srv://<activity-user>:<encoded-password>@<cluster>/ptit_groupwork_activity?retryWrites=true&w=majority
   ANALYTICS_MONGO_URI=mongodb+srv://<analytics-user>:<encoded-password>@<cluster>/ptit_groupwork_analytics?retryWrites=true&w=majority
   TASK_REPORTS_DB=ptit_groupwork_analytics
   ```

   Nếu kiểm thử ràng buộc task với snapshot báo cáo, `TASK_REPORTS_DB` phải trùng database trong `ANALYTICS_MONGO_URI`, trên cùng deployment với `WORK_MONGO_URI`. Board dùng kết nối Work để đọc collection `reports`, nên database user của Board cần quyền đọc ở database tương ứng. Compose có thể lấy giá trị từ biến PowerShell trước `.env.atlas`. Khi nghi sai database, kiểm tra tên biến đang có trong shell và dùng một phiên PowerShell sạch để khởi động. Giữ URI và thông tin đăng nhập trong file cấu hình riêng của BE. [Compose chính](../group-work-backend/docker-compose.yml) · [Compose Work](../group-work-backend/docker-compose.work.yml) · [Thứ tự ưu tiên biến Docker Compose](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)

3. Chạy từ `group-work-backend`. Các `build.context` trong Compose dùng đường dẫn tương đối từ repo BE.

   ```powershell
   Set-Location 'D:\ÔN TẬP\WEBNC\group-work-backend'
   docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml config --quiet
   docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml up -d --build
   docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml ps -a
   Invoke-RestMethod 'http://localhost:3000/health'
   Invoke-RestMethod 'http://localhost:3002/health'
   ```

   MongoDB local vẫn có thể khởi động vì cấu hình Compose giữ các phụ thuộc container. Board kết nối theo `WORK_MONGO_URI`. Analytics lưu báo cáo theo `ANALYTICS_MONGO_URI`. Muốn dùng bộ dữ liệu local, chạy hai file Compose với các biến URI không được đặt trong shell hoặc file môi trường của lần chạy đó để nhận mặc định local và replica set `rs0`. Task và lịch sử được ghi trong cùng transaction. [Yêu cầu triển khai MongoDB cho transaction](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/)

### 2.2 Chạy FE và kiểm tra môi trường

Đặt trong `group-work-frontend/.env.local`. Browser gọi địa chỉ Gateway mà máy người dùng truy cập được. Vite đưa các biến `VITE_*` vào mã client, nên biến dưới đây chỉ chứa URL Gateway. Khởi động lại Vite sau khi đổi URL. [Cấu hình Vite của repo](src/configs/auth.config.js) · [Biến môi trường của Vite](https://vite.dev/guide/env-and-mode.html)

```dotenv
VITE_API_URL=http://localhost:3000
```

```powershell
Set-Location 'D:\ÔN TẬP\WEBNC\group-work-frontend'
npm ci
npm run dev
```

- Đăng nhập bằng tài khoản thuộc môi trường đang chạy. Dùng một dự án `ACTIVE` có Owner, hai Member, một Viewer và một nhãn. Cùng `projectId` phải dùng được ở Workspace và Work. Với stack kiểm thử `13000`, đổi `VITE_API_URL` và dùng tài khoản của stack đó. [Hướng dẫn Postman và stack test](../group-work-backend/huong_dan_test_be_postman.md)
- Trong Postman hoặc DevTools → Network, kiểm tra lần lượt `GET /api/projects/:projectId/members/me?includeProjectStatus=true&requireExistingProject=true`, `GET /api/projects/:projectId/members`, `GET /api/work/projects/:projectId/tasks?limit=1`. Tra controller trên Swagger Board tại `http://localhost:3002/docs`. Gửi các request nghiệp vụ qua Gateway để xác thực và định tuyến đúng.
- Chạy thử POST tạo task, đọc chi tiết, PATCH giao cho một Member khác, rồi đọc lịch sử. Trong Atlas Data Explorer, tìm task theo `code` hoặc `_id`, đối chiếu `tasks.version`, `assigneeId`, `assignedAt` với bản ghi `task_history` theo `projectId` và `taskId`. Cặp bản ghi này xác nhận đường ghi thực tế, kể cả khi `/health` đã trả `200`.
- Nếu Gateway trả `401`, kiểm tra phiên đăng nhập và stack. Nếu `403`, kiểm tra membership và quyền hiệu lực. Nếu Board báo lỗi kết nối hoặc trả `503`/`504`, xem `docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml logs --tail 100 board-service workspace-service` từ repo BE. Kiểm tra Atlas IP Access List, DNS SRV/TLS và quyền database user. Nếu API có dữ liệu nhưng Data Explorer rỗng, đối chiếu cluster, database trong `WORK_MONGO_URI` và `projectId`. [Xử lý lỗi kết nối Atlas](https://www.mongodb.com/docs/atlas/troubleshoot-connection/)

## 3. Hợp đồng API để triển khai FE

Với nhóm Work, các đường dẫn dưới đây nối sau `/api/work/projects/:projectId`. Nhóm Workspace dùng đường dẫn đầy đủ trong bảng. Dùng `utils/axios.js` để gắn Bearer token và xử lý làm mới phiên. Đọc `unwrapData(response.data)` từ envelope `status`, `success`, `message`, `data`. Với request có thông báo lỗi riêng trong form, dùng `skipToast: true` và đọc `error.status`, `error.detail?.code`, `error.detail?.currentVersion`. [Axios dùng chung](src/utils/axios.js) · [Tiện ích response](src/features/shared/types/api.ts)

| Mục đích | Request | Dữ liệu gửi và nhận |
|---|---|---|
| Tạo task | `POST /tasks` | `{ title, description?, priority?, startDate, dueDate, assigneeId? }`. Trả `201`, có `id`, `code`, `status: TODO`, `version: 1`, người nhận và thời điểm giao. Bỏ trống `assigneeId` thì backend dùng người tạo. |
| Xem chi tiết | `GET /tasks/:taskId` | Task đầy đủ, gồm `createdBy`, `assigneeId`, `assigneeIds`, `assignedAt`, `labelIds`, `dependsOnTaskIds`, `blockedByTaskIds`, ngày và `version`. |
| Sửa thông tin | `PATCH /tasks/:taskId` | `{ version, title?, description?, priority?, startDate? }`. Chỉ gửi trường đã đổi và được phép. Nhận task sau khi cập nhật. |
| Giao/chuyển người phụ trách | `PATCH /tasks/:taskId/assignee` | `{ version, assigneeId, reason? }`. Nhận task với `version`, `assigneeId`, `assigneeIds`, `assignedAt` từ BE. |
| Đọc lịch sử | `GET /tasks/:taskId/history?page=1&limit=20` | `{ items, meta }`, xếp theo `version` giảm dần. Mỗi mục có `action`, `actorId`, `occurredAt`, `changes`, `reason`, `version`. |
| Đọc và thay nhãn | `GET /labels?page=1&limit=100`, `PUT /tasks/:taskId/labels` | Danh mục nhãn của dự án. PUT gửi `{ version, labelIds }`, nhận `{ labelIds, version }`. `[]` là bỏ hết nhãn, tối đa 100 ID. |
| Tìm và sửa phụ thuộc | `GET /tasks?q=&page=1&limit=20`, `GET/PUT /tasks/:taskId/dependencies` | Tìm theo mã hoặc tên trong đúng dự án. PUT gửi `{ prerequisiteTaskIds }` để thay toàn bộ danh sách, tối đa 20 ID; dùng `[]` khi bỏ hết. Sau PUT, tải lại chi tiết để lấy `version`. |
| Đổi trạng thái đang làm | `PATCH /tasks/:taskId/placement` | `{ version, targetColumnId, beforeTaskId: null }` để chuyển đến cột đích. Response là thẻ Kanban. Tải lại chi tiết sau thao tác. |
| Đọc lịch dự án | `GET /task-calendar?from=YYYY-MM-DD&to=YYYY-MM-DD&page=1&limit=100` | `{ items, meta }`, các task có lịch giao với khoảng ngày. Ngày trong response lịch là `YYYY-MM-DD`. |
| Quyền và thành viên | `GET /api/projects/:projectId/members/me?includeProjectStatus=true&requireExistingProject=true`, `GET /api/projects/:projectId/members` | Quyền của phiên hiện tại lấy từ `role`, `permissions`, `projectStatus`. Danh sách người nhận lấy theo `userId`, `role` và `displayName` hoặc `email`. |

DTO của Board từ chối trường ngoài hợp đồng. Ví dụ PATCH tiêu đề và PATCH phân công là hai request, mỗi request dùng `version` phù hợp với bản dữ liệu người dùng vừa xác nhận. [TasksController](../group-work-backend/board-service/src/modules/tasks/tasks.controller.ts) · [DTO Work Task](../group-work-backend/board-service/src/modules/tasks/task.dto.ts) · [API nhãn](../group-work-backend/board-service/src/modules/labels/labels.controller.ts) · [API thành viên](../group-work-backend/workspace-service/src/projects/project-membership.controller.ts)

## 4. Quy tắc phân quyền đề xuất theo BE hiện tại

| Thao tác | Owner | Member | Viewer |
|---|---|---|---|
| Xem chi tiết, lịch và lịch sử task đang hoạt động | Có | Có | Có |
| Tạo task trong dự án `ACTIVE` | Có. Có thể chọn Owner hoặc Member đang thuộc dự án, mặc định chọn mình. | Có khi có quyền `task.create`. Trường người phụ trách cố định là chính mình. | Chỉ xem |
| Sửa thông tin task `TODO` hoặc `IN_PROGRESS` | Tên, mô tả, ưu tiên, ngày bắt đầu. | Có quyền `task.update` và đang phụ trách, hoặc là người tạo task còn chưa giao. Chỉ sửa tên, mô tả. | Chỉ xem |
| Giao/chuyển task `TODO` hoặc `IN_PROGRESS` | Giao cho Owner hoặc Member hợp lệ. Có thể chọn một người để chuẩn hóa task cũ có nhiều người phụ trách. | Có quyền `task.update`. Chỉ hiện **Tự nhận công việc** khi là người tạo và task chưa có người nhận. | Chỉ xem |
| Thay nhãn của task `TODO` hoặc `IN_PROGRESS` | Có | Có quyền `task.update` và thỏa điều kiện sửa task theo người phụ trách/người tạo ở trên. | Chỉ xem |
| Sửa phụ thuộc qua API riêng | Có | Có nếu đang phụ trách task. API này có điều kiện riêng, nên quyền sửa task do mình tạo nhưng chưa giao chưa đủ để sửa phụ thuộc. | Chỉ xem |

- Tách `canCreateTask`, `canEditTaskFields`, `canAssignTask`, `canClaimTask`, `canSetLabels`, `canSetDependencies` và quyền chuyển trạng thái. Dùng ID đã xác thực, `createdBy` và hợp nhất `assigneeIds` với `assigneeId` để hỗ trợ task cũ. Áp dụng quy tắc trên cả nút chi tiết và thao tác nhanh ở Kanban/List. Khi membership chưa tải xong, chỉ hiển thị phần đọc.
- Với các endpoint có `task.create` hoặc `task.update`, Board cho Owner qua kiểm tra quyền hiệu lực. Với Member, nếu mảng `permissions` có dữ liệu thì cần đúng mã quyền. Nếu BE trả mảng rỗng, guard hiện dùng vai trò làm điều kiện dự phòng. Phân biệt kết quả mảng rỗng với request quyền chưa hoàn tất.
- Giữ UI chỉ đọc khi dự án đóng, theo UX hiện có. `POST /tasks` và `PATCH /placement` có `RequireActiveProject`; `PATCH` sửa thông tin và giao việc hiện chưa có decorator này. Nếu nhóm yêu cầu khóa ghi cho cả request trực tiếp ở dự án đóng, đồng bộ ràng buộc ở BE trước khi nghiệm thu quy tắc đó ở cấp API. Khi trả `403`, tải lại quyền và dữ liệu liên quan để cập nhật thao tác đang hiển thị. [Quyền sửa task](../group-work-backend/board-service/src/modules/tasks/task-permissions.ts) · [ProjectMembershipGuard](../group-work-backend/board-service/src/common/guards/project-membership.guard.ts) · [Quyền sửa phụ thuộc](../group-work-backend/board-service/src/modules/task-dependencies/services/task-dependency.rules.ts)

## 5. Thiết kế form và màn hình chi tiết

### 5.1 Dữ liệu dùng chung

- Đặt `TaskForm`, phần nội dung chi tiết, hộp thoại giao việc và phần lịch sử trong `src/features/work-task/`. Giữ các vỏ UI đang dùng trong layout. Dùng một bản chi tiết gốc theo khóa `(projectId, taskId)` và một bản nháp form. Các thẻ Kanban/List chỉ dùng để điều hướng hoặc hiển thị tóm tắt.
- Mọi đường mở chi tiết đều gọi `GET /tasks/:taskId`, kể cả URL chia sẻ, task ngoài trang hiện tại của List hoặc cột Kanban chưa tải hết. Hiện đang tải, lỗi có nút thử lại và trạng thái `403`/`404` thích hợp. Hủy request đọc cũ khi đổi task hoặc dự án. Khi đóng màn hình từ link, giữ các tham số điều hướng khác.
- Dùng lại `taskCalendarDay()` để đổi ngày giờ ISO trong chi tiết sang ngày Việt Nam `Asia/Ho_Chi_Minh`. Giá trị `YYYY-MM-DD` đưa thẳng vào ô ngày. Kiểm tra ngày có thật, cả hai ngày bắt buộc lúc tạo, so sánh sau chuẩn hóa và chấp nhận hai ngày bằng nhau. UI có thể đặt `min` của ô hạn theo ngày bắt đầu, đồng thời kiểm tra lại khi submit. Task cũ thiếu ngày cần hiển thị “Chưa đặt”; sửa riêng tên/mô tả vẫn khả dụng nếu BE cho phép. [Tiện ích ngày FE](src/features/kanban/constants.ts) · [Quy tắc ngày BE](../group-work-backend/board-service/src/modules/tasks/task-dates.ts)

### 5.2 Cách xử lý từng trường

| Trường | Khi tạo | Khi xem và sửa |
|---|---|---|
| Tên, mô tả | Tên bắt buộc sau khi bỏ khoảng trắng đầu cuối, tối đa 200 ký tự. Mô tả tối đa 4.000 ký tự. | Dùng cùng control và validation. Gửi `description: ""` khi người dùng xóa mô tả. |
| Trạng thái | Hiển thị **Cần làm** (`TODO`) mặc định của BE. Nếu mở từ cột `TODO` khác, giữ luồng tạo rồi chuyển cột với `version` trả về. | Hiện đủ `TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`. Dùng `placement` cho chuyển đổi hợp lệ giữa `TODO` và `IN_PROGRESS`. Gắn với tab kết quả hiện có cho nộp và duyệt. Mở lại `DONE` qua API `reopen` khi triển khai thao tác đó. Hiện lỗi nếu task còn tiền đề chưa hoàn tất. |
| Ưu tiên | Enum `NONE`, `LOW`, `MEDIUM`, `HIGH`, `URGENT`, mặc định `MEDIUM`. | Owner sửa trong trạng thái cho phép. Hiển thị `NONE` là “Không ưu tiên”. |
| Người phụ trách | Owner chọn thành viên hợp lệ. Member thấy chính mình. Gửi `assigneeId` trực tiếp vào POST. | Hiện người hiện tại và `assignedAt`, dùng nút **Giao việc**, **Chuyển người phụ trách** hoặc **Tự nhận công việc** tùy quyền. |
| Ngày bắt đầu, hạn hoàn thành | Gửi `startDate` và `dueDate` dạng `YYYY-MM-DD`; báo lỗi ngay dưới ô hạn nếu hạn trước ngày bắt đầu. | Owner được sửa ngày bắt đầu với hạn hiện hành. Hạn hiển thị ở chế độ đọc, đổi hạn qua `ExtensionSection` và luồng duyệt gia hạn hiện có. |
| Nhãn | Chọn từ nhãn của dự án. Sau khi POST thành công, ghi nhãn bằng PUT với task ID và phiên bản vừa nhận. | Lưu `labelIds` theo ID, render tên và màu từ danh mục. Trạng thái tải/lỗi danh mục riêng, giữ lựa chọn đã có nếu danh mục chưa tải được. |
| Phụ thuộc | Chọn các task tiền đề cùng dự án từ API tìm kiếm có phân trang. Khi có task ID, lưu phụ thuộc bằng thao tác riêng. | Dùng lại phần phụ thuộc trong `WorkTaskPanel` và cùng nguồn dữ liệu. Loại task hiện tại, ID trùng và task ngoài dự án khỏi lựa chọn. Hiện task bị chặn, tiền đề đã xóa hoặc thiếu, và lỗi vòng lặp do server trả về. |

### 5.3 Lưu và đồng bộ danh sách

1. **Tạo.** Sau một `POST /tasks` thành công, dùng `id` và `code` do BE cấp để mở chi tiết. Với các lựa chọn cần API tiếp theo, thực hiện tuần tự, ví dụ nhãn → phụ thuộc → chuyển sang cột `TODO` được chọn. Nếu một bước thất bại, hiện rõ “Đã tạo công việc” cùng phần chưa lưu, giữ lựa chọn và cho thử lại từ task ID đã có.
2. **Sửa.** Mở form từ bản chi tiết, gửi PATCH các trường hợp lệ đã đổi. Ghi nhãn theo API nhãn. Giao việc, trạng thái, gia hạn và phụ thuộc có thao tác riêng trên cùng màn hình. Nếu nhiều bước cần lưu, dùng phiên bản server trả sau từng bước hoặc tải lại chi tiết khi response chỉ có dữ liệu phụ. Giữ một thao tác ghi đang chạy cho task tại mỗi thời điểm trên màn hình.
3. **Sau mỗi lần ghi.** Cập nhật chi tiết từ response hoặc GET mới, rồi làm mới các nguồn đang dùng cho Kanban, List/My Tasks và lịch. Sau khi đổi người phụ trách, task có thể rời My Tasks của người cũ. Lịch truy vấn theo `projectId` và tháng/tuần đang hiển thị, nạp đủ trang của khoảng đang xem và làm mới khi tạo task, đổi ngày bắt đầu hoặc duyệt gia hạn. Hiện trạng thái tải, rỗng và lỗi ngay trên lịch.

## 6. Phân công và lịch sử bàn giao

1. Khi mở hộp thoại, lấy danh sách Workspace còn hiệu lực. Lọc theo `role === 'OWNER' || role === 'MEMBER'` và dùng `userId` để ghi. Hiển thị tên, email nếu cần phân biệt trùng tên. `roleName` dùng làm nhãn hiển thị. Member được tự nhận thì dùng `userId` của phiên hiện tại, với một nút xác nhận thay cho danh sách.
2. Hiện người phụ trách hiện tại và người sẽ nhận trong bước xác nhận. Lý do tùy chọn dài tối đa 1.000 ký tự, sau khi bỏ khoảng trắng đầu cuối. Với task chỉ có một người nhận, vô hiệu hóa lưu nếu người được chọn vẫn là người đó. Với dữ liệu nhiều người nhận cũ, Owner vẫn có thể chọn một trong số họ để chuẩn hóa còn một người.
3. Sau thành công, dùng `assignedAt` từ server và tải lại trang đầu lịch sử. Nếu người nhận đổi thành Viewer hoặc rời dự án giữa lúc mở hộp thoại và lưu, hiện lỗi cạnh ô chọn, cập nhật danh sách, cho chọn lại. Dùng display name từ danh sách nếu còn tra được, fallback về ID cho người đã rời dự án.
4. Dùng `GET /history` để dựng danh sách mới nhất trước. Với `ASSIGNED` và `REASSIGNED`, lấy người trước/sau từ `changes.assignees.before/after`, fallback sang `changes.assigneeId`. Với `CREATED` có `changes.assigneeId.after`, hiển thị giao khi tạo. Hiện `actorId` đã đối chiếu tên, `reason` khi có, và `occurredAt` theo giờ Việt Nam. Tải tiếp theo `meta`, hợp nhất theo `version`, có trạng thái rỗng và nút thử lại riêng.
5. Bàn giao thay người phụ trách hiện tại. Tên người nộp, người được ghi nhận hoàn thành và dữ liệu của bản ghi lịch sử cũ tiếp tục lấy từ từng bản ghi tương ứng. Nghiệm thu bằng task đã có hoạt động trước bàn giao và đối chiếu kết quả/lịch sử sau khi giao sang người khác. [Ghi lịch sử và phân công trong TasksService](../group-work-backend/board-service/src/modules/tasks/tasks.service.ts) · [Kế hoạch BE về kết quả và snapshot](../group-work-backend/kế_hoạch_work_task_api.md)

## 7. Xung đột phiên bản và lỗi

| Tình huống | Phản hồi UI |
|---|---|
| `409 TASK_VERSION_CONFLICT` | Giữ bản nháp. Tải bản mới và hiển thị trường đã đổi, gồm người phụ trách nếu đang bàn giao. Cho chọn **Dùng bản mới** hoặc **Tiếp tục sửa**. Khi tiếp tục, áp dụng lại phần người dùng đã sửa, yêu cầu xác nhận các trường bị cả hai bên thay đổi, kiểm tra lại quyền và ngày rồi gửi bằng phiên bản mới. |
| `409 TASK_STATE_CONFLICT`, `PROJECT_NOT_ACTIVE` hoặc lỗi quy trình | Tải lại trạng thái task/dự án. Giải thích lý do cụ thể, giữ nội dung chưa lưu và cập nhật thao tác còn khả dụng. |
| `400` | Hiện lỗi gần trường dữ liệu tương ứng. Nếu API trả lỗi chung, hiện ở đầu form và giữ nội dung. |
| `401`, `403`, `404` | Dùng luồng phiên đăng nhập hiện có cho `401`. Với `403`, cập nhật quyền/danh sách thành viên. Với `404`, báo task đã mất hoặc không thuộc dự án hiện tại và cho quay về danh sách. |
| Mất mạng, `503` hoặc `504` khi ghi | Giữ bản nháp. Với task đã có ID, đọc lại chi tiết và lịch sử để kiểm tra lệnh đã ghi hay chưa. Nếu POST tạo bị mất phản hồi trước khi có ID, thử tìm task theo dự án, tên và thời điểm tạo trước khi người dùng quyết định tạo lại. API tạo hiện chưa có khóa idempotency, nên tránh gửi lại POST tự động. |

**Nguồn `version`** là bản chi tiết hoặc response của bước ghi thành công vừa thực hiện. `currentVersion` trong lỗi dùng để báo xung đột. Fetch lại dữ liệu gốc trước khi hòa giải và tránh cập nhật âm thầm `version` của bản nháp từ nền. `boardVersion` thuộc cấu hình Kanban, còn các request trong mục này dùng `task.version`.

**Giới hạn API phụ thuộc.** `PUT /dependencies` hiện thay cả danh sách mà DTO chưa nhận `version`. FE có thể tải lại chi tiết, so sánh danh sách tiền đề gốc trước khi xác nhận và tải lại sau khi ghi. Một cập nhật khác vẫn có thể xảy ra giữa lần đọc và lần ghi. Nếu tiêu chí nghiệm thu yêu cầu chống ghi đè đồng thời cả ở phụ thuộc, cần bổ sung `version` cho endpoint và đối chiếu phiên bản trong transaction BE. Áp dụng cùng quy tắc cho API gỡ từng tiền đề nếu UI tiếp tục dùng API đó. [DTO phụ thuộc](../group-work-backend/board-service/src/modules/task-dependencies/dtos/set-dependencies.dto.ts) · [Nơi ghi phụ thuộc](../group-work-backend/board-service/src/modules/work-shared/work-task.repository.ts)

## 8. Thứ tự thực hiện

| Bước | Việc làm | Kết quả kiểm tra được |
|---|---|---|
| 1 | Dựng Docker + Atlas, chạy Postman đối chiếu DTO, role và lịch sử. | Owner tạo và giao được task, có dữ liệu đối chiếu trên Atlas. |
| 2 | Hoàn thiện API wrapper, kiểu dữ liệu chi tiết/lịch sử, chuyển đổi ngày và hàm kiểm tra quyền theo task. | Lấy đúng `projectId`, `taskId`, `version` và quyền hiệu lực ở mọi điểm mở. |
| 3 | Tách form chung, nối luồng tạo/xem/sửa và đổi nguồn dữ liệu lịch dự án. | Tạo có mã từ BE, ngày hợp lệ, chi tiết mở từ link và từ danh sách. Lịch cập nhật theo dự án. |
| 4 | Thêm giao việc, tự nhận và lịch sử. Nối nhãn, phụ thuộc, thao tác trạng thái và gia hạn vào màn hình chung. | Người nhận, thời điểm và lịch sử đồng bộ; thao tác phụ tuân theo quyền và hợp đồng riêng. |
| 5 | Xử lý xung đột, ghi thành công một phần và đồng bộ các màn hình. | Hai phiên không ghi đè âm thầm trên API có `version`; thử lại phần lỗi từ task hiện tại. |
| 6 | Kiểm thử ba vai trò, chạy FE test/build và nghiệm thu một vòng trên Atlas. | Các ca ở mục 9 đạt với tài khoản và dữ liệu test. |

## 9. Kiểm thử và tiêu chí nghiệm thu

| Ca kiểm thử | Kết quả mong đợi |
|---|---|
| Owner tạo task giao cho Member A với ngày bắt đầu bằng hạn | Một POST thành công. Task có `code`, `version: 1`, đúng Member A. Lịch sử `CREATED` thể hiện người nhận. |
| Hạn trước ngày bắt đầu, ngày sai định dạng hoặc ngày không tồn tại | FE báo lỗi tại trường ngày và chặn gửi. Kiểm thử trực tiếp API nhận `400`. Khi đổi múi giờ trình duyệt, ngày vẫn theo `Asia/Ho_Chi_Minh`. |
| Owner/Member sửa title, description, priority, startDate | Owner lưu bốn trường ở task đang mở. Member phụ trách chỉ gửi tên/mô tả; Member ngoài phạm vi không thấy nút sửa. Dùng fixture task cũ chưa giao để kiểm tra Member đã tạo task. |
| Member tạo mới hoặc tự nhận | Task mới giao chính Member. Chỉ task cũ chưa giao do chính Member tạo mới hiện **Tự nhận**. Kiểm tra thêm task chưa giao do người khác tạo và task đã giao cho Member khác. |
| Owner chuyển Member A → Member B, rồi tải lại trang | Người hiện tại đổi sang B, `assignedAt` và dòng `REASSIGNED` có đúng thời điểm server, người trước/sau và lý do. Các hoạt động và kết quả của A vẫn mang danh tính A. |
| Viewer, người ngoài dự án và thành viên vừa rời dự án | Viewer xem được chi tiết dự án mình tham gia và không có thao tác ghi. Danh sách nhận loại Viewer/người ngoài; thử gọi API với người không hợp lệ và kiểm tra bị từ chối. |
| Task `REVIEW`/`DONE`, dự án đóng, phụ thuộc theo quyền | Ẩn sửa thông tin và giao việc ở hai trạng thái đó. Dự án đóng chỉ xem trên UI. Kiểm tra thao tác phụ thuộc theo quyền riêng và lỗi khi tạo vòng lặp. |
| Hai tab cùng có phiên bản N | Tab A lưu sửa/giao thành công. Tab B dùng N nhận `409`, giữ nháp, tải bản mới và chỉ gửi lại sau xác nhận. Kiểm tra cả trường hợp quyền của B bị thay đổi sau khi A bàn giao. |
| POST thành công nhưng bước gắn nhãn/phụ thuộc lỗi | Hiện một task đã tạo cùng tình trạng từng bước. Thử lại thao tác lỗi bằng task ID hiện có. |
| Mở task chưa nạp vào Kanban, lịch và đổi dự án | Chi tiết vẫn tải qua API. Lịch hiện đúng phạm vi ngày và dự án. Request cũ bị hủy hoặc kết quả bị bỏ qua khi chuyển dự án. |
| Docker + Atlas | Tạo, sửa và bàn giao qua Gateway. Trong `tasks` và `task_history` của database Work trên Atlas, ID, người nhận, phiên bản và thời điểm tương ứng với UI. |

Tái sử dụng Vitest hiện có. Cập nhật test `createIssue` cho POST nhận `assigneeId` và luồng chuyển cột, mở rộng `TaskDetailPermissions` cho quyền theo người phụ trách/người tạo, thêm ca hồi quy giữ bản nháp khi `409` và render người trước/sau từ lịch sử. Chạy `npm run test`, `npm run typecheck` và `npm run build` trong FE trước nghiệm thu. [Test tạo task hiện có](src/features/kanban/createIssue.test.tsx) · [Test quyền chi tiết hiện có](src/features/kanban/components/TaskDetailPermissions.test.tsx) · [Scripts FE](package.json)
