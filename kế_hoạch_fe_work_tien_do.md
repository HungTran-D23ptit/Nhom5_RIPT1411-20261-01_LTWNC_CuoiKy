# Kế hoạch FE Work — Tiến độ và khối lượng công việc

| Vai trò trong dự án | Màn hình Tiến độ | Danh sách công việc chung |
| --- | --- | --- |
| **Owner** | Bảng tiến độ và số lượng công việc theo từng thành viên, có cả người chưa được giao việc. | Xem công việc và người phụ trách theo quyền dự án. |
| **Member** | Khối **Tiến độ của tôi** trong dự án đang xem, chỉ gồm số liệu của tài khoản đang đăng nhập. | Xem công việc và người phụ trách theo quyền dự án. |
| **Viewer** | Ẩn mục **Tiến độ** trong điều hướng. Link trực tiếp hiển thị trạng thái thiếu quyền. | Xem công việc và người phụ trách theo quyền dự án. |

Mỗi chỉ số khối lượng là một số đếm. Cột **Tỷ lệ hoàn thành** hiển thị `—` khi thành viên chưa có công việc. Nhãn của mỗi số đếm mô tả trạng thái công việc, không suy diễn tình trạng quá tải.

Kế hoạch FE tham chiếu. [Kanban](kế_hoạch_fe_work_kanban.md) · [Tổng quan dự án](kế_hoạch_fe_work_dashboard_tong_quan.md) · [Tạo, xem, sửa và phân công](kế_hoạch_fe_work_task.md) · [Kéo thả Kanban](kế_hoạch_fe_work_kanban_keo_tha.md) · [Xóa và mở lại task](kế_hoạch_fe_work_xoa_mo_lai_task.md) · [Checklist và nhãn](kế_hoạch_fe_work_checklist_nhan.md) · [Bình luận và lịch sử](kế_hoạch_fe_work_binh_luan_lich_su.md) · [Bộ lọc và danh sách](kế_hoạch_fe_work_loc_danh_sach.md) · [Việc của tôi](kế_hoạch_fe_work_my_tasks.md) · [Timeline](kế_hoạch_fe_work_timeline.md)

Tài liệu BE dùng để đối chiếu khi triển khai. [Hợp đồng API Tiến độ](../group-work-backend/kế_hoạch_work_cảnh_báo_tổng_quan_tiến_độ_api.md) · [OpenAPI Board](../group-work-backend/board-service/openapi.json) · [Hướng dẫn Postman](../group-work-backend/huong_dan_postman_work_canh_bao_tong_quan_tien_do.md) · [Postman collection](../group-work-backend/postman_collection.json)

## 1. Hiện trạng và file dự kiến sửa

| Điểm tích hợp | Việc cần làm |
| --- | --- |
| [board.api.js](src/api/board.api.js) | Dùng lại đường dẫn `workProject(projectId)`. Thêm `getProjectTeamProgressApi(projectId, config)` và `getProjectPersonalProgressApi(projectId, config)` với `skipToast` và hỗ trợ `signal`. Client Axios hiện có tự gắn Bearer token. |
| [protected.jsx](src/app/router/protected.jsx) · [PlaneLayout.jsx](src/app/pages/projects/layout/PlaneLayout.jsx) | Thêm route đề xuất `/projects/:projectId/progress` dưới layout dự án. Thêm mục **Tiến độ** cho Owner/Member, tiêu đề trang và xử lý đổi dự án trên route này. |
| [ProjectContext.jsx](src/app/pages/projects/context/ProjectContext.jsx) · [useKanbanPermissions.js](src/features/kanban/hooks/useKanbanPermissions.js) | Nhận `projectId` của route như Kanban và Timeline. Dùng `role`, `currentUser.id`, `members`, `membersStatus`, `reloadTaskAccess` và các tín hiệu làm mới sẵn có. Bổ sung trạng thái kiểm tra quyền vì `role` hiện có thể trống cả khi đang tải và khi API trả lỗi. |
| `src/features/work-progress/` | Thêm trang tiến độ, hook truy vấn, bảng Owner, khối số liệu cá nhân và hàm định dạng tỷ lệ dùng chung. Dùng lại kiểu trạng thái tải, lỗi và thử lại từ Tổng quan. |
| [AnalyticsPage.jsx](src/app/pages/projects/AnalyticsPage.jsx) | Hiện có khối **Khối lượng công việc theo thành viên (Workload)** tính từ `issues` phía FE. Thay khối này bằng liên kết **Xem tiến độ thành viên** dành cho Owner. Trang Tiến độ mới là nơi hiển thị số liệu theo người. |
| [ListPage.jsx](src/app/pages/projects/ListPage.jsx) · [MyIssuesPage.jsx](src/app/pages/projects/MyIssuesPage.jsx) | Kiểm tra hồi quy cột **Người phụ trách** của List cho cả ba vai trò. Từ khối cá nhân, liên kết tới **Việc của tôi** trong cùng dự án và dùng số liệu không lọc của trang đó để đối chiếu. |

