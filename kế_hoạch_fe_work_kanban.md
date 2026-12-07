# Kế hoạch FE: Bảng Kanban và quản lý cột (Work – Kanban)

Tài liệu này mô tả phần giao diện cho hai đầu việc. Giao diện gọi API qua Gateway, Gateway chuyển tiếp sang `board-service`, còn `board-service` đọc và ghi MongoDB chạy trong Docker.

| # | Đầu việc FE | API BE tương ứng (đã xong) |
|---|---|---|
| 1 | Bảng Kanban và thẻ công việc theo phong cách Plane: hiển thị cột, số lượng và thẻ task (mã, ưu tiên, người làm, hạn, nhãn, dấu hiệu chờ). Dùng chung dữ liệu task. Xử lý trạng thái tải, rỗng và lỗi. | `GET /kanban`, `GET /kanban/columns/:columnId/tasks` |
| 2 | Quản lý cột Kanban: thêm, đổi tên, xóa và sắp xếp. Chỉ Owner được thao tác. Khi xóa cột còn task, người dùng phải chọn cột để chuyển task sang. Xử lý lỗi và hỏi xác nhận trước khi xóa. | `POST`, `PATCH`, `PUT /order`, `DELETE` trên `/kanban/columns` và `PATCH /tasks/:taskId/placement` |

Tài liệu BE liên quan: [Hợp đồng API Kanban/List](../group-work-backend/kế_hoạch_work_kanban_list_api.md) · [Hướng dẫn Postman Kanban](../group-work-backend/huong_dan_postman_work_kanban_list.md) · [Hướng dẫn Docker và tài khoản test](../group-work-backend/huong_dan_test_be_postman.md)

> Ngoài phạm vi: kéo thả thẻ giữa các cột kèm luồng nộp, duyệt và mở lại task. Phần này dùng chung API `placement`. Khi làm hai đầu việc trên, giữ cho kéo thả hiện tại vẫn chạy được.

---

## 1. Hiện trạng FE

FE đã có khung giao diện Plane và một phần kết nối API. Phần lớn công việc là **hoàn thiện và sửa**, không cần viết lại từ đầu.

| File | Đã có | Còn thiếu hoặc sai |
|---|---|---|
| [src/api/board.api.js](src/api/board.api.js) | `getProjectKanbanApi`, `createKanbanColumnApi`, `deleteKanbanColumnApi`, `moveKanbanTaskApi` | Chưa có API đổi tên cột (`PATCH`), sắp xếp cột (`PUT /order`) và đọc thêm thẻ trong cột (`GET /columns/:id/tasks`) |
| [ProjectContext.jsx](src/app/pages/projects/context/ProjectContext.jsx) | Gọi `GET /kanban`, chuyển `cards` thành `issues`, lưu `boardVersion` | Không có trạng thái `loading/error`. Khi lỗi thì âm thầm gán `columns=[]`. Chưa giữ `taskCount`, `nextCursor` và `unmappedTaskCount`. Không cập nhật `boardVersion` từ response. `addColumn` luôn dùng nhóm `TODO`. `deleteColumn` không chuyển task trước khi xóa. Lỗi bị nuốt trong `catch {}`. Ưu tiên `NONE` bị đổi thành `medium`. Chỉ đọc `assigneeId`, bỏ qua `assigneeIds`. Màu nhãn bị mất. |
| [KanbanPage.jsx](src/app/pages/projects/KanbanPage.jsx) | Cột, thu gọn cột, tạo nhanh thẻ, thêm và xóa cột | Số lượng đếm theo thẻ đã tải (`colIssues.length`) thay vì `taskCount`. Nút xóa hiện với mọi vai trò khi có hơn 3 cột. Không hỏi xác nhận. Không có đổi tên, sắp xếp hay chọn nhóm trạng thái. Không có skeleton, màn hình lỗi hoặc nút "Tải thêm". |
| [PlaneIssueCard.jsx](src/app/pages/projects/components/PlaneIssueCard.jsx) | Mã, ưu tiên, tiêu đề, nhãn, hạn, người làm | Kiểm tra quá hạn bằng `columnId !== 'col-done'` (ID mock cũ). Chưa có dấu hiệu chờ. Chỉ hiện một người làm. |
| [PlaneStatusIcon.jsx](src/app/pages/projects/components/PlaneStatusIcon.jsx) | Icon theo `columnId` hoặc `stateGroup` | Cột tạo mới có ID dạng UUID nên cần truyền `stateGroup={col.statusGroup}` |
| [useWorkTaskBadges.js](src/app/pages/projects/components/work-task/useWorkTaskBadges.js) và [WorkTaskBadges.jsx](src/app/pages/projects/components/work-task/WorkTaskBadges.jsx) | Nhãn "Bị chặn" và "Đang bấm giờ", chỉ gọi 2 API cấp dự án | Chưa được dùng ở Kanban. Code đang đọc `blocked.data`, nhưng axios trả về cả response, nên mảng thật nằm ở `res.data.data` (xem mục 4.1). Cần kiểm tra lại cách lấy dữ liệu. |
| [useProjectRole.ts](src/features/shared/hooks/useProjectRole.ts) và [RoleGate.tsx](src/features/shared/components/RoleGate.tsx) | Lấy vai trò dự án, có `isOwner` | Kanban chưa dùng |
| [src/utils/axios.js](src/utils/axios.js) | Gắn JWT, refresh token, tự hiện toast | Mã lỗi Kanban (`COLUMN_NOT_EMPTY`...) có message tiếng Anh. Các request Kanban cần `skipToast: true` và tự dịch theo `detail.code`. |

---

## 2. Chuẩn bị môi trường: Docker, MongoDB và FE

### 2.1 Chọn stack backend

Có hai stack. FE chọn stack bằng `VITE_API_URL`.

| Stack | Gateway | Board Swagger | Khi nào dùng |
|---|---|---|---|
| Stack dev (`docker-compose.yml` + `docker-compose.work.yml`) | `http://localhost:3000` | `http://localhost:3002/docs` | Phát triển hằng ngày. Tài khoản `admin@ptit.edu.vn` và `member@ptit.edu.vn`. |
| Stack test `work-task-docker-e2e` | `http://localhost:13000` | `http://localhost:13002/docs` | Kiểm thử phân quyền với Owner, Alice, Bob, Viewer (`*.work@task-test.example`) và dữ liệu fixture |

