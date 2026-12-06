# React + Vite

## Chạy Kanban và Tổng quan với backend Docker

Đặt `VITE_API_URL` trong `.env.local` rồi chạy `npm run dev` trong thư mục frontend.

| Môi trường | `VITE_API_URL` |
| --- | --- |
| Backend dev | `http://localhost:3000` |
| Docker kiểm thử Work Task | `http://127.0.0.1:13000` |

Đăng nhập và mở `/projects/kanban`. Có thể mở trực tiếp một dự án kiểm thử bằng `/projects/<projectId>/kanban`. Frontend gửi JWT đến Gateway. Board Service dùng `WORK_MONGO_URI` để kết nối MongoDB Atlas hoặc MongoDB trong Docker. Các thao tác ghi Kanban cần MongoDB replica set.

Chọn dự án rồi mở **Tổng quan** tại `/projects/overview`. Khi chạy Docker, Gateway cần truy cập được các service `analytics-service`, `board-service` và `activity-service`. Thiết lập URI MongoDB Atlas trong môi trường Docker của backend. Trong `.env.local` của frontend chỉ cần URL Gateway và khởi động lại Vite sau khi đổi URL.

Chạy stack dev trong thư mục backend bằng `docker compose -f docker-compose.yml -f docker-compose.work.yml up -d --build`. Xem [hướng dẫn stack kiểm thử và tài khoản mẫu](../group-work-backend/huong_dan_test_be_postman.md).

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh
