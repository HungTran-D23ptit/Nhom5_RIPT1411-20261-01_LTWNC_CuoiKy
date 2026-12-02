# Báo cáo rà soát Work và Dashboard

Ngày 01/12/2026 · `group-work-backend` · `feature/work-alerts-activity-progress-api`

## Phạm vi và mốc khôi phục

Nhánh đang được duyệt có HEAD `df41c20`. Sau khi fetch, `origin/develop` ở `61c9191`, commit merge PR #12 đã chứa các sửa đổi Báo cáo cần rút. Tôi lấy `9169172`, parent thứ nhất của PR #12 trên `develop`, làm mốc khôi phục. Git diff so với `9169172` xác nhận toàn bộ `modules/analysis`, `modules/reports` và `test/reports-http.test.cjs` khớp mốc này. `AnalysisSource` trở lại phạm vi demo fixture của mốc đã khôi phục. Các ca HTTP Analytics đã kiểm tra tuyến Reports và hợp đồng Swagger của cả Reports lẫn Analysis.

Dashboard đọc task và kết quả đã duyệt qua helper trong chính module Dashboard. `auth.types.ts`, `workspace.client.ts` và `project-membership.guard.ts` trong Analytics tiếp tục xác định vai trò hiện tại và kiểm tra dự án còn tồn tại. Dashboard dùng vai trò đó để chỉ trả tổng hợp theo thành viên cho Owner. Biến `TASK_REPORTS_DB` trong Compose được dùng ở Board để kiểm tra tham chiếu báo cáo khi xóa task. Diff của `workspace-service` rỗng.

Task mới có đúng một `assigneeId` và `dueDate` bắt buộc. Khi request tạo task bỏ trống `assigneeId`, API dùng người tạo. Owner có thể chỉ định Owner hoặc Member đang hoạt động và Member chỉ được tự nhận. Lịch sử tạo ghi người nhận và thời điểm giao. `assigneeIds` tiếp tục được đọc cho dữ liệu cũ. Các API cập nhật trực tiếp từ chối `dueDate` và các truy vấn phụ thuộc tiếp tục dùng `dependsOnTaskIds`.

## File thay đổi so với HEAD `df41c20`

| File | Thay đổi |
| --- | --- |
| `analytics-service/.env.example` | Khôi phục theo `9169172`, giữ cấu hình `WORK_MONGO_URI` đã có cho Dashboard. |
| `analytics-service/README.md` | Khôi phục theo `9169172`. |
| `analytics-service/src/modules/analysis/analysis.calculator.ts` | Khôi phục theo `9169172`. |
| `analytics-service/src/modules/analysis/analysis.module.ts` | Khôi phục theo `9169172`. |
| `analytics-service/src/modules/analysis/work-task-data.ts` | Xóa khỏi Analysis. |
| `analytics-service/src/modules/dashboard/work-task-data.ts` | Thêm helper đọc task và kết quả đã duyệt cho Dashboard. |
| `analytics-service/src/modules/dashboard/services/dashboard.service.ts` | Dùng helper trong Dashboard. |
| `analytics-service/src/modules/reports/reports.module.ts` | Khôi phục theo `9169172`. |
| `analytics-service/src/modules/reports/repositories/report-task-references.ts` | Xóa file thêm ở PR #12. |
| `analytics-service/src/modules/reports/repositories/reports.repository.ts` | Khôi phục theo `9169172`. |
| `analytics-service/src/modules/reports/schemas/report.schema.ts` | Khôi phục theo `9169172`. |
| `analytics-service/test/reports-http.test.cjs` | Khôi phục theo `9169172`. |
| `board-service/src/modules/tasks/task.dto.ts` | Khai báo và kiểm tra `assigneeId` khi tạo. |
| `board-service/src/modules/tasks/tasks.controller.ts` | Cập nhật mô tả Swagger của API tạo task. |
| `board-service/src/modules/tasks/tasks.service.ts` | Ghi một người phụ trách, kiểm tra quyền giao và ghi lịch sử tạo. |
| `board-service/openapi.json` | Cập nhật hợp đồng API tạo task. |
| `board-service/README.md` | Ghi quy tắc giao việc khi tạo và với task cũ. |
| `board-service/test/integration/work-tasks.test.cjs` | Kiểm tra quy tắc tạo task và dùng dữ liệu báo cáo có sẵn để kiểm tra điều kiện xóa task. |
| `docker-compose.work.yml` | Bỏ cấu hình `TASK_REPORTS_DB` riêng của Analytics. |
| `bao_cao_ra_soat_work_dashboard.md` | Báo cáo bàn giao trước khi commit. |