> [!IMPORTANT]
> Chạy lệnh `docker compose` **trong thư mục `group-work-backend`**. File `docker-compose.yml` ở thư mục `WEBNC` là bản sao, có `build.context: ./auth-service`... nên sẽ build lỗi nếu chạy ở thư mục gốc.

### 2.2 Khởi động stack dev (MongoDB replica set)

```powershell
cd "D:\ÔN TẬP\WEBNC\group-work-backend"
docker compose -f docker-compose.yml -f docker-compose.work.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.work.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.work.yml ps -a
Invoke-RestMethod http://localhost:3000/health
Invoke-RestMethod http://localhost:3002/health
```

Kết quả cần thấy:

- `mongo-keyfile` và `mongo-rs-init` ở trạng thái `Exited (0)`, `mongodb` ở trạng thái `healthy`. Ghi thao tác Kanban cần transaction, nên MongoDB phải chạy replica set `rs0`.
- Hai lệnh `/health` trả `status: ok`.

> [!WARNING]
> **Kiểm tra `WORK_MONGO_URI` trong `group-work-backend/.env`.** Compose đọc `${WORK_MONGO_URI:-...}`. Nếu `.env` đã đặt biến này (hiện đang trỏ tới MongoDB Atlas), Board sẽ ghi lên Atlas thay vì container `mongodb` local, nên dữ liệu bạn mở bằng `mongosh` local sẽ khác dữ liệu trên giao diện. Muốn dùng Mongo trong Docker thì comment dòng `WORK_MONGO_URI` (và các `*_MONGO_URI` khác) trong `.env`, rồi `up -d` lại. Không commit `.env`: file này đã nằm trong `.gitignore` và đang chứa thông tin đăng nhập.

Kiểm tra dữ liệu Kanban trong Mongo local:

```powershell
docker exec -it groupwork-mongodb mongosh "mongodb://dev:dev@127.0.0.1:27017/ptit_groupwork_work?authSource=admin&directConnection=true" --eval "db.project_kanban.find().limit(3).toArray(); db.tasks.countDocuments({deletedAt:null})"
```

- Collection `project_kanban`: mỗi dự án một document `{ _id: projectId, boardVersion, columns: [{ id, name, statusGroup }] }`. Document chỉ được tạo khi có lần ghi đầu tiên. Trước đó GET trả về 4 cột mặc định với `boardVersion: 1`.
- Collection `tasks`: có thêm hai trường `columnId` và `position`.

### 2.3 Stack test (port 13000) và dữ liệu mẫu

Làm theo [huong_dan_test_be_postman.md](../group-work-backend/huong_dan_test_be_postman.md). Sau đó chạy khối fixture ở mục 2 của [huong_dan_postman_work_kanban_list.md](../group-work-backend/huong_dan_postman_work_kanban_list.md) để tạo dự án có Owner, Alice (Member), Viewer, một task bị chặn, một task không có hạn và một dự án đã đóng. Lưu lại `project_id` mà fixture in ra.

> Dự án do fixture tạo không có `name`. Trên FE, chọn dự án đó qua `localStorage.setItem('activeBackendProjectId', '<project_id>')`, hoặc tạo dự án qua giao diện Workspace rồi tạo task bằng Postman.

### 2.4 Cấu hình FE

Tạo file `group-work-frontend/.env.local`. File này không commit và ghi đè `.env`.

```dotenv
# Stack dev
VITE_API_URL=http://localhost:3000
# Hoặc stack test
# VITE_API_URL=http://localhost:13000
```

```powershell
cd "D:\ÔN TẬP\WEBNC\group-work-frontend"
npm install
npm run dev
```

Gateway đã bật `enableCors()`, nên FE gọi thẳng được. Đăng nhập trên giao diện, mở `/projects/kanban` và kiểm tra trong DevTools → Network: `GET /api/work/projects/<id>/kanban` phải trả `200`.

---

## 3. Hợp đồng API FE sẽ dùng

Tiền tố: `/api/work/projects/:projectId`. Mọi request gửi `Authorization: Bearer <token>`, phần này `utils/axios.js` đã tự gắn.

| Mục đích | Request | Body / query | Response `data` |
|---|---|---|---|
| Đọc bảng | `GET /kanban?cardsPerColumn=30` | `cardsPerColumn` 1–100 | `{ projectId, boardVersion, unmappedTaskCount, columns: [{ id, name, statusGroup, taskCount, cards[], nextCursor }] }` |
| Tải thêm thẻ của một cột | `GET /kanban/columns/:columnId/tasks?cursor=&limit=30` | `cursor` lấy từ `nextCursor` của chính cột đó | `{ columnId, cards[], nextCursor }` |
| Thêm cột (Owner) | `POST /kanban/columns` | `{ name, statusGroup, boardVersion }` | `201 { column, boardVersion }` (cột mới nằm cuối bảng) |
| Đổi tên (Owner) | `PATCH /kanban/columns/:columnId` | `{ name, boardVersion }` | `{ column, boardVersion }`. ID và `statusGroup` giữ nguyên. |
| Sắp xếp (Owner) | `PUT /kanban/columns/order` | `{ columnIds: [...tất cả ID, mỗi ID một lần], boardVersion }` | `{ columns, boardVersion }` |
| Xóa cột trống (Owner) | `DELETE /kanban/columns/:columnId?boardVersion=N` | Query, vì Gateway không chuyển body của DELETE | `204` không có body. FE tải lại bảng. |
| Chuyển task sang cột khác | `PATCH /tasks/:taskId/placement` | `{ version, targetColumnId, beforeTaskId: null }` | Thẻ sau khi cập nhật (`columnId`, `position`, `status`, `version` mới) |

