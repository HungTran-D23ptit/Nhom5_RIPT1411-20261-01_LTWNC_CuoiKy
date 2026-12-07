# Kế hoạch FE: Dashboard tổng quan, cảnh báo và hoạt động gần đây của dự án (Work – Tổng quan)

Tài liệu này mô tả phần giao diện cho ba đầu việc. Cả ba cùng nằm trên **một màn hình "Tổng quan dự án"**, nhưng mỗi khối gọi một API riêng và có trạng thái tải, rỗng, lỗi riêng. Khối này lỗi thì các khối còn lại vẫn hiển thị.

| # | Đầu việc FE | API BE tương ứng (đã xong) |
|---|---|---|
| 1 | **Dashboard tổng quan**: thông tin dự án, tiến độ tổng, số task theo trạng thái, số task quá hạn. Xử lý đang tải, rỗng và lỗi. | `GET /api/analytics/projects/:projectId/dashboard` |
| 2 | **Khu vực cảnh báo**: quá hạn, sắp đến hạn, bị chặn, yêu cầu chưa có task. Tách riêng nhóm quá hạn và sắp đến hạn. Có liên kết mở nhanh. Xử lý rỗng và lỗi. | `GET /api/work/projects/:projectId/alerts` |
| 3 | **Hoạt động gần đây**: các sự kiện mới nhất của dự án, kèm liên kết sang nhật ký toàn dự án. Có trạng thái tải và rỗng. | `GET /api/activities/projects/:projectId` |

Tài liệu BE liên quan: [Cảnh báo, tổng quan, tiến độ](../group-work-backend/kế_hoạch_work_cảnh_báo_tổng_quan_tiến_độ_api.md) · [Dashboard API](../group-work-backend/kế_hoạch_dashboard_api.md) · [Hướng dẫn test BE bằng Postman](../group-work-backend/huong_dan_test_be_postman.md) · Mẫu tài liệu FE: [kế_hoạch_fe_work_kanban.md](kế_hoạch_fe_work_kanban.md)

> [!IMPORTANT]
> **Ba API nằm ở ba service khác nhau, tiền tố khác nhau** (đều đi qua Gateway `:3000`, gửi `Authorization: Bearer <token>`):
> - Dashboard → `analytics-service`, tiền tố `/api/analytics/...`
> - Cảnh báo → `board-service`, tiền tố `/api/work/...`
> - Hoạt động → `activity-service`, tiền tố `/api/activities/...`
>
> Vì vậy FE cần kiểm tra Gateway đã chuyển tiếp cả ba tiền tố và các container `analytics-service`, `activity-service` đang chạy (mục 2).

> [!NOTE]
> Phần "đã đọc từ code BE" trong tài liệu này do tra cứu qua tài liệu và code, chưa chạy thử. Bước 1 (mục 8) có danh sách mục cần đối chiếu bằng Network tab trước khi viết giao diện.

---

## 1. Hiện trạng FE

| File | Đã có | Còn thiếu hoặc sai |
|---|---|---|
| [AnalyticsPage.jsx](src/app/pages/projects/AnalyticsPage.jsx) (route `/projects/analytics`) | Biểu đồ, `SegmentedProgress`, khối nhật ký bằng `<ActivityFeed limit={8} compact />` | Số liệu **tính ở client từ `issues` Kanban**, không gọi `/dashboard`. Chỉ có hiển thị khi người dùng có quyền `READ_ANALYTICS`. Không có cảnh báo. Không phải trang tổng quan. |
| [board.api.js](src/api/board.api.js) | Các hàm Kanban, List, Label | Chưa có hàm `alerts`. Chưa có API `analytics` nào. |
| [features/activity/api.ts](src/features/activity/api.ts) | `listActivities(projectId, params, signal)` | Đã dùng được, không cần viết lại. |
| [ActivityFeed.tsx](src/features/activity/components/ActivityFeed.tsx) | Props `projectId, compact, limit, query`; có skeleton, rỗng, lỗi kèm "Thử lại" | Chưa có link "Xem tất cả" và chưa tách riêng trường hợp 403. Cần kiểm tra lại. |
| [ActivityPage.tsx](src/features/activity/pages/ActivityPage.tsx) (route `/projects/:projectId/activity`) | Nhật ký toàn dự án, có bộ lọc và phân trang | Đây là đích của link "Xem tất cả". |
| [ProjectContext.jsx](src/app/pages/projects/context/ProjectContext.jsx) | `activeProjectId`, `activeProject` (`name, identifier, description, status`), `members`, `projectMeta` | Không export `role`. Dùng `useProjectRole(projectId)` để biết Owner. |
| [useKanbanPermissions.js](src/features/kanban/hooks/useKanbanPermissions.js) | `isOwner, isReadOnly, canCreateTasks...` | Dùng lại cho nút "Tạo công việc" và banner dự án đóng. |
| [KanbanStateView.jsx](src/features/kanban/components/KanbanStateView.jsx) | Khối rỗng và lỗi theo mẫu của Kanban | Chưa có component `EmptyState` chung toàn app. Tách mẫu này thành `SectionState` (mục 4.1). |
| [protected.jsx](src/app/router/protected.jsx) | Nhánh `projects` dùng `PlaneLayout` | Chưa có route tổng quan. Trang gốc `/` đang chuyển về `/projects/kanban`. |

Không có component `EmptyState` chung. `components/UI` có sẵn `Skeleton`, `Card`, `Badge`, `Progress`, `Button`.

---

## 2. Chuẩn bị môi trường

1. Chạy stack như mục 2 của [kế_hoạch_fe_work_kanban.md](kế_hoạch_fe_work_kanban.md) (chạy `docker compose` trong `group-work-backend`, kiểm tra `WORK_MONGO_URI`, tạo `.env.local` với `VITE_API_URL`).
2. Kiểm tra **cả ba service** đang chạy: `docker compose ps -a` phải có `board-service` (3002), `activity-service` (3003) và `analytics-service` (3004). Nếu thiếu thì bổ sung vào lệnh `up -d`.
3. Kiểm tra bằng Postman hoặc Network tab (thay `<id>` bằng `project_id` thật):
   - `GET http://localhost:3000/api/analytics/projects/<id>/dashboard` → `200`
   - `GET http://localhost:3000/api/work/projects/<id>/alerts` → `200`
   - `GET http://localhost:3000/api/activities/projects/<id>?page=1&limit=10` → `200`
