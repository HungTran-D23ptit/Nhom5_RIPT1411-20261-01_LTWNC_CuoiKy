# Kế hoạch FE Work — Bộ lọc và danh sách công việc

| Đầu việc | Kết quả cần có |
| --- | --- |
| **Work – Công việc** | Tìm theo mã hoặc tên và kết hợp với người phụ trách, nhãn, trạng thái, khoảng hạn chót. Kanban và List dùng cùng bộ lọc trong một dự án, có nút **Xóa bộ lọc** và thông báo khi truy vấn thành công nhưng rỗng. |
| **Work – Danh sách** | Bảng hiển thị mã, tên, trạng thái, người phụ trách, ưu tiên, ngày bắt đầu, hạn chót và tiến độ checklist. Sắp xếp và nhóm qua API theo hạn chót, ưu tiên, trạng thái hoặc người phụ trách. Công việc chưa có hạn nằm cuối toàn bộ tập kết quả, kể cả khi đổi chiều sắp xếp hoặc bật nhóm. |

Các kế hoạch FE tham chiếu gồm [Kanban](kế_hoạch_fe_work_kanban.md), [Tổng quan dự án](kế_hoạch_fe_work_dashboard_tong_quan.md), [Tạo, xem, sửa và phân công task](kế_hoạch_fe_work_task.md), [Kéo thả Kanban](kế_hoạch_fe_work_kanban_keo_tha.md), [Xóa và mở lại task](kế_hoạch_fe_work_xoa_mo_lai_task.md), [Checklist và nhãn](kế_hoạch_fe_work_checklist_nhan.md) và [Bình luận và lịch sử](kế_hoạch_fe_work_binh_luan_lich_su.md).

## 1. Hiện trạng và điểm tích hợp

| Điểm tích hợp | Hiện trạng và công việc FE |
| --- | --- |
| [ProjectContext.jsx](src/app/pages/projects/context/ProjectContext.jsx) | `filteredIssues` lọc và sắp xếp cục bộ. Tạo một bộ lọc dùng chung cho Kanban/List và dùng kết quả API làm nguồn hiển thị của hai trang. Tái sử dụng dự án đang chọn, thành viên, nhãn và cơ chế làm mới dữ liệu. |
| [PlaneLayout.jsx](src/app/pages/projects/layout/PlaneLayout.jsx) và [PlaneDisplayFiltersPopover.jsx](src/app/pages/projects/components/PlaneDisplayFiltersPopover.jsx) | Có sẵn ô tìm, popover và nút đổi chế độ xem. Bổ sung khoảng hạn, đổi lựa chọn trạng thái sang nhóm trạng thái BE và gắn sắp xếp/nhóm với truy vấn List. Cập nhật bộ đếm ở thanh công cụ theo tổng kết quả API. |
| [board.api.js](src/api/board.api.js) và [useProjectTaskRows.js](src/features/kanban/hooks/useProjectTaskRows.js) | Có `getProjectTaskListApi`; hook hiện đọc nối tất cả các trang và chỉ giữ mảng dòng. Thêm chế độ đọc từng trang cho List và giữ `meta`/`groups`. `MyIssuesPage` cũng dùng hook qua context, nên rà lại nơi gọi trước khi đổi giá trị trả về. |
| [KanbanPage.jsx](src/app/pages/projects/KanbanPage.jsx) và [useKanbanBoard.js](src/features/kanban/hooks/useKanbanBoard.js) | Board tải thẻ theo con trỏ từng cột. Kết hợp danh sách ID khớp từ API task với thẻ của board để bộ lọc bao quát cả các trang thẻ phía sau. |
| [ListPage.jsx](src/app/pages/projects/ListPage.jsx), [mappers.ts](src/features/kanban/mappers.ts) và [TaskChecklist.jsx](src/features/work-task/TaskChecklist.jsx) | Tái sử dụng bảng, chuẩn hóa task và màn chi tiết. Thêm phân trang, tiêu đề nhóm và bộ tải tiến độ checklist cho trang đang xem. Hiện cột Checklist dùng cache của chi tiết và hiện “Xem checklist” khi chưa có dữ liệu. |

