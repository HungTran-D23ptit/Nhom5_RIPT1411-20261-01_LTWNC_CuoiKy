# Kế hoạch FE Work — Bình luận và lịch sử công việc

| Đầu việc | Kết quả cần có |
| --- | --- |
| Work – Bình luận | Trong chi tiết công việc, Owner và Member có quyền dự án đọc, đăng và sửa/xóa bình luận của chính mình. Viewer xem được danh sách và khung nhập được ẩn. Khu vực bình luận có trạng thái tải, rỗng và lỗi. |
| Work – Lịch sử | Trong chi tiết công việc, thành viên xem dòng thời gian gồm người thực hiện, thời điểm và thay đổi trước → sau của trạng thái, hạn hoàn thành, người phụ trách, checklist và phụ thuộc. Có trạng thái tải, rỗng, lỗi và tải thêm. Lịch sử chỉ đọc. |

Kế hoạch tiếp nối luồng chi tiết task và cách chạy môi trường Work hiện có. [Kanban](kế_hoạch_fe_work_kanban.md) · [Dashboard tổng quan](kế_hoạch_fe_work_dashboard_tong_quan.md) · [Tạo, xem, sửa và phân công task](kế_hoạch_fe_work_task.md) · [Kéo thả Kanban](kế_hoạch_fe_work_kanban_keo_tha.md) · [Xóa và mở lại task](kế_hoạch_fe_work_xoa_mo_lai_task.md) · [Checklist và nhãn](kế_hoạch_fe_work_checklist_nhan.md)

## 1. Hiện trạng và file dự kiến sửa

| File | Phần việc FE |
| --- | --- |
| [TaskDialog.jsx](src/features/work-task/TaskDialog.jsx) · [PlanePeekOverview.jsx](src/app/pages/projects/components/PlanePeekOverview.jsx) | `TaskNotes` đang lấy bình luận từ `task.comments` hoặc dữ liệu đã chọn. Thay phần này bằng `TaskComments` gọi API. Thêm tab **Lịch sử** cạnh **Bình luận** và **Kết quả**, dùng chung trong chế độ xem nhanh, hộp thoại và toàn màn hình của chi tiết task. |
| [ProjectContext.jsx](src/app/pages/projects/context/ProjectContext.jsx) · [useKanbanPermissions.js](src/features/kanban/hooks/useKanbanPermissions.js) | Dùng `currentUser.id`, `members`, `canCommentTasks`, trạng thái dự án và `reloadTaskAccess`. Bỏ `addComment` lưu trong bộ nhớ sau khi chuyển nơi gọi sang API. |
| [board.api.js](src/api/board.api.js) · [axios.js](src/utils/axios.js) | Thêm bốn hàm `getProjectTaskCommentsApi`, `createProjectTaskCommentApi`, `updateProjectTaskCommentApi`, `deleteProjectTaskCommentApi`. Dùng lại `getProjectTaskHistoryApi`, cách mã hóa ID trong URL và Axios gắn JWT. |
| [TaskHistory.jsx](src/features/work-task/TaskHistory.jsx) · [taskFields.js](src/features/work-task/taskFields.js) | Lịch sử hiện đã có GET, tải thêm và thông tin bàn giao. Bổ sung hiển thị chi tiết từ `changes`, chuẩn hóa giá trị cũ/mới và dùng lại cách định dạng thời gian của task. |

## 2. Kết nối FE, Docker và MongoDB Atlas

```mermaid
flowchart LR
  FE["React / Vite"] -->|"HTTP + Bearer JWT"| GW["API Gateway :3000"]
  subgraph Docker
    GW -->|"Xác thực phiên"| AUTH["auth-service"]
    GW -->|"/api/work"| BOARD["board-service :3002"]
    BOARD -->|"Kiểm tra membership"| WS["workspace-service"]
  end
  BOARD -->|"WORK_MONGO_URI"| ATLAS["MongoDB Atlas · Work DB"]
```

