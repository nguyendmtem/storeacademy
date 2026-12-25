# StoreAcademy

Web kiểm tra trắc nghiệm cho nhân viên cửa hàng, 3 vai: nhân viên, quản lý quán, DM.

- `public/`: giao diện (HTML, CSS, JS thuần, không cần build). Vercel phục vụ thư mục này.
- `supabase/functions/api/`: máy chủ. Mọi lệnh đi qua `/api`, `vercel.json` chuyển tiếp sang Supabase.
- `supabase/migrations/`: cấu trúc cơ sở dữ liệu.
- `demo/`: bản chạy thử với dữ liệu mẫu trong trình duyệt, không đưa lên Vercel.

Đẩy mã lên nhánh `main` thì Vercel tự cập nhật giao diện. Máy chủ cập nhật riêng:
`supabase functions deploy api --no-verify-jwt`

Không có khóa bí mật nào trong repo. Khóa máy chủ do Supabase tự cấp cho hàm `api`.
