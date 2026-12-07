# Tài khoản đăng nhập local

Dùng từng khối JSON làm body cho `POST /api/auth/login`. Giao diện web hiện kết nối với API ở cổng `3000`.

## Tài khoản mặc định trên cổng 3000 và 13000

`// Vai trò quản trị viên (ADMIN)`

```json
{
  "email": "admin@ptit.edu.vn",
  "password": "Admin123@"
}
```

`// Vai trò thành viên (USER)`

```json
{
  "email": "member@ptit.edu.vn",
  "password": "Member123@"
}
```

## Tài khoản kiểm thử trên cổng 13000

`// Vai trò chủ dự án (Owner)`

```json
{
  "email": "owner.work@task-test.example",
  "password": "WorkDocker!261130Local"
}
```

`// Vai trò thành viên (Alice)`

```json
{
  "email": "alice.work@task-test.example",
  "password": "WorkDocker!261130Local"
}
```

`// Vai trò thành viên (Bob)`

```json
{
  "email": "bob.work@task-test.example",
  "password": "WorkDocker!261130Local"
}
```

`// Vai trò người xem (Viewer)`

```json
{
  "email": "viewer.work@task-test.example",
  "password": "WorkDocker!261130Local"
}
```