4. Dữ liệu mẫu: dùng fixture ở [huong_dan_test_be_postman.md](../group-work-backend/huong_dan_test_be_postman.md), rồi tạo thêm task để phủ đủ các nhóm cảnh báo (mục 9.2).

---

## 3. Hợp đồng API FE sẽ dùng

Lớp vỏ response và cách đọc lỗi giống mục 3 của kế hoạch Kanban: dữ liệu nằm ở `res.data.data` (hoặc dùng `unwrapData` trong `features/shared/types/api.ts`), mã HTTP đọc từ `err.status`. Ba API này **không định nghĩa `detail.code` riêng**, nên lỗi dịch theo **mã HTTP**.

### 3.1 Dashboard

`GET /api/analytics/projects/:projectId/dashboard` (không có query)

```jsonc
{
  "projectId": "…",
  "generatedAt": "2026-12-07T00:10:00.000Z",
  "totalTasks": 40,                       // mọi task chưa xóa, mỗi task đếm 1 lần
  "tasksByStatus": { "todo": 12, "inProgress": 10, "review": 3, "done": 15 },   // tổng 4 số = totalTasks
  "overdueTasks":       { "count": 5, "tasks": [ { "taskId", "title", "dueDate", "assigneeIds": [], "status": "TODO|IN_PROGRESS|REVIEW", "daysOverdue": 3 } ] },
  "completedLateTasks": { "count": 2, "tasks": [ { "taskId", "title", "dueDate", "assigneeIds": [], "completedAt", "daysLate": 1 } ] },
  "completionRate": 37.5,                 // 0..100, KHÔNG làm tròn; bằng 0 khi chưa có task
  "tasksByMember": [ { "userId", "total", "done", "overdue", "completedLate" } ]   // chỉ có với Owner hoặc quyền report.manage, ngược lại là []
}
```

**Luật nghiệp vụ cần phản ánh trên UI:**

- **Quá hạn là thuộc tính của task chưa hoàn thành, không phải một trạng thái.** `overdueTasks.count` là tập con của `todo + inProgress + review`. Không cộng vào `totalTasks`, không vẽ thành một đoạn riêng trong thanh tiến độ theo trạng thái. Task đang `REVIEW` mà quá hạn vẫn được tính là quá hạn.
- **Hoàn thành trễ** là task đã `done` nhưng `completedAt > dueDate`. Đây là một nhóm khác, nằm trong `done`, và không được gọi là "quá hạn".
- `completionRate = done / totalTasks × 100`. Hiển thị làm tròn 1 chữ số thập phân khi hiển thị, không làm tròn dữ liệu.
- Response **không có thông tin dự án**. Tên, mã, mô tả, trạng thái lấy từ `ProjectContext.activeProject`. Số thành viên lấy từ `members.length`.

### 3.2 Cảnh báo

`GET /api/work/projects/:projectId/alerts?type=&dueSoonDays=&page=&limit=`

| Query | Giá trị | Mặc định |
|---|---|---|
| `type` | `OVERDUE`, `DUE_SOON`, `COMPLETED_LATE`, `BLOCKED`, `REQUIREMENT_WITHOUT_TASK` | Không truyền = mọi loại trong phạm vi quyền |
| `dueSoonDays` | 1–30 | 3 (hôm nay và 2 ngày kế tiếp) |
| `page`, `limit` | `page` ≥ 1, `limit` 1–100 | 1 và 20 |

Query lạ bị `400` (BE bật `forbidNonWhitelisted`).

```jsonc
{
  "projectId": "…", "generatedAt": "…ISO",
  "dueSoonThrough": "2026-12-09",         // ngày cuối của cửa sổ "sắp đến hạn", giờ Việt Nam
  "counts": { "OVERDUE": 5, "DUE_SOON": 3, "COMPLETED_LATE": 2, "BLOCKED": 1, "REQUIREMENT_WITHOUT_TASK": 4 },  // key cuối chỉ có với Owner
  "items": [ /* xem bên dưới */ ],
  "meta": { "total", "page", "limit", "totalPages", "hasNextPage", "hasPreviousPage" }
}
```

| `type` của dòng | Trường riêng |
|---|---|
| `OVERDUE`, `DUE_SOON` | `taskId, code, title, status, assigneeIds[], dueDate` |
| `COMPLETED_LATE` | như trên, thêm `completedAt` |
| `BLOCKED` | như trên, thêm `blockedByTaskIds[]` (tiền đề tồn tại nhưng chưa xong) và `unresolvedDependencyCount` (tiền đề đã mất hoặc bị xóa). `dueDate` có thể là `null`. |
| `REQUIREMENT_WITHOUT_TASK` | **Chỉ** `requirementId, title`. Không có `taskId`, `code`, `status`, `dueDate`. |

**Luật nghiệp vụ:**

- **Quá hạn và sắp đến hạn là hai tập không giao nhau.** `OVERDUE`: `dueDate < bây giờ`. `DUE_SOON`: `bây giờ ≤ dueDate < hết cửa sổ`. Task đã trễ **không bao giờ** xuất hiện trong nhóm sắp đến hạn.
- Một task có thể xuất hiện ở hai nhóm (ví dụ `BLOCKED` và `OVERDUE`). Đây là đúng, không được bỏ trùng giữa các nhóm.
- `counts` đếm toàn phạm vi, không phụ thuộc `type` hay `page`. Dùng `counts` để hiện số trên tiêu đề nhóm.
- `title` và `dueDate` có thể là `null`. Hiển thị "Không có tiêu đề" và không hiện hạn.
- **Quyền:** Owner, Member và Viewer đều đọc được 4 loại task. `REQUIREMENT_WITHOUT_TASK` **chỉ Owner**: người khác gọi với `type=REQUIREMENT_WITHOUT_TASK` sẽ bị `403`, và response không có key này trong `counts`.
- Sắp xếp trong nhóm: `OVERDUE` và `DUE_SOON` theo `dueDate` tăng dần, `COMPLETED_LATE` theo `completedAt` giảm dần.
- Response **không có link**. FE tự dựng từ `type`, `taskId`, `requirementId` (mục 4.4).