**Thẻ (card)** có các trường `id, projectId, code, title, status (TODO|IN_PROGRESS|REVIEW|DONE), columnId, priority (NONE|LOW|MEDIUM|HIGH|URGENT), assigneeId, assigneeIds[], labelIds[], startDate, dueDate, version, position`. List và My Tasks dùng **cùng tập trường** này, chỉ không có `position`.

**Lớp vỏ response** của board-service:

```jsonc
// Thành công (axios: res.data)
{ "status": 200, "success": true, "message": "Lấy dữ liệu bảng Kanban thành công", "data": { ... } }
// Lỗi (interceptor trong utils/axios.js reject bằng chính body này)
{ "status": 409, "success": false, "message": "Move all tasks out of this column before deleting it",
  "detail": { "code": "COLUMN_NOT_EMPTY", "currentVersion": 7 } }
```

Vì vậy dữ liệu nằm ở `res.data.data`, còn mã lỗi đọc từ `err.detail?.code` và HTTP status đọc từ `err.status`.

**Quyền:** Owner, Member và Viewer đều đọc được bảng. Bốn API quản lý cột yêu cầu vai trò `OWNER`, quyền `kanban.manage` và dự án ở trạng thái `ACTIVE`. Dự án đã đóng vẫn đọc được, nhưng mọi thao tác ghi trả `409 PROJECT_NOT_ACTIVE`.

**Luật nghiệp vụ cần phản ánh trên UI:**

- Có 4 nhóm `statusGroup`. **Mỗi nhóm luôn phải còn ít nhất một cột.** Bảng có tối đa 50 cột. Tên cột không được trùng (không phân biệt hoa thường), dài tối đa 100 ký tự.
- Đổi tên chỉ sửa `name`. Nhóm trạng thái của cột không đổi, nên luật duyệt vẫn giữ nguyên. Muốn đổi nhóm thì tạo cột mới ở nhóm đích.
- Cột đầu tiên của mỗi nhóm là cột mặc định khi quy trình tự chuyển trạng thái. Thứ tự cột vì vậy có ý nghĩa nghiệp vụ.
- Chỉ xóa được cột **trống**. Cột còn task trả `409 COLUMN_NOT_EMPTY`.

---

## 4. Thiết kế FE

### 4.1 Nguồn dữ liệu chung

`ProjectContext` tiếp tục là **nguồn dữ liệu duy nhất** cho `issues` mà Kanban, List và My Issues cùng đọc. Phần chuẩn hóa dữ liệu và gọi API tách ra module riêng để test và tái sử dụng được. Đặt module trong `src/features/kanban/` cho khớp quy ước `features/*` dùng TypeScript và cấu hình coverage của Vitest.

```
src/
├─ api/board.api.js                       (sửa) thêm rename, reorder, column tasks; thêm skipToast
├─ features/kanban/
│  ├─ types.ts                            (mới) KanbanColumn, KanbanCard, StatusGroup...
│  ├─ constants.ts                        (mới) STATUS_GROUPS, nhãn tiếng Việt và màu theo nhóm
│  ├─ mappers.ts                          (mới) toIssue(card, ctx), toColumn(col)
│  ├─ errors.ts                           (mới) kanbanErrorMessage(err), isVersionConflict(err)
│  ├─ deleteColumnFlow.ts                 (mới) logic chuyển task rồi xóa cột
│  ├─ hooks/useKanbanPermissions.ts       (mới) isOwner, isReadOnly, canManageColumns
│  ├─ components/
│  │  ├─ KanbanBoardSkeleton.tsx          (mới) trạng thái tải
│  │  ├─ KanbanStateView.tsx              (mới) rỗng, lỗi, 403 (dùng lại được)
│  │  ├─ KanbanColumnHeader.tsx           (mới) tên, số lượng, menu "..."
│  │  ├─ KanbanColumnMenu.tsx             (mới) đổi tên, di chuyển trái/phải, xóa
│  │  ├─ AddColumnForm.tsx                (mới) tên và chọn nhóm trạng thái
│  │  ├─ ManageColumnsModal.tsx           (mới) danh sách cột: sắp xếp, đổi tên, xóa
│  │  ├─ DeleteColumnDialog.tsx           (mới) xác nhận, chọn cột đích, tiến trình
│  │  └─ CardWaitingBadges.tsx            (mới) dấu hiệu chờ trên thẻ
│  ├─ mappers.test.ts / errors.test.ts / deleteColumnFlow.test.ts
│  └─ components/DeleteColumnDialog.test.tsx
├─ app/pages/projects/
│  ├─ context/ProjectContext.jsx          (sửa) boardStatus, boardError, columnMeta, loadMoreColumn, column actions
│  ├─ KanbanPage.jsx                      (sửa) dùng các component mới
│  └─ components/PlaneIssueCard.jsx       (sửa) dấu hiệu chờ, nhiều người làm, quá hạn theo status
└─ app/pages/projects/components/work-task/useWorkTaskBadges.js (sửa) lấy res.data.data
```

> Vitest chỉ nhận file `src/**/*.test.{ts,tsx}`, nên test phải đặt tên `.test.ts` hoặc `.test.tsx`.

### 4.2 Trạng thái bảng trong `ProjectContext`

Bổ sung các state sau:

```js
const [boardStatus, setBoardStatus] = useState('idle'); // 'idle' | 'loading' | 'success' | 'error'
const [boardError, setBoardError] = useState(null);     // { status, code, message }
const [columnMeta, setColumnMeta] = useState({});       // { [columnId]: { taskCount, nextCursor, loadingMore } }
const [unmappedTaskCount, setUnmappedTaskCount] = useState(0);
```

- Tách `refreshBoard()` ra khỏi `refreshActiveProjectData()`. Members và labels vẫn tải song song, nhưng lỗi Kanban phải đi vào `boardError` thay vì gán `columns=[]` rồi im lặng.
- **Chống race khi đổi dự án:** giữ `requestIdRef` và tăng nó mỗi lần gọi. Response cũ về muộn thì bỏ qua, hoặc dùng `AbortController` và truyền `signal`.
- Lần tải đầu đặt `boardStatus='loading'`. Lần tải lại sau thao tác (refetch) giữ dữ liệu cũ trên màn hình và chỉ bật `isRefreshing` để bảng không nhấp nháy.
- Export thêm: `boardStatus, boardError, columnMeta, unmappedTaskCount, refreshBoard, loadMoreColumn, createColumn, renameColumn, reorderColumns, deleteColumnWithMove`.

### 4.3 Chuẩn hóa thẻ (dùng chung cho Kanban, List, My Tasks)

`toIssue(card, { labelsById, fallbackColumn })` trả về object giữ tương thích với các màn hình đang đọc `issue.*`:

| Trường BE | Trường UI | Ghi chú |
|---|---|---|
| `id` | `id` | |
| `code` | `key` | Nếu `null` thì dùng 6 ký tự cuối của `id` |
| `title` | `title` | |
| `status` | `status` | Dùng cho quá hạn, chờ duyệt và icon |
| `columnId` | `columnId` | Có thể là `null` với task chưa ánh xạ |
| `priority` | `priority` | Đổi sang chữ thường và **giữ `none`**. Sửa `normalizePriorityToUi`. |
| `assigneeIds` / `assigneeId` | `assigneeIds[]`, `assigneeId` | Avatar xếp chồng tối đa 3, phần còn lại hiện `+n` |
| `labelIds` | `labelIds[]`, `labels[]` (tên), `labelItems[]` (`{id,name,color}`) | Giữ `labels` dạng tên để `ListPage` và bộ lọc không bị hỏng |
| `startDate`, `dueDate` | `startDate`, `dueDate` (`YYYY-MM-DD`) | |
| `version` | `version` | Bắt buộc gửi khi chuyển task |
| `position` | `position` | Chỉ có trong Kanban |

Thứ tự thẻ trong cột **lấy nguyên theo server** (`position`, `code`, `_id`). Chỉ sắp xếp lại ở client khi người dùng chọn `orderBy` khác `manual`.

### 4.4 Lỗi: dịch theo `detail.code`

`errors.ts`:

```ts
const MESSAGES: Record<string, string> = {
  KANBAN_VERSION_CONFLICT: 'Bảng vừa được người khác thay đổi. Đã tải lại, vui lòng thử lại.',
  KANBAN_COLUMN_NAME_CONFLICT: 'Tên cột đã tồn tại trong bảng.',
  KANBAN_COLUMN_LIMIT: 'Bảng đã đạt tối đa 50 cột.',
  KANBAN_COLUMN_NOT_FOUND: 'Cột không còn tồn tại. Đã tải lại bảng.',
  COLUMN_NOT_EMPTY: 'Cột vẫn còn công việc. Hãy chuyển hết công việc trước khi xóa.',
  LAST_COLUMN_IN_GROUP: 'Mỗi nhóm trạng thái phải còn ít nhất một cột.',
  KANBAN_CURSOR_CONFLICT: 'Danh sách thẻ đã thay đổi. Đang tải lại cột.',
  KANBAN_ANCHOR_CONFLICT: 'Vị trí thẻ đã thay đổi. Đang tải lại cột.',
  TASK_VERSION_CONFLICT: 'Công việc vừa được cập nhật bởi người khác.',
  TASK_DEPENDENCIES_UNMET: 'Công việc còn tiền đề chưa hoàn thành.',
  PROJECT_NOT_ACTIVE: 'Dự án đã đóng, chỉ được xem.',
};
export function kanbanErrorMessage(err: any, fallback = 'Đã có lỗi xảy ra, vui lòng thử lại') {
  const code = err?.detail?.code;
  if (code && MESSAGES[code]) return MESSAGES[code];
  if (err?.status === 403) return 'Chỉ Owner của dự án mới được quản lý cột.';
  if (err?.status === 401) return 'Phiên đăng nhập đã hết hạn.';
  if (err?.status === 503 || err?.status === 504) return 'Máy chủ tạm thời không phản hồi. Đang tải lại dữ liệu.';
  if (err?.code === 'ERR_NETWORK') return 'Không kết nối được máy chủ (kiểm tra Docker / VITE_API_URL).';
  return Array.isArray(err?.message) ? err.message.join(', ') : err?.message || fallback;
}
```

Mọi request Kanban gửi kèm `{ skipToast: true }` để interceptor không hiện toast tiếng Anh. Component tự gọi `toast.error(kanbanErrorMessage(err))` hoặc hiện lỗi ngay trong form. Khi gặp `*_VERSION_CONFLICT`, `KANBAN_COLUMN_NOT_FOUND`, `503/504` hoặc lỗi mạng, gọi `refreshBoard()` rồi để người dùng thử lại.

---

## 5. Đầu việc 1: Bảng Kanban và thẻ công việc

### Bước 1: API và mapper

1. Thêm vào `board.api.js`:
   ```js
   export const getKanbanColumnTasksApi = (projectId, columnId, params, config = {}) =>
     axios.get(`/api/work/projects/${projectId}/kanban/columns/${columnId}/tasks`, { params, skipToast: true, ...config });
   ```
   Thêm `skipToast: true` vào `getProjectKanbanApi`.
2. Viết `features/kanban/mappers.ts` (mục 4.3) và test cho các ca: `code` null, `priority` `NONE`, nhiều `assigneeIds`, `labelIds` không có trong danh sách nhãn, `columnId` null.

### Bước 2: `ProjectContext`

1. Cài đặt `boardStatus`, `boardError`, `columnMeta`, `unmappedTaskCount` và chống race (mục 4.2).
2. `loadMoreColumn(columnId)`: gọi API cột kèm `cursor = columnMeta[columnId].nextCursor`, **nối** thẻ mới vào `issues` (bỏ trùng theo `id`) rồi cập nhật `nextCursor`. Nếu gặp `KANBAN_CURSOR_CONFLICT` thì `refreshBoard()`.
3. Ghép nhãn theo `labelsById` sau khi labels và board đều đã tải xong. Đặt trong `useMemo` để thứ tự response không ảnh hưởng kết quả.
4. Các thao tác ghi task (tạo, sửa, chuyển) sau khi thành công đều gọi `refreshBoard()` để List và My Issues thấy dữ liệu mới. Code hiện tại đã làm vậy, chỉ cần giữ nguyên.