## 2. Kết nối FE, Docker và MongoDB Atlas

```mermaid
flowchart LR
  FE[React / Vite] -->|HTTP và Bearer JWT| GW[API Gateway :3000]
  subgraph Docker
    GW -->|Đăng nhập| AUTH[auth-service]
    GW -->|Membership và danh sách thành viên| WS[workspace-service]
    GW -->|Tiến độ và danh sách task| BOARD[board-service :3002]
    BOARD -->|Xác minh quyền dự án và lấy thành viên| WS
  end
  BOARD -->|WORK_MONGO_URI| ATLAS[(MongoDB Atlas Work DB)]
```

### 2.1 Cấu hình Atlas và chạy backend

1. Dùng database dev/test. Trong Atlas, thêm IP ra Internet của máy chạy Docker vào **IP Access List**. Tạo database user có quyền đọc, ghi và tạo index cho Work DB. Lấy URI ở **Connect → Drivers**, điền tên database và mã hóa ký tự đặc biệt trong thông tin đăng nhập URI. Board tạo index khi khởi động. [Kết nối Atlas bằng driver](https://www.mongodb.com/docs/atlas/driver-connection/) · [Định dạng URI MongoDB](https://www.mongodb.com/docs/manual/reference/connection-string-formats/) · [TaskStore](../group-work-backend/board-service/src/modules/tasks/task-store.service.ts)
2. Tạo `group-work-backend/.env.atlas` và đặt `WORK_MONGO_URI` như bên dưới. File này lưu cấu hình BE riêng. Nếu Auth hoặc Workspace của môi trường dev đã dùng Atlas, điền thêm `AUTH_MONGO_URI` hoặc `WORKSPACE_MONGO_URI` tương ứng. Với cấu hình bên dưới, Auth và Workspace dùng MongoDB local của Compose theo mặc định. Tài khoản Auth, membership Workspace và `tasks.projectId` cần khớp cùng bộ dữ liệu. Giữ cấu hình JWT và token nội bộ của stack dev đang dùng. Biến trùng tên trong PowerShell được ưu tiên trước `--env-file`. [Compose chính](../group-work-backend/docker-compose.yml) · [Compose Work](../group-work-backend/docker-compose.work.yml) · [Thứ tự ưu tiên biến Compose](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)

```dotenv
WORK_MONGO_URI=mongodb+srv://<db-user>:<encoded-password>@<cluster-host>/ptit_groupwork_work?retryWrites=true&w=majority
```

Mở Docker Desktop rồi chạy trong `group-work-backend`. Các lệnh dùng hai file Compose của repo BE để ngữ cảnh build trỏ đúng các thư mục dịch vụ.

```powershell
Set-Location 'D:\ÔN TẬP\WEBNC\group-work-backend'
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml config --quiet
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml up -d --build
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml ps -a
Invoke-RestMethod 'http://localhost:3000/health'
Invoke-RestMethod 'http://localhost:3002/health'
```

Với overlay Work, MongoDB local vẫn phục vụ các dịch vụ dùng URI mặc định. Kiểm tra `mongodb` ở trạng thái `healthy` và hai job `mongo-keyfile`, `mongo-rs-init` hoàn tất với mã `0`. Nếu cần chạy Work hoàn toàn local, dùng hai file Compose với `WORK_MONGO_URI` mặc định của overlay (`rs0`). Khi thử xóa task qua UI trên stack Atlas, cấu hình `TASK_REPORTS_DB` theo database trong `ANALYTICS_MONGO_URI` trên cùng deployment với Work và cấp cho Board quyền đọc `reports` ở database đó. Luồng xóa đọc báo cáo qua chính MongoDB client của Work. [Compose Work](../group-work-backend/docker-compose.work.yml) · [Luồng xóa task](../group-work-backend/board-service/src/modules/tasks/tasks.service.ts)

Nếu API lỗi, xem log của ba dịch vụ trên đường đọc, rồi đối chiếu IP Access List, URI, DNS và tên database.

```powershell
docker compose --env-file .env.atlas -f docker-compose.yml -f docker-compose.work.yml logs --tail 100 api-gateway workspace-service board-service
```

### 2.2 Chạy FE và kiểm tra dữ liệu qua Gateway

Đặt cấu hình sau trong `group-work-frontend/.env.local`. FE chỉ dùng URL Gateway. Chạy lại Vite sau khi đổi URL. [Biến mẫu FE](.env.example) · [Axios của FE](src/utils/axios.js)

```dotenv
VITE_API_URL=http://localhost:3000
```

```powershell
Set-Location 'D:\ÔN TẬP\WEBNC\group-work-frontend'
npm ci
npm run dev
```

1. Trong Postman, đặt `base_url=http://localhost:3000` và `project_id` từ `GET /api/projects`. Dùng **1.2 Đăng nhập** để lấy token cho từng vai trò, rồi chạy **11.4 Tiến độ toàn đội**, **11.5 Tiến độ cá nhân**, **11.6 Từ chối tiến độ toàn đội** và request List ở mục 3. Nếu đã có stack fixture `work-task-docker-e2e`, dùng cổng `13000` cho cả Postman lẫn FE cùng tài khoản và dự án của fixture. [Hướng dẫn Postman và fixture Tiến độ](../group-work-backend/huong_dan_postman_work_canh_bao_tong_quan_tien_do.md)
2. Trên stack Atlas dev, ghi lại tổng task của một Member. Tạo một task có ngày bắt đầu và hạn chót trong dự án `ACTIVE`, rồi giao cho Member đó. Kiểm tra task mới trong collection `tasks` của database từ `WORK_MONGO_URI` bằng `projectId` và `code`. So sánh `status` và người phụ trách với List. Gọi lại cả hai API Tiến độ để kiểm tra tổng của Member tăng đúng một. Sau khi tích hợp FE, xác nhận giao diện hiển thị cùng số đếm.

## 3. Hợp đồng API và quyền dự án

Tất cả đường dẫn dưới đây đi qua Gateway. Hàm Axios dùng Bearer JWT đang đăng nhập và `unwrapData(response.data)` lấy payload từ phản hồi `{ success, message, data }`. Lấy vai trò từ membership của đúng dự án. Gateway chuyển `/api/projects/...` tới Workspace và `/api/work/...` tới Board. [Gateway](../group-work-backend/api-gateway/src/proxy.controller.ts) · [Controller Tiến độ](../group-work-backend/board-service/src/modules/tasks/project-insights.controller.ts) · [DTO Tiến độ](../group-work-backend/board-service/src/modules/tasks/project-insights.dto.ts)

| Request | Quyền và cách dùng |
| --- | --- |
| `GET /api/projects/:projectId/members/me?includeProjectStatus=true&requireExistingProject=true` | Nguồn của `role` trong `ProjectContext`. Dùng vai trò dự án `OWNER`, `MEMBER`, `VIEWER` để quyết định màn hình. |
| `GET /api/work/projects/:projectId/progress` | Owner nhận `200` với `projectId`, `generatedAt`, `members[]`, `unassignedTaskCount`. Mỗi dòng có `role`. Member và Viewer nhận `403`. |
| `GET /api/work/projects/:projectId/progress/me` | Owner và Member có quyền API. FE dùng endpoint này cho màn hình của Member. Payload có `projectId`, `generatedAt` và `member`. Bản ghi `member` gồm `userId`, các số đếm và tỷ lệ. BE lấy `userId` từ token và trả `400` nếu client tự gửi query `userId`. |
| `GET /api/projects/:projectId/members` | Nguồn tên và avatar qua `ProjectContext.members`. Ghép với dòng thống kê bằng `userId`. |
| `GET /api/work/projects/:projectId/tasks?view=list` | Owner, Member và Viewer còn quyền dự án đọc được task chung. Hiển thị tên tương ứng với `assigneeId` và `assigneeIds` từ API List. |

API Tiến độ yêu cầu dự án còn tồn tại và membership hợp lệ. Quyền đọc được áp dụng cả khi dự án đã đóng. Quyền ghi task và quyền xem báo cáo tổng hợp tiếp tục do các API tương ứng kiểm tra. Khi dựng Work Tiến độ, dùng hai endpoint Tiến độ phía Board. `tasksByMember` của Dashboard và `analysis/workload` của Báo cáo thuộc các hợp đồng khác. [Guard của Board](../group-work-backend/board-service/src/common/guards/project-membership.guard.ts) · [API phân tích](../group-work-backend/analytics-service/src/modules/analysis/analysis.module.ts)

| Trường phản hồi | Cách hiển thị |
| --- | --- |
| `userId`, `role` | Dòng theo `userId`. Owner thấy tên và vai trò của từng người trong `members[]` do BE trả, kể cả Viewer nếu Viewer có trong danh sách thành viên. Nếu dữ liệu tên chưa tải được, dùng `userId` và giữ dòng thống kê. |
| `totalTasks`, `todo`, `inProgress`, `review`, `done` | Tổng được giao, Chưa bắt đầu, Đang làm, Chờ duyệt, Hoàn thành. Dùng nhóm trạng thái BE đã tổng hợp, độc lập với tên và số cột Kanban. |
| `openTasks`, `overdueTasks` | Còn mở và Quá hạn. BE tính `openTasks = totalTasks - done`. Quá hạn là phần task còn mở có hạn đã qua tại thời điểm tổng hợp. |
| `completionRate` | Tỷ lệ hoàn thành do BE trả trên thang `0` đến `100`. Định dạng theo tiếng Việt, làm tròn tối đa một chữ số thập phân. Khi `totalTasks === 0`, hiển thị `—` và chú thích “Chưa có công việc được giao”. Khi có việc nhưng chưa hoàn thành việc nào, hiển thị `0%`. |
| `unassignedTaskCount` | Dòng **Công việc chưa giao** dưới bảng Owner, tách khỏi các dòng theo người. |
| `generatedAt` | Hiển thị **Cập nhật lúc** theo giờ Việt Nam từ thời điểm tổng hợp của BE. |

Board tổng hợp từ các task của đúng dự án, loại task đã xóa mềm và đếm theo hợp của `assigneeId` và `assigneeIds`. Một task giao cho hai người được tính một lần trong mỗi dòng tương ứng. Vì vậy, tổng số theo người có thể lớn hơn số task duy nhất. Owner nhận danh sách thành viên còn hiệu lực từ Workspace, gồm cả người có tổng bằng `0`. [Dịch vụ tổng hợp](../group-work-backend/board-service/src/modules/tasks/project-progress.service.ts) · [Luồng chuẩn hóa và tính quá hạn](../group-work-backend/board-service/src/modules/tasks/task-aggregation.ts)

## 4. Màn hình và luồng dữ liệu

1. **Điều hướng theo dự án.** Dùng `projectId` của URL cho membership và thống kê. Khi chuyển dự án trong sidebar, điều hướng sang URL của dự án mới. Khi chưa chọn dự án, hướng người dùng tới bộ chọn dự án. Member mở cùng route để xem khối cá nhân. Viewer truy cập trực tiếp thấy thông báo thiếu quyền và nút về danh sách của dự án theo quyền hiện tại.
2. **Chọn truy vấn theo vai trò.** Chờ membership hợp lệ rồi chọn một endpoint. Owner tải `/progress`, Member tải `/progress/me` với query trống. Viewer và trạng thái quyền chưa xác nhận gửi `0` request thống kê. Dùng `useKanbanPermissions` của `ProjectContext` làm nguồn quyền. `resolveProjectRole` trong phần dùng chung có nhánh thử gọi `/progress` khi chưa có kết quả membership, nên màn hình này dùng trực tiếp luồng membership của `ProjectContext`. [Hook quyền dự án](src/features/kanban/hooks/useKanbanPermissions.js) · [Luồng dò vai trò hiện có](src/features/shared/api/projects.ts)
3. **Bảng Owner.** Dùng bảng có tiêu đề cột và cuộn ngang trên màn hình nhỏ. Hiển thị các số đếm nguyên và tỷ lệ từ cùng phản hồi. Bên dưới có số task chưa giao và thời điểm cập nhật. Dự án chưa có task vẫn hiển thị các dòng thành viên do BE trả. Bảng rỗng chỉ áp dụng khi `members` là mảng rỗng từ phản hồi thành công.
4. **Khối Member.** Dùng cùng cách định dạng chỉ số cho bản ghi `member`. Khi tổng bằng `0`, hiển thị “Bạn chưa có công việc được giao trong dự án này”. Nút **Xem việc của tôi** mở `/projects/:projectId/my-issues`. Khi đối chiếu `stats` với My Tasks, dùng cùng project, cùng tài khoản và bỏ bộ lọc. List vẫn đọc và hiển thị người phụ trách của task theo quyền dự án.
5. **Đồng bộ.** Giữ kết quả trong bộ nhớ của màn hình theo `projectId`, tài khoản và vai trò. Hủy request bằng `AbortController` và bỏ phản hồi cũ khi rời trang, đổi dự án, đổi tài khoản hoặc đổi vai trò. Dùng `taskDataRevision` để tải lại khi thao tác ghi liên quan đã được xác nhận. Rà các luồng tạo, giao lại, đổi trạng thái, đổi hạn, duyệt hoàn thành, mở lại và xóa. Bổ sung tín hiệu ở chỗ còn thiếu. Khi mở trang hoặc bấm **Làm mới**, kiểm tra lại membership rồi lấy số liệu mới từ endpoint tương ứng. [Tín hiệu dữ liệu trong Context](src/app/pages/projects/context/ProjectContext.jsx) · [Mẫu hook đọc ở Tổng quan](src/features/project-overview/hooks/useOverviewRequest.ts)

Ví dụ bảng sau khi rút gọn bớt các cột trạng thái.

| Thành viên | Tổng được giao | Hoàn thành | Còn mở | Quá hạn | Tỷ lệ hoàn thành |
| --- | ---: | ---: | ---: | ---: | ---: |
| An | 0 | 0 | 0 | 0 | — |
| Bình | 2 | 0 | 2 | 1 | 0% |
| Chi | 4 | 1 | 3 | 0 | 25% |

## 5. Trạng thái và xử lý lỗi

| Tình huống | Xử lý FE |
| --- | --- |
| Đang kiểm tra quyền hoặc tải dữ liệu lần đầu | Hiện skeleton hoặc trạng thái tải. Chỉ hiển thị số đếm khi đã có phản hồi thành công đúng phạm vi. |
| Đổi dự án, tài khoản hoặc vai trò | Gỡ dữ liệu cũ ngay và chờ kết quả của phạm vi mới. Nếu Owner giảm quyền thành Member, mở khối cá nhân sau khi Workspace xác nhận. |
| `401` sau khi Axios đã thử làm mới token | Xóa số liệu khỏi màn hình và chuyển sang luồng đăng nhập của FE. |
| `403` | Xóa ngay số liệu và gọi `reloadTaskAccess` một lần để xác định lại vai trò. Khi quyền mới được xác nhận thì chọn màn hình tương ứng. Nếu quyền vẫn từ chối, hiển thị lỗi và dừng tự thử lại. |
| `404` | Xóa dữ liệu hiện tại, báo dự án hoặc endpoint không khả dụng. Nếu membership vẫn hợp lệ, kiểm tra `VITE_API_URL` và phiên bản Board trong Docker. |
| Mất mạng, `5xx`, hoặc payload sai cấu trúc | Hiện lỗi có nút **Thử lại**. Kiểm tra payload và các số liệu trước khi render. Nếu giữ kết quả lần tải trước trong lúc làm mới cùng phạm vi, ghi rõ thời điểm cập nhật cũ và xóa kết quả khi quyền thay đổi. |
| Tải tên thành viên lỗi nhưng thống kê thành công | Chủ dự án vẫn đọc được số liệu với `userId` thay cho tên. Cho phép làm mới danh sách thành viên độc lập. |

## 6. Thứ tự triển khai

| Bước | Kết quả bàn giao |
| --- | --- |
| 1. Kiểm tra Docker và Postman | Gateway và Board chạy. Bảng mã HTTP theo vai trò và dữ liệu task mẫu khớp với hợp đồng. |
| 2. Gắn quyền và client API | Route lấy đúng `projectId`. Membership quyết định endpoint trước khi đọc thống kê. Kiểm tra deep link, đổi dự án và lỗi quyền. |
| 3. Dựng màn hình | Owner xem bảng đầy đủ, Member xem khối cá nhân. Áp dụng `—` cho tổng bằng `0`. Thay khối Workload cũ trong Phân tích bằng link Owner. |
| 4. Đồng bộ và rà List | Các thay đổi đã lưu hiện trong thống kê sau lần tải lại. List vẫn hiển thị người phụ trách theo quyền dự án. |
| 5. Nghiệm thu | Chạy các ca FE, Postman và Atlas ở mục 7. Đối chiếu dữ liệu từ cùng một stack. |

## 7. Kiểm thử và tiêu chí nghiệm thu

Chuẩn bị một dự án dev với Owner, hai Member, Viewer và một tài khoản ngoài dự án. Giữ một Member chưa được giao việc, một Member có task đang mở và task đã hoàn thành, cùng một task chưa giao. Với các ca dữ liệu cũ như một task có nhiều người phụ trách, dùng fixture BE tương ứng. [Ca tích hợp Tiến độ hiện có](../group-work-backend/board-service/test/integration/work-tasks.test.cjs)

| Ca kiểm thử | Kết quả đạt |
| --- | --- |
| Owner mở Tiến độ | Network có `200` từ `/progress`. Bảng có đủ dòng theo `members[]`, số đếm và số chưa giao khớp phản hồi. |
| Thành viên chưa có task và thành viên có task nhưng chưa hoàn thành | Dòng đầu có tổng `0` và tỷ lệ `—`. Dòng sau có tổng dương và tỷ lệ `0%`. Các số đếm dùng nhãn trung tính. |
| Member mở Tiến độ | Network chỉ có truy vấn thống kê `/progress/me` với query trống. `member.userId` là tài khoản đăng nhập. Gọi `/progress` bằng cùng token qua Postman trả `403`. |
| Viewer và người ngoài dự án | Viewer mở List được nhưng không thấy mục Tiến độ. Link trực tiếp báo thiếu quyền. Viewer gọi cả hai API Tiến độ nhận `403`; người ngoài dự án nhận `403`. Thiếu token nhận `401`. |
| Owner, Member, Viewer mở List | Cả ba thấy cùng task và người phụ trách theo membership. Với task có nhiều người, cột người phụ trách hiển thị đủ tên hoặc ID dự phòng. Kiểm tra Member/Viewer cũng không thấy bảng theo người ở Phân tích. |
| Task giao nhiều người, task chưa giao và task xóa mềm | Mỗi người được giao có một lượt đếm. Task chưa giao tăng `unassignedTaskCount`. Task xóa mềm không còn trong thống kê. |
| Giao lại và cập nhật vòng đời task | Giao lại làm số đếm đổi giữa hai người. Hoàn thành, mở lại và đổi hạn cập nhật các chỉ số liên quan. Đối chiếu `totalTasks`, `overdueTasks` và `completionRate` của Member với `stats` My Tasks cùng dự án. |
| Đổi dự án hoặc tài khoản trong lúc tải, thu hồi quyền Owner | Phản hồi đến muộn không hiện trên màn hình mới. Sau lần kiểm tra quyền, dữ liệu toàn đội bị gỡ và Member chỉ thấy số liệu của mình. |
| Dữ liệu thực trên Atlas | Task mẫu tìm thấy trong đúng Work DB. Mã task, người phụ trách và trạng thái khớp giữa Atlas, List và dữ liệu dùng để kiểm tra số đếm. Network của FE đi qua cổng Gateway đã cấu hình. |

Ưu tiên Vitest và Testing Library cho ba nhánh vai trò, định dạng `—`/`0%`, phản hồi cũ và xử lý mất quyền. Sau khi triển khai, chạy các lệnh sau trong `group-work-frontend`. [Scripts FE](package.json)

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

Kế hoạch đã đối chiếu mã nguồn FE/BE và kiểm tra cấu hình hai file Compose bằng `config --quiet`. Kiểm thử trên Docker với dữ liệu Atlas và kiểm thử giao diện thuộc bước nghiệm thu khi triển khai.
