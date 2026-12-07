# Kế hoạch FE kéo thả thẻ Kanban (Work – Kanban)

Người dùng có thể đổi thứ tự thẻ trong cột và chuyển thẻ đến một vị trí cụ thể ở cột khác. Bảng cập nhật ngay khi thả. Nếu API từ chối, FE khôi phục đúng vị trí hoặc tải lại bảng theo dữ liệu máy chủ, đồng thời hiển thị lý do. Dự án đã đóng chỉ cho xem. Task có tiền đề chưa hoàn thành bị khóa ở các đích mà BE chặn.

Tài liệu này tiếp nối phần hiển thị bảng, quản lý cột, dữ liệu task và cảnh báo của các kế hoạch hiện có. [Bảng Kanban và quản lý cột](kế_hoạch_fe_work_kanban.md) · [Dashboard và cảnh báo](kế_hoạch_fe_work_dashboard_tong_quan.md) · [Chi tiết và quyền Work Task](kế_hoạch_fe_work_task.md)

## 1. Hiện trạng và các file cần sửa

| File hiện có | Phần việc cần làm |
|---|---|
| [KanbanPage.jsx](src/app/pages/projects/KanbanPage.jsx) | Hiện nhận thả ở cấp cột. Thêm vùng thả trước từng thẻ và vùng cuối cột, chỉ báo vị trí chèn, trạng thái đang lưu và lý do đích bị khóa. |
| [PlaneIssueCard.jsx](src/app/pages/projects/components/PlaneIssueCard.jsx) | Tách quyền kéo khỏi quyền sửa thẻ. Gắn điểm bắt đầu kéo, hỗ trợ chọn vị trí bằng menu cho bàn phím và màn hình cảm ứng, giữ thao tác bấm mở chi tiết. |
| [ProjectContext.jsx](src/app/pages/projects/context/ProjectContext.jsx) | `moveTask` bỏ qua cột hiện tại, luôn gửi `beforeTaskId: null` và đẩy thẻ xuống cuối mảng. Khi lỗi, code chỉ trả lại dữ liệu thẻ tại chỉ số mới. Bổ sung thao tác đặt thẻ theo mốc và dùng chung cho các điểm gọi cần thiết. |
| [useKanbanBoard.js](src/features/kanban/hooks/useKanbanBoard.js) | Hook đã giữ danh sách theo thứ tự API, số lượng, con trỏ phân trang và phạm vi dự án. Dùng lại cơ chế khóa thao tác và tải lại để xử lý kéo thả cùng quản lý cột. |
| [board.api.js](src/api/board.api.js) · [errors.ts](src/features/kanban/errors.ts) | Dùng `moveKanbanTaskApi` hiện có với `skipToast` và `signal`, chuẩn hóa lỗi đặt thẻ và xử lý trường hợp chưa xác nhận được kết quả ghi. |
| [useKanbanPermissions.js](src/features/kanban/hooks/useKanbanPermissions.js) · [useWorkTaskBadges.js](src/app/pages/projects/components/work-task/useWorkTaskBadges.js) | Dùng quyền theo dự án và dữ liệu tiền đề, đối chiếu quyền theo từng task và làm mới quyền/cảnh báo khi có phản hồi từ BE. |

## 2. Kết nối FE, Docker và MongoDB Atlas

```mermaid
flowchart LR
  FE[React / Vite] -->|HTTP + Bearer JWT| GW[API Gateway :3000]
  subgraph Docker
    GW -->|/api/work| BOARD[board-service :3002]
    GW -->|Đăng nhập| AUTH[auth-service]
    BOARD -->|Quyền và trạng thái dự án| WORKSPACE[workspace-service :3001]
  end
  BOARD -->|WORK_MONGO_URI| ATLAS[(Atlas - Work)]
```

### 2.1 Cấu hình môi trường dev