### Bước 3: Giao diện bảng (`KanbanPage.jsx`)

| Trạng thái | Điều kiện | Hiển thị |
|---|---|---|
| Chưa chọn dự án | `!activeProjectId` | Giữ thẻ "Chưa có dự án nào được chọn" hiện có |
| Đang tải | `boardStatus==='loading'` | `KanbanBoardSkeleton`: 4 cột xám, mỗi cột 3 thẻ skeleton (dùng `components/UI/Skeleton`) |
| Lỗi 403 | `boardError.status===403` | "Bạn không có quyền xem bảng của dự án này" và nút về trang dự án |
| Lỗi khác hoặc mất mạng | `boardStatus==='error'` | Thông báo từ `kanbanErrorMessage` và nút **Thử lại** gọi `refreshBoard()` |
| Bảng rỗng | Mọi cột có `taskCount===0` | Vẫn hiện cột. Thêm banner nhẹ "Chưa có công việc nào" và nút "Tạo công việc" nếu người dùng có quyền ghi. |
| Cột rỗng | `taskCount===0` | Khung nét đứt "Không có thẻ nào" (đã có) |
| Bộ lọc làm cột rỗng | `taskCount>0` nhưng không thẻ nào khớp bộ lọc | "Không có thẻ khớp bộ lọc" và link "Xóa bộ lọc" (`clearAllFilters`) |
| Dự án đã đóng | `activeProject.status==='CLOSED'` | Banner vàng "Dự án đã đóng, chỉ xem". Ẩn tạo thẻ và quản lý cột, tắt kéo thả. |
| Có task chưa ánh xạ | `unmappedTaskCount>0` | Banner thông tin "Có N công việc có trạng thái chưa ánh xạ vào cột, xem ở chế độ List" |

**Header cột:**

- Icon theo `statusGroup`: `<PlaneStatusIcon stateGroup={col.statusGroup} />`. Không dựa vào `columnId` vì cột mới có ID dạng UUID.
- Tên cột, số lượng lấy từ `columnMeta[col.id].taskCount` (tổng trên server). Khi đang lọc thì hiện `đã lọc/tổng`, ví dụ `3/12`.
- Chip nhỏ cho biết nhóm (To Do, In Progress, Review, Done) để người dùng thấy cột "Chờ duyệt" vẫn thuộc nhóm Review sau khi đổi tên.
- Nút thu gọn (đã có). Menu "..." chỉ hiện với Owner (xem đầu việc 2).

**Cuối cột:** khi `nextCursor` khác null, hiện nút **"Tải thêm (còn X)"**, với `X = taskCount - số thẻ đã tải`. Nút có spinner khi `loadingMore`.

### Bước 4: Thẻ công việc (`PlaneIssueCard.jsx`)

Bố cục theo Plane (từ trên xuống):

1. Hàng đầu: icon ưu tiên (thêm mức `none`), **mã** `key` dạng mono, **dấu hiệu chờ** và menu "...".
2. Tiêu đề, tối đa 2 dòng.
3. **Nhãn**: chip có chấm màu theo `labelItems[i].color`, tối đa 3 chip và `+n`.
4. Hàng cuối: trạng thái (dropdown hiện có), **hạn** và **người làm** (avatar xếp chồng).

**Hạn chót:** hiển thị `dd/MM` (dayjs). So sánh theo ngày, giờ Việt Nam.

- Quá hạn: `dueDate < hôm nay` và `status !== 'DONE'`, nền đỏ. Sửa lại điều kiện `'col-done'` hiện tại.
- Sắp đến hạn: còn 2 ngày trở xuống, màu cam.
- Không có hạn: không hiển thị.

**Dấu hiệu chờ (`CardWaitingBadges`):**

| Dấu hiệu | Nguồn dữ liệu | Hiển thị |
|---|---|---|
| Bị chặn bởi tiền đề | `GET /dependencies/blocked` qua `useWorkTaskBadges(projectId)` (gọi 1 lần cho cả dự án) | Badge đỏ "Bị chặn", tooltip "Đang chờ N task tiền đề" |
| Chờ duyệt | `issue.status === 'REVIEW'` | Badge tím "Chờ duyệt" |
| Đang bấm giờ (tùy chọn) | `useWorkTaskBadges` | Badge xanh lá |
| Vướng mắc đang mở (tùy chọn) | `GET /blockers?status=OPEN` (1 lần cho cả dự án) | Badge cam "Vướng mắc" |

- Gọi `useWorkTaskBadges` **một lần ở `KanbanPage`** và truyền `badge` xuống thẻ. Không gọi API riêng cho từng thẻ.
- Sửa cách lấy dữ liệu trong hook: `(blocked.data?.data ?? [])` và `summary.data?.data?.tasks`. Xác nhận lại bằng Network tab.
- Gọi `reload()` của hook sau mỗi lần `refreshBoard()`.

### Bước 5: Kiểm thử đầu việc 1

- [ ] Owner, Alice và Viewer đều thấy bảng. Bob (ngoài dự án) thấy màn hình 403.
- [ ] Số lượng trên header khớp `taskCount` trong Network.
- [ ] Đặt tạm `cardsPerColumn=1`: nút "Tải thêm" xuất hiện, bấm vào tải thẻ tiếp theo, không trùng thẻ.
- [ ] Task bị chặn trong fixture có badge "Bị chặn". Task ở cột Review có "Chờ duyệt".
- [ ] Task có hạn `2026-12-01` hiện quá hạn (ngày hiện tại 06/12/2026). Task không có hạn không hiện ngày.
- [ ] `docker stop board-service` rồi tải lại trang: thấy lỗi kèm nút Thử lại. `docker start board-service`, bấm Thử lại thì bảng hiện.
- [ ] Dự án `closed_project_id` hiện banner "chỉ xem".
- [ ] Mở List: cùng task có cùng mã, ưu tiên, người làm, hạn và nhãn như trên Kanban.

---

## 6. Đầu việc 2: Quản lý cột Kanban (chỉ Owner)

