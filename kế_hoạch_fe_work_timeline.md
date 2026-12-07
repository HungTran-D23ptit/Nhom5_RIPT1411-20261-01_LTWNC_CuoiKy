# Kế hoạch FE Work — Timeline công việc

| Đầu việc | Kết quả cần có |
| --- | --- |
| **Màn hình Timeline** | Hiển thị thanh lịch dự kiến của task, trạng thái, vạch hôm nay và quan hệ phụ thuộc. Mở được chi tiết task từ Timeline. Có trạng thái tải, rỗng và lỗi. |
| **Điều hướng và bộ lọc** | Chuyển Tuần/Tháng, lùi hoặc tiến một kỳ, về **Hôm nay** và lọc task. Hai nhóm **Đã lên lịch** và **Chưa lên lịch** có phân trang riêng. |
| **Dữ liệu và quyền** | Đọc cùng bản ghi với Kanban, List và My Tasks qua Gateway. Dùng ngày đang có hiệu lực trong phản hồi API. Giữ nguyên `null` và giải thích rõ ngày nào đang thiếu. |

Tham chiếu các kế hoạch FE hiện có. [Kanban](kế_hoạch_fe_work_kanban.md) · [Tổng quan](kế_hoạch_fe_work_dashboard_tong_quan.md) · [Tạo, xem, sửa và phân công](kế_hoạch_fe_work_task.md) · [Kéo thả Kanban](kế_hoạch_fe_work_kanban_keo_tha.md) · [Xóa và mở lại](kế_hoạch_fe_work_xoa_mo_lai_task.md) · [Checklist và nhãn](kế_hoạch_fe_work_checklist_nhan.md) · [Bình luận và lịch sử](kế_hoạch_fe_work_binh_luan_lich_su.md) · [Bộ lọc và danh sách](kế_hoạch_fe_work_loc_danh_sach.md) · [Việc của tôi](kế_hoạch_fe_work_my_tasks.md)

Đối chiếu hợp đồng và dữ liệu mẫu của backend. [Kế hoạch API My Tasks và Timeline](../group-work-backend/kế_hoạch_work_my_tasks_timeline_api.md) · [OpenAPI Board](../group-work-backend/board-service/openapi.json) · [Hướng dẫn Postman](../group-work-backend/huong_dan_postman_work_my_tasks_timeline.md) · [Postman collection](../group-work-backend/postman_collection.json)

## 1. Hiện trạng và file dự kiến sửa

| Điểm tích hợp | Việc cần làm |
| --- | --- |
| [CalendarPage.jsx](src/app/pages/projects/CalendarPage.jsx) | Lịch cũ dùng API `task-calendar`. API này lấy hạn làm ngày bắt đầu khi task thiếu `startDate`. Đề xuất thêm `TimelinePage.jsx` và một mục **Timeline** riêng trong Work để tính năng mới có thể dùng đúng dữ liệu Timeline mà Calendar vẫn phục vụ luồng hiện có. |
| [protected.jsx](src/app/router/protected.jsx) · [PlaneLayout.jsx](src/app/pages/projects/layout/PlaneLayout.jsx) | Thêm `/projects/:projectId/timeline`. Thêm Timeline vào thanh chuyển giữa các dạng xem công việc. Cập nhật trạng thái mục đang chọn, tiêu đề, điều hướng khi đổi dự án và cách mở menu trên màn hình nhỏ. Khi chưa có dự án, hiển thị lời nhắc chọn dự án. |
| [ProjectContext.jsx](src/app/pages/projects/context/ProjectContext.jsx) · [PlanePeekOverview.jsx](src/app/pages/projects/components/PlanePeekOverview.jsx) · [TaskDialog.jsx](src/features/work-task/TaskDialog.jsx) | Nhận `projectId` từ route mới vào context. Dùng `?task=<id>` cho cả dòng đã lên lịch, chưa lên lịch và liên kết tới task tiền đề. Luồng chi tiết tải trực tiếp theo ID nên mở được task nằm ngoài trang Timeline hiện tại. |
| [board.api.js](src/api/board.api.js) · [Axios dùng chung](src/utils/axios.js) · [Hàm đọc payload](src/features/shared/types/api.ts) | Thêm `getProjectTaskTimelineApi(projectId, params, config)` theo cách hiện có của `workProject(projectId)`. Dùng JWT, `AbortSignal` và `unwrapData(response.data)`. |
| [Hằng số trạng thái và ngày](src/features/kanban/constants.ts) · [Bộ lọc công việc](src/features/kanban/hooks/useWorkTaskFilters.js) · [Danh mục nhãn](src/features/work-task/useProjectLabels.js) | Dùng lại nhãn trạng thái, màu, thành phần chọn và dữ liệu thành viên/nhãn của đúng dự án. Timeline có bộ lọc riêng vì cách tải khác List và Kanban. |

Dự kiến thêm `src/features/work-timeline/useTaskTimeline.js` để tải dữ liệu và quản lý phân trang. Tách hàm tính ô ngày, vị trí thanh lịch và điều kiện lọc khỏi phần hiển thị để kiểm thử được các trường hợp biên.

## 2. Kết nối FE, Docker và MongoDB Atlas

```mermaid
flowchart LR
  FE[React / Vite] -->|HTTP và Bearer JWT| GW[API Gateway :3000]
  subgraph Docker
    GW -->|Đăng nhập| AUTH[auth-service]
    GW -->|GET /api/work/.../timeline| BOARD[board-service :3002]
    BOARD -->|Kiểm tra quyền xem dự án| WS[workspace-service]
  end
  BOARD -->|WORK_MONGO_URI| ATLAS[(MongoDB Atlas Work DB)]
```

### 2.1 Cấu hình Atlas và chạy backend Docker

1. Dùng Work DB dành cho dev/test. Trong Atlas, thêm IP ra Internet của máy chạy Docker vào **IP Access List** và cấp database user quyền đọc, ghi, tạo index trong Work DB. Lấy URI từ **Connect → Drivers** và mã hóa ký tự đặc biệt trong thông tin đăng nhập URI. [Kết nối Atlas bằng driver](https://www.mongodb.com/docs/atlas/driver-connection/) · [Atlas IP Access List](https://www.mongodb.com/docs/atlas/security/ip-access-list/)
2. Tạo `group-work-backend/.env.atlas` và đặt URI bên dưới, thay tên DB nếu môi trường đã dùng tên khác. Overlay truyền `WORK_MONGO_URI` cho Board và Analytics. Với cấu hình này, Auth và Workspace tiếp tục dùng MongoDB local theo mặc định. Nếu hai dịch vụ đó đã có dữ liệu dev trên Atlas, cấu hình `AUTH_MONGO_URI` và `WORKSPACE_MONGO_URI` tương ứng. Dùng tài khoản, membership và `tasks.projectId` thuộc cùng bộ dữ liệu. [Compose chính](../group-work-backend/docker-compose.yml) · [Overlay Work](../group-work-backend/docker-compose.work.yml)
3. Giữ URI và thông tin xác thực trong cấu hình BE. FE chỉ cần URL Gateway. Kiểm tra biến trùng tên trong PowerShell vì Compose ưu tiên biến từ shell trước file `--env-file`. [Thứ tự nội suy của Docker Compose](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)

```dotenv
WORK_MONGO_URI=mongodb+srv://<db-user>:<encoded-password>@<cluster-host>/ptit_groupwork_work?retryWrites=true&w=majority
```

Mở Docker Desktop. Chạy trong `group-work-backend` để các đường dẫn build của Compose trỏ đúng dịch vụ.

```powershell
Set-Location 'D:\ÔN TẬP\WEBNC\group-work-backend'
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml config --quiet
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml up -d --build
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml ps -a
Invoke-RestMethod 'http://localhost:3000/health'
Invoke-RestMethod 'http://localhost:3002/health'
```

Khi chạy hoàn toàn local, bỏ `--env-file .env.atlas` và dùng URI mặc định của overlay Work với replica set `rs0`. Timeline đọc bằng phiên MongoDB snapshot. Stack có thể vẫn chạy MongoDB local cho Auth và Workspace khi Work đã dùng Atlas. Nếu health thành công nhưng Timeline lỗi, kiểm tra log Board, Workspace và Gateway, rồi đối chiếu URI, IP Access List, DNS và tên DB. [Phiên đọc của TaskStore](../group-work-backend/board-service/src/modules/tasks/task-store.service.ts)

```powershell
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml logs --tail 100 board-service workspace-service api-gateway
```

### 2.2 Chạy FE và kiểm tra đường đọc

Đặt `VITE_API_URL=http://localhost:3000` trong `group-work-frontend/.env.local`. Nếu dùng stack fixture của hướng dẫn Postman, đặt cả `VITE_API_URL` và `base_url` thành `http://localhost:13000`. Khởi động lại Vite sau khi đổi URL. [Cấu hình Gateway của FE](src/configs/auth.config.js)

```powershell
Set-Location 'D:\ÔN TẬP\WEBNC\group-work-frontend'
npm ci
npm run dev
```

1. Kiểm tra BE trước khi dựng giao diện. Đăng nhập qua `POST /api/auth/login`, lấy `projectId` từ `GET /api/projects` rồi gọi các request **10.3** và **10.4** bằng Bearer JWT qua Gateway. Kiểm tra `200`, `range`, hai nhóm và `meta` của mỗi nhóm. Với fixture cổng `13000`, dùng `anchor=2024-02-29` để thấy task mẫu. [Hướng dẫn Postman](../group-work-backend/huong_dan_postman_work_my_tasks_timeline.md)
2. Trên stack Atlas dev, tạo một task thử có đủ ngày trong dự án `ACTIVE`. Chọn kỳ chứa task và đối chiếu `id`, `code`, `status`, `version` và ngày của task giữa Timeline, chi tiết, List hoặc Kanban. Dùng Atlas Data Explorer tìm cùng bản ghi trong `ptit_groupwork_work.tasks` hoặc Work DB được đặt trong URI. Đây là bước xác nhận Board đang đọc đúng Atlas, kể cả khi health đã trả `ok`.
3. Sau khi cắm FE, xem Network để xác nhận request đi qua đúng Gateway, có JWT và dùng `projectId` trên URL trang. Dùng fixture dev để kiểm tra task cũ thiếu ngày vì luồng tạo task hiện yêu cầu cả ngày bắt đầu và hạn.

## 3. Hợp đồng API và quyền dự án

```http
GET /api/work/projects/:projectId/timeline?view=week&anchor=2024-02-29&page=1&limit=20&unscheduledPage=1&unscheduledLimit=20
Authorization: Bearer <access_token>
```

| Thành phần | Cách dùng ở FE |
| --- | --- |
| `view=week\|month` và `anchor=YYYY-MM-DD` | Gửi cùng nhau. BE lấy thứ Hai đến Chủ nhật hoặc ngày đầu đến ngày cuối tháng chứa `anchor`. API cũng nhận cặp `from/to` đưa vào Postman khi cần kiểm tra một khoảng cụ thể. Mỗi request chọn một trong hai cách gửi. |
| `range.{from,to,timeZone}` | Nguồn của trục ngày, gồm cả hai đầu. BE đang trả `Asia/Ho_Chi_Minh`. |
| `scheduled.{items,meta}` | Task có đủ ngày hợp lệ và giao với kỳ đang xem. `page/limit` điều khiển nhóm này. Dùng thứ tự của BE theo ngày bắt đầu, hạn, mã và ID. |
| `unscheduled.{items,meta}` | Task thiếu ngày hoặc có thứ tự ngày không hợp lệ trong dự án. BE trả nhóm này độc lập với kỳ đang xem. Dùng `unscheduledPage/unscheduledLimit`. |
| `meta` | Mỗi nhóm có `page`, `limit`, `total`, `totalPages`. Trang bắt đầu từ 1, `limit` mặc định 20 và tối đa 100 cho cả hai nhóm. |
| Dòng task | Giữ `id`, `projectId`, `code`, `title`, `status`, `columnId`, `priority`, `assigneeId`, `assigneeIds`, `labelIds`, `version`, `startDate`, `dueDate`, `dependsOnTaskIds` và `scheduleIssues`. Ngày là `YYYY-MM-DD` hoặc `null`. |

Trong kế hoạch này, ngày hiệu lực là `startDate` và `dueDate` hiện hành của task do API trả. Hợp đồng hiện tại chưa có trường `effectiveDate` riêng. Khi yêu cầu gia hạn được duyệt và BE đã cập nhật `dueDate`, Timeline hiển thị hạn mới sau lần tải lại. Trong thời gian chờ duyệt, thanh dùng hạn hiện hành. Mốc ngày dự án và lịch sử gia hạn phục vụ các luồng riêng. [DTO Timeline](../group-work-backend/board-service/src/modules/tasks/task-view.dto.ts) · [Truy vấn Timeline](../group-work-backend/board-service/src/modules/tasks/task-query.service.ts) · [Luồng duyệt gia hạn](../group-work-backend/board-service/src/modules/task-extensions/services/task-extension.service.ts)

BE loại task đã xóa mềm và kiểm tra dự án còn tồn tại cùng quyền xem qua Workspace. Owner, Member và Viewer có membership hợp lệ đều xem được. Dự án đã đóng vẫn đọc được khi còn quyền. Mở chi tiết theo quyền hiện hành của `TaskDialog`. Kiểm tra lại quyền khi nhận `403` và xóa dữ liệu đang hiển thị của dự án đó. [TasksController](../group-work-backend/board-service/src/modules/tasks/tasks.controller.ts) · [ProjectMembershipGuard](../group-work-backend/board-service/src/common/guards/project-membership.guard.ts)

## 4. Màn hình Timeline

### 4.1 Trục ngày, thanh lịch và vạch hôm nay

- Mặc định mở **Tuần** tại ngày hôm nay theo giờ Việt Nam. Giữ `view` và `anchor` trong URL để tải lại hoặc chia sẻ đúng kỳ. Kiểm tra ngày lịch hợp lệ trước khi gửi, kể cả ngày nhuận. Với URL sai, đưa về giá trị mặc định. Đổi Tuần/Tháng giữ `anchor`. Nút trước/sau nhảy một kỳ từ `range.from`. **Hôm nay** đặt lại `anchor` theo ngày hiện tại, giữ chế độ xem.
- Dùng `range` từ API để tạo cột ngày, cùng lưới cho tiêu đề, thanh lịch và vạch hôm nay. Cộng theo ngày lịch. Dùng `taskCalendarDay` để lấy ngày Việt Nam theo đồng hồ trình duyệt. Vẽ vạch khi ngày đó nằm trong khoảng và cập nhật mốc khi qua nửa đêm hoặc quay lại tab. Vạch chỉ đánh dấu trục thời gian.
- Với mỗi thanh, cắt phần vẽ theo `max(startDate, range.from)` và `min(dueDate, range.to)`, tính cả hai đầu. Task có ngày bắt đầu bằng hạn chiếm một ô. Nếu thanh bị cắt, đánh dấu đầu còn kéo dài và giữ cặp ngày đầy đủ trong nhãn chi tiết. Các giá trị gốc tiếp tục dùng để hiển thị và đối chiếu API.
- Hiển thị mã, tên và badge trạng thái `TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`. Với trạng thái khác do BE trả, dùng nhãn trung tính. Cung cấp nút mở chi tiết thao tác được bằng bàn phím. Giữ cột tên task và tiêu đề ngày dễ theo dõi khi cuộn ngang ở chế độ tháng, đồng thời đưa bảng cuộn vừa màn hình nhỏ.

### 4.2 Quan hệ phụ thuộc

- `dependsOnTaskIds` là danh sách task tiền đề của dòng hiện tại. Vẽ mũi tên từ cuối thanh tiền đề đến đầu thanh task phụ thuộc khi cả hai cùng có thanh trên trang. Tính điểm nối từ cùng lưới ngày và danh sách hàng để đường nối theo đúng thanh khi đổi kỳ, phân trang hoặc thay kích thước màn hình.
- Nếu tiền đề nằm ngoài kỳ, ở trang khác, bị lọc, hoặc thuộc **Chưa lên lịch**, giữ liên kết **Phụ thuộc vào …** trên dòng. Dùng mã/tên khi có trong dữ liệu đã tải, dùng ID khi cần, và mở chi tiết bằng `?task=` trong đúng dự án. Nhóm chưa lên lịch cũng hiển thị liên kết phụ thuộc dạng văn bản.
- Dùng danh sách phụ thuộc BE đã xác thực theo dự án. Khi BE bỏ một ID đã xóa hoặc khác dự án, FE bỏ đường nối và liên kết tương ứng sau lần tải lại.

### 4.3 Nhóm Chưa lên lịch

Đặt một danh sách riêng dưới lưới ngày. Hiển thị mã, tên, trạng thái, ngày API có trả và lý do dựa trên `scheduleIssues`. Dòng mở được chi tiết task. Giữ `null` ở dữ liệu và hiển thị `—` cho ô ngày trống. Task thiếu cả hai ngày hiện cả hai lý do.

| Mã API | Lý do trên giao diện |
| --- | --- |
| `MISSING_START_DATE` | Thiếu ngày bắt đầu |
| `MISSING_DUE_DATE` | Thiếu hạn chót |
| `INVALID_DATE_ORDER` | Hạn trước ngày bắt đầu |

## 5. Bộ lọc, phân trang và đồng bộ

| Điều khiển | Cách triển khai |
| --- | --- |
| Tìm theo mã hoặc tên | Bỏ khoảng trắng hai đầu, so chuỗi con không phân biệt hoa thường. Có thể dùng debounce 300 ms như List. |
| Trạng thái, ưu tiên, người phụ trách, nhãn | Cho chọn nhiều. Khớp một lựa chọn trong mỗi nhóm và áp dụng đồng thời các nhóm đã chọn. Dùng `assigneeIds`, có thể dùng `assigneeId` khi dữ liệu cũ thiếu mảng. Đọc nhãn và người phụ trách từ danh mục dự án. |
| Phạm vi và phân trang | Khi bỏ lọc, số hàng và phân trang lấy trực tiếp từ `scheduled.meta` và `unscheduled.meta`. Chuyển trang nhóm nào thì giữ nguyên trang của nhóm kia. Đổi kỳ, dự án hoặc bộ lọc đặt lại cả hai trang về 1. Khi xóa/sửa làm mất trang cuối, lùi tới trang hợp lệ. |

`TaskTimelineDto` hiện chỉ nhận phạm vi và phân trang. `q`, `status`, `priority`, `assigneeId` và `labelId` ngoài DTO sẽ bị validation từ chối. Đề xuất triển khai lọc ngay trên FE theo hai luồng sau. [TaskTimelineDto](../group-work-backend/board-service/src/modules/tasks/task.dto.ts) · [Validation của Board](../group-work-backend/board-service/src/main.ts)

1. Khi chưa lọc, mỗi lần tải gửi cặp số trang hiện tại. Dùng phản hồi để dựng cả hai nhóm.
2. Khi bật bộ lọc, đọc đủ trang của mỗi nhóm theo `meta.totalPages` với `limit=100` và `unscheduledLimit=100`. Dừng thu thập dữ liệu của từng nhóm khi đã đủ và loại bản ghi trùng `id` trong nhóm. Dùng lại dữ liệu đã tải khi người dùng đổi bộ lọc nếu tài khoản, dự án, kỳ và phiên bản dữ liệu vẫn giữ nguyên. Tính số kết quả và phân trang riêng sau lọc. Khi một trang lỗi, hiển thị lỗi và nút thử lại. Số kết quả chỉ xuất hiện khi tải đủ. Với dự án lớn, đo thời gian tải và số request trước khi cân nhắc đề xuất mở rộng BE.

Dùng `AbortController` và khóa truy vấn theo tài khoản, `projectId`, kỳ và tham số trang để phản hồi cũ không ghi đè lần chọn mới. Khi đổi dự án, bỏ bộ lọc và task đang mở của dự án trước. Khi đóng chi tiết, chỉ xóa tham số của chi tiết và giữ kỳ, bộ lọc đã chọn và trang. Dùng lại tín hiệu làm mới của `ProjectContext`, chẳng hạn `taskDataRevision` và `refreshTaskLifecycle`. Kiểm tra các nhánh sửa ngày, duyệt gia hạn, sửa phụ thuộc, kéo thả, hoàn thành, mở lại và xóa đều làm mới truy vấn Timeline. Bổ sung tín hiệu ở nhánh còn thiếu khi tích hợp. [ProjectContext](src/app/pages/projects/context/ProjectContext.jsx) · [TaskDialog](src/features/work-task/TaskDialog.jsx)

## 6. Trạng thái tải, rỗng và lỗi

| Tình huống | Hiển thị và xử lý |
| --- | --- |
| Đang tải | Giữ thanh điều hướng và hiện khung chờ. Khi đổi tài khoản, dự án hoặc kỳ, ẩn kết quả cũ để tránh hiển thị nhầm. |
| Kỳ rỗng | Giữ trục ngày, thông báo **Không có công việc đã lên lịch trong kỳ này** và vẫn hiển thị nhóm **Chưa lên lịch** nếu có. |
| Bộ lọc rỗng | Hiện **Không có công việc khớp bộ lọc** ở nhóm tương ứng và có nút **Xóa bộ lọc**. |
| `400` | Báo kỳ hoặc tham số không hợp lệ, cho đặt lại kỳ và thử lại. |
| `401` | Dùng luồng làm mới token của Axios. Khi phiên hết hiệu lực, đưa người dùng về đăng nhập theo xử lý sẵn có. |
| `403` hoặc dự án không còn tồn tại | Ẩn Timeline và chi tiết của dự án, báo không còn quyền hoặc dự án không còn tồn tại theo phản hồi. Cho chọn dự án khác. |
| Lỗi mạng, `5xx` hoặc timeout | Báo chưa tải được Timeline và cho thử lại với cùng kỳ, bộ lọc và trang. Request đã hủy khi điều hướng không hiện lỗi. |

## 7. Thứ tự triển khai

| Bước | Kết quả bàn giao |
| --- | --- |
| 1. Kiểm tra Docker, Atlas và API | Gọi thành công Timeline qua Gateway với JWT. Đối chiếu một bản ghi trong Atlas và chạy thử fixture tuần/tháng trong Postman. |
| 2. Nối route và dữ liệu | Route vận hành theo `projectId`, hook đọc hai nhóm và hủy request cũ. Thêm trạng thái tải, rỗng, lỗi và điều hướng tới chi tiết. |
| 3. Dựng trục thời gian | Có nút Tuần/Tháng, trước/sau, Hôm nay, thanh lịch, trạng thái, vạch hôm nay, đường phụ thuộc và nhóm chưa lên lịch. |
| 4. Thêm bộ lọc và cập nhật sau thao tác | Lọc đủ hai nhóm theo phạm vi, phân trang độc lập, cập nhật sau khi task thay đổi và đưa trang về vị trí hợp lệ. |
| 5. Kiểm thử và nghiệm thu | Chạy Vitest cho quy tắc ngày, trang và phản hồi cũ, chạy build, kiểm thử bằng Docker fixture và xác nhận đường đọc Atlas dev qua Gateway. |

## 8. Kiểm thử và tiêu chí nghiệm thu

| Ca kiểm thử | Kết quả cần đạt |
| --- | --- |
| Tuần và tháng fixture | Với `anchor=2024-02-29`, tuần là `2024-02-26` đến `2024-03-03` với 2 task đã lên lịch và 2 task chưa lên lịch. Tháng là `2024-02-01` đến `2024-02-29` với tổng tương ứng 3 và 2. |
| Ngày ở biên và vạch hôm nay | Task bắt đầu ngoài kỳ vẫn vẽ đúng phần giao, task một ngày chiếm một ô, ngày cuối kỳ được tính. Kiểm tra tháng nhuận, chuyển tháng/năm và trình duyệt đặt múi giờ khác Việt Nam. **Hôm nay** về đúng kỳ và vạch biến mất khi lùi sang kỳ không chứa hôm nay. |
| Ngày hiệu lực và thiếu ngày | Gia hạn đã duyệt cập nhật chiều dài thanh sau khi tải lại. Fixture thiếu bắt đầu, thiếu hạn, thiếu cả hai và ngày đảo thứ tự vào đúng nhóm, giữ giá trị từ API. |
| Phụ thuộc | Hai thanh trên cùng trang có đường nối đúng chiều. Tiền đề ngoài kỳ, khác trang hoặc bị lọc vẫn có liên kết mở chi tiết. Task tiền đề đã xóa hoặc khác dự án vắng khỏi dữ liệu. |
| Lọc và phân trang | Task chỉ có ở trang sau vẫn khớp khi lọc. Hai nhóm có tổng độc lập. Đổi trang chưa lên lịch giữ trang đã lên lịch. Bỏ lọc trả về danh sách từ BE. Lỗi khi tải trang sau có nút thử lại và số kết quả chỉ xuất hiện khi đủ dữ liệu. |
| Quyền, trạng thái và điều hướng | Kiểm tra dự án rỗng, lịch rỗng nhưng còn task thiếu ngày, bộ lọc rỗng, mất mạng, truy vấn sai, phiên hết hạn và dự án không có quyền. Viewer mở được chi tiết ở quyền đọc. Chuyển dự án hoặc kỳ liên tục chỉ hiển thị kết quả của lựa chọn cuối. |
| Đồng bộ và Atlas | Mở lại cùng task từ Timeline, Kanban hoặc List cho đúng `id`, `status` và `version`. Sửa ngày/tiền đề, mở lại hoặc xóa rồi kiểm tra Timeline cập nhật. Đối chiếu task dev trong Atlas và request đi qua Gateway. |

Dùng `npm test` và `npm run build` trong `group-work-frontend` sau khi triển khai. Ưu tiên test tự động cho phép tính đoạn thanh theo hai biên, ngày theo múi giờ Việt Nam, kết quả lọc nằm ở trang sau và phản hồi cũ khi chuyển dự án. Dùng dữ liệu fixture năm 2024 để đối chiếu kết quả BE. Tạo dữ liệu gần ngày kiểm thử hoặc cố định đồng hồ trong test khi kiểm tra nút **Hôm nay**. [Bộ ca kiểm thử và dữ liệu Postman](../group-work-backend/huong_dan_postman_work_my_tasks_timeline.md)