Các route hiện có là `/projects/kanban`, `/projects/:projectId/kanban` và `/projects/list`. Khi đổi chế độ xem từ đường dẫn Kanban có `projectId`, đồng bộ dự án từ route sang lựa chọn của List để hai trang cùng truy vấn đúng dự án. Kiểm tra hồi quy ở Calendar, My Issues, thao tác mở chế độ xem đã lưu và liên kết từ trang Phân tích. [Routes](src/app/router/protected.jsx) · [ViewsPage](src/app/pages/projects/ViewsPage.jsx) · [AnalyticsPage](src/app/pages/projects/AnalyticsPage.jsx)

## 2. Kết nối FE, Docker và MongoDB Atlas

```mermaid
flowchart LR
  FE[React / Vite] -->|HTTP + Bearer JWT| GW[API Gateway :3000]
  subgraph Docker
    GW -->|/api/auth| AUTH[auth-service]
    GW -->|/api/projects| WS[workspace-service :3001]
    GW -->|/api/work| BOARD[board-service :3002]
    BOARD -->|Kiểm tra thành viên dự án| WS
  end
  BOARD -->|WORK_MONGO_URI| ATLAS[(MongoDB Atlas - Work DB)]
```

### 2.1 Chuẩn bị Atlas và chạy backend