### 6.1 Phân quyền trên UI

```ts
// features/kanban/hooks/useKanbanPermissions.ts
const { isOwner, isLoading } = useProjectRole(activeProjectId);
const isReadOnly = activeProject?.status === 'CLOSED';
const canManageColumns = isOwner && !isReadOnly;
```

- Member, Viewer và dự án đã đóng: **ẩn** menu "...", nút "+ Thêm cột" và nút "Quản lý cột".
- Đây chỉ là lớp UI. BE vẫn chặn bằng `403` hoặc `409 PROJECT_NOT_ACTIVE`. FE xử lý các lỗi này bằng thông báo rồi gọi `refreshBoard()`, vì vai trò có thể đã đổi.
- Trong lúc `isLoading`, chưa hiện các nút quản lý để tránh nhấp nháy.

### 6.2 API bổ sung trong `board.api.js`

```js
const q = { skipToast: true };
export const createKanbanColumnApi = (pid, { name, statusGroup, boardVersion }) =>
  axios.post(`/api/work/projects/${pid}/kanban/columns`, { name, statusGroup, boardVersion }, q);
export const renameKanbanColumnApi = (pid, columnId, { name, boardVersion }) =>
  axios.patch(`/api/work/projects/${pid}/kanban/columns/${columnId}`, { name, boardVersion }, q);
export const reorderKanbanColumnsApi = (pid, { columnIds, boardVersion }) =>
  axios.put(`/api/work/projects/${pid}/kanban/columns/order`, { columnIds, boardVersion }, q);
export const deleteKanbanColumnApi = (pid, columnId, boardVersion) =>
  axios.delete(`/api/work/projects/${pid}/kanban/columns/${columnId}`, { params: { boardVersion }, ...q });
export const moveKanbanTaskApi = (pid, taskId, payload, config = {}) =>
  axios.patch(`/api/work/projects/${pid}/tasks/${taskId}/placement`, payload, { ...q, ...config });
```

> Thứ tự route trên BE: `PUT kanban/columns/order` khác method với `PATCH/DELETE kanban/columns/:columnId`, nên không bị nhầm `order` là một `columnId`.

### 6.3 Thêm cột

- **UI:** nút "+ Thêm cột" ở cuối bảng (đã có) mở `AddColumnForm` gồm:
  - Ô **Tên cột**: bắt buộc, trim, tối đa 100 ký tự, có bộ đếm ký tự.
  - Ô chọn **Nhóm trạng thái** với 4 lựa chọn tiếng Việt kèm mô tả ngắn, ví dụ "Review: thẻ vào cột này cần nộp kết quả và Owner duyệt". Mặc định `TODO`.
- **Kiểm tra ở client:** tên rỗng, quá 100 ký tự, trùng tên cột khác (không phân biệt hoa thường), hoặc bảng đã có 50 cột thì tắt nút "Thêm cột".
- **Gọi API** với `boardVersion` hiện tại. Thành công thì `setBoardVersion(res.data.data.boardVersion)` và nối `column` vào cuối `columns` (taskCount 0). Không cần tải lại cả bảng.
- **Lỗi:** `KANBAN_COLUMN_NAME_CONFLICT` hiện ngay dưới ô tên và giữ form mở. `KANBAN_VERSION_CONFLICT` thì `refreshBoard()`, giữ nội dung form và báo "Bảng vừa thay đổi, bấm Thêm lần nữa".

### 6.4 Đổi tên cột

- **UI:** menu "..." → "Đổi tên" chuyển tiêu đề thành ô nhập ngay tại chỗ. Enter để lưu, Esc để hủy, rời ô (blur) cũng lưu. Có thể đổi tên trong `ManageColumnsModal`.
- Tên không đổi (sau khi trim) thì không gọi API.
- **Cập nhật lạc quan (optimistic):** đổi tên trên UI ngay. Nếu lỗi thì trả về tên cũ và báo lỗi. Thành công thì cập nhật `boardVersion`.
- Ghi chú dưới ô nhập: "Đổi tên không thay đổi nhóm trạng thái (luật duyệt giữ nguyên)".

### 6.5 Sắp xếp cột

Có hai cách. Nên làm cách A trước, cách B làm sau nếu còn thời gian.

- **A. Menu cột:** "Di chuyển sang trái" và "Di chuyển sang phải". Tắt lựa chọn ở hai đầu bảng.
- **A'. `ManageColumnsModal`:** danh sách cột có nút ↑/↓, ô đổi tên, nút xóa và chip nhóm. Bấm "Lưu thứ tự" để gửi một request duy nhất.
- **B. Kéo header cột:** dùng `@atlaskit/pragmatic-drag-and-drop` (đã có trong `package.json`). Dùng kiểu dữ liệu riêng cho cột, ví dụ `application/x-kanban-column`, để không đụng với kéo thẻ (thẻ đang dùng `text/plain`).

**Luồng chung:**

```js
async function reorderColumns(nextIds) {
  const prev = columns;
  setColumns(nextIds.map((id) => prev.find((c) => c.id === id)));        // optimistic
  try {
    const res = await reorderKanbanColumnsApi(pid, { columnIds: nextIds, boardVersion });
    setBoardVersion(res.data.data.boardVersion);
    // Nếu cột đầu tiên của một nhóm thay đổi, BE gán vị trí cho task cũ, nên tải lại thẻ
    if (firstColumnOfAnyGroupChanged(prev, nextIds)) await refreshBoard();
  } catch (err) {
    setColumns(prev);                                                     // rollback
    toast.error(kanbanErrorMessage(err));
    if (isVersionConflict(err)) await refreshBoard();
  }
}
```

- Luôn gửi **đủ tất cả ID cột, mỗi ID một lần**. Thiếu hoặc thừa ID thì BE trả `400`.
- Nên nhắc người dùng: "Cột đầu tiên của mỗi nhóm là nơi task tự động được đặt vào khi đổi trạng thái".

### 6.6 Xóa cột (có xác nhận và chuyển task)

**Điều kiện bật nút "Xóa"** (kiểm tra trước ở client để tránh gọi API vô ích):