### 3.3 Hoạt động gần đây

`GET /api/activities/projects/:projectId?page=1&limit=10` (phân trang offset, sắp xếp `occurredAt` giảm dần)

```jsonc
{ "items": [ { "id", "eventId", "source": "WORKSPACE|WORK|ASSESSMENT", "projectId", "actorId", "actorName": "… | null",
               "action": "TASK_CREATED", "entityType": "TASK|TASK_RESULT|REQUIREMENT|EVIDENCE|DOCUMENT|MEMBER|REPORT|PROJECT",
               "entityId", "summary": "Created a task", "metadata": { "code": "TASK-000001" }, "occurredAt", "recordedAt" } ],
  "meta": { "total", "page", "limit", "totalPages", "hasNextPage", "hasPreviousPage" } }
```

- **Quyền kiểm tra tại thời điểm truy cập:** mọi thành viên (Owner, Member, Viewer) xem được nhật ký dự án. Người đã bị xóa khỏi dự án nhận `403` ở lần gọi kế tiếp. BE không lọc từng dòng theo người xem. Vì vậy phần "theo quyền" ở FE là: **xử lý `403` và chỉ hiện khối này khi người dùng là thành viên**, không tự lọc dòng ở client.
- `summary` do BE sinh bằng **tiếng Anh**. FE không hiển thị `summary`. Dùng `actionLabel(action)` trong `features/activity/utils.ts` để ra câu tiếng Việt, kèm `actorDisplay` và `formatRelativeTime(occurredAt)`.
- Sự kiện của Work được ghi qua outbox gửi nền mỗi 15 giây, nên sự kiện mới có thể chưa thấy ngay. Khối có nút "Làm mới" và không cần cảnh báo gì thêm.

### 3.4 Quyền và dự án đã đóng

| Tình huống | Dashboard | Cảnh báo | Hoạt động |
|---|---|---|---|
| Owner, Member, Viewer | Xem được. Người không phải Owner có phân quyền chi tiết mà thiếu `analytics.read` sẽ nhận `403`. | Xem được 4 nhóm task. Chỉ Owner xem nhóm yêu cầu. | Xem được |
| Dự án `CLOSED` | Vẫn đọc | Vẫn đọc | Vẫn đọc |
| Người ngoài dự án, dự án đã xóa | `403` | `403` | `403` |
| Dịch vụ không phản hồi | `503` hoặc `504` | `503` hoặc `504` | `503` hoặc `504` |

---

## 4. Thiết kế FE

### 4.1 Cấu trúc file

Màn hình mới nằm ở `src/features/project-overview/` (TypeScript, đúng quy ước `features/*`). `ProjectContext` **không** thay đổi, chỉ đọc `activeProjectId` và `activeProject`.

```
src/
├─ api/
│  ├─ analytics.api.js                          (mới) getProjectDashboardApi
│  └─ board.api.js                              (sửa) thêm getProjectAlertsApi
├─ features/project-overview/
│  ├─ types.ts                                  (mới) Dashboard, ProjectAlert, AlertType, AlertCounts
│  ├─ constants.ts                              (mới) nhãn, màu, thứ tự nhóm, kích thước trang
│  ├─ utils.ts                                  (mới) formatPercent, overdueLabel, dueSoonLabel, alertLink, mergeAlerts
│  ├─ errors.ts                                 (mới) overviewErrorMessage(err, section)
│  ├─ hooks/
│  │  ├─ useProjectDashboard.ts                 (mới) tải dashboard, status, error, reload
│  │  ├─ useAlertGroup.ts                       (mới) tải một nhóm cảnh báo theo type, hỗ trợ "Xem thêm"
│  │  └─ useRecentActivity.ts                   (tùy chọn) nếu không dùng lại ActivityFeed
│  ├─ components/
│  │  ├─ SectionState.tsx                       (mới) skeleton, rỗng, lỗi dùng chung (thay cho EmptyState)
│  │  ├─ ProjectHeaderCard.tsx                  (mới) tên, mã, trạng thái, vai trò, mô tả, số thành viên
│  │  ├─ ProgressOverview.tsx                   (mới) completionRate và thanh theo trạng thái
│  │  ├─ StatusStatCards.tsx                    (mới) tổng, todo, inProgress, review, done
│  │  ├─ ScheduleStatCards.tsx                  (mới) quá hạn và hoàn thành trễ (tách khỏi hàng trạng thái)
│  │  ├─ AlertsSection.tsx                      (mới) khung chứa các nhóm
│  │  ├─ AlertGroupCard.tsx                     (mới) một nhóm: tiêu đề, số, danh sách, "Xem thêm"
│  │  ├─ AlertRow.tsx                           (mới) một dòng cảnh báo kèm link
│  │  └─ RecentActivityCard.tsx                 (mới) bọc ActivityFeed, thêm tiêu đề và link "Xem tất cả"
│  ├─ pages/ProjectOverviewPage.tsx             (mới) ghép các khối
│  └─ *.test.ts(x)
└─ app/router/protected.jsx                     (sửa) thêm route `overview`
```

`SectionState` nhận `status: 'loading' | 'empty' | 'error'`, `title`, `message`, `onRetry`, và `skeleton` (node). Mẫu giao diện lấy từ `KanbanStateView`: khối rỗng dùng viền nét đứt `border-dashed`, khối lỗi dùng `role="alert"` kèm nút "Thử lại".

### 4.2 Route và điều hướng