### 2.1 Cấu hình Atlas cho backend

1. Chọn cluster dev/test hỗ trợ transaction. Trong Atlas, thêm IP công cộng mà máy chạy Docker dùng để ra Internet vào **IP Access List**. Tạo database user có quyền đọc, ghi và tạo index trên Work DB. Lấy URI ở **Connect → Drivers** và mã hóa ký tự đặc biệt trong tên đăng nhập hoặc mật khẩu. [Kết nối Atlas](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/?interface=atlas-ui) · [Xử lý lỗi kết nối Atlas](https://www.mongodb.com/docs/atlas/troubleshoot-connection/)
2. Tạo `group-work-backend/.env.atlas` từ cấu hình dev, giữ các thiết lập JWT và token nội bộ tương ứng. Điền `WORK_MONGO_URI` vào file này để đưa dữ liệu task, bình luận và lịch sử lên Atlas. Nếu lấy `.env.example` làm mẫu cho kịch bản chỉ Work dùng Atlas, bỏ các URI local chứa `localhost:27017` để các service còn lại dùng mặc định `mongodb` bên trong Docker. Biến cùng tên trong PowerShell được Compose ưu tiên hơn `--env-file`. [Biến mẫu BE](../group-work-backend/.env.example) · [Compose chính](../group-work-backend/docker-compose.yml) · [Compose Work](../group-work-backend/docker-compose.work.yml) · [Thứ tự ưu tiên của Compose](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)

   ```dotenv
   WORK_MONGO_URI=mongodb+srv://<database-user>:<encoded-password>@<cluster-host>/ptit_groupwork_work?retryWrites=true&w=majority
   ```

3. Nếu toàn bộ backend dùng Atlas, điền thêm `AUTH_MONGO_URI`, `WORKSPACE_MONGO_URI`, `ACTIVITY_MONGO_URI` và `ANALYTICS_MONGO_URI` cho database tương ứng. Tạo dữ liệu thử từ cùng stack để ID tài khoản và membership ở Workspace khớp với `projectId` và `taskId` trong Work. Lưu URI và thông tin đăng nhập ở BE. FE chỉ cần địa chỉ Gateway, vì biến `VITE_*` được đưa vào mã chạy trong trình duyệt. [Kết nối Board](../group-work-backend/board-service/src/app.module.ts) · [Biến môi trường Vite](https://vite.dev/guide/env-and-mode.html)

### 2.2 Khởi động và kiểm tra đường ghi

Mở Docker Desktop và chạy từ `group-work-backend` để `build.context` trỏ đúng thư mục dịch vụ. Hai file Compose cũng cung cấp MongoDB local với replica set `rs0`. Container MongoDB local vẫn có thể chạy vì phụ thuộc của Compose. Khi `WORK_MONGO_URI` trỏ Atlas, Board ghi vào Work DB trên Atlas. [Compose chính](../group-work-backend/docker-compose.yml) · [Compose Work](../group-work-backend/docker-compose.work.yml)

```powershell
Set-Location 'D:\ÔN TẬP\WEBNC\group-work-backend'
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml config --quiet
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml up -d --build
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml ps -a
Invoke-RestMethod 'http://localhost:3000/health'
Invoke-RestMethod 'http://localhost:3002/health'
```

Đặt `VITE_API_URL=http://localhost:3000` trong `group-work-frontend/.env.local`. Từ thư mục FE, chạy `npm ci` nếu cần cài dependencies, rồi `npm run dev`. Khởi động lại Vite sau khi đổi URL. Nếu dùng stack fixture ở cổng `13000`, đặt cả `VITE_API_URL` và `base_url` của Postman về cổng đó rồi dùng tài khoản, dự án và task của stack tương ứng. [Biến mẫu FE](.env.example) · [Hướng dẫn stack Postman](../group-work-backend/huong_dan_test_be_postman.md)

1. Import collection Postman, đặt `base_url=http://localhost:3000` cho stack Atlas kể trên và đăng nhập ở mục **1.2**. Chuẩn bị một dự án `ACTIVE` có Owner, Member và Viewer, cùng một task thật của dự án. Dùng **8 → Bình luận** để tạo, đọc, sửa và xóa. Kiểm tra `authorId` đúng với tài khoản đăng nhập và GET sau DELETE đã loại bình luận vừa xóa. [Postman collection](../group-work-backend/postman_collection.json) · [Hướng dẫn kiểm thử bình luận](../group-work-backend/huong_dan_postman_work_checklist_nhan_binh_luan_loc_task.md)
2. Tạo một thay đổi task qua luồng sẵn có, chẳng hạn giao lại người phụ trách hoặc thêm mục checklist. Gọi **7.5 Xem lịch sử** và đối chiếu `action`, `actorId`, `occurredAt` và `changes`. Các request nghiệp vụ đi qua Gateway. Swagger `http://localhost:3002/docs` dùng để tra hợp đồng Board. [Định tuyến Gateway](../group-work-backend/api-gateway/src/proxy.controller.ts) · [API lịch sử task](../group-work-backend/board-service/src/modules/tasks/tasks.controller.ts)
3. Trong Atlas Data Explorer, vào database ghi trong `WORK_MONGO_URI`. Lọc `task_comments` và `task_history` theo `{ projectId: "<project-id>", taskId: "<task-id>" }` với hai ID dạng chuỗi. So sánh nội dung, tác giả và phiên bản của bình luận. Bản ghi xóa mềm có `deletedAt` và `deletedBy`. Trong `task_history`, so sánh mốc trước/sau và `version` với GET lịch sử. [Comments service](../group-work-backend/board-service/src/modules/comments/comments.service.ts) · [TaskStore](../group-work-backend/board-service/src/modules/tasks/task-store.service.ts)
4. Khi health hoặc request nghiệp vụ lỗi, xem `docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml logs --tail 100 api-gateway board-service workspace-service`. Nếu API đọc được nhưng Atlas thiếu dữ liệu, kiểm tra stack, cluster, database và việc biến PowerShell ghi đè URI. Nếu dịch vụ lỗi kết nối, kiểm tra IP Access List, DNS SRV/TLS và quyền database user. Khi dùng Work DB local và ghi báo lỗi transaction, kiểm tra `rs0` đã có primary. [Xử lý lỗi kết nối Atlas](https://www.mongodb.com/docs/atlas/troubleshoot-connection/)

## 3. Hợp đồng API và quyền dự án

Các đường dẫn dưới đây có tiền tố `/api/work/projects/:projectId/tasks/:taskId`. Axios gắn Bearer JWT và dùng luồng làm mới phiên hiện có. Gọi `unwrapData(response.data)` cho phản hồi có dữ liệu. Với DELETE, xác nhận `response.status === 204`. Dùng `skipToast: true` khi lỗi được hiển thị ngay trong khu vực tương ứng. [Axios](src/utils/axios.js) · [Định dạng phản hồi](src/features/shared/types/api.ts)

| Request | Dữ liệu gửi | Kết quả thành công |
| --- | --- | --- |
| `GET /comments?page=1&limit=20` | `page` mặc định 1, `limit` mặc định 20 và tối đa 100. | `200`, `{ items, meta }`. Bình luận mới nhất trước theo `createdAt` giảm dần, `_id` giảm dần khi trùng thời gian. |
| `POST /comments` | `{ content }`. Nội dung sau khi trim cần từ 1 đến 4.000 ký tự theo DTO. | `201`, bình luận vừa tạo có `version: 1`. BE lấy `authorId` từ phiên đã xác thực. |
| `PATCH /comments/:commentId` | `{ content, version }` với `version` của bình luận. | `200`, bản ghi đã lưu. Nếu nội dung đổi, BE tăng `version` và cập nhật `updatedAt`. |
| `DELETE /comments/:commentId?version=2` | Phiên bản bình luận nằm trong query string. | `204`, body rỗng. GET tiếp theo bỏ qua bản ghi đã xóa mềm. |
| `GET /history?page=1&limit=20` | Cùng phân trang như bình luận. | `200`, `{ items, meta }`. Lịch sử trả theo `version` task giảm dần. |

Bình luận trả `id`, `projectId`, `taskId`, `authorId`, `content`, `version`, `createdAt`, `updatedAt`. Lịch sử trả `projectId`, `taskId`, `version`, `action`, `actorId`, `occurredAt`, `changes` và `reason` có thể rỗng. `changes` là tập trường có `{ before, after }`. Dùng `meta.hasNextPage` hoặc `meta.totalPages` cho nút **Tải thêm**. CRUD bình luận dùng phiên bản riêng. Ghi bình luận hiện cập nhật collection `task_comments`; các mốc của `/history` do những luồng thay đổi task ghi vào `task_history`. [Comments controller](../group-work-backend/board-service/src/modules/comments/comments.controller.ts) · [Comment DTO](../group-work-backend/board-service/src/modules/comments/comment.dto.ts) · [Task DTO](../group-work-backend/board-service/src/modules/tasks/task.dto.ts) · [Kiểu sự kiện lịch sử](../group-work-backend/board-service/src/modules/tasks/task.model.ts)

| Thao tác trong chi tiết task | Owner | Member | Viewer |
| --- | --- | --- | --- |
| Xem bình luận và lịch sử | Có | Có | Có |
| Đăng bình luận trong dự án đang mở | Có | Có theo quyền bình luận dự án | Ẩn khung nhập |
| Sửa/xóa bình luận trong dự án đang mở | Chỉ bình luận của mình | Chỉ bình luận của mình, theo quyền bình luận dự án | Ẩn nút |
| Chỉnh sửa lịch sử | Chỉ đọc | Chỉ đọc | Chỉ đọc |

- Chờ membership từ `GET /api/projects/:projectId/members/me?includeProjectStatus=true&requireExistingProject=true` trước khi bật thao tác ghi. Dùng `canCommentTasks` cho quyền bình luận và so sánh `authorId` với `currentUser.id` để bật **Sửa/Xóa**. Quyền bình luận độc lập với `task.update`, người phụ trách và trạng thái workflow của task. Member vẫn có thể bình luận trên task giao cho người khác. [Quyền FE](src/features/kanban/hooks/useKanbanPermissions.js) · [Quyền dự án Workspace](../group-work-backend/workspace-service/src/projects/project-permissions.constants.ts)
- FE hiện áp dụng chế độ chỉ xem cho dự án đóng và xét `task.comment` khi Member có danh sách quyền hiệu lực. Giữ cách hiển thị này. API bình luận hiện xác minh membership, vai trò Owner/Member và tác giả ở thao tác sửa/xóa. Nếu dự án dùng vai trò tùy chỉnh hoặc cần khóa ghi dự án đóng ở cấp API, đối chiếu hai quy tắc khi nghiệm thu vì comments controller hiện chưa gắn `@ProjectPermissions('task.comment')` và `@RequireActiveProject()`. [Comments controller](../group-work-backend/board-service/src/modules/comments/comments.controller.ts) · [Guard quyền dự án](../group-work-backend/board-service/src/common/guards/project-membership.guard.ts)
- Payload ghi chỉ chứa `content` và `version` theo bảng. Dùng ID người dùng ở FE để hiển thị tên và nút. Danh tính tác giả khi ghi do BE xác định từ phiên. [Gateway JWT guard](../group-work-backend/api-gateway/src/auth/jwt-auth.guard.ts) · [Comments service](../group-work-backend/board-service/src/modules/comments/comments.service.ts)

## 4. Giao diện và xử lý bình luận

1. Mở tab **Bình luận**, tải trang 1 sau khi chi tiết task hợp lệ. Hiện **Đang tải bình luận…**, **Chưa có bình luận** sau GET thành công với danh sách rỗng, hoặc lỗi kèm **Thử lại**. Với tải thêm, giữ các trang đã có và thử lại đúng trang lỗi. Nối kết quả theo thứ tự trả về và loại trùng bằng `comment.id`.
2. Mỗi bình luận hiện tên tác giả tra từ `project.members`, nội dung, thời điểm tạo và nhãn **Đã chỉnh sửa** khi `updatedAt` muộn hơn `createdAt` trên bình luận đang hiển thị. Nếu tác giả không còn trong danh sách thành viên, dùng ID làm thông tin dự phòng. Hiển thị nội dung dạng văn bản và giữ xuống dòng.
3. Với người có quyền, dùng ô nhập nhiều dòng và nút **Gửi**. Trim khi xác nhận, kiểm tra rỗng và giới hạn nội dung trước khi gửi. **Sửa** mở form ngay tại bình luận với **Lưu/Hủy**. **Xóa** mở xác nhận có trích đoạn bình luận. Khóa thao tác đang gửi để tránh yêu cầu lặp và giữ nội dung đang nhập nếu lưu thất bại.
4. Sau `201/200`, cập nhật theo bản ghi API trả về. Sau `204`, bỏ bình luận đã xóa khỏi danh sách. Tải lại trang đầu sau thao tác thành công để đồng bộ `meta` và vị trí phân trang. Nếu tải lại thất bại, giữ kết quả ghi đã xác nhận và cho thử lại GET. Nếu POST hết thời gian chờ và kết quả chưa rõ, đọc lại danh sách trước khi cho người dùng gửi lại.
5. Giới hạn trạng thái theo `userId + projectId + taskId`, cùng cách chi tiết hiện được gắn `key` trong `PlanePeekOverview`. Hủy GET khi đổi phạm vi hoặc đóng chi tiết, bỏ qua phản hồi ghi đến muộn của task cũ. Dùng tên truy cập cho nút, thông báo tải với `role="status"` và lỗi với `role="alert"`.

| Lỗi API | Xử lý trên FE |
| --- | --- |
| `400` | Hiển thị lỗi dữ liệu cạnh ô nhập và giữ nội dung đang nhập. |
| `401` sau khi làm mới token thất bại | Dùng luồng xác thực hiện có và cho đăng nhập lại. |
| `403` | Thông báo thiếu quyền, tải lại membership. Nếu quyền xem đã mất thì xóa danh sách thuộc phạm vi đó. |
| `404` | Tải lại danh sách khi bình luận biến mất. Nếu task cũng không còn, dùng trạng thái không tìm thấy của chi tiết task. |
| `409 COMMENT_VERSION_CONFLICT` hoặc `409` khi bình luận đổi trong lúc ghi | Giữ nội dung đang sửa, tải lại bình luận từ danh sách phân trang để đối chiếu nội dung và phiên bản mới. Cho người dùng xác nhận lại trước khi lưu hoặc xóa. Đọc `detail.code` và `detail.currentVersion` nếu API có trả. |
| Lỗi mạng, `5xx` | Hiển thị lỗi ngay trong khu vực đang thao tác. Cho thử lại GET hoặc gửi thủ công sau khi đã đối chiếu kết quả ghi. |

[Định dạng lỗi Board](../group-work-backend/board-service/src/common/filters/http-exception.filter.ts) · [Xử lý lỗi FE](src/features/kanban/errors.ts)

## 5. Hiển thị lịch sử thay đổi của task

- Mở tab **Lịch sử** để tải `/history?page=1&limit=20`. Dùng lại trạng thái tải, rỗng **Chưa có lịch sử thay đổi**, lỗi **Thử lại** và **Tải thêm lịch sử** của `TaskHistory`. Giữ thứ tự `version` giảm dần do API cung cấp khi nối trang và loại trùng theo `version` trong cùng task. Hiển thị `occurredAt` theo giờ Việt Nam bằng `taskDateTime`, cùng tên người thực hiện tra từ `project.members` hoặc `actorId` khi thiếu tên.
- Mỗi mốc có tên hành động, người thực hiện, thời điểm, các trường đổi và `reason` nếu có. Dùng `changes` của từng mốc để lấy giá trị trước/sau, kể cả khi giá trị hiện tại của task đã thay đổi tiếp. Với mốc cũ thiếu chi tiết hoặc hành động mới chưa có nhãn, vẫn hiện mốc, người thực hiện và thời gian. Giữ các nhãn hiện có và thêm nhãn **Yêu cầu sửa kết quả** cho `RESULT_CHANGES_REQUESTED` mà BE đang trả. [Luồng duyệt kết quả](../group-work-backend/board-service/src/modules/task-results/services/task-result-review.service.ts)

| Thay đổi | Trường từ API | Cách hiển thị |
| --- | --- | --- |
| Trạng thái | `changes.status` trong `KANBAN_MOVED`, `REOPENED` và các mốc liên quan đến kết quả. | Dùng nhãn trạng thái hiện có, ví dụ **Cần làm → Đang làm**. Nếu kéo thẻ chỉ làm đổi `columnId` hoặc `position`, hiển thị thay đổi cột hoặc vị trí. |
| Hạn hoàn thành | `changes.dueDate`, ví dụ `UPDATED` khi duyệt gia hạn. | Hiển thị ngày theo lịch Việt Nam bằng `taskCalendarDay` hoặc cách của chi tiết task. Giá trị `null` hiển thị **Chưa đặt**. Hiện lý do gia hạn nếu có. |
| Người phụ trách | `changes.assignees`, `assigneeIds` hoặc `assigneeId` trong dữ liệu cũ. | Ưu tiên `assignees` khi có, chuẩn hóa ID đơn và mảng để hiện tên. Giá trị rỗng hiển thị **Chưa giao**. Mỗi mốc chỉ cần một dòng người phụ trách. |
| Checklist | `changes.checklistItems` trong `CHECKLIST_ITEM_ADDED`, `CHECKLIST_ITEM_UPDATED`, `CHECKLIST_ITEM_TOGGLED`, `CHECKLIST_ITEM_DELETED`. | So sánh hai mảng theo `item.id` để hiện mục thêm/xóa, tên trước/sau hoặc **Chưa xong → Đã xong** và chiều ngược lại. |
| Phụ thuộc | `changes.dependsOnTaskIds` trong `UPDATED`. | So sánh hai tập ID để chỉ rõ tiền đề được thêm và gỡ. Tra mã hoặc tiêu đề từ dữ liệu dự án đã tải, dùng ID cho task không còn tra được. |

Sau khi sửa trạng thái, giao việc, cập nhật checklist, duyệt gia hạn hoặc sửa phụ thuộc thành công, dùng `task.version` mới từ luồng đồng bộ chi tiết để tải lại trang 1 khi lịch sử đang mở. Khi quay lại chi tiết hoặc mở tab lần nữa, đọc lại lịch sử để nhận các thay đổi đã phát sinh ở phiên khác. Các thao tác của tab giới hạn ở GET, tải thêm và thử lại. [Luồng đồng bộ task](src/features/work-task/TaskDialog.jsx) · [Ghi checklist](../group-work-backend/board-service/src/modules/tasks/checklist.service.ts) · [Ghi phụ thuộc và hạn](../group-work-backend/board-service/src/modules/work-shared/work-task.repository.ts) · [Thứ tự API lịch sử](../group-work-backend/board-service/src/modules/tasks/tasks.service.ts)

## 6. Thứ tự triển khai

| Bước | Công việc | Kết quả kiểm tra |
| --- | --- | --- |
| 1. Khoảng 0,5 ngày | Chạy Docker với Atlas, chuẩn bị Owner/Member/Viewer và thử API qua Postman. | Đọc/ghi đi qua Gateway. Atlas có bản ghi ở cả hai collection. |
| 2. Khoảng 0,5 ngày | Thêm API wrapper và tích hợp quyền vào tab **Bình luận**. Làm GET, tải thêm, rỗng, lỗi và thử lại. | Owner, Member và Viewer đọc được cùng dữ liệu. Viewer không thấy ô nhập. |
| 3. Khoảng 0,5–1 ngày | Nối tạo, sửa, xóa, hiển thị theo tác giả và xử lý xung đột. | Refresh trình duyệt vẫn thấy dữ liệu đã lưu. Mỗi tài khoản chỉ có nút sửa/xóa trên bình luận của mình. |
| 4. Khoảng 0,5–1 ngày | Tích hợp tab **Lịch sử**, hiển thị giá trị trước/sau của năm nhóm thay đổi và làm mới theo task. | Các mốc khớp với `/history` và Atlas, kể cả sau khi cập nhật task. |
| 5. Khoảng 0,5 ngày | Chạy kiểm thử FE có sẵn và nghiệm thu trên trình duyệt theo từng vai trò. | Hoàn tất các ca dưới đây. Tổng dự kiến 2,5–3,5 ngày khi stack dev và tài khoản test đã sẵn sàng. |

## 7. Kiểm thử và tiêu chí nghiệm thu

| Ca kiểm thử | Kết quả đạt |
| --- | --- |
| Owner và Member đăng bình luận, Member dùng task giao cho người khác | POST `201`, tác giả đúng token, nội dung vẫn có sau tải lại trang. |
| Owner hoặc Member thử sửa/xóa bình luận của tài khoản khác | UI ẩn nút. Gọi PATCH/DELETE bằng Postman với token đó trả `403`. |
| Viewer và người ngoài dự án | Viewer xem được cả hai tab và không có thao tác ghi; POST/PATCH/DELETE bình luận trả `403`. Người ngoài dự án bị từ chối đọc. |
| Tác giả sửa rồi xóa | PATCH trả nội dung mới và phiên bản mới. DELETE với phiên bản đó trả `204`. GET bỏ bình luận và Atlas có dấu xóa mềm. |
| Hai phiên của cùng tác giả chỉnh cùng bình luận | Khi một phiên đã ghi, bản gửi với phiên bản cũ bị `409`. FE giữ bản nháp và cho đối chiếu dữ liệu mới trước khi xác nhận lại. |
| Trạng thái giao diện và đổi ngữ cảnh | Thử GET chậm, danh sách rỗng, lỗi mạng và tải thêm lỗi. Đổi task, dự án hoặc tài khoản trong lúc tải và xác nhận dữ liệu luôn thuộc đúng task đang mở. |
| Lịch sử đủ năm nhóm | Kéo thẻ sang trạng thái hợp lệ, duyệt gia hạn, bàn giao, thêm/đổi/đánh dấu/xóa checklist, thêm/gỡ tiền đề. Mỗi thay đổi có đúng người, giờ và giá trị trước/sau trong UI, API và Atlas. |
| Lịch sử chỉ đọc và phân trang | Viewer xem được lịch sử. Với hơn 20 mốc, tải thêm đúng thứ tự và không trùng. Kiểm tra giao diện rỗng bằng phản hồi `{ items: [], meta }` vì task vừa tạo qua API đã có mốc `CREATED`. |
| Mở chi tiết từ Kanban, List và liên kết task | Xem được các tab trong xem nhanh, hộp thoại và toàn màn hình. Tab **Kết quả** vẫn mở và tải được. |

Chạy `npm run lint`, `npm run typecheck` và `npm test` trong repo FE trước khi bàn giao. Dùng Vitest/Testing Library để kiểm tra các nhánh quyền, lỗi phiên bản và cách hiển thị `changes` bằng dữ liệu giả lập. Dùng DevTools → Network để xác nhận request đi qua Gateway và kiểm tra ca hết phiên đăng nhập. [Lệnh kiểm tra FE](package.json)
