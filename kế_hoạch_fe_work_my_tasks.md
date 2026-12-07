# Kế hoạch FE Work — Việc của tôi (My Tasks)

| Đầu việc | Kết quả cần có |
| --- | --- |
| **My Tasks toàn hệ thống và trong dự án** | Xem công việc được giao cho tài khoản đang đăng nhập. Chuyển giữa tất cả dự án còn quyền và dự án đang xem. Hiển thị tổng số, số theo trạng thái, số quá hạn và tỷ lệ hoàn thành của phạm vi đã chọn. Bấm công việc để mở chi tiết của đúng dự án. |
| **Tìm kiếm, lọc và sắp xếp** | Tìm theo mã hoặc tên. Kết hợp bộ lọc dự án, trạng thái, nhãn và hạn chót. Chọn hạn gần nhất hoặc xa nhất trước. Công việc chưa có hạn đứng cuối toàn bộ kết quả ở cả hai chiều. |
| **Dữ liệu và quyền** | Dùng cùng bản ghi với Kanban, List và Timeline. Viewer đọc được công việc đã giao cho mình khi còn quyền dự án. Form tạo và phân công loại Viewer khỏi danh sách người có thể nhận công việc mới. |

Tài liệu FE tham chiếu. [Kanban](kế_hoạch_fe_work_kanban.md) · [Tổng quan dự án](kế_hoạch_fe_work_dashboard_tong_quan.md) · [Tạo, xem, sửa và phân công](kế_hoạch_fe_work_task.md) · [Kéo thả Kanban](kế_hoạch_fe_work_kanban_keo_tha.md) · [Xóa và mở lại](kế_hoạch_fe_work_xoa_mo_lai_task.md) · [Checklist và nhãn](kế_hoạch_fe_work_checklist_nhan.md) · [Bình luận và lịch sử](kế_hoạch_fe_work_binh_luan_lich_su.md) · [Bộ lọc và danh sách](kế_hoạch_fe_work_loc_danh_sach.md)

Tài liệu BE để đối chiếu khi triển khai. [Hợp đồng My Tasks và Timeline](../group-work-backend/kế_hoạch_work_my_tasks_timeline_api.md) · [OpenAPI của Board](../group-work-backend/board-service/openapi.json) · [Hướng dẫn Postman](../group-work-backend/huong_dan_postman_work_my_tasks_timeline.md) · [Postman collection](../group-work-backend/postman_collection.json)

## 1. Hiện trạng và file dự kiến sửa

| Điểm tích hợp | Việc cần làm |
| --- | --- |
| [MyIssuesPage.jsx](src/app/pages/projects/MyIssuesPage.jsx) | Trang đang lấy `issues` của dự án trong context, lọc người phụ trách và tính quá hạn ngay trên FE. Chuyển sang hai API My Tasks. Dùng chung trang cho cả hai phạm vi, với bảng công việc, thanh lọc, chỉ số và phân trang. |
| [protected.jsx](src/app/router/protected.jsx) · [projects.js](src/app/navigation/projects.js) · [PlaneLayout.jsx](src/app/pages/projects/layout/PlaneLayout.jsx) · [PlaneCommandPalette.jsx](src/app/pages/projects/components/PlaneCommandPalette.jsx) | Giữ liên kết **Việc của tôi** toàn hệ thống và thêm điểm vào theo dự án. Cập nhật tiêu đề và lựa chọn đang bật. Số cạnh menu hiện lấy từ `issues` của dự án. Có thể bỏ số ở menu và hiển thị tổng chính xác tại trang từ API. |
| [ProjectContext.jsx](src/app/pages/projects/context/ProjectContext.jsx) · [useProjectTaskRows.js](src/features/kanban/hooks/useProjectTaskRows.js) | Nhận `projectId` trên route mới và bỏ nhánh tự gọi List cho `/projects/my-issues`. Giữ các luồng lấy dữ liệu Kanban/List. Dùng lại tín hiệu làm mới task và quyền project để cập nhật My Tasks. |
| [board.api.js](src/api/board.api.js) · [axios.js](src/utils/axios.js) · [taskList.js](src/features/kanban/taskList.js) | Thêm `getMyTasksApi(params, config)` và `getProjectMyTasksApi(projectId, params, config)`. Dùng Axios gắn JWT, `URLSearchParams` cho key lặp và `AbortSignal` cho request đọc. Dùng lại cách chuẩn hóa và mã hóa bộ lọc của List cho các trường có cùng ý nghĩa. |
| [ListPage.jsx](src/app/pages/projects/ListPage.jsx) · [mappers.ts](src/features/kanban/mappers.ts) · [useProjectLabels.js](src/features/work-task/useProjectLabels.js) | Dùng lại cách dựng dòng, badge trạng thái và hiển thị nhãn. Giữ `projectId`, `version`, `isOverdue` từ API trong mapper My Tasks. Tái sử dụng cách đọc danh mục nhãn phân trang. |
| [PlanePeekOverview.jsx](src/app/pages/projects/components/PlanePeekOverview.jsx) · [TaskDialog.jsx](src/features/work-task/TaskDialog.jsx) · [taskFields.js](src/features/work-task/taskFields.js) | Dùng luồng chi tiết task qua `?task=`. Dùng lại quyền và `eligibleAssignees` để kiểm soát tạo, sửa và giao việc theo dự án chứa task. |