- Thêm route `/projects/overview` trong nhánh `projects` của `protected.jsx`, dùng `activeProjectId` của `ProjectContext` (giống Kanban).
- Sidebar `PlaneLayout`: thêm mục **"Tổng quan"** đầu danh sách chức năng dự án. Mục này **không** gắn điều kiện `READ_ANALYTICS`, vì trang còn hiển thị cảnh báo và hoạt động. Phần dashboard tự xử lý `403` (mục 5.4).
- Có thể đổi `/` hoặc chỉ mục `/projects` sang tổng quan sau khi trang ổn định. Mặc định giữ `/projects/kanban`.
- `AnalyticsPage` giữ nguyên (tab "Xu hướng"). Sau này có thể thay các số tính ở client bằng dữ liệu từ `getProjectDashboardApi`, ngoài phạm vi lần này.

### 4.3 Tải dữ liệu

Mỗi khối **tải độc lập**, không dùng một `Promise.all` chung, để một API lỗi không làm trắng cả trang.

```ts
// useProjectDashboard.ts (rút gọn)
type Status = 'idle' | 'loading' | 'success' | 'error';
export function useProjectDashboard(projectId?: string) {
  const [state, setState] = useState<{ status: Status; data: Dashboard | null; error: UiError | null }>({ status: 'idle', data: null, error: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!projectId) return;
    const ctrl = new AbortController();
    setState((s) => ({ status: s.data ? 'success' : 'loading', data: s.data, error: null })); // giữ dữ liệu cũ khi tải lại
    getProjectDashboardApi(projectId, { signal: ctrl.signal })
      .then((res) => setState({ status: 'success', data: unwrapData(res.data), error: null }))
      .catch((err) => { if (!isAbortError(err)) setState((s) => ({ status: 'error', data: s.data, error: toUiError(err) })); });
    return () => ctrl.abort();                       // đổi dự án hoặc rời trang thì hủy request cũ
  }, [projectId, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}
```

- Mọi request gửi `{ skipToast: true }`. Lỗi hiện **trong khối** bằng `overviewErrorMessage`, không bật toast.
- **Chống race khi đổi dự án:** dùng `AbortController` như trên và bỏ qua `AbortError`. Khi `projectId` đổi, xóa dữ liệu cũ để không hiện số của dự án trước.
- **Làm mới:** nút "Làm mới" ở header trang tăng `refreshKey`. Truyền `refreshKey` xuống cả ba khối để cùng tải lại. Có thể tự tải lại khi tab được focus trở lại (`visibilitychange`), tối đa một lần mỗi 30 giây.
- Vai trò: `const { isOwner, isLoading } = useProjectRole(activeProjectId)`. Trong lúc `isLoading`, chưa gọi nhóm yêu cầu để không bị `403`.

### 4.4 Liên kết mở nhanh

| Đối tượng | Đường dẫn | Ghi chú |
|---|---|---|
| Task (mọi nhóm cảnh báo và dòng hoạt động `TASK`, `TASK_RESULT`) | `/projects/${projectId}/kanban?task=${taskId}` | `PlaneLayout` đọc `?task=` và mở modal chi tiết. Dùng đường có `projectId` để mở đúng dự án kể cả khi người dùng đổi dự án ở tab khác. |
| Yêu cầu chưa có task | `/projects/requirements?projectId=${projectId}` | Chưa có trang chi tiết yêu cầu và chưa có `?requirement=`. Chỉ mở trang danh sách. |
| Hoạt động `EVIDENCE` | `/projects/${projectId}/evidence?evidence=${entityId}` | Theo `deepLinkForTarget` của Thông báo. |
| Hoạt động `DOCUMENT` | `/projects/${projectId}/documents?document=${entityId}` | Như trên. |
| Hoạt động `REQUIREMENT` | `/projects/${projectId}/evidence` | Như trên. |
| Nhật ký toàn dự án | `/projects/${projectId}/activity` | Link "Xem tất cả". |

Trước khi viết `alertLink`, kiểm tra `deepLinkForTarget` trong `features/notifications/utils.ts` và dùng lại nếu hợp. Dòng `REQUIREMENT_WITHOUT_TASK` không có `taskId`, nên `alertLink` phải phân nhánh theo `type`, không đọc `taskId` chung.

### 4.5 Lỗi (dịch theo mã HTTP)

```ts
// errors.ts
export type Section = 'dashboard' | 'alerts' | 'activity';
export function overviewErrorMessage(err: any, section: Section): string {
  const status = err?.status;
  if (err?.code === 'ERR_NETWORK') return 'Không kết nối được máy chủ (kiểm tra Docker và VITE_API_URL).';
  if (status === 401) return 'Phiên đăng nhập đã hết hạn.';
  if (status === 403) return {
    dashboard: 'Bạn không có quyền xem thống kê của dự án này.',
    alerts: 'Bạn không có quyền xem cảnh báo của dự án này.',
    activity: 'Bạn không còn quyền xem nhật ký của dự án này.',
  }[section];
  if (status === 404) return 'Không tìm thấy dự án.';
  if (status === 503) return 'Dịch vụ tạm thời không khả dụng. Vui lòng thử lại.';
  if (status === 504) return 'Máy chủ phản hồi quá chậm. Vui lòng thử lại.';
  return 'Đã có lỗi xảy ra, vui lòng thử lại.';
}
```

Không hiển thị `err.message` thô vì message `403` của một số service là tiếng Anh. `403` **không** có nút "Thử lại" (thử lại cũng vẫn 403). Các mã còn lại có nút "Thử lại".

---

## 5. Đầu việc 1: Dashboard tổng quan

### 5.1 Bố cục trang `ProjectOverviewPage`

```
┌ ProjectHeaderCard: tên · mã · [Đang hoạt động | Đã đóng] · vai trò · mô tả · N thành viên      [Làm mới]
├ Banner vàng (khi dự án đóng): "Dự án đã đóng, chỉ xem"
├ ProgressOverview: "Tiến độ 37,5%" + thanh theo trạng thái (todo / đang làm / chờ duyệt / xong)
├ StatusStatCards:  Tổng | Chưa làm | Đang làm | Chờ duyệt | Hoàn thành
├ ScheduleStatCards: Quá hạn (x/y chưa xong) | Hoàn thành trễ
├ AlertsSection (đầu việc 2)
└ RecentActivityCard (đầu việc 3)
```