1. Dùng Work DB dev/test trên Atlas. Thêm IP ra Internet của môi trường chạy Docker vào **IP Access List**, tạo database user có quyền đọc, ghi và tạo index trên Work DB, rồi lấy URI từ **Connect → Drivers**. Mã hóa ký tự đặc biệt trong thông tin xác thực của URI. [Kết nối Atlas bằng driver](https://www.mongodb.com/docs/atlas/driver-connection/) · [Định dạng URI MongoDB](https://www.mongodb.com/docs/manual/reference/connection-string-formats/)
2. Tạo `group-work-backend/.env.atlas` với `WORK_MONGO_URI`. Với cấu hình tối thiểu này, Auth và Workspace dùng MongoDB local của Compose, còn Board và nguồn đọc Work của Analytics dùng Atlas. Tạo task thử qua API của cùng stack để `projectId` và ID người phụ trách khớp với dữ liệu Workspace. Nếu Auth và Workspace cũng dùng Atlas, đặt thêm `AUTH_MONGO_URI` và `WORKSPACE_MONGO_URI` theo từng database của cùng môi trường. [Compose chính](../group-work-backend/docker-compose.yml) · [Compose Work](../group-work-backend/docker-compose.work.yml)
3. Đặt thông tin xác thực trong `.env.atlas` của BE. Nếu stack dev dùng thiết lập JWT hoặc token nội bộ riêng, đưa các giá trị cần dùng vào cấu hình Compose khi chuyển sang `.env.atlas`. `.env.local` phía FE chỉ cần URL Gateway. Nếu PowerShell đang có biến `WORK_MONGO_URI`, kiểm tra giá trị đang được dùng vì môi trường shell được Compose ưu tiên khi nội suy. Mở Docker Desktop và chạy lệnh từ `group-work-backend` để đường dẫn build trỏ tới các service đúng thư mục. [Biến môi trường Compose](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)

```dotenv
WORK_MONGO_URI=mongodb+srv://<db-user>:<encoded-password>@<cluster-host>/ptit_groupwork_work?retryWrites=true&w=majority
```

```powershell
Set-Location 'D:\ÔN TẬP\WEBNC\group-work-backend'
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml config --quiet
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml up -d --build
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml ps -a
Invoke-RestMethod 'http://localhost:3000/health'
Invoke-RestMethod 'http://localhost:3002/health'
```

Nếu dùng MongoDB local, chạy cả hai file Compose với `WORK_MONGO_URI` mặc định của overlay để Board dùng replica set `rs0`. API List dùng phiên đọc snapshot, nên khi health qua nhưng List báo lỗi, kiểm tra kết nối Work DB và replica set/Atlas trước. Có thể dùng `docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml logs --tail 100 board-service workspace-service api-gateway` để kiểm tra. [TaskStore](../group-work-backend/board-service/src/modules/tasks/task-store.service.ts) · [Xử lý lỗi kết nối Atlas](https://www.mongodb.com/docs/atlas/troubleshoot-connection/)

### 2.2 Chạy FE và kiểm tra luồng đọc

Đặt `VITE_API_URL=http://localhost:3000` trong `group-work-frontend/.env.local`. Nếu chạy stack fixture riêng ở cổng `13000`, đặt Vite và `base_url` của Postman về cùng cổng. Khởi động lại Vite sau khi đổi biến. [Cấu hình FE](src/configs/auth.config.js) · [Hướng dẫn test Postman](../group-work-backend/huong_dan_test_be_postman.md)

```powershell
Set-Location 'D:\ÔN TẬP\WEBNC\group-work-frontend'
npm ci
npm run dev
```

1. Đăng nhập qua `POST /api/auth/login`. Lấy `projectId` từ `GET /api/projects`, xác nhận quyền qua `GET /api/projects/:projectId/members/me` và dùng cùng token cho các request Work qua Gateway.
2. Đọc `GET /api/work/projects/:projectId/tasks?view=list&page=1&limit=20`, rồi thử query lọc và nhóm ở mục 3. Đối chiếu `id`, mã, người phụ trách và hạn với task thử ở Kanban và bản ghi trong collection `tasks` của Work DB trên Atlas. Nếu Atlas chưa có task, tạo task trong dự án dev đang mở bằng luồng Work hiện có rồi đọc lại.
3. Kiểm tra Network trong trình duyệt sau khi nối FE. Địa chỉ đích là Gateway, các key nhiều giá trị xuất hiện lặp đúng tên, body trả `data.items` và `data.meta`. Thử token của tài khoản ngoài dự án để xác nhận Gateway/BE từ chối và FE hiển thị lỗi quyền. [Postman Kanban/List](../group-work-backend/huong_dan_postman_work_kanban_list.md) · [Postman bộ lọc và checklist](../group-work-backend/huong_dan_postman_work_checklist_nhan_binh_luan_loc_task.md)

## 3. Hợp đồng API hiện có

Tái sử dụng Axios đang gắn Bearer token, `skipToast` và `AbortSignal` cho các request đọc. Lấy payload bằng `unwrapData(response.data)`. `GET /api/work/projects/:projectId/tasks` hỗ trợ lọc ở cả hai chế độ. Dùng `view=list` cho List và truy vấn kết quả lọc của Kanban để nhận thêm `columnId`, dữ liệu dòng đầy đủ và cả trạng thái cũ được quy về nhóm chuẩn. [Axios](src/utils/axios.js) · [TaskFilterDto](../group-work-backend/board-service/src/modules/tasks/task.dto.ts) · [TaskQueryService](../group-work-backend/board-service/src/modules/tasks/task-query.service.ts)

| Tham số | Cách gửi từ FE |
| --- | --- |
| `q` | Tìm chuỗi con trong `code` hoặc `title`, không phân biệt hoa/thường. Trim, bỏ qua chuỗi rỗng, tối đa 200 ký tự. |
| `assigneeId` | Gửi ID người dùng từ `GET /api/projects/:projectId/members`. BE đối chiếu cả `assigneeId` và `assigneeIds` của task. |
| `labelId` | Gửi ID từ `GET /api/work/projects/:projectId/labels`. Dùng lại danh mục nhãn đã tải theo dự án. |
| `status` | Gửi `TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`. Các cột Kanban dùng `statusGroup` để đối chiếu. Một nhóm trạng thái có thể có nhiều cột. |
| `dueFrom`, `dueTo` | Gửi ngày `YYYY-MM-DD` và có thể chọn riêng một đầu. BE tính cả ngày biên theo giờ Việt Nam. Nếu có một trong hai điều kiện, kết quả chỉ gồm task có hạn. Kiểm tra `dueFrom <= dueTo` trên form. |
| `view`, `page`, `limit` | `view=list`, trang bắt đầu từ `1`, mặc định `limit=20`, tối đa `100`. |
| `sortBy`, `sortDir` | `dueDate`, `priority`, `status`, `assignee` và `asc`/`desc`. Mặc định `dueDate`/`asc`. Hai tham số có hiệu lực ở `view=list`. |
| `groupBy` | `none` hoặc `dueDate`, `priority`, `status`, `assignee`. |

BE áp dụng **AND giữa các loại bộ lọc** và **OR giữa các lựa chọn của cùng loại** đối với thành viên, nhãn và trạng thái. Dùng `URLSearchParams.append` hoặc serializer tương đương để tạo `assigneeId=u1&assigneeId=u2`, `labelId=l1&labelId=l2` và `status=TODO&status=REVIEW`. Chuẩn hóa mảng, bỏ các key rỗng và truyền giá trị ngày nguyên dạng từ input ngày. [DTO và kiểm tra tham số](../group-work-backend/board-service/src/modules/tasks/task.dto.ts) · [Quy tắc ngày](../group-work-backend/board-service/src/modules/tasks/task-dates.ts)

Ví dụ qua Gateway với ID mẫu cần thay bằng ID của dự án đang kiểm thử.

```http
GET /api/work/projects/<projectId>/tasks?view=list&page=1&limit=20&q=TASK&assigneeId=u1&assigneeId=u2&labelId=l1&status=TODO&status=REVIEW&dueFrom=2026-12-01&dueTo=2026-12-31&sortBy=priority&sortDir=desc&groupBy=status
GET /api/work/projects/<projectId>/tasks?view=list&page=1&limit=20&sortBy=dueDate&sortDir=desc&groupBy=dueDate
```

| Payload | Cách dùng |
| --- | --- |
| `items` | Dòng từ `tasks` gồm `id`, `projectId`, `code`, `title`, `status`, `columnId`, `priority`, `assigneeId`, `assigneeIds`, `labelIds`, `startDate`, `dueDate`, `version`. |
| `meta` | Đọc `total`, `page`, `limit`, `totalPages` để hiển thị tổng số và điều hướng trang. `total` tính sau khi áp dụng bộ lọc. |
| `groups` | Khi bật nhóm, mỗi phần tử là `{ key, hasDueDate, offset, count }`. `offset` bắt đầu từ `0` trong `items` của trang hiện tại, `count` là số dòng của phần nhóm trên trang. |
| `GET /tasks/:taskId/checklist` | Có cùng tiền tố dự án Work. Đọc `progress: { completed, total, percent }` và `version` từ phản hồi để bổ sung cột Checklist. |

Guard của BE kiểm tra quyền thành viên theo `projectId` cho các GET Work. Owner, Member và Viewer có quyền đọc của dự án dùng được bộ lọc, kể cả khi dự án đã đóng. Các nút ghi tiếp tục theo quyền hiện có. [TasksController](../group-work-backend/board-service/src/modules/tasks/tasks.controller.ts) · [ProjectMembershipGuard](../group-work-backend/board-service/src/common/guards/project-membership.guard.ts) · [ChecklistController](../group-work-backend/board-service/src/modules/tasks/checklist.controller.ts)

## 4. Bộ lọc dùng chung và Kanban

1. Dùng một bộ trạng thái gồm từ khóa, danh sách ID thành viên, nhãn, nhóm trạng thái và hai mốc hạn. Lấy lựa chọn từ `members`, `useProjectLabels` và `STATUS_GROUPS`. Hiện số điều kiện đã chọn và nút **Xóa bộ lọc** cả trong thanh lọc lẫn màn hình rỗng. Đặt ô tìm ở vị trí truy cập được trên màn hình nhỏ. Khi đổi dự án hoặc tài khoản, đặt lại trạng thái có phạm vi dự án. Khi đổi Kanban/List trong cùng dự án, giữ bộ lọc đang áp dụng.
2. Áp dụng ngay các lựa chọn hợp lệ, debounce ô mã/tên khoảng 300 ms và bỏ qua khoảng hạn sai. Đổi bộ lọc, nhóm hoặc sắp xếp thì về trang 1. Nút xóa đặt lại cả từ khóa đang gõ và từ khóa đã áp dụng ngay, đồng thời giữ lựa chọn sắp xếp/nhóm của List. Gắn kết quả với `projectId`, người dùng, query và lần tải. Hủy request cũ và bỏ phản hồi đến muộn khi đổi phạm vi. [Hook debounce hiện có](src/hooks/useDebounceValue.js)
3. Kanban lấy cột, thứ tự thẻ và `nextCursor` từ API board hiện có. Khi có bộ lọc, đọc tất cả các trang **kết quả khớp** qua `/tasks?view=list`, với `limit` tối đa 100, khử trùng theo ID và tính số kết quả theo `columnId`. Hiển thị thẻ từ `boardIssues` theo giao với tập ID khớp để giữ thứ tự của cột. Khi bỏ bộ lọc, tái sử dụng dữ liệu board và phân trang theo con trỏ như hiện tại. Hai GET Kanban hiện chỉ nhận tham số phân trang. [KanbanController](../group-work-backend/board-service/src/modules/kanban/kanban.controller.ts) · [Kanban DTO](../group-work-backend/board-service/src/modules/kanban/kanban.dto.ts)
4. Nếu một cột có kết quả khớp ở trang sau, dùng `loadMoreColumn` đọc theo con trỏ đến khi tìm được thẻ khớp đầu tiên cho cột đang mở. Hiện **Tải thêm kết quả** khi cột còn thẻ khớp chưa tải. Với truy vấn đang chạy, hiện trạng thái tải. Sau phản hồi `total=0`, hiện **Không có công việc phù hợp**. Nếu kết quả khớp chưa được ánh xạ vào cột, hiện số lượng và liên kết sang List với cùng bộ lọc. Nếu hết con trỏ mà số liệu chênh do board vừa đổi, làm mới board và truy vấn lọc.
5. Khi kéo thả trong chế độ lọc, lấy mốc từ thứ tự cột gốc, kể cả thẻ đang ẩn. Nếu mốc chưa tải, yêu cầu tải tiếp hoặc cho về bảng đầy đủ để đặt vị trí. Luồng thêm, sửa, gán, gắn nhãn, chuyển cột, xóa và mở lại dùng cơ chế làm mới chung để task có thể xuất hiện hoặc rời bộ lọc sau khi BE xác nhận. [Luồng đặt vị trí](kế_hoạch_fe_work_kanban_keo_tha.md)
6. Giữ tương thích với bộ lọc ưu tiên sẵn có và các nơi mở danh sách từ Views/Phân tích. `priority` trong endpoint này là giá trị của `sortBy`/`groupBy`. Riêng khi người dùng dùng bộ lọc ưu tiên cũ, áp dụng nó trên tập kết quả đã đọc đủ từ BE, sau đó tính lại phân trang và đoạn nhóm để số đếm đúng, giữ thứ tự do BE trả về. Luồng năm điều kiện chính của List dùng phân trang trực tiếp từ API. Khi mở chế độ xem lưu theo cột, lấy `statusGroup` từ cột dự án đang chọn cho lựa chọn trạng thái. [TaskFilterDto](../group-work-backend/board-service/src/modules/tasks/task.dto.ts) · [ViewsPage](src/app/pages/projects/ViewsPage.jsx)

## 5. Danh sách dạng bảng

- **Thứ tự và phân trang.** Khởi tạo theo hạn tăng dần, 20 dòng/trang. Khi đổi tùy chọn, gửi `sortBy`, `sortDir`, `groupBy` và dựng bảng theo nguyên thứ tự `items`. Tổng kết quả lấy từ `meta.total`. Nếu thao tác xóa làm trang hiện tại vượt `meta.totalPages`, chuyển đến trang hợp lệ cuối cùng. Cho phép chọn nhiều dòng trong trang đang xem và đặt lại lựa chọn khi đổi truy vấn/trang để thao tác hàng loạt có phạm vi rõ ràng.
- **Tiêu đề nhóm.** Dựng mỗi đoạn từ `items.slice(offset, offset + count)` theo thứ tự `groups`. Nếu nhóm có cùng `key` xuất hiện ở hai phần có hạn và chưa có hạn, hiển thị hai đoạn theo `hasDueDate`. Với nhóm theo hạn, `key=null` là **Chưa có hạn**. Với nhóm theo người phụ trách, `key=null` là **Chưa giao**. BE nhóm theo một người phụ trách chính, còn ô người phụ trách vẫn hiển thị toàn bộ người được giao. Chuyển key trạng thái/ưu tiên thành nhãn UI và key người dùng thành tên từ danh mục thành viên. Khi nhóm và sắp xếp theo cùng trường, thứ tự các nhóm vẫn theo BE, nên kiểm thử riêng hành vi này. [Thứ tự và phân đoạn nhóm của BE](../group-work-backend/board-service/src/modules/tasks/task-query.service.ts)
- **Thông tin dòng.** Giữ mã và tên mở được chi tiết task theo `id`, kể cả khi task nằm ngoài trang thẻ Kanban đã tải. Chuyển mã trạng thái và ưu tiên thành nhãn/biểu tượng hiện có. Hiển thị tất cả người phụ trách, ưu tiên tên trong danh mục dự án và có giá trị thay thế cho dữ liệu cũ. Dùng `taskCalendarDay` cho ngày bắt đầu/hạn theo giờ Việt Nam. Hạn rỗng hiển thị **Chưa có hạn**. [Tiện ích ngày](src/features/kanban/constants.ts) · [Kế hoạch chi tiết task](kế_hoạch_fe_work_task.md)
- **Tiến độ checklist.** List API hiện trả trường của dòng task, còn checklist có API đọc riêng. Dùng `getTaskChecklistApi` cho các dòng của trang đang xem với số request đồng thời giới hạn, ví dụ 4, và dùng lại `rememberChecklist`. Tra cache theo dự án, tài khoản, `taskId` và `version` của dòng, cập nhật từ màn chi tiết, hủy tác vụ đọc của trang cũ khi đổi bộ lọc hoặc trang. Khi phiên bản lệch, kiểm tra lại phiên bản dòng trước khi dùng kết quả trễ. Hiện `2/5 · 40%`, **Chưa có checklist** nếu API xác nhận `total=0`, hoặc lỗi/thử lại ở ô tương ứng. Tiến độ checklist chỉ phản ánh các mục checklist. [Trường trả về của List](../group-work-backend/board-service/src/modules/tasks/task-row.ts) · [Checklist service](../group-work-backend/board-service/src/modules/tasks/checklist.service.ts) · [Kế hoạch checklist](kế_hoạch_fe_work_checklist_nhan.md)
- **Đồng bộ dữ liệu.** List dùng dòng từ truy vấn hiện tại để quyết định một task xuất hiện ở trang và nhóm nào. Sau khi lưu thành công ở chi tiết hoặc Kanban, làm mới truy vấn đang hoạt động bằng cơ chế `taskDataRevision`/`refreshTaskLifecycle` và cập nhật cache checklist theo phiên bản mới. Mở lại chi tiết bằng `id` từ dòng để tải bản mới nhất. [ProjectContext](src/app/pages/projects/context/ProjectContext.jsx) · [TaskDialog](src/features/work-task/TaskDialog.jsx)

## 6. Trạng thái và lỗi

| Tình huống | Hiển thị và hành động |
| --- | --- |
| Chưa chọn dự án | Hướng người dùng đến trang chọn dự án. |
| Đang tải lần đầu hoặc đang áp dụng điều kiện | Hiện skeleton hoặc trạng thái đang tải ở khu vực kết quả, giữ điều khiển bộ lọc khả dụng. |
| Thành công, rỗng và đã lọc | **Không có công việc phù hợp** cùng nút **Xóa bộ lọc**. |
| Thành công, dự án chưa có task | **Chưa có công việc nào**. Hiện **Tạo công việc** nếu có quyền. |
| `400` | Hiện lỗi tham số hoặc lỗi khoảng ngày cạnh điều khiển liên quan. Giữ điều kiện để người dùng sửa. |
| `401`, `403`, `404` | Dùng cơ chế làm mới phiên cho `401`. Nếu phiên hết hạn thì yêu cầu đăng nhập. Với `403` hoặc `404` ở truy vấn dự án, ẩn dữ liệu thuộc truy vấn đó và điều hướng đến chọn dự án khi cần. |
| Mất mạng, `5xx` hoặc tải danh mục lỗi | Hiện lỗi và **Thử lại** cho phần bị ảnh hưởng. Nếu tải nhãn, thành viên hoặc checklist lỗi, các phần đã đọc thành công vẫn hiển thị, tùy theo quyền truy cập. |

## 7. Thứ tự triển khai

| Bước | Việc thực hiện | Kết quả kiểm tra |
| --- | --- | --- |
| 1. Môi trường và API | Chạy Compose với Atlas, chạy FE, đối chiếu request lọc, nhóm, checklist và kiểm tra quyền qua Gateway. | Cùng task ID xuất hiện trong dữ liệu API và Atlas. |
| 2. Trạng thái và truy vấn | Chuẩn hóa tham số API, nguồn lựa chọn và bộ lọc dùng chung. Tách chế độ tải List theo trang và truy vấn ID khớp của Kanban. | Network gửi đủ điều kiện, đúng định dạng, hủy được request cũ. |
| 3. List | Hiển thị dòng, phân trang, nhóm, sắp xếp và tiến độ checklist. Gắn luồng mở chi tiết và chọn dòng. | Thứ tự, nhóm, số dòng và số trang khớp phản hồi. |
| 4. Kanban | Ghép kết quả lọc với dữ liệu cột, tải thẻ khớp qua con trỏ, xử lý nhãn số lượng và trạng thái rỗng. | Thẻ ở trang sau vẫn tìm được, đổi chế độ xem giữ đúng bộ lọc. |
| 5. Đồng bộ và nghiệm thu | Làm mới theo vòng đời task và kiểm thử quyền, lỗi, phân trang, thao tác kéo thả trên dữ liệu dev. | Hoàn thành các ca ở mục 8. |

## 8. Kiểm thử và tiêu chí nghiệm thu

Chuẩn bị hai dự án dev và dữ liệu có ít nhất hai thành viên, hai nhãn, nhiều trạng thái/ưu tiên, một cột Kanban có nhiều hơn một trang thẻ, và các task checklist rỗng, đang làm và đã hoàn tất. Dùng dữ liệu cũ hoặc fixture dev cho trường hợp thiếu hạn vì API tạo task hiện yêu cầu hạn. Đặt vài task ở hai biên ngày giờ Việt Nam và một số task có chung giá trị nhóm ở hai phần có hạn/chưa có hạn. [Fixture và ca BE tham chiếu](../group-work-backend/board-service/test/integration/work-tasks.test.cjs)

| Ca kiểm thử | Kết quả mong đợi |
| --- | --- |
| Tìm theo đoạn mã/tên, gồm dấu cách và ký tự đặc biệt, kết hợp cả năm điều kiện | Query đi qua Gateway đúng giá trị. Task khớp một lựa chọn trong mỗi loại đã chọn và thỏa toàn bộ các loại. Task đã xóa hoặc thuộc dự án khác bị loại. |
| Rỗng, xóa bộ lọc, chuyển Kanban/List, gõ nhanh rồi đổi dự án | Hiện rỗng đúng lúc. Xóa đủ các điều kiện. Cùng dự án giữ bộ lọc, dữ liệu phản hồi trễ của dự án cũ bị loại. |
| Lọc Kanban với thẻ ở trang sau hoặc chưa vào cột | Thẻ có cột xuất hiện đúng cột và đúng thứ tự khi tải đến. Task chưa vào cột có đường dẫn sang List. Thử đặt vị trí khi có thẻ ẩn giữa hai thẻ đang hiện. |
| Bốn trường sắp xếp ở hai chiều, bốn kiểu nhóm và nhiều trang | Thứ tự hiển thị và đoạn nhóm khớp `items`/`groups`. Công việc chưa có hạn luôn cuối cả tập kết quả. Khi bật lọc hạn, task chưa có hạn bị loại. `version`, `position`, `columnId` và trạng thái của task trên Atlas giữ nguyên sau các GET sắp xếp/nhóm. |
| Checklist, đổi người làm, sửa hạn hoặc xóa từ chi tiết | Tiến độ và vị trí dòng cập nhật theo phản hồi mới. Task hết khớp biến mất. Khi checklist lỗi, dòng vẫn hiển thị và thử lại được. |
| Owner, Member, Viewer, dự án đóng, tài khoản ngoài dự án | Thành viên có quyền đọc vẫn lọc và xem được. Nút ghi tuân theo quyền dự án. Tài khoản ngoài dự án không thấy task hoặc kết quả cache của dự án. |

Ưu tiên Vitest cho serializer nhiều giá trị, xử lý nhóm có `key` lặp ở hai phần hạn, hủy truy vấn cũ và lọc Kanban khi thẻ khớp nằm ở trang sau. Chạy `npm test` và `npm run build` sau khi triển khai FE. Nghiệm thu tích hợp trên stack dev với Network và Atlas Data Explorer để đối chiếu dữ liệu thực.

Kế hoạch đã đối chiếu với mã nguồn FE/BE và cấu hình Compose đã qua `config --quiet`. Các ca chạy qua Gateway với dữ liệu Atlas thuộc bước nghiệm thu tích hợp.