- Phải có ít nhất một cột khác **cùng `statusGroup`**. Nếu không, tắt nút và hiện tooltip "Mỗi nhóm trạng thái phải còn ít nhất một cột. Hãy tạo thêm cột trong nhóm X trước". Lỗi `LAST_COLUMN_IN_GROUP` trên BE trùng với điều kiện này.

**`DeleteColumnDialog`:**

| Trường hợp | Nội dung hộp thoại |
|---|---|
| `taskCount === 0` | "Xóa cột **{name}**? Thao tác không thể hoàn tác." Nút **Xóa** màu đỏ và nút Hủy. |
| `taskCount > 0` | "Cột **{name}** đang có **N** công việc. Chọn cột để chuyển công việc sang trước khi xóa." Ô chọn **Cột đích** chỉ liệt kê **các cột khác cùng `statusGroup`**, mặc định là cột đầu tiên trong số đó. Có ô xác nhận: "Tôi hiểu N công việc sẽ được chuyển sang {cột đích} và cột {name} sẽ bị xóa". Nút **Chuyển và xóa** chỉ bật khi đã chọn cột đích và tick xác nhận. |

> [!IMPORTANT]
> **Vì sao chỉ cho chọn cột cùng nhóm?** Khi chuyển sang cột cùng `statusGroup`, `PATCH /placement` chỉ đổi `columnId` và `position`. Trạng thái, kết quả duyệt và các mốc hoàn thành giữ nguyên, nên luôn chuyển được. Nếu chuyển sang nhóm khác, luật nghiệp vụ sẽ áp dụng: sang Review cần nộp kết quả, sang Done cần duyệt, sang In Progress phải xong tiền đề. Một loạt task sẽ bị `409` giữa chừng. Điều kiện "nhóm còn cột khác" lại luôn đúng khi xóa được, nên luôn có ít nhất một cột đích hợp lệ.

**Thuật toán `deleteColumnWithMove(columnId, targetColumnId)`** (đặt trong `deleteColumnFlow.ts`, nhận các hàm API qua tham số để dễ test):

```ts
export async function deleteColumnWithMove({ projectId, columnId, targetColumnId, api, onProgress, signal }) {
  // 1. Lấy ĐỦ thẻ của cột: board chỉ trả trang đầu (30 thẻ), nên phải đi hết các trang theo cursor
  const cards: Card[] = [];
  let cursor: string | null = null;
  do {
    const res = await api.getColumnTasks(projectId, columnId, { limit: 100, ...(cursor ? { cursor } : {}) }, { signal });
    cards.push(...res.data.data.cards);
    cursor = res.data.data.nextCursor;
  } while (cursor);

  // 2. Chuyển TUẦN TỰ từng thẻ (giữ thứ tự cũ, beforeTaskId:null = nối cuối cột đích)
  const failed: { card: Card; error: unknown }[] = [];
  for (const [i, card] of cards.entries()) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    try {
      await api.moveTask(projectId, card.id, { version: card.version, targetColumnId, beforeTaskId: null });
    } catch (error) {
      failed.push({ card, error });       // TASK_VERSION_CONFLICT, 403, 404...
    }
    onProgress?.(i + 1, cards.length);
  }
  if (failed.length) return { ok: false, moved: cards.length - failed.length, failed };

  // 3. Lấy boardVersion MỚI NHẤT rồi xóa (chuyển task không tăng boardVersion,
  //    nhưng Owner khác có thể vừa sửa cột trong lúc chuyển)
  const board = await api.getBoard(projectId, { cardsPerColumn: 1 });
  const target = board.data.data.columns.find((c) => c.id === columnId);
  if (target?.taskCount) return { ok: false, reason: 'COLUMN_NOT_EMPTY', remaining: target.taskCount };
  await api.deleteColumn(projectId, columnId, board.data.data.boardVersion);
  return { ok: true, moved: cards.length };
}
```

**Xử lý kết quả trong dialog:**

| Kết quả | UI |
|---|---|
| Đang chạy | Thanh tiến trình "Đang chuyển 12/40 công việc...". Tắt nút đóng và chặn đóng tab bằng `beforeunload`. |
| `ok: true` | Toast "Đã chuyển N công việc sang {cột đích} và xóa cột {name}", đóng dialog, gọi `refreshBoard()` và `reloadBadges()` |
| Có `failed` | Không xóa cột. Hiện danh sách mã task lỗi kèm lý do (`kanbanErrorMessage`). Gọi `refreshBoard()`. Nút **Thử lại**: lấy lại danh sách thẻ rồi chạy lại. Các thẻ đã chuyển sẽ không còn trong cột. |
| `COLUMN_NOT_EMPTY` (có task mới được thêm vào trong lúc chuyển) | "Cột vừa có thêm công việc mới", kèm nút **Thử lại** |
| `KANBAN_VERSION_CONFLICT` khi DELETE | Tải lại board rồi tự thử DELETE thêm 1 lần. Nếu vẫn lỗi thì báo người dùng. |
| `LAST_COLUMN_IN_GROUP` | Hiện thông báo tương ứng (thường do Owner khác vừa xóa cột cùng nhóm) |
| `403` hoặc `PROJECT_NOT_ACTIVE` | Báo lỗi, đóng dialog, gọi `refreshBoard()` để cập nhật quyền và trạng thái |

> Chuyển task tuần tự, **không dùng `Promise.all`**. BE khóa theo dự án trong `TaskStore.transaction()`, nên gửi song song dễ timeout. Chạy tuần tự cũng giữ đúng thứ tự thẻ ở cột đích.

### 6.7 Kiểm thử đầu việc 2 (stack 13000, dùng fixture)