Trên màn hình rộng, `AlertsSection` và `RecentActivityCard` đặt cạnh nhau (7/5). Trên màn hình hẹp xếp dọc.

### 5.2 Nội dung các khối

- **ProjectHeaderCard:** lấy từ `activeProject` (`name`, `identifier`, `description`, `status`) và `useProjectRole`. Nhãn vai trò dùng `PROJECT_ROLE_LABELS`. Phần này **không phụ thuộc API dashboard**, nên hiện ngay cả khi dashboard đang tải hoặc lỗi.
- **ProgressOverview:** hiển thị `formatPercent(completionRate)` và thanh gồm 4 đoạn theo `tasksByStatus` (dùng `SegmentedProgress`). **Không** có đoạn "quá hạn" trong thanh này. Khi `totalTasks = 0` thì hiển thị "—", không hiển thị "0%" cạnh thanh trống.
- **StatusStatCards:** 5 thẻ. Bốn số trạng thái cộng lại phải bằng `totalTasks`. Dùng `PlaneStatusIcon stateGroup` để đồng bộ màu với Kanban.
- **ScheduleStatCards:** tách riêng khỏi hàng trạng thái bằng tiêu đề nhỏ "Tiến độ theo hạn".
  - Thẻ **Quá hạn**: số `overdueTasks.count` kèm dòng phụ "trong số {todo+inProgress+review} công việc chưa hoàn thành". Màu đỏ khi lớn hơn 0.
  - Thẻ **Hoàn thành trễ**: số `completedLateTasks.count` kèm dòng phụ "đã xong nhưng sau hạn". Màu xám hoặc cam nhạt, không dùng màu đỏ để không lẫn với quá hạn.
  - Chú thích (tooltip): "Quá hạn chỉ tính công việc chưa hoàn thành và không cộng thêm vào tổng."
- **Danh sách task quá hạn trong dashboard** (`overdueTasks.tasks`) không hiển thị lại ở khối này để tránh trùng với nhóm "Quá hạn" ở cảnh báo. Chỉ dùng `count`.
- **tasksByMember** (Owner): bảng nhỏ tùy chọn "Công việc theo thành viên" gồm tổng, xong, quá hạn, hoàn thành trễ. Tên lấy từ `members` theo `userId`. Làm sau nếu còn thời gian.

### 5.3 Trạng thái

| Trạng thái | Điều kiện | Hiển thị |
|---|---|---|
| Chưa chọn dự án | `!activeProjectId` | Thẻ "Chưa có dự án nào được chọn" như Kanban |
| Đang tải | `status==='loading'` và chưa có dữ liệu | Skeleton: 5 thẻ số và một thanh. `ProjectHeaderCard` vẫn hiện. |
| Đang tải lại | Có dữ liệu cũ | Giữ số cũ, spinner nhỏ ở nút "Làm mới" |
| Rỗng | `totalTasks === 0` | Thẻ "Dự án chưa có công việc nào" và nút **Tạo công việc** (mở Kanban) nếu `canCreateTasks`. Không hiện các thẻ số toàn 0. |
| Lỗi | `status==='error'` | `SectionState` với `overviewErrorMessage(err,'dashboard')` và nút **Thử lại** (trừ `403`) |
| Dự án đã đóng | `activeProject.status !== 'ACTIVE'` | Banner vàng, ẩn nút "Tạo công việc" |

### 5.4 Quyền xem thống kê

Người dùng không phải Owner có thể bị `403` ở dashboard (thiếu `analytics.read`) nhưng vẫn xem được cảnh báo và hoạt động. Khi đó khối thống kê hiển thị "Bạn không có quyền xem thống kê của dự án này" và **không** làm ảnh hưởng hai khối còn lại. Không ẩn cả trang.

---

## 6. Đầu việc 2: Khu vực cảnh báo

### 6.1 Cách tải: mỗi nhóm một request riêng

Không gọi một request "tất cả loại" rồi chia nhóm, vì response gộp theo thứ tự loại (quá hạn trước) và phân trang theo mảng đã ghép, nên nhóm đầu sẽ chiếm hết trang. Thay vào đó gọi **song song nhiều request, mỗi request một `type`**:

| Nhóm | `type` | Ai thấy | Màu |
|---|---|---|---|
| Quá hạn | `OVERDUE` | Mọi thành viên | Đỏ |
| Sắp đến hạn | `DUE_SOON` | Mọi thành viên | Cam |
| Bị chặn | `BLOCKED` | Mọi thành viên | Tím |
| Yêu cầu chưa có task | `REQUIREMENT_WITHOUT_TASK` | **Chỉ Owner** | Xanh dương |

- Mỗi nhóm dùng một `useAlertGroup(projectId, type, { enabled })` với `limit=5`, có trạng thái `loading | success | error` riêng, nên một nhóm lỗi không ảnh hưởng nhóm khác.
- **Số trên tiêu đề nhóm** lấy từ `counts[type]` của chính response nhóm đó.
- Nhóm yêu cầu chỉ bật (`enabled`) khi `isOwner` và `!isLoading`. Với Member và Viewer thì **không gọi** và **không hiện** nhóm này, vì BE trả `403`. Nếu Owner bị `403` (vai trò vừa đổi), ẩn nhóm và gọi `reloadAccess` rồi thôi, không hiện lỗi đỏ.
- **Xem thêm:** nút "Xem thêm" (khi `meta.hasNextPage`) gọi `page + 1`, **nối** vào danh sách, bỏ trùng theo khóa `${type}:${taskId ?? requirementId}`. Dùng `AbortController` để hủy khi đổi dự án.
- Gửi `dueSoonDays` mặc định của BE (không truyền). Hiển thị cửa sổ bằng `dueSoonThrough`: "Đến hết 09/12".
- Nhóm hoàn thành trễ (`COMPLETED_LATE`) **không** nằm trong khu vực cảnh báo. Số lượng của nó đã hiển thị ở `ScheduleStatCards`.