1. Trên Atlas, dùng cluster và các database dành cho dev/test. Thêm IP đi ra Internet của máy chạy Docker vào **IP Access List**, tạo database user với quyền đọc/ghi và tạo index trên database service dùng, rồi lấy URI tại **Connect → Drivers**. Mã hóa ký tự đặc biệt trong thông tin đăng nhập của URI. Board cần MongoDB hỗ trợ transaction để cập nhật vị trí task và lịch sử trong cùng lần ghi. [Kết nối Atlas qua driver](https://www.mongodb.com/docs/atlas/driver-connection/) · [Yêu cầu triển khai MongoDB cho transaction](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/)
2. Tạo `group-work-backend/.env.atlas` từ cấu hình dev đang dùng. Giữ thiết lập JWT và token nội bộ đồng nhất. Ví dụ dưới đây đặt cả năm database trên Atlas. `WORK_MONGO_URI` là biến Board dùng cho Kanban. Dữ liệu tài khoản, dự án và membership phải thuộc cùng môi trường test với dữ liệu task. [Compose chính](../group-work-backend/docker-compose.yml) · [Compose Work](../group-work-backend/docker-compose.work.yml)

   ```dotenv
   AUTH_MONGO_URI=mongodb+srv://<auth-user>:<encoded-password>@<cluster>/ptit_groupwork_auth?retryWrites=true&w=majority
   WORKSPACE_MONGO_URI=mongodb+srv://<workspace-user>:<encoded-password>@<cluster>/ptit_groupwork_workspace?retryWrites=true&w=majority
   WORK_MONGO_URI=mongodb+srv://<board-user>:<encoded-password>@<cluster>/ptit_groupwork_work?retryWrites=true&w=majority
   ACTIVITY_MONGO_URI=mongodb+srv://<activity-user>:<encoded-password>@<cluster>/ptit_groupwork_activity?retryWrites=true&w=majority
   ANALYTICS_MONGO_URI=mongodb+srv://<analytics-user>:<encoded-password>@<cluster>/ptit_groupwork_analytics?retryWrites=true&w=majority
   TASK_REPORTS_DB=ptit_groupwork_analytics
   ```

   Đặt URI và thông tin đăng nhập trong `.env.atlas` của BE, đã được Git ignore. Nếu shell có sẵn biến trùng tên, Compose ưu tiên biến của shell. Với cấu hình Atlas này, `mongodb` local vẫn có thể khởi động do phụ thuộc trong Compose. Kiểm tra dữ liệu Kanban ở database được chỉ định bởi `WORK_MONGO_URI`. [Thứ tự ưu tiên biến Compose](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)

3. Chạy lệnh từ `group-work-backend` vì đường dẫn build trong Compose tính từ thư mục đó.

   ```powershell
   Set-Location 'D:\ÔN TẬP\WEBNC\group-work-backend'
   docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml config --quiet
   docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml up -d --build
   docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml ps -a
   Invoke-RestMethod http://localhost:3000/health
   Invoke-RestMethod http://localhost:3002/health
   ```

   Nếu Board hoặc Workspace lỗi kết nối, xem `docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml logs --tail 100 board-service workspace-service`. Đối chiếu tên database, quyền user, IP Access List, DNS SRV và TLS. Nếu cần kiểm thử riêng bằng MongoDB local, dùng cấu hình Compose Work với các biến URI để trống để Compose dùng mặc định, gồm replica set `rs0` cho Work. Stack kiểm thử cổng `13000` dùng tài khoản và dữ liệu fixture riêng. [Xử lý lỗi Atlas](https://www.mongodb.com/docs/atlas/troubleshoot-connection/) · [Stack kiểm thử và Postman](../group-work-backend/huong_dan_test_be_postman.md)

4. Trong `group-work-frontend/.env.local`, đặt `VITE_API_URL=http://localhost:3000`. Chạy `npm ci` và `npm run dev` trong repo FE. Đăng nhập bằng tài khoản dev của stack đang chạy, chọn dự án và mở Kanban. Trong Network, `GET /api/work/projects/<projectId>/kanban` phải trả `200`. Axios hiện có tự gắn Bearer JWT. Dùng Gateway làm địa chỉ duy nhất trong FE. [Cấu hình FE mẫu](.env.example) · [Axios](src/utils/axios.js) · [Định tuyến Gateway](../group-work-backend/api-gateway/src/proxy.controller.ts)

### 2.2 Kiểm tra đường ghi đến Atlas trước khi làm UI

Import [Postman collection](../group-work-backend/postman_collection.json), đặt `base_url` theo stack dev và dùng mục **9.1 Đọc bảng** cùng **9.6 Kéo thả task**. Tạo dự án test `ACTIVE` có Owner, Member và Viewer, ít nhất ba task cùng cột, một cột đích trống và một task có tiền đề chưa xong. Dùng một task riêng để thử chuyển cột và giữ lại `projectId`, `taskId`, thứ tự và `version` trước thao tác. [Các bước Postman cho Kanban](../group-work-backend/huong_dan_postman_work_kanban_list.md)

- Thử chèn trước một thẻ ngay trong cột, rồi chuyển sang cột khác. Gọi lại GET để so thứ tự và `version`. Trong Atlas Data Explorer, lọc `tasks` theo `projectId` và `_id` (đúng kiểu BSON), so `columnId`, `status`, `position` và `version` với API. Lọc `task_history` theo `projectId` và `taskId` để tìm action `KANBAN_MOVED` cho lần vị trí thực sự đổi.
- Thử một request dùng phiên bản cũ và một request chuyển task bị chặn sang In Progress. Hai request trả `409` với mã tương ứng. GET và Atlas vẫn giữ vị trí trước mỗi lần bị từ chối, lịch sử không có thêm `KANBAN_MOVED` từ các lần đó. Bước này xác nhận đường ghi đến đúng Atlas DB ngoài tín hiệu `/health`. [Transaction và lịch sử task](../group-work-backend/board-service/src/modules/tasks/task-store.service.ts)

## 3. Hợp đồng API và quyền

Tiền tố các route trong bảng là `/api/work/projects/:projectId`. FE lấy dữ liệu thành công từ `unwrapData(response.data)`. Interceptor axios thường trả lỗi dưới dạng body `{ status, success: false, message, detail }`. Dùng `errorStatus` và `errorCode` để đọc lỗi HTTP và `detail.code`.

| Request | Dữ liệu FE dùng |
|---|---|
| `GET /kanban?cardsPerColumn=30` | `columns[].id`, `statusGroup`, `taskCount`, `cards[]`, `nextCursor`. Thứ tự API là thứ tự chuẩn. |
| `GET /kanban/columns/:columnId/tasks?cursor=…&limit=30` | `cards[]` và `nextCursor` cho các vị trí chưa tải. Con trỏ thuộc đúng dự án và đúng cột. |
| `PATCH /tasks/:taskId/placement` | Body `{ version, targetColumnId, beforeTaskId }`. Trả `200` với thẻ đã lưu, gồm `columnId`, `position`, `status` và `version`. |
| `GET /tasks/:taskId` | Lấy chi tiết task khi cần xác minh `createdBy`, `blockedByTaskIds` hoặc cột và vị trí đã lưu của thẻ nằm ngoài phần đã tải. |

```json
{
  "version": 3,
  "targetColumnId": "id-cot-dich",
  "beforeTaskId": "id-the-dung-sau-vi-tri-tha"
}
```

- `version` là phiên bản của thẻ kéo tại thời điểm đặt vị trí. `boardVersion` dùng cho quản lý cấu hình cột. Dùng `version` từ GET/PATCH mới nhất khi người dùng thực hiện thao tác tiếp theo. [DTO đặt vị trí](../group-work-backend/board-service/src/modules/tasks/task.dto.ts)
- `beforeTaskId` là ID của thẻ khác đang ở cột đích. Gửi `null` để đưa xuống **cuối toàn bộ cột**, kể cả phần chưa tải. Nếu thẻ mốc đổi vị trí nhưng còn trong cột đích, BE chèn trước mốc ở vị trí hiện tại của nó. BE cấp `position` và có thể đánh lại vị trí các thẻ trong cột. Sau khi lưu, đọc lại thứ tự theo API. [Cách tính vị trí và kiểm tra thẻ mốc](../group-work-backend/board-service/src/modules/kanban/kanban.store.ts)
- Owner được đặt vị trí mọi thẻ trong dự án `ACTIVE`, theo luật chuyển trạng thái. Member có quyền hiệu lực `task.update` được di chuyển task `TODO` hoặc `IN_PROGRESS` mình được giao, hoặc task chưa giao do mình tạo. Viewer chỉ xem. Dùng `assigneeIds` và cả `assigneeId` để tương thích dữ liệu cũ. Card Kanban hiện thiếu `createdBy`. Với Member và thẻ chưa giao, nạp chi tiết theo nhu cầu và cache theo `projectId + taskId + version` trước khi bật kéo. Có thể bắt đầu lúc focus/hover vào điều khiển di chuyển hoặc khi mở menu thẻ. [Controller Kanban](../group-work-backend/board-service/src/modules/kanban/kanban.controller.ts) · [Luật quyền theo task](../group-work-backend/board-service/src/modules/tasks/task-permissions.ts) · [Dữ liệu thẻ trả về](../group-work-backend/board-service/src/modules/tasks/task-row.ts)
- Cùng nhóm trạng thái thì BE cho đổi vị trí hoặc chuyển cột theo quyền của task. Với task còn tiền đề, khóa các đích **đổi nhóm** sang `IN_PROGRESS`, `REVIEW` hoặc `DONE` khi dữ liệu cảnh báo còn hiệu lực. Vẫn cho sắp xếp trong cùng nhóm và cho kéo về `TODO` khi luật trạng thái cho phép. Dùng `GET /alerts?type=BLOCKED` từ hook hiện có cho dấu hiệu trên bảng. Làm mới sau thay đổi phụ thuộc hoặc khi BE trả `TASK_DEPENDENCIES_UNMET`. Dữ liệu cảnh báo có thể cũ hoặc chưa tải xong nên BE vẫn quyết định kết quả. [Quy tắc chuyển nhóm ở BE](../group-work-backend/board-service/src/modules/kanban/kanban.service.ts)
- Kéo trực tiếp qua nhóm dùng cho `TODO → IN_PROGRESS` và `IN_PROGRESS → TODO` khi task chưa có kết quả `PENDING`. Với các nhánh yêu cầu nộp kết quả, duyệt/yêu cầu sửa hoặc mở lại, trả thẻ về vị trí cũ và chỉ dẫn sang thao tác tương ứng. Nộp và duyệt dùng panel chi tiết task đã có. Panel hiện gửi nộp/duyệt theo quy trình mặc định của BE, nên sau khi thao tác thành công cần đọc lại vị trí thực trên bảng. Nhánh mở lại dùng API riêng `POST /tasks/:taskId/reopen` với `version` và lý do khi luồng FE tương ứng được nối. [Panel kết quả](src/features/task-results/components/TaskResultsPanel.tsx) · [Luồng nộp, duyệt và mở lại trong Postman](../group-work-backend/huong_dan_postman_work_kanban_list.md#5-kéo-sang-review-và-done)

## 4. Thiết kế kéo thả và cập nhật ngay trên giao diện

### 4.1 Xác định vị trí thả

1. Dùng kéo thả HTML hiện có cho chuột. Khi bắt đầu, lưu `projectId`, `taskId`, `sourceColumnId` và `version`. Chỉ chấp nhận thao tác kéo bắt đầu từ bảng đang mở. Dùng vạch chèn trước thẻ và vùng thả riêng cho cột trống hoặc cuối cột. Mỗi vùng xử lý thả một lần và ngăn sự kiện lan lên vùng cha. Hủy kéo khi nhấn Escape, thả ngoài bảng, đổi dự án hoặc khi cột nguồn/phiên bản thẻ đã đổi trong lúc kéo.
2. Chuyển mọi điểm thả thành `{ taskId, targetColumnId, beforeTaskId }`. Tính thẻ đi sau vị trí mới sau khi bỏ thẻ đang kéo khỏi danh sách đích. Ví dụ kéo `C` lên giữa `A` và `B` thì gửi `beforeTaskId: B`. Nếu thả về đúng thứ tự cũ mà FE xác định được, bỏ qua request. Cột thu gọn cần mở trước khi chọn vị trí.
3. Ở chế độ `manual`, nếu cột còn `nextCursor`, chỉ cho chèn trước thẻ đã tải hoặc cho tải thêm để chọn khe tiếp theo. Vùng **Cuối cột** chỉ hiện khi đã tải đến cuối. Khi có bộ lọc, chỉ nhận vị trí có thẻ mốc hiện trên màn hình và mô tả theo mốc, ví dụ **Đặt trước TASK-0042**. Khi đang sắp xếp theo ưu tiên, hạn hoặc ngày tạo, yêu cầu chọn **Thứ tự thủ công** để đặt vị trí chính xác. Thao tác chuyển cuối cột từ menu vẫn dùng được và ghi rõ **Chuyển đến cuối cột**.
4. Dùng cùng thao tác đặt thẻ cho menu **Di chuyển thẻ** để chọn cột, chọn trước một thẻ hoặc cuối cột bằng bàn phím và cảm ứng. Khi bảng cập nhật, thông báo lưu hoặc lỗi qua `aria-live` và giữ focus ở thẻ hoặc điều khiển phù hợp. Giữ lời gọi `moveTask(taskId, columnId)` từ List và dropdown cho kiểu chuyển cuối cột hiện có.

### 4.2 Luồng gửi API và đồng bộ dữ liệu

1. **Trước khi thả:** xác minh dự án còn `ACTIVE`, quyền di chuyển, thẻ và cột đích tồn tại, mốc khác thẻ đang kéo và vẫn thuộc cột đích. Kiểm tra khóa phụ thuộc cho đích đã biết. Dùng một thao tác đặt thẻ chờ ghi trên mỗi bảng và khóa cùng lúc việc đặt thẻ, quản lý cột, tải thêm. Khi bắt đầu, hủy hoặc bỏ qua phản hồi phân trang cũ. Kiểm tra khóa đồng bộ trong handler để hai lần thả nhanh chỉ gửi một PATCH.
2. **Ngay khi thả:** giữ snapshot xác nhận gần nhất và tạo thứ tự hiển thị tạm thời trên dữ liệu chung của `useKanbanBoard`. Bỏ thẻ khỏi vị trí cũ và chèn trước mốc hoặc cuối cột. Nếu đổi cột, cập nhật `columnId`, trạng thái theo `statusGroup`, giảm số đếm cột nguồn và tăng số đếm cột đích. Trong cùng cột, chỉ đổi thứ tự. Giữ phiên bản và vị trí lưu trữ theo lần đọc gần nhất cho đến khi có phản hồi BE.
3. **Khi PATCH thành công:** lấy `columnId`, `position`, `status`, `version` từ thẻ BE trả về. Cập nhật cả dòng task đang dùng ở List/My Issues nếu có, rồi gọi `refreshBoard()` để thay thứ tự, tổng số, con trỏ và làm mới cảnh báo theo `boardRevision`. Nếu người dùng đang xem các trang sâu hơn ở cột nguồn hoặc đích, nạp lại phần đã xem bằng con trỏ mới. Nếu thẻ nằm sau phần đã nạp hoặc ra khỏi bộ lọc, vẫn báo đã chuyển đến cột đích và cho mở chi tiết. Nếu PATCH thành công nhưng GET thất bại, giữ thẻ theo kết quả đã lưu và hiện **Đã lưu vị trí. Chưa tải lại được bảng**, kèm nút **Tải lại**.
4. **Khi PATCH bị từ chối:** bỏ thứ tự tạm để trả thẻ về đúng khe ban đầu và khôi phục số đếm hai cột. Sau đó áp dụng cách tải lại và thông báo ở mục 5. Giữ snapshot cũ nếu GET lỗi tạm thời và cho tải lại. Với lỗi mất quyền đọc, dùng cách xử lý `401/403/404` của `useKanbanBoard`. Hoàn tác chỉ tác động đến thay đổi tạm của thao tác đang chờ.
5. **Khi đổi dự án, đăng xuất hoặc rời trang:** gắn request và phản hồi với phạm vi dự án cùng phiên đăng nhập. Hủy request nếu có thể và bỏ qua callback đã cũ, kể cả khi người dùng đổi A → B → A. Việc hủy ở trình duyệt vẫn có thể xảy ra sau khi BE nhận lệnh. Mở lại dự án bằng GET để đọc trạng thái đã lưu.

## 5. Xử lý lỗi và thông báo

| HTTP / mã | Phản hồi cho người dùng và hành động của FE |
|---|---|
| `401` sau khi luồng refresh token thất bại | Hoàn tác. Thông báo phiên đã hết hạn và dùng luồng đăng nhập hiện có. |
| `403` | Hoàn tác. Báo “Bạn không có quyền di chuyển công việc này.” Làm mới membership và quyền theo task. Nếu đã mất quyền đọc thì ẩn bảng sau lần kiểm tra quyền hoặc GET. |
| `409 PROJECT_NOT_ACTIVE` | Hoàn tác và khóa ghi ngay. Tải lại trạng thái dự án và quyền. Hiện “Dự án đã đóng, chỉ được xem.” |
| `409 TASK_DEPENDENCIES_UNMET` | Hoàn tác. Báo “Công việc còn tiền đề chưa hoàn thành.” Dùng `detail.blockedByTaskIds` để chỉ ra các tiền đề đã biết hoặc dẫn sang phần Phụ thuộc của chi tiết task. Tải lại cảnh báo. |
| `409 TASK_RESULT_SUBMISSION_REQUIRED` | Hoàn tác. Báo “Hãy nộp kết quả để chuyển công việc sang Chờ duyệt.” Cho mở chi tiết và đi đến Kết quả. |
| `409 TASK_RESULT_REVIEW_REQUIRED` / `TASK_REOPEN_REQUIRED` | Hoàn tác. Báo cần duyệt kết quả hoặc mở lại công việc có lý do. Hiện liên kết tới thao tác tương ứng khi người dùng có quyền và màn hình đã hỗ trợ. |
| `409 TASK_STATE_CONFLICT` | Hoàn tác. Ưu tiên lý do cụ thể từ BE, ví dụ “Công việc có kết quả đang chờ duyệt” hoặc “Thành viên chỉ có thể di chuyển công việc ở nhóm Cần làm hoặc Đang làm.” Với chuyển trạng thái không hợp lệ, báo “Không thể chuyển công việc sang nhóm trạng thái đã chọn.” Tải lại task nếu trạng thái đang hiển thị đã cũ. |
| `409 TASK_VERSION_CONFLICT` / `KANBAN_ANCHOR_CONFLICT` / `KANBAN_CURSOR_CONFLICT` | Hoàn tác nếu có thao tác tạm. Báo công việc hoặc vị trí thẻ vừa thay đổi và tải lại bảng. `detail.currentVersion` giúp đối chiếu lỗi phiên bản. Người dùng chọn vị trí lại từ trạng thái mới. |
| `404 KANBAN_COLUMN_NOT_FOUND` hoặc `404` task/dự án | Hoàn tác, báo cột hoặc công việc không còn trong bảng và tải lại. Nếu dự án không còn truy cập được, dùng màn hình lỗi dự án. |
| `400` hoặc lỗi nghiệp vụ khác | Hoàn tác, hiển thị thông báo từ bộ dịch lỗi FE hoặc thông báo hợp lệ từ BE. Phân biệt lỗi request với lỗi quyền để người dùng biết bước xử lý. |
| Mất mạng, timeout hoặc `5xx` | Bỏ thay đổi tạm và báo “Chưa xác nhận được vị trí đã lưu. Đang tải lại bảng.” Đọc lại trạng thái chuẩn vì PATCH có thể đã ghi trước khi mất phản hồi. Nếu GET cũng lỗi, giữ trạng thái xác nhận gần nhất, khóa kéo và cho **Tải lại**. GET thành công có thể cho thấy vị trí mới đã lưu. Chỉ gửi thao tác ghi tiếp khi người dùng thực hiện lại trên dữ liệu mới. |

Mỗi lỗi hiện một thông báo gắn với thao tác thả. Các ca cần đối soát giữ trạng thái đang cập nhật cho đến khi GET hoàn tất hoặc màn hình chuyển sang trạng thái có nút tải lại. [Bộ xử lý lỗi FE](src/features/kanban/errors.ts) · [Lớp vỏ lỗi BE](../group-work-backend/board-service/src/common/filters/http-exception.filter.ts)

## 6. Thứ tự thực hiện và bàn giao

| Bước | Thực hiện | Kết quả kiểm tra được |
|---|---|---|
| 1 | Chạy Docker với Atlas, tạo dữ liệu test và thử GET/PATCH qua Gateway bằng Postman. | Hai kiểu di chuyển hoạt động với đúng JWT. Xác nhận được bản ghi và lịch sử ở Atlas, cùng mã lỗi cho ca bị từ chối. |
| 2 | Xây dựng thao tác đặt thẻ có mốc, thứ tự tạm và khôi phục trong hook/context. | Trong cột và khác cột đều gửi đúng payload. Một lần thả tạo một PATCH. Mảng thẻ và số đếm đúng trước và sau phản hồi. |
| 3 | Nối vùng thả, vạch chèn, khóa đích và menu di chuyển. | Chuột, bàn phím và cảm ứng gọi cùng thao tác. Xử lý đúng cột trống, phân trang, bộ lọc và quyền trên từng task. |
| 4 | Hoàn thiện dịch lỗi, tải lại quyền và bảng, xử lý phản hồi về muộn. | Hai tab xung đột được đồng bộ, mất mạng có thể đối soát và kết quả dự án cũ không xuất hiện ở bảng mới. |
| 5 | Chạy test FE và nghiệm thu thủ công qua Docker + Atlas. | Các ca ở mục 7 đạt, dữ liệu trên UI, GET Kanban và Atlas khớp sau khi tải lại. |

## 7. Kiểm thử và tiêu chí nghiệm thu

| Ca kiểm thử | Kết quả mong đợi |
|---|---|
| Cùng cột, kéo đầu/giữa/cuối. Thả lại đúng khe cũ hoặc hủy kéo. | Thứ tự đổi ngay và còn đúng sau tải lại. Số đếm giữ nguyên. Khe cũ và hủy kéo không phát sinh PATCH. |
| Chuyển khác cột cùng nhóm, cột trống, và `TODO → IN_PROGRESS`. | Thẻ vào đúng khe, số đếm hai cột thay đổi. Cùng nhóm giữ `status`. Đổi nhóm hợp lệ nhận `status` và `version` mới, List cũng thấy cột mới. |
| Đích còn trang sau, đang lọc hoặc đang sắp xếp theo hạn. | Thả trước một mốc đã tải gửi ID đúng. Cuối phần tải hiện tại không bị hiểu là cuối cột. Giao diện chỉ cách chọn thứ tự thủ công hoặc dùng chuyển cuối cột có nhãn rõ. |
| Quyền của Owner, Member, Viewer và dự án đóng. | Owner có thể sắp xếp thẻ Review/Done trong nhóm. Member được giao hoặc tự tạo task cũ chưa giao có thể kéo task ở nhóm được phép. Member ngoài phạm vi và Viewer bị khóa. Dự án đóng xem được bảng. Nếu quyền bị thu hồi hoặc dự án đóng trong lúc thao tác, BE trả lỗi và FE hoàn tác rồi khóa lại. |
| Tiền đề và luồng duyệt. | Task đã biết bị chặn không thả được vào đích đổi nhóm bị khóa. Dùng dữ liệu tab cũ để kiểm tra BE trả `TASK_DEPENDENCIES_UNMET` và FE hoàn tác. Thử kéo vào Review khi chưa nộp, Review sang Done khi chưa duyệt, Done về In Progress khi chưa mở lại, và In Progress về To Do khi có kết quả chờ duyệt. Mỗi lỗi hiện đúng lý do. |
| Hai tab thay đổi cùng task, chuyển thẻ mốc sang cột khác, xóa thẻ mốc hoặc xóa cột đích. | Tab cũ hoàn tác đúng khe, nhận mã lỗi tương ứng, tải lại và hiển thị trạng thái BE. Thao tác tiếp theo dùng `version` mới. |
| Phản hồi chậm hoặc mất mạng trước/sau khi BE ghi. | Thẻ phản hồi ngay khi thả, không có ghi trùng khi thả liên tiếp. Sau lỗi, GET cho thấy đúng vị trí đã lưu. Nếu GET lỗi, nút **Tải lại** phục hồi bảng và cho phép kéo tiếp sau khi dữ liệu sẵn sàng. |
| Race với phân trang, quản lý cột và đổi dự án A → B → A. | Phản hồi đọc cũ không làm mất thứ tự vừa đặt. Không có thẻ trùng, toast lạc dự án hoặc ghi đè bảng đang mở. |
| Lần ghi thực qua Docker + Atlas. | Network thấy PATCH qua Gateway, GET sau tải lại đúng thứ tự. Atlas `tasks` khớp vị trí và phiên bản. `task_history` có một `KANBAN_MOVED` cho lần di chuyển thành công. |

Mở rộng test Vitest hiện có cho các trường hợp chọn mốc, hoàn tác đúng chỉ số và số đếm, phiên bản xung đột, request về muộn, quyền và lỗi khi tải lại. Kiểm thử kéo bằng trình duyệt với Network throttling để quan sát thẻ trước khi API phản hồi. Chạy `npm run test`, `npm run typecheck` và `npm run build` trong repo FE. [Test hook bảng](src/features/kanban/hooks/useKanbanBoard.test.ts) · [Test thẻ](src/features/kanban/components/PlaneIssueCard.test.tsx) · [Test lỗi](src/features/kanban/errors.test.ts) · [Scripts FE](package.json)