Dự kiến thêm `src/features/my-tasks/useMyTasks.js` để quản lý truy vấn, `myTasksQuery.js` để chuyển bộ lọc thành tham số và các thành phần thanh lọc, chỉ số nếu cần tách khỏi `MyIssuesPage`. Dữ liệu danh sách và bộ lọc My Tasks có vòng đời riêng với bộ lọc Kanban/List.

## 2. Kết nối FE, Docker và MongoDB Atlas

```mermaid
flowchart LR
  FE[React / Vite] -->|HTTP và Bearer JWT| GW[API Gateway :3000]
  subgraph Docker
    GW -->|/api/auth| AUTH[auth-service]
    GW -->|/api/projects| WS[workspace-service]
    GW -->|/api/work| BOARD[board-service :3002]
    BOARD -->|Quyền dự án của người gọi| WS
  end
  BOARD -->|WORK_MONGO_URI| ATLAS[(MongoDB Atlas - Work DB)]
```

### 2.1 Chạy backend Docker với Work DB trên Atlas

1. Dùng Atlas dev/test. Thêm IP ra Internet của máy chạy Docker vào **IP Access List**. Tạo database user có quyền đọc, ghi và tạo index trong Work DB, lấy URI từ **Connect → Drivers**. Mã hóa ký tự đặc biệt trong thông tin đăng nhập URI. [Kết nối Atlas bằng driver](https://www.mongodb.com/docs/atlas/driver-connection/) · [Xử lý lỗi kết nối Atlas](https://www.mongodb.com/docs/atlas/troubleshoot-connection/)
2. Tạo `group-work-backend/.env.atlas` theo mẫu dưới. Cấu hình tối thiểu đưa dữ liệu Work của Board và nguồn đọc Work của Analytics lên Atlas, đồng thời Compose vẫn chạy MongoDB local cho Auth, Workspace và các dịch vụ dùng URI mặc định. Khi Auth hoặc Workspace đã có dữ liệu trên Atlas, đặt thêm `AUTH_MONGO_URI` hoặc `WORKSPACE_MONGO_URI` tương ứng. Dùng cùng bộ dữ liệu thử để ID tài khoản, membership và `tasks.projectId` khớp nhau. [Compose chính](../group-work-backend/docker-compose.yml) · [Compose Work](../group-work-backend/docker-compose.work.yml)
3. Giữ URI và thông tin xác thực trong file cấu hình BE. Nếu cần JWT, token nội bộ hoặc cấu hình dịch vụ tùy chỉnh của stack dev, đưa các giá trị tương ứng vào `.env.atlas`. Khi PowerShell có sẵn biến trùng tên, Compose ưu tiên giá trị từ shell. [Thứ tự nội suy biến Compose](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)

```dotenv
WORK_MONGO_URI=mongodb+srv://<db-user>:<encoded-password>@<cluster-host>/ptit_groupwork_work?retryWrites=true&w=majority
```

Mở Docker Desktop và chạy trong `group-work-backend` để Compose resolve đúng thư mục build của từng service.

```powershell
Set-Location 'D:\ÔN TẬP\WEBNC\group-work-backend'
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml config --quiet
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml up -d --build
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml ps -a
Invoke-RestMethod 'http://localhost:3000/health'
Invoke-RestMethod 'http://localhost:3002/health'
```

Hai lệnh health xác nhận Gateway và Board đã phản hồi. Gọi GET My Tasks có JWT để kiểm tra cả quyền Workspace và đường đọc Work DB. Board đọc My Tasks qua phiên MongoDB snapshot. Khi chạy hoàn toàn local, dùng hai file Compose để MongoDB chạy replica set `rs0`, bỏ `--env-file .env.atlas` và dùng `WORK_MONGO_URI` mặc định của overlay. Khi dùng Atlas, giữ URI do Atlas cấp. [Phiên đọc của TaskStore](../group-work-backend/board-service/src/modules/tasks/task-store.service.ts)

Khi BE khởi động lỗi hoặc API lỗi dù health đã qua, xem log bằng lệnh dưới. Đối chiếu Work DB trong URI, quyền database user, DNS SRV, IP Access List và membership của tài khoản trước khi sửa UI.

```powershell
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml logs --tail 100 board-service workspace-service api-gateway
```

### 2.2 Chạy FE và xác nhận kết nối bằng task mẫu

Đặt `VITE_API_URL=http://localhost:3000` trong `group-work-frontend/.env.local`. Với stack fixture của tài liệu Postman, dùng `http://localhost:13000` ở cả FE và `base_url` trong Postman. FE cần URL Gateway. Khởi động lại Vite sau khi đổi cấu hình. [Cấu hình URL FE](src/configs/auth.config.js)

```powershell
Set-Location 'D:\ÔN TẬP\WEBNC\group-work-frontend'
npm ci
npm run dev
```

1. Đăng nhập bằng tài khoản dev qua `POST /api/auth/login`. Dùng token đó gọi `GET /api/projects` lấy ID dự án của tài khoản. Gọi request **10.1** toàn hệ thống và **10.2** theo dự án trong Postman qua Gateway. Thử từng request khi bỏ bộ lọc và khi thêm `q` hoặc `status`.
2. Trên stack dùng Atlas, tạo một task thử bằng form Work hoặc Postman trong dự án `ACTIVE`, gán cho tài khoản thử. Đối chiếu `id`, `projectId`, người phụ trách, trạng thái, hạn và `version` giữa My Tasks, Kanban, List, Timeline hoặc API chi tiết. Trong Atlas Data Explorer, tìm cùng bản ghi ở `ptit_groupwork_work.tasks` bằng ID hoặc mã task. Luồng tạo thông thường yêu cầu hạn nên dùng fixture dev riêng cho task cũ thiếu hạn.
3. Sau khi cắm FE, mở Network và kiểm tra URL Gateway, Bearer JWT, key `status`/`labelId` lặp đúng tên và cấu trúc phản hồi. Nếu smoke test lỗi sau khi đổi môi trường, so `base_url` với `VITE_API_URL`, rồi kiểm tra tài khoản đã đăng nhập có membership tương ứng hay chưa.

## 3. Hợp đồng API đang có

| GET qua Gateway | Cách dùng |
| --- | --- |
| `/api/work/my-tasks` | Lấy task của người gọi trong mọi dự án còn quyền. Có `workspaceId` tùy chọn ở BE. Màn hình toàn hệ thống bỏ tham số này dù sidebar đang chọn một workspace. |
| `/api/work/projects/:projectId/my-tasks` | Lấy task của người gọi trong dự án trên URL. Dùng khi bật phạm vi dự án hoặc lọc theo một dự án cụ thể ở màn hình toàn hệ thống. |
| `/api/projects` và `/api/workspaces/projects/mine` | Lấy metadata dự án từ API thứ nhất và dùng `fetchMyProjects` hiện có nếu cần tập ID do Workspace xác nhận. Giữ tên, ID, workspace và trạng thái dự án để hiển thị bộ chọn. |
| `/api/work/projects/:projectId/labels` | Lấy nhãn theo dự án với `page` và `limit`. Bộ lọc dùng ID nhãn trả về. |

Hai API My Tasks trả `{ items, meta, stats }`. Dùng `unwrapData(response.data)` để đọc payload. Auth và Workspace xác định người gọi từ JWT. Query của FE gửi các bộ lọc và tham số phân trang. [MyTasksController](../group-work-backend/board-service/src/modules/tasks/my-tasks.controller.ts) · [TasksController](../group-work-backend/board-service/src/modules/tasks/tasks.controller.ts) · [DTO](../group-work-backend/board-service/src/modules/tasks/task.dto.ts)

| Dữ liệu | Giao diện sử dụng |
| --- | --- |
| `items` | Giữ nguyên thứ tự và đọc `id`, `projectId`, `code`, `title`, `status`, `columnId`, `priority`, `assigneeId`, `assigneeIds`, `labelIds`, `startDate`, `dueDate`, `version`, `isOverdue`. Chuẩn hóa ngày ISO khi hiển thị và giữ `null` cho hạn trống ở lớp đọc dữ liệu. |
| `meta` | `page` bắt đầu từ 1, `limit` mặc định 20 và tối đa 100, `total` và `totalPages` tính sau lọc. Dùng `meta` của danh sách đang xem cho phân trang và số kết quả. |
| `stats` | `totalTasks`, `tasksByStatus.{todo,inProgress,review,done}`, `overdueTasks`, `completionRate` theo thang 0–100 và `generatedAt`. Số liệu tính trên toàn bộ phạm vi của endpoint trước lọc. Dùng trực tiếp, làm tròn khi hiển thị phần trăm. |

BE đọc cùng collection với Kanban, List và Timeline, lấy cả `assigneeId` và `assigneeIds`, loại task xóa mềm và dự án đã xóa hoặc mất quyền. BE chuẩn hóa `COMPLETED` cũ vào `DONE`. Hiển thị badge quá hạn từ `isOverdue`. Task đã xong giữ `isOverdue: false` kể cả khi ngày hạn đã qua. Khi tài khoản có quyền đọc dự án `CLOSED`, My Tasks vẫn hiển thị task của dự án đó ở chế độ chỉ đọc. [Truy vấn My Tasks](../group-work-backend/board-service/src/modules/tasks/task-query.service.ts) · [Quy tắc trạng thái và quá hạn](../group-work-backend/board-service/src/modules/tasks/task-aggregation.ts)

## 4. Phạm vi, điều hướng và quyền

| Mục trên giao diện | Route và dữ liệu |
| --- | --- |
| **Tất cả dự án** | Giữ route `/projects/my-issues` và chọn mặc định khi vào từ menu chính. Gọi GET toàn hệ thống, lấy cùng phản hồi cho danh sách và chỉ số. |
| **Lọc dự án** ở phạm vi tất cả | Chọn một dự án trong danh sách còn quyền, kể cả từ workspace khác. Đề xuất lưu lựa chọn bằng `?project=<id>` trên URL FE. Gọi endpoint theo dự án để lấy `items/meta` đã lọc. Chỉ số vẫn lấy từ endpoint toàn hệ thống, có thể dùng `page=1&limit=1` để lấy `stats` khi chưa có dữ liệu còn hiệu lực. Hiển thị rõ chỉ số đang tính trên tất cả dự án. |
| **Dự án đang xem** | Thêm `/projects/:projectId/my-issues`, dùng `projectId` từ route cho cả danh sách và chỉ số. Trên trang này hiển thị tên dự án và cố định bộ lọc dự án theo route. Nút chuyển sang dự án đang xem lấy ID từ dự án hiện được chọn. Khi chưa có dự án, cho chọn từ danh sách còn quyền. |

“Dự án đang xem” là dự án đang được chọn trên giao diện. Trạng thái nghiệp vụ `ACTIVE` hoặc `CLOSED` quyết định quyền ghi. Khi đổi dự án ở sidebar trong route theo dự án, điều hướng tới `/projects/:projectId/my-issues` tương ứng. Trong route toàn hệ thống, thay workspace hoặc dự án ở sidebar giữ nguyên phạm vi toàn hệ thống. Đổi phạm vi hoặc bộ lọc dự án đưa danh sách về trang 1. Giữ lại từ khóa, trạng thái, loại hạn và chiều sắp xếp khi chuyển phạm vi. Bỏ các nhãn thuộc dự án đã ra khỏi bộ lọc.

Mỗi dòng mở chi tiết theo `projectId` và `id` của nó. Với trang theo dự án, dùng `?task=<id>` trên route hiện tại sau khi `ProjectContext` nhận đúng ID. Với trang toàn hệ thống, dùng route My Tasks theo dự án chứa task và gắn `?task=<id>`. Giữ URL và trạng thái danh sách trước khi điều hướng để nút đóng hoặc quay lại khôi phục đúng phạm vi, bộ lọc và trang. Khi vào bằng liên kết trực tiếp, nút đóng xóa tham số `task` và giữ trang dự án. `TaskDialog` đọc GET chi tiết theo ID khi tải lại. Nếu BE trả `403/404`, báo quyền hoặc công việc không còn tồn tại và cho đóng chi tiết. [Luồng chi tiết hiện có](src/features/work-task/TaskDialog.jsx)

Kiểm tra `canCreateTasks` và trạng thái `ACTIVE` của dự án đích trước khi hiện tạo task hoặc mở form. Phạm vi toàn hệ thống có thể dùng luồng tạo từ dự án đang xem trong đợt đầu. Kiểm tra cả nút trên thanh công cụ, nút ở sidebar, bảng lệnh và phím tắt. Dùng `eligibleAssignees` cho form tạo và phân công để chỉ chọn Owner/Member đủ quyền. Nếu quyền thay đổi trong lúc đang mở form và BE trả `403`, đọc lại membership và danh sách người có thể giao. Viewer có thể thấy task giao trước khi vai trò bị đổi, mở chi tiết theo quyền đọc và không có hành động ghi. [Quyền FE](src/features/kanban/hooks/useKanbanPermissions.js) · [Kiểm tra người nhận ở BE](../group-work-backend/board-service/src/modules/tasks/tasks.service.ts)

## 5. Tìm kiếm, bộ lọc và sắp xếp

| Điều khiển | Cách gửi và xử lý |
| --- | --- |
| **Tìm theo mã hoặc tên** | `q`, trim và bỏ khi rỗng, tối đa 200 ký tự. Debounce khoảng 300 ms. BE tìm chuỗi con trong mã hoặc tên, không phân biệt hoa/thường. |
| **Trạng thái** | `status=TODO&status=IN_PROGRESS` khi chọn nhiều. Dùng đúng bốn nhóm `TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`. Nếu giữ tab nhanh của trang cũ, tab và popover dùng chung trạng thái lọc. |
| **Nhãn** | `labelId=l1&labelId=l2`. Dùng danh mục nhãn của đúng dự án. Ở phạm vi tất cả, nhóm lựa chọn theo dự án, kèm tên dự án hoặc workspace để phân biệt nhãn trùng tên. |
| **Tất cả hạn** | Bỏ điều kiện hạn. Gồm cả task có và chưa có hạn. |
| **Quá hạn** | `overdue=true`. BE dùng thời điểm hiện tại và loại `DONE` khỏi số đang quá hạn. |
| **Hôm nay** | `dueFrom=D&dueTo=D`, với `D` là ngày hiện tại theo `Asia/Ho_Chi_Minh`. |
| **7 ngày tới** | `dueFrom=D&dueTo=D+6`, gồm hôm nay và sáu ngày tiếp theo. BE tính trọn ngày ở hai đầu. Hai bộ lọc theo ngày có thể trả task đã xong. Bộ lọc trạng thái cho phép thu hẹp thêm. |
| **Chưa có hạn** | Lọc các dòng API trả `dueDate: null`. Dùng luồng đọc đủ các trang ở mục 5.1 vì DTO của hai API chưa có tham số lọc hạn trống. |
| **Sắp xếp hạn chót** | `sortDir=asc` mặc định cho hạn gần nhất hoặc `sortDir=desc` cho hạn xa nhất. BE xếp hạn trống cuối ở cả hai chiều. Khi trùng hạn, BE dùng mã rồi `_id` tăng dần để giữ thứ tự qua các trang. |

Dùng `taskCalendarDay` để lấy ngày Việt Nam, cộng trên giá trị ngày lịch khi tính `D+6` và gửi `YYYY-MM-DD`. Tính lại mốc tương đối khi thực hiện truy vấn mới hoặc khi qua nửa đêm ở Việt Nam. Nhóm hạn chọn một giá trị để tránh gửi đồng thời các preset xung đột. Trạng thái và nhãn có thể chọn nhiều. BE kết hợp AND giữa các nhóm, OR giữa các giá trị cùng nhóm. Dùng `URLSearchParams.append` và bỏ key rỗng. [Ngày ở FE](src/features/kanban/constants.ts) · [Ngày ở BE](../group-work-backend/board-service/src/modules/tasks/task-dates.ts)

```http
GET /api/work/my-tasks?q=TASK&status=TODO&status=REVIEW&labelId=l1&labelId=l2&sortDir=asc&page=1&limit=20
GET /api/work/projects/<projectId>/my-tasks?status=IN_PROGRESS&overdue=true&sortDir=desc&page=1&limit=20
```

### 5.1 Bộ lọc chưa có hạn với API hiện tại

1. Chỉ ở preset **Chưa có hạn**, gọi endpoint đã chọn theo phạm vi và bộ lọc dự án. Giữ `q`, `status`, `labelId` và `sortDir`. Bỏ `dueFrom`, `dueTo` và `overdue`. `overdue=false` bao gồm cả task có hạn chưa quá hạn và task đã xong. DTO hiện tại cũng từ chối các key ngoài hợp đồng như `hasDueDate` hoặc `projectId` trong query của API toàn hệ thống. [Kiểm tra DTO](../group-work-backend/board-service/src/main.ts) · [DTO My Tasks](../group-work-backend/board-service/src/modules/tasks/task.dto.ts)
2. Đọc từ `page=1` với `limit=100`, tiếp tục đến `meta.totalPages` của lượt đọc, gom dòng `dueDate === null` theo thứ tự server và loại trùng theo cặp `projectId`/`id`. Sau khi đọc xong, tạo `total` và số trang từ tập đã lọc, rồi cắt theo trang UI. Dùng cùng kết quả gom cho chuyển trang. Khi đổi query, người dùng hoặc phạm vi, hủy lượt đọc và bỏ cache cũ. Nếu một trang lỗi hoặc `meta.total` thay đổi giữa chừng, bỏ kết quả tạm và cho đọc lại. Chỉ đưa ra số kết quả khi đã đọc hết. Mỗi request đọc một snapshot riêng, nên thay đổi đồng thời có thể làm dịch chuyển task giữa các trang.
3. Đo số request và thời gian trên dữ liệu dev nhiều trang. Nếu dự án cần phân trang phía máy chủ cho bộ lọc này, bổ sung tùy chọn `hasDueDate=false` vào `ProjectMyTasksDto` dùng chung. Áp dụng điều kiện trên `dueDate` đã chuẩn hóa trong nhánh `items/meta` của `readMyTasks`, giữ nguyên nhánh `stats` và thứ tự sắp xếp. Cập nhật OpenAPI và kiểm thử cả hai route trước khi FE gửi tham số mới. Đây là cải tiến BE tùy theo quy mô dữ liệu, còn luồng trên triển khai được với BE hiện tại.

## 6. Luồng dữ liệu, đồng bộ và trạng thái UI

1. `useMyTasks` giữ kết quả theo tài khoản, phạm vi, bộ lọc và trang. Chờ phiên đăng nhập xác định xong rồi gọi API. Hủy request trước và bỏ phản hồi đến muộn khi đổi query, phạm vi hoặc tài khoản. Đổi bộ lọc hay chiều sắp xếp đặt lại trang 1. Nếu dữ liệu vừa thay đổi và trang hiện tại vượt số trang mới, tải lại trang cuối còn hợp lệ. Khi nhấn **Xóa bộ lọc**, xóa từ khóa đang nhập, dự án lọc, trạng thái, nhãn và loại hạn. Giữ phạm vi và chiều sắp xếp.
2. Lấy danh mục dự án từ kết quả Workspace hiện có, gồm các dự án qua nhiều workspace. Dùng lại nhãn trong context ở phạm vi dự án. Khi xem toàn hệ thống, tải nhãn cho các dự án xuất hiện trên trang hoặc dự án được mở trong bộ chọn nhãn, gộp request theo dự án và lưu theo tài khoản/dự án. Tải thêm danh mục khi người dùng tìm nhãn ở dự án khác, kể cả dự án chưa xuất hiện trên trang hiện tại. Nếu nhãn tải lỗi, giữ danh sách task, báo lỗi và cho thử lại riêng ở bộ lọc. Tên nhãn có thể hiện sau khi danh mục tải xong.
3. Bố cục gồm lựa chọn phạm vi, một hàng chỉ số, thanh tìm/lọc/sắp xếp, bảng và phân trang. Bảng có mã, tên, dự án ở phạm vi toàn hệ thống, trạng thái, nhãn và hạn. Hiển thị **Chưa có hạn** cho `null` và badge **Quá hạn** từ `isOverdue`. Hiện số kết quả lấy từ `meta.total` của truy vấn đang xem và số việc cá nhân từ `stats.totalTasks` của phạm vi. Với trang tất cả đang lọc dự án, chỉ số và bảng có trạng thái tải/lỗi riêng.
4. Sau khi BE xác nhận tạo, giao lại, đổi hạn, gắn nhãn, kéo thả, duyệt, mở lại hoặc xóa, dùng `boardRevision` và luồng `refreshTaskLifecycle` hiện có làm điểm nối để tải lại My Tasks liên quan. Dùng ID dự án đã ghi để làm mới phạm vi dự án đó và phạm vi toàn hệ thống của tài khoản. Rà các nơi hiện chỉ gọi `refreshBoard` để tín hiệu vẫn đến My Tasks khi đang xem kết quả toàn hệ thống. Tải lại khi vào trang và có nút làm mới để nhận thay đổi từ phiên khác. Một lần giao lại có thể làm task biến mất khỏi danh sách và chỉ số của người cũ. [Context và tín hiệu làm mới](src/app/pages/projects/context/ProjectContext.jsx) · [Luồng lưu chi tiết](src/features/work-task/TaskDialog.jsx)

| Trạng thái | Hiển thị |
| --- | --- |
| Đang tải | Hiện skeleton ở lần tải đầu hoặc khi chuyển phạm vi. Hiện tiến trình tải trong preset chưa có hạn. Khi đăng xuất hoặc mất quyền, xóa ngay dữ liệu của phạm vi cũ khỏi giao diện. |
| Rỗng | `stats.totalTasks=0` ở phạm vi đang xem thì hiện **Bạn chưa có công việc được giao**. Khi bộ lọc không có kết quả, hiện **Không có công việc phù hợp** và nút **Xóa bộ lọc**. |
| `400` | Hiện lỗi tham số và giữ lựa chọn để chỉnh. |
| `401` | Dùng Axios làm mới phiên theo luồng hiện có. Nếu phiên hết hiệu lực, trở về đăng nhập. |
| `403` hoặc `404` | Ẩn dữ liệu dự án không còn xem được, cập nhật bộ chọn và cho về **Tất cả dự án**. Với API route luôn lỗi `404` khi kiểm thử, kiểm tra phiên bản Board/Gateway Docker. |
| Mất mạng, `5xx` hoặc timeout | Giữ query để **Thử lại**. Hiện lỗi nơi tải dữ liệu thất bại. |

## 7. Thứ tự triển khai

| Bước | Công việc | Kết quả kiểm tra |
| --- | --- | --- |
| 1. Môi trường | Chạy Compose với Work DB trên Atlas, cấu hình Vite và gọi **10.1**, **10.2** ở Postman. | Cùng tài khoản và ID task xuất hiện đúng phạm vi. Xác nhận có bản ghi tương ứng trên Atlas. |
| 2. Tích hợp đọc | Thêm hai hàm Axios, mapper và hook. Dùng route hiện có cho phạm vi toàn hệ thống, thêm route theo dự án, rồi cập nhật điều hướng và bộ đếm trong layout. | Menu toàn hệ thống và link dự án gửi đúng endpoint và render `items/meta/stats`. |
| 3. Lọc và phân trang | Thêm ô tìm, dự án, trạng thái, nhãn, preset ngày, hai chiều sắp xếp và nhánh hạn trống. | Lọc kết hợp chạy qua Gateway và phân trang đúng. Chỉ số giữ đúng phạm vi khi đổi bộ lọc. |
| 4. Chi tiết, quyền và làm mới | Nối hàng task sang chi tiết của đúng dự án. Dùng lại kiểm tra Viewer, trạng thái dự án và tín hiệu làm mới. | Mở được task khác dự án. Thay đổi ở Work phản ánh vào My Tasks. Viewer chỉ đọc và bị loại khỏi danh sách người nhận mới. |
| 5. Nghiệm thu | Chạy kiểm thử FE tập trung vào query, quyền, race request và phân trang. Chạy build và kiểm thử thật trên Docker + Atlas. | Đạt các ca mục 8 và đối chiếu Network/Postman khi có sai lệch. |

## 8. Kiểm thử và tiêu chí nghiệm thu

Chuẩn bị một tài khoản có task ở hai workspace, một dự án đã đóng, một membership bị thu hồi, một task của người khác và một task xóa mềm. Tạo đủ task để qua hai trang, có hạn trùng nhau, `DONE` đã qua hạn, task sát mốc nửa đêm và task thiếu hạn nằm ở trang cuối. Tạo hai nhãn trùng tên ở hai dự án. Dùng fixture riêng cho dữ liệu cũ thiếu hạn hoặc task đã giao trước khi chuyển người dùng sang Viewer. Bộ fixture cổng `13000` dùng được cho ca sắp xếp và quyền. Với ca hôm nay/7 ngày, tạo hạn theo ngày thực tế của lượt thử. [Dữ liệu và request mẫu](../group-work-backend/huong_dan_postman_work_my_tasks_timeline.md)

| Ca kiểm thử | Kết quả đạt |
| --- | --- |
| Phạm vi và dự án | **Tất cả dự án** lấy đúng task của bản thân từ nhiều workspace. Đổi workspace ở sidebar giữ nguyên kết quả toàn hệ thống. Route dự án và bộ lọc dự án thu hẹp đúng. Task người khác, task xóa mềm và task thuộc dự án đã mất quyền vắng mặt. |
| Chỉ số | Đối chiếu tổng, các nhóm trạng thái, quá hạn và phần trăm với `stats`. Tìm kiếm, đổi trang hoặc lọc một dự án ở phạm vi tất cả giữ chỉ số toàn hệ thống. Chuyển sang phạm vi một dự án đổi chỉ số theo dự án đó. `DONE`/`COMPLETED` cũ sau hạn có `isOverdue: false`. |
| Bộ lọc kết hợp | Mã và tên đều tìm được. Chọn hai trạng thái, nhãn và loại hạn cùng lúc. Network gửi key lặp đúng tên và xóa bộ lọc đưa về trang 1. Nhãn trùng tên truy vấn đúng ID. |
| Hôm nay và 7 ngày | Kiểm tra sát biên đầu và cuối ngày theo giờ Việt Nam. Preset 7 ngày tính cả ngày đầu và ngày thứ bảy. Ngày thứ tám nằm ngoài phạm vi. |
| Hai chiều sắp xếp | `limit=2` với task trùng hạn và task thiếu hạn. Duyệt tất cả trang theo `asc` rồi `desc`. Task không hạn nằm cuối, thứ tự task trùng hạn ổn định. |
| Chưa có hạn | Task chưa có hạn nằm sau nhiều trang vẫn xuất hiện khi chọn preset. Kết quả, số trang và bộ lọc kết hợp đúng. Khi một trang trung gian lỗi, báo thử lại và chỉ công bố tổng sau khi đọc thành công. |
| Chi tiết và đồng bộ | Bấm task khác dự án và tải lại URL chi tiết. Cùng ID với Kanban/List/Timeline và mở được task chưa có trên trang Kanban đang tải. Sau khi đổi hạn, gán lại, hoàn thành, mở lại hoặc xóa, danh sách/chỉ số cập nhật theo dữ liệu BE. Quay lại giữ nguyên phạm vi và bộ lọc trước khi mở. |
| Quyền | Viewer xem được task đã giao từ trước và không thấy thao tác ghi. Owner/Member không thể chọn Viewer để giao task mới. Dự án đã đóng còn quyền vẫn đọc được. Truy cập project đã mất quyền nhận `403`; đổi sang tài khoản khác không hiển thị kết quả cũ. |
| Lỗi và phản hồi đến muộn | Kiểm tra `401`, `403`, `400`, ngắt Gateway hoặc mô phỏng timeout. Gõ từ khóa liên tục và đổi dự án trong lúc tải. Chỉ query cuối cùng được hiển thị. |
| Docker và Atlas | GET qua Gateway có JWT trả `200`, dữ liệu khớp `tasks` trên Atlas và Network trong FE gọi đúng Gateway. Chạy `npm run build`, `npm run typecheck` và `npm test` sau khi triển khai. |

Các ca Vitest nên tập trung vào serializer bộ lọc lặp, mốc ngày Việt Nam, lựa chọn endpoint theo scope, thống kê toàn hệ thống khi lọc dự án, preset hạn trống qua nhiều trang, phản hồi đến muộn và quyền Viewer. Kiểm thử Postman và trình duyệt dùng cùng stack để so sánh dữ liệu. Kế hoạch đối chiếu theo mã nguồn hiện tại và chưa chạy thử với Atlas.