### 6.2 Bố cục

`AlertsSection` có tiêu đề "Cảnh báo" và hàng chip tổng hợp (Quá hạn N · Sắp đến hạn N · Bị chặn N · Yêu cầu chưa có task N). Bấm chip cuộn tới nhóm tương ứng. Bên dưới là các `AlertGroupCard`, mỗi nhóm có viền trái cùng màu.

**Quá hạn và sắp đến hạn luôn là hai thẻ riêng, hai màu riêng.** Không gộp, không dùng chung tiêu đề.

**`AlertRow`:**

| Phần tử | Nội dung |
|---|---|
| Mã | `code` dạng mono, nếu `null` thì không hiện |
| Tiêu đề | `title` (tối đa 2 dòng), nếu `null` thì "Không có tiêu đề". Là **link** mở nhanh (mục 4.4). |
| Người làm | Avatar xếp chồng tối đa 3 từ `assigneeIds` ghép với `members`, không có thì "Chưa giao" |
| Chip trạng thái | `status` (TODO, IN_PROGRESS, REVIEW) qua `PlaneStatusIcon` |
| Thông tin riêng theo nhóm | Xem bảng dưới |

| Nhóm | Thông tin riêng trên dòng |
|---|---|
| Quá hạn | "Hạn dd/MM" và chip đỏ "Trễ N ngày" |
| Sắp đến hạn | "Hạn dd/MM" và chip cam: "Hôm nay", "Ngày mai" hoặc "Còn N ngày" |
| Bị chặn | Chip tím "Đang chờ N task tiền đề" (N = `blockedByTaskIds.length`). Nếu `unresolvedDependencyCount > 0` thêm dòng nhỏ "N tiền đề không còn tồn tại". Hạn có thể không có, không hiện. |
| Yêu cầu chưa có task | Chỉ tiêu đề và link "Mở trang yêu cầu". Không hiện người làm, trạng thái, hạn. |

**Cách tính nhãn ngày** (`utils.ts`, dùng `dayjs` múi giờ `Asia/Ho_Chi_Minh`; kiểm tra plugin `timezone` đã có trong dự án):

- Trễ N ngày: `Math.ceil((now - dueDate) / 24h)`, cùng công thức với `daysOverdue` của dashboard để hai nơi ra cùng số.
- Còn N ngày: so sánh theo **ngày lịch** (đầu ngày Việt Nam): hôm nay = 0, ngày mai = 1.
- Hạn hiển thị `dd/MM` theo giờ Việt Nam.

### 6.3 Trạng thái từng nhóm

| Trạng thái | Hiển thị |
|---|---|
| Đang tải | 3 dòng skeleton, tiêu đề nhóm hiện sẵn |
| Rỗng (`counts[type] === 0`) | Dòng nhỏ có chữ xám: "Không có công việc quá hạn", "Không có công việc sắp đến hạn", "Không có công việc bị chặn", "Mọi yêu cầu đều đã có công việc" |
| Lỗi | Khối nhỏ trong chính nhóm đó, `overviewErrorMessage(err,'alerts')`, nút **Thử lại** chỉ tải lại nhóm này |
| Tất cả nhóm rỗng | Dưới tiêu đề hiện một dòng "Dự án không có cảnh báo nào", vẫn giữ các nhóm thu gọn |
| Đang tải thêm | Spinner trong nút "Xem thêm" |

---

## 7. Đầu việc 3: Hoạt động gần đây

### 7.1 Giao diện

`RecentActivityCard` có tiêu đề "Hoạt động gần đây", nút làm mới và link **"Xem tất cả"** → `/projects/${projectId}/activity`. Nội dung dùng lại `<ActivityFeed projectId={projectId} compact limit={10} />` đã có sẵn skeleton, rỗng, lỗi và "Thử lại". Chỉ viết hook mới (`useRecentActivity`) nếu `ActivityFeed` không cho truyền `refreshKey` hoặc không phân biệt `403`.

Mỗi dòng gồm:

- Người thực hiện: `actorDisplay` (nếu `actorName` null thì hiện "Một thành viên").
- Hành động: `actionLabel(action)` bằng tiếng Việt. **Không hiển thị `summary`** (tiếng Anh).
- Mã đối tượng nếu có, lấy từ `metadata.code`.
- Thời gian tương đối bằng `formatRelativeTime(occurredAt)`, tooltip là thời gian đầy đủ.
- Dòng `TASK`, `TASK_RESULT`, `EVIDENCE`, `DOCUMENT` có thể bấm để mở nhanh theo bảng mục 4.4. Dòng chưa có đích rõ ràng thì không là link (không dẫn tới trang sai).

### 7.2 Trạng thái

| Trạng thái | Hiển thị |
|---|---|
| Đang tải | Skeleton 5 dòng (có trong `ActivityFeed`) |
| Rỗng (`items.length === 0`) | "Chưa có hoạt động nào" và dòng phụ "Hoạt động sẽ xuất hiện khi có thay đổi trong dự án." Link "Xem tất cả" vẫn hiện. |
| Lỗi | Khối lỗi kèm nút "Thử lại" |
| `403` | "Bạn không còn quyền xem nhật ký của dự án này." Không có nút "Thử lại". Gọi `reloadAccess()` để cập nhật vai trò. |

> [!TIP]
> Sự kiện của Work đến từ outbox gửi nền (khoảng 15 giây). Sau khi người dùng vừa tạo hoặc chuyển task, danh sách có thể chưa có dòng mới. Nút "Làm mới" ở khối này giúp lấy lại, không cần xử lý đặc biệt.

---

## 8. Các bước thực hiện

### Bước 1: Môi trường và đối chiếu hợp đồng (0,5 ngày)

Dựng stack (mục 2), đăng nhập, mở Network và đối chiếu các điểm còn chưa xác minh:

- [ ] Ba URL ở mục 2 đều trả `200` qua Gateway.
- [ ] Gateway có chuyển tiếp `/api/analytics` và `/api/activities` (nếu `404` thì báo BE bổ sung).
- [ ] `err.status` có đúng là mã HTTP sau interceptor (`utils/axios.js`). Đối chiếu với `getErrorStatus` trong `features/shared/types/api.ts`.
- [ ] Tên field `tasksByStatus` đúng là `todo/inProgress/review/done` (chữ thường).
- [ ] `overdueTasks.tasks` có bị cắt số lượng không. Nếu có, chỉ dùng `count` (như mục 5.2).
- [ ] Plugin `dayjs/plugin/timezone` đã có trong `package.json`.
- [ ] Mở `deepLinkForTarget` và `ActivityFeed.tsx` để xác nhận các điểm đã ghi ở mục 1 và 4.4.

### Bước 2: API, kiểu dữ liệu, tiện ích (0,5 ngày)

1. Tạo `src/api/analytics.api.js`:
   ```js
   import axios from 'utils/axios';
   export const getProjectDashboardApi = (projectId, config = {}) =>
     axios.get(`/api/analytics/projects/${projectId}/dashboard`, { skipToast: true, ...config });
   ```
2. Thêm vào `board.api.js`:
   ```js
   export const getProjectAlertsApi = (projectId, params = {}, config = {}) =>
     axios.get(`/api/work/projects/${projectId}/alerts`, { skipToast: true, params, ...config });
   ```
3. Viết `types.ts`, `constants.ts`, `utils.ts`, `errors.ts` kèm test (mục 10).

### Bước 3: Hook và khung trang (0,5 ngày)

Viết `useProjectDashboard`, `useAlertGroup`, `SectionState`, `ProjectOverviewPage` với các khối còn là chỗ trống. Thêm route và mục sidebar.

### Bước 4: Dashboard (1 ngày)

`ProjectHeaderCard`, `ProgressOverview`, `StatusStatCards`, `ScheduleStatCards` cùng toàn bộ trạng thái ở mục 5.3.

### Bước 5: Cảnh báo (1 ngày)

`AlertGroupCard`, `AlertRow`, `AlertsSection`, "Xem thêm", ẩn nhóm yêu cầu với người không phải Owner, liên kết mở nhanh.

### Bước 6: Hoạt động gần đây (0,5 ngày)

`RecentActivityCard`, link "Xem tất cả", xử lý `403`, làm mới.

### Bước 7: Kiểm thử và hoàn thiện (0,5 ngày)

Chạy test tự động (mục 10) và bảng kiểm thử thủ công (mục 9). Kiểm tra giao diện tối (dark), màn hình hẹp và bàn phím (Tab tới link, Enter mở).

---

## 9. Kiểm thử thủ công

### 9.1 Dữ liệu cần có (tạo bằng Postman, dùng stack test cổng 13000)

| Task | Hạn | Trạng thái | Nhóm kỳ vọng |
|---|---|---|---|
| T1 | Hôm qua | TODO | Quá hạn |
| T2 | Hôm qua | REVIEW | Quá hạn (task chờ duyệt vẫn quá hạn) |
| T3 | Hôm nay, giờ chưa qua | TODO | Sắp đến hạn |
| T4 | Hôm nay + 2 ngày | IN_PROGRESS | Sắp đến hạn |
| T5 | Hôm nay + 10 ngày | TODO | Không có cảnh báo |
| T6 | Hạn đã qua | DONE, `completedAt` sau hạn | Hoàn thành trễ (không quá hạn) |
| T7 | Không có hạn, phụ thuộc T1 | TODO | Bị chặn |
| Yêu cầu R1 | Không liên kết task nào | | Yêu cầu chưa có task (chỉ Owner thấy) |

### 9.2 Bảng kiểm thử

| # | Tài khoản | Thao tác | Kỳ vọng |
|---|---|---|---|
| 1 | Owner | Mở `/projects/overview` | `totalTasks` đúng, 4 số trạng thái cộng bằng tổng. Quá hạn = 2 (T1, T2), hoàn thành trễ = 1 (T6). |
| 2 | Owner | So `Quá hạn` ở dashboard với tiêu đề nhóm "Quá hạn" | Hai số bằng nhau |
| 3 | Owner | Xem cảnh báo | T1, T2 ở "Quá hạn". T3, T4 ở "Sắp đến hạn". Không task nào trễ nằm ở nhóm sắp đến hạn. T7 ở "Bị chặn", chip "Đang chờ 1 task tiền đề". R1 ở "Yêu cầu chưa có task". |
| 4 | Owner | Bấm một dòng cảnh báo | Mở modal chi tiết task đúng. Dòng yêu cầu mở trang yêu cầu. |
| 5 | Member, Viewer | Mở trang | Không thấy nhóm "Yêu cầu chưa có task". Network không có request `type=REQUIREMENT_WITHOUT_TASK`. |
| 6 | Người ngoài dự án | Mở trang | Ba khối đều báo không có quyền, không có nút "Thử lại". |
| 7 | Owner | Xóa hết task (hoặc dùng dự án mới) | Dashboard hiện trạng thái rỗng kèm nút "Tạo công việc". Các nhóm cảnh báo rỗng hiện câu rỗng riêng. |
| 8 | Owner | Dự án đã đóng | Banner "chỉ xem", dữ liệu vẫn hiện, không có nút tạo task. |
| 9 | Owner | Tạo 12 task quá hạn | Nhóm "Quá hạn" hiện 5 dòng và "Xem thêm". Bấm tải 5 dòng kế, không trùng. Số trên tiêu đề vẫn là 12 + các task khác. |
| 10 | Owner | `docker stop analytics-service`, tải lại trang | Chỉ khối dashboard báo lỗi và có "Thử lại". Cảnh báo và hoạt động vẫn hiện. `docker start`, bấm "Thử lại" thì dashboard hiện. |
| 11 | Owner | `docker stop activity-service`, tải lại | Chỉ khối hoạt động báo lỗi |
| 12 | Owner | Đổi dự án khi đang tải | Không hiện số của dự án trước. Network thấy request cũ bị hủy. |
| 13 | Owner | Tạo một task rồi bấm "Làm mới" (chờ tối đa 15 giây) | Dashboard cập nhật tổng. Hoạt động hiện "Đã tạo công việc". |
| 14 | Owner | Bấm "Xem tất cả" | Sang `/projects/<id>/activity` của đúng dự án |
| 15 | Bất kỳ | Chuyển giao diện tối, thu hẹp cửa sổ | Không vỡ bố cục, màu cảnh báo vẫn phân biệt được |

