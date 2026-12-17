# Lưu Báo giá / Hợp đồng / Biên bản giao nhận / Catalogue vào Google Drive

File thả vào app **chỉ lưu trên Google Drive**, không lưu trên Supabase (app chỉ ghi tên file, người tải, giờ tải và link Drive).

- Đơn hàng có 3 ô **Báo giá**, **Hợp đồng**, **BB giao nhận**; sản phẩm có ô **Catalogue**.
- Ô chưa có file: bấm vào mở cửa sổ kéo thả / chọn / Ctrl+V file. Ô đã có file (**N file**): bấm vào là **xem file luôn**; nút *Thêm / quản lý file* để thả thêm.
- Thư mục lưu: 4 thư mục admin đặt ở mục **12. Cài đặt** (chỉ admin thấy link, nhân viên chỉ thả file). Đơn hàng tự có thư mục con theo số đơn, VD `Báo giá / DH-151226-001 / DH-151226-001 - Bao gia NCC.pdf`.

Cần cài một script nhỏ vào tài khoản Google **một lần** (khoảng 5 phút). Chưa cài thì app chưa lưu file được.

## Bước 0: Chạy file nâng cấp database

Supabase → **SQL Editor** → chạy lần lượt (file nào đã chạy rồi thì bỏ qua, chạy lại cũng không sao):
- [`supabase/nang-cap/25-bao-gia-phieu-giao-hang.sql`](../supabase/nang-cap/25-bao-gia-phieu-giao-hang.sql)
- [`supabase/nang-cap/26-cai-dat-link-ho-so.sql`](../supabase/nang-cap/26-cai-dat-link-ho-so.sql)
- [`supabase/nang-cap/27-cai-dat-chi-admin.sql`](../supabase/nang-cap/27-cai-dat-chi-admin.sql)

## Bước 1: Tạo chuỗi bí mật

Nghĩ một chuỗi dài ngẫu nhiên, ví dụ `pnco-7f3K9q2mXv81LwZ0` (càng dài càng tốt, không dấu, không khoảng trắng). Chuỗi này dùng ở bước 2 và bước 3.

## Bước 2: Cài script vào Google

Dùng tài khoản Google **có quyền sửa** các thư mục Drive chứa hồ sơ (nên là tài khoản công ty).

1. Vào <https://script.google.com> → **Dự án mới** (New project).
2. Xóa hết nội dung có sẵn, dán toàn bộ file [`docs/google-drive/Code.gs`](google-drive/Code.gs).
3. Sửa dòng `const KHOA_BI_MAT = 'DAN_CHUOI_BI_MAT_VAO_DAY';` thành chuỗi bí mật ở bước 1. Bấm biểu tượng 💾 lưu.
4. Bấm **Triển khai (Deploy) → Tùy chọn triển khai mới (New deployment)**.
   - Bấm bánh răng ⚙ cạnh "Chọn loại" → **Ứng dụng web (Web app)**.
   - **Thực thi dưới dạng (Execute as):** *Tôi (Me)*.
   - **Người có quyền truy cập (Who has access):** *Bất kỳ ai (Anyone)*. (Script tự kiểm tra vé có chữ ký, người ngoài không ghi được.)
   - Bấm **Triển khai**, cho phép quyền truy cập Google Drive khi được hỏi (nếu báo "ứng dụng chưa được xác minh": bấm *Nâng cao → Đi tới ... (không an toàn)*, vì đây là script của chính anh/chị).
5. Copy **URL ứng dụng web** (dạng `https://script.google.com/macros/s/.../exec`). Mở URL này trên trình duyệt, thấy chữ *"Script Google Drive cho app PNCONs đang chạy (bản 3)"* là được.

> **Đã cài bản cũ rồi?** Dán lại toàn bộ `Code.gs` mới (giữ dòng chuỗi bí mật), rồi **Triển khai → Quản lý triển khai → ✏ → Phiên bản: Phiên bản mới → Triển khai**. URL giữ nguyên, không phải sửa Vercel.

## Bước 3: Khai báo cho app trên Vercel

Vercel → project → **Settings → Environment Variables**, thêm 2 biến:

| Biến | Giá trị |
|---|---|
| `GOOGLE_DRIVE_SCRIPT_URL` | URL ứng dụng web ở bước 2.5 |
| `GOOGLE_DRIVE_SCRIPT_SECRET` | Chuỗi bí mật ở bước 1 |

Tick cả 3 môi trường **Production, Preview, Development**, tên biến phải đúng y hệt (chữ hoa, gạch dưới). Rồi vào **Deployments → … → Redeploy** bản Production mới nhất để app nhận biến mới (thêm biến mà không Redeploy thì app vẫn báo *chưa cài script*).

App cũng cần biến `SUPABASE_SECRET_KEY` (đã có sẵn từ lúc cài app, dùng cho mục Nhân viên) để đọc link thư mục ở máy chủ.

## Bước 4: Đặt thư mục chung trong app

App → **12. Cài đặt** (chỉ admin thấy) → dán link 4 thư mục Google Drive (mở thư mục trên Drive rồi copy link trên thanh địa chỉ, dạng `drive.google.com/drive/folders/...`) → **Lưu cài đặt**. Trang này cũng báo script đã cài đúng chưa.

## Xem file

Xem file trong app dùng trang xem của Google Drive, nên người xem phải đăng nhập Google bằng tài khoản **được chia sẻ** thư mục đó. Chia sẻ 4 thư mục chung cho nhân viên cần xem (hoặc *Bất kỳ ai có đường liên kết*).

## Lưu ý

- Mỗi file tối đa khoảng 45 MB (giới hạn của script Google). File lớn hơn thì tải thẳng lên Drive.
- Bấm **Xóa file** trong app thì file trên Drive vào Thùng rác của Drive (khôi phục được trong 30 ngày).
- Đổi chuỗi bí mật thì sửa cả trong script và trên Vercel.
- OneDrive: app không lưu file vào OneDrive được; dán link OneDrive vào ô link riêng thì vẫn bấm **Mở** được.