| # | Tài khoản | Thao tác | Kỳ vọng |
|---|---|---|---|
| 1 | Alice hoặc Viewer | Mở bảng | Không thấy "+ Thêm cột" và menu "...". Nếu gọi API bằng Postman thì nhận `403`. |
| 2 | Owner | Thêm cột "Backlog" thuộc nhóm To Do | Cột xuất hiện ở cuối, `boardVersion` tăng. Mongo `project_kanban` có cột mới. |
| 3 | Owner | Thêm lại cột "backlog" | Lỗi tiếng Việt dưới ô tên, form vẫn mở |
| 4 | Owner | Đổi tên cột Review thành "Chờ duyệt" | Tên đổi, chip nhóm vẫn là Review. Kéo thẻ vào cột này vẫn yêu cầu nộp kết quả. |
| 5 | Owner | Đưa "Backlog" lên vị trí thứ 2 | Thứ tự giữ nguyên sau khi F5 |
| 6 | Owner (2 tab) | Tab A đổi tên cột, sau đó tab B đổi tên cột khác mà chưa tải lại | Tab B nhận `KANBAN_VERSION_CONFLICT`, bảng tự tải lại, tên được khôi phục |
| 7 | Owner | Xóa cột "Backlog" khi đang trống | Hộp thoại xác nhận đơn giản, cột biến mất |
| 8 | Owner | Tạo "Backlog", chuyển 3 task To Do vào, rồi xóa và chọn cột đích "To Do" | Tiến trình 3/3, cột bị xóa, 3 task nằm ở cuối cột To Do với status vẫn là `TODO` |
| 9 | Owner | Mở menu của cột duy nhất trong nhóm Done | Nút Xóa bị tắt, có tooltip giải thích |
| 10 | Owner | Dự án đã đóng | Không có nút quản lý cột |
| 11 | Owner | Đặt `cardsPerColumn=1` rồi xóa cột có 3 task | Vẫn chuyển đủ 3 task (luồng đi hết các trang theo cursor) |

---

## 7. Test tự động (Vitest)

| File | Nội dung |
|---|---|
| `features/kanban/mappers.test.ts` | Chuẩn hóa thẻ: các trường null, `NONE`, nhiều người làm, nhãn |
| `features/kanban/errors.test.ts` | Mỗi `detail.code`, cùng các trường hợp 401, 403, 503 và `ERR_NETWORK` ra đúng câu tiếng Việt |
| `features/kanban/deleteColumnFlow.test.ts` | Mock `api`: đi hết các trang theo cursor; chuyển tuần tự đúng thứ tự; lỗi ở thẻ thứ 2 thì không gọi DELETE; `taskCount>0` sau khi chuyển thì không DELETE; dùng `boardVersion` mới nhất |
| `features/kanban/components/DeleteColumnDialog.test.tsx` | Chỉ liệt kê cột cùng nhóm; nút chỉ bật khi đã tick xác nhận; hiển thị tiến trình |
| `KanbanColumnHeader` | Member và Viewer không thấy menu, Owner thấy |

```powershell
npm run test
npm run lint
npm run typecheck
```

---

## 8. Thứ tự thực hiện đề xuất

```mermaid
flowchart LR
  A["Môi trường: Docker, Mongo, .env.local"] --> B["API và mapper, errors"]
  B --> C["ProjectContext: status, meta, loadMore"]
  C --> D["UI bảng: skeleton, rỗng, lỗi, header"]
  D --> E["Thẻ: mã, ưu tiên, người làm, hạn, nhãn, chờ"]
  C --> F["Quyền Owner và dự án đóng"]
  F --> G["Thêm và đổi tên cột"]
  G --> H["Sắp xếp cột"]
  G --> I["Xóa cột kèm chuyển task"]
  E --> J["Test tự động và kiểm thử thủ công"]
  H --> J
  I --> J
```

| Bước | Việc | Ước lượng |
|---|---|---|
| 1 | Dựng Docker, kiểm tra Mongo (`WORK_MONGO_URI`), `.env.local`, đăng nhập được | 0,5 ngày |
| 2 | `board.api.js`, `mappers.ts`, `errors.ts` kèm test | 0,5 ngày |
| 3 | `ProjectContext`: `boardStatus/boardError/columnMeta`, `loadMoreColumn`, chống race | 0,5 ngày |
| 4 | UI bảng: skeleton, các trạng thái rỗng và lỗi, banner, header, "Tải thêm" | 1 ngày |
| 5 | Thẻ: dấu hiệu chờ (sửa `useWorkTaskBadges`), nhiều người làm, quá hạn, màu nhãn | 0,5 ngày |
| 6 | Quyền, thêm cột (chọn nhóm), đổi tên tại chỗ | 0,5 ngày |
| 7 | Sắp xếp (menu trái/phải và modal), có thể thêm kéo header | 0,5–1 ngày |
| 8 | Xóa cột: dialog, `deleteColumnFlow`, tiến trình, xử lý lỗi | 1 ngày |
| 9 | Test Vitest và chạy bảng kiểm thử ở mục 5 và 6.7 | 0,5 ngày |

---

## 9. Rủi ro và lưu ý

- **Sai cổng hoặc sai DB:** FE đang ở cổng 3000 nhưng tài khoản test thuộc cổng 13000, hoặc Board ghi lên Atlas do `.env`. Luôn kiểm tra `VITE_API_URL`, `/health` và `WORK_MONGO_URI` trước khi debug giao diện.
- **Toast bị lặp hoặc ra tiếng Anh:** quên `skipToast: true` thì interceptor hiện message gốc của BE.
- **Quên cập nhật `boardVersion`** sau thao tác cột: lần thao tác tiếp theo sẽ luôn gặp `409`. Mọi response create, rename và reorder đều có `boardVersion` để cập nhật. Sau DELETE thì tải lại bảng.
- **Đếm sai số lượng:** dùng `taskCount` từ server. `issues` chỉ chứa các trang thẻ đã tải.
- **ID cột:** cột mặc định có ID `column-todo`... còn cột mới có ID UUID. Mọi logic (icon, quá hạn, luật) dựa vào `statusGroup` và `status`, không dựa vào ID.
- **Kéo thả hiện có** (`moveTask`) vẫn gửi `beforeTaskId: null` và tải lại bảng. Khi thả sang nhóm khác, BE có thể trả `TASK_RESULT_SUBMISSION_REQUIRED`... Hãy giữ phần hoàn tác (rollback) và hiện thông báo theo `errors.ts`. Luồng mở form nộp và duyệt thuộc đầu việc kéo thả.