---

## 10. Test tự động (Vitest)

| File | Nội dung |
|---|---|
| `features/project-overview/utils.test.ts` | `formatPercent` (0, 37.5, `totalTasks=0`). `overdueLabel` (trễ 1 ngày, nhiều ngày, đúng công thức `ceil`). `dueSoonLabel` (hôm nay, ngày mai, còn N ngày, qua nửa đêm giờ Việt Nam). `alertLink` cho từng `type` và từng `entityType`, đặc biệt dòng yêu cầu không có `taskId`. Hàm nối trang bỏ trùng theo khóa `type:id`. |
| `features/project-overview/errors.test.ts` | Mỗi mã 401, 403 (đủ ba `section`), 404, 503, 504, `ERR_NETWORK` ra đúng câu tiếng Việt. Message tiếng Anh của BE không bị hiển thị. |
| `features/project-overview/components/StatusStatCards.test.tsx` | Bốn số trạng thái hiển thị đúng. Quá hạn nằm ở `ScheduleStatCards` và không có trong tổng. |
| `features/project-overview/components/AlertGroupCard.test.tsx` | Các trạng thái đang tải, rỗng, lỗi (nút "Thử lại" chỉ tải lại nhóm đó), "Xem thêm" nối dòng. |
| `features/project-overview/components/AlertsSection.test.tsx` | Member và Viewer không render và không gọi nhóm yêu cầu. Owner có. Một nhóm lỗi không làm mất nhóm khác. |
| `features/project-overview/hooks/useProjectDashboard.test.tsx` | Đổi `projectId` hủy request cũ. Response về muộn không ghi đè. Lỗi giữ dữ liệu cũ. |
| `ProjectOverviewPage.test.tsx` | Dashboard `403` không ảnh hưởng cảnh báo và hoạt động. Rỗng hiện nút "Tạo công việc" chỉ khi có quyền. |

```powershell
npm run test
npm run lint
npm run typecheck
```

Vitest chỉ nhận `src/**/*.test.{ts,tsx}`.

---

## 11. Thứ tự thực hiện đề xuất

```mermaid
flowchart LR
  A["Môi trường và đối chiếu API"] --> B["API, types, utils, errors"]
  B --> C["Hook và khung trang, route"]
  C --> D["Dashboard: tiến độ, trạng thái, quá hạn"]
  C --> E["Cảnh báo: 4 nhóm, liên kết"]
  C --> F["Hoạt động gần đây"]
  D --> G["Test tự động và kiểm thử thủ công"]
  E --> G
  F --> G
```

| Bước | Việc | Ước lượng |
|---|---|---|
| 1 | Môi trường, đối chiếu hợp đồng API | 0,5 ngày |
| 2 | `analytics.api.js`, `getProjectAlertsApi`, types, utils, errors kèm test | 0,5 ngày |
| 3 | Hook, `SectionState`, khung trang, route, sidebar | 0,5 ngày |
| 4 | Khối dashboard | 1 ngày |
| 5 | Khối cảnh báo | 1 ngày |
| 6 | Khối hoạt động gần đây | 0,5 ngày |
| 7 | Test Vitest và bảng kiểm thử mục 9 | 0,5 ngày |

Bước 4, 5, 6 độc lập với nhau sau khi xong bước 3, có thể chia người làm song song.

---

## 12. Rủi ro và lưu ý

- **Ba tiền tố khác nhau:** `/api/analytics`, `/api/work`, `/api/activities`. Gateway hoặc container thiếu một trong ba sẽ làm đúng một khối lỗi. Kiểm tra trước khi debug giao diện.
- **Gọi nhóm yêu cầu với người không phải Owner** sẽ nhận `403`. Phải chặn ở FE bằng `isOwner`, không để request đi rồi mới bắt lỗi.
- **Không cộng quá hạn vào tổng** và không để quá hạn thành một đoạn trong thanh trạng thái. Đây là lỗi nghiệp vụ dễ mắc nhất ở trang này.
- **Quá hạn khác hoàn thành trễ.** Đặt hai thẻ riêng, hai màu, hai nhãn. Task quá hạn có thể đang `REVIEW`.
- **Quá hạn khác sắp đến hạn.** Hai thẻ cảnh báo riêng. Không dùng chung tiêu đề.
- **Số quá hạn có thể lệch thẻ Kanban:** BE so với thời điểm hiện tại (instant), trong khi `PlaneIssueCard` so theo ngày. Một task hạn đúng 00:00 hôm nay có thể bị BE tính là quá hạn nhưng thẻ Kanban chưa đỏ. Trang tổng quan **luôn dùng số của BE**, không tự đếm lại ở client.
- **Dashboard không có thông tin dự án.** Tên và trạng thái lấy từ `activeProject`. Nếu `projects` chưa tải xong thì hiện skeleton ở header, không hiện chữ trống.
- **`summary` của hoạt động là tiếng Anh:** luôn dùng `actionLabel`, không hiển thị `summary`. Với `action` chưa có nhãn, `actionLabel` tự có chữ dự phòng, kiểm tra lại với các action mới.
- **Outbox hoạt động trễ khoảng 15 giây:** không coi là lỗi.
- **Yêu cầu chưa có trang chi tiết:** link chỉ mở danh sách, không highlight được dòng. Ghi chú trong giao diện là "Mở trang yêu cầu", không hứa mở đúng yêu cầu.
- **Các file đã tham chiếu theo mô tả:** các trang `AnalyticsPage`, `ActivityPage`, `PlaneLayout` còn đang có thể thay đổi bởi người khác. Đọc lại file trước khi sửa và giữ thay đổi ở các file này ở mức nhỏ nhất (thêm route, thêm mục sidebar).