## Kết quả kiểm chứng

| Service | `npm run build` | Kiểm thử |
| --- | --- | --- |
| `analytics-service` | Đạt | `npm test` đạt **74/74** với `MONGO_URI=mongodb://127.0.0.1:27017/groupwork_analytics_test` cho các fixture. Smoke test `/analysis/overview` và `/analysis/workload` đạt **6** phép kiểm tra HTTP với Auth giả lập. |
| `board-service` | Đạt | Script `npm test` truyền thư mục `test/unit/`, Node 22.23.2 báo `MODULE_NOT_FOUND`. Chạy trực tiếp `node --experimental-test-isolation=none --test "test/unit/*.test.cjs"` đạt **22/22**. Kiểm tra riêng tạo task qua DTO và service đạt **12** phép kiểm tra với MongoDB và Workspace giả lập. |
| `workspace-service` | Đạt | `npm test` báo `Missing script: "test"`. Smoke test HTTP đạt **7** phép kiểm tra, gồm danh sách thành viên, tra cứu theo user, quyền Owner và `projects/mine` theo hai phạm vi. MongoDB và Auth dùng dữ liệu giả lập. |

Kiểm thử tích hợp Board qua Gateway đạt **10/10** trên MongoDB 7.0.14 replica set tạm, gồm luồng tạo task, xóa task có tham chiếu, Kanban, My Tasks, Timeline, cảnh báo, hoạt động và Dashboard. Lần chạy có tiến trình test riêng vượt 90 giây. Lần chạy `node --experimental-test-isolation=none --test --test-timeout=90000 test/integration/work-tasks.test.cjs` với `WORK_TASK_TEST_MONGO_URI` trỏ đến replica set cục bộ hoàn tất trong khoảng 25 giây.

## Việc 2 đang chờ PR Work 40–46

Lần fetch kiểm tra lại cho thấy `origin/feature/work-tasks-40-46` ở `1d02029`. Commit này chưa vào lịch sử `origin/develop`, và cây `develop` hiện tại chưa có các module Work 40–46 cần tích hợp. Việc merge và xử lý xung đột sẽ thực hiện khi PR này vào `develop`.

- `board-service/src/app.module.ts` sẽ giữ module hai bên, gồm `ProjectRequirements`, `TaskBlockers`, `TaskDependencies`, `TaskExtensions`, `TimeTracking` và `WorkShared`.
- `board-service/src/modules/task-results/task-results.module.ts` sẽ giữ import và provider hai bên.
- `board-service/src/modules/task-results/services/task-result-review.service.ts` sẽ giữ `TaskUnblockNotifier` tùy chọn cho `TASK_UNBLOCKED` sau khi duyệt Done cùng logic duyệt hiện tại.
- `board-service/src/modules/requirements-evidence/services/project-resource.service.ts` sẽ giữ bộ lọc `deletedAt` của yêu cầu đã xóa mềm.
- Kiểm tra trên cây sau merge rằng Owner duyệt gia hạn thì luồng mục 45 `$push` vào `tasks.dueDateHistory` theo định dạng của Work 40–46, rồi chạy lại build và test.

Thay đổi đang ở working tree để Nguyễn Danh Đạt duyệt. Chưa commit hoặc push.
