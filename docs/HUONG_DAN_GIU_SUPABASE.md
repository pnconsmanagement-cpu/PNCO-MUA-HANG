# Giữ Supabase không bị tạm dừng

Supabase gói Free tự tạm dừng project nếu 7 ngày không có hoạt động. App có sẵn một tác vụ
GitHub Actions (`.github/workflows/giu-supabase-hoat-dong.yml`) tự gửi một truy vấn **chỉ đọc**
vào Supabase lúc 8 giờ sáng mỗi ngày, nên không cần nhớ mở app nữa.

## Cài đặt một lần (khoảng 3 phút)

1. Mở Supabase > project của app > **Project Settings** > **API Keys**. Chép **Publishable key** (bắt đầu bằng `sb_publishable_`).
   Mở tiếp **Data API** và chép **Project URL** (dạng `https://xxxx.supabase.co`).
   (Hai giá trị này cũng chính là `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` trên Vercel.)
2. Mở GitHub > repo `pnco-mua-hang` > **Settings** > **Secrets and variables** > **Actions** > nút **New repository secret**.
3. Tạo secret thứ nhất: Name là `SUPABASE_URL`, Secret là Project URL. Bấm **Add secret**.
4. Tạo secret thứ hai: Name là `SUPABASE_PUBLISHABLE_KEY`, Secret là Publishable key. Bấm **Add secret**.
5. Chạy thử: GitHub > tab **Actions** > **Giữ Supabase hoạt động** > **Run workflow** > **Run workflow**.
   Sau vài giây thấy dấu tích xanh là xong.

## Nếu có lỗi

Nếu một lần chạy bị lỗi (dấu X đỏ), GitHub sẽ gửi email báo. Thường là do project đã bị tạm dừng
hoặc secret bị sai. Vào Supabase bấm **Restore project** (nếu bị dừng) hoặc sửa lại secret, rồi chạy thử lại.
