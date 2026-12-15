# Tự lưu Báo giá / Phiếu giao hàng vào Google Drive

Mỗi đơn hàng có 2 cột **Báo giá** và **Phiếu GH**. Bấm vào ô sẽ mở cửa sổ:

- Ô **link thư mục** Google Drive / OneDrive (bấm **Mở** để vào thư mục).
- Vùng **kéo thả / dán (Ctrl+V)** file. File luôn được lưu 1 bản trong app, gắn với đơn, ai tải lúc nào đều ghi lại.

Nếu link là **thư mục Google Drive**, app chép thêm file vào đúng thư mục đó. Việc này cần cài một script nhỏ vào tài khoản Google **một lần** (khoảng 5 phút). Chưa cài thì app vẫn chạy bình thường, file chỉ nằm trong app.

> OneDrive: app chỉ lưu link để bấm mở; file nằm trong app. Muốn tự chép sang OneDrive phải đăng ký ứng dụng với Microsoft (làm sau nếu cần).

## Bước 0: Chạy file nâng cấp database

Supabase → **SQL Editor** → dán toàn bộ [`supabase/nang-cap/25-bao-gia-phieu-giao-hang.sql`](../supabase/nang-cap/25-bao-gia-phieu-giao-hang.sql) → **Run**.

## Bước 1: Tạo chuỗi bí mật

Nghĩ một chuỗi dài ngẫu nhiên, ví dụ `pnco-7f3K9q2mXv81LwZ0` (càng dài càng tốt, không dấu, không khoảng trắng). Chuỗi này dùng ở bước 2 và bước 3.

## Bước 2: Cài script vào Google

Dùng tài khoản Google **có quyền sửa** các thư mục Drive chứa báo giá / phiếu giao hàng (nên là tài khoản công ty).

1. Vào <https://script.google.com> → **Dự án mới** (New project).
2. Xóa hết nội dung có sẵn, dán toàn bộ file [`docs/google-drive/Code.gs`](google-drive/Code.gs).
3. Sửa dòng `const KHOA_BI_MAT = 'DAN_CHUOI_BI_MAT_VAO_DAY';` thành chuỗi bí mật ở bước 1. Bấm biểu tượng 💾 lưu.
4. Bấm **Triển khai (Deploy) → Tùy chọn triển khai mới (New deployment)**.
   - Bấm bánh răng ⚙ cạnh "Chọn loại" → **Ứng dụng web (Web app)**.
   - **Thực thi dưới dạng (Execute as):** *Tôi (Me)*.
   - **Người có quyền truy cập (Who has access):** *Bất kỳ ai (Anyone)*. (Script tự kiểm tra vé có chữ ký, người ngoài không ghi được.)
   - Bấm **Triển khai**, cho phép quyền truy cập Google Drive khi được hỏi (nếu báo "ứng dụng chưa được xác minh": bấm *Nâng cao → Đi tới ... (không an toàn)*, vì đây là script của chính anh/chị).
5. Copy **URL ứng dụng web** (dạng `https://script.google.com/macros/s/.../exec`). Mở URL này trên trình duyệt, thấy chữ *"Script Google Drive cho app PNCONs đang chạy"* là được.

## Bước 3: Khai báo cho app trên Vercel

Vercel → project → **Settings → Environment Variables**, thêm 2 biến:

| Biến | Giá trị |
|---|---|
| `GOOGLE_DRIVE_SCRIPT_URL` | URL ứng dụng web ở bước 2.5 |
| `GOOGLE_DRIVE_SCRIPT_SECRET` | Chuỗi bí mật ở bước 1 |

Rồi vào **Deployments → … → Redeploy** để app nhận biến mới.

## Dùng thế nào

1. Bảng đơn hàng → bấm ô **Báo giá** (hoặc **Phiếu GH**) của đơn.
2. Dán link **thư mục** Google Drive (mở thư mục trên Drive rồi copy link trên thanh địa chỉ, dạng `drive.google.com/drive/folders/...`) → **Lưu**.
3. Kéo thả file vào vùng bên dưới, hoặc bấm để chọn file, hoặc Ctrl+V để dán ảnh chụp màn hình.
4. File hiện trong danh sách, có nhãn **Drive** là đã chép sang Drive. Tên file trên Drive có số đơn ở đầu, VD `DH-151226-001 - Bao gia NCC.pdf`.

Ô trong bảng: **xanh lá "N file"** là đã có file; **xanh dương "Link"** là mới có link chưa có file; **"Thêm"** là chưa có gì.

## Lưu ý

- Sửa script sau này: phải **Triển khai → Quản lý triển khai → ✏ → Phiên bản mới** thì mới có hiệu lực (URL giữ nguyên).
- Đổi chuỗi bí mật thì sửa cả trong script và trên Vercel.
- Xóa file trong app không xóa bản trên Drive.
