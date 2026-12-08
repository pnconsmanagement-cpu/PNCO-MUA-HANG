# Hướng dẫn cài đặt app PNCONs (Supabase + Vercel)

Làm lần lượt từ trên xuống. Chỉ cần làm **một lần**. Không cần cài gì lên máy tính.

---

## Phần 1. Tạo database trên Supabase (khoảng 10 phút)

### Bước 1. Tạo project
1. Vào https://supabase.com, bấm **Start your project**, đăng nhập bằng tài khoản GitHub (cùng tài khoản đang giữ repo `PNCO-MUA-HANG`).
2. Bấm **New project**.
   - **Name:** `pnco-mua-hang`
   - **Database Password:** bấm *Generate a password*, **chép lại và cất kỹ**.
   - **Region:** chọn **Southeast Asia (Singapore)** cho nhanh.
3. Bấm **Create new project**, chờ khoảng 1–2 phút.

### Bước 2. Chạy file cài đặt database
1. Mở file [`supabase/setup.sql`](../supabase/setup.sql) trên GitHub, bấm nút **Copy raw file** (biểu tượng 2 tờ giấy, góc trên bên phải khung code).
2. Trong Supabase, menu trái chọn **SQL Editor** → **New query**.
3. Dán toàn bộ nội dung, bấm **Run** (hoặc Ctrl + Enter).
4. Thấy dòng **Success. No rows returned** là xong.
   - Nếu Supabase hỏi xác nhận vì có lệnh tạo trigger / policy, bấm **Run this query**.
   - Chỉ chạy **1 lần**. Chạy lần 2 sẽ báo lỗi "already exists", không sao, bỏ qua.

File này tạo sẵn: các bảng, phân quyền (nhân viên chỉ thấy đơn của mình), nhóm hàng Cơ Khí / Điện / Tự Động Hóa / PCCC, 2 vị trí kho (Kho, Văn phòng), đơn vị tính, hạng mục chi tiêu, kho lưu ảnh `chung-tu` và `chi-tieu`.

### Bước 3. Tắt tự đăng ký (để người lạ không tự tạo tài khoản)
1. Menu trái **Authentication** → **Sign In / Providers**.
2. Ở mục **User Signups**, **tắt** *Allow new users to sign up*. Bấm **Save changes**.

Tài khoản nhân viên sau này do admin tạo trong app, không bị ảnh hưởng.

### Bước 4. Tạo tài khoản admin đầu tiên
1. **Authentication** → **Users** → **Add user** → **Create new user**.
2. Nhập email và mật khẩu của anh/chị, **tick "Auto Confirm User"**, bấm **Create user**.
3. Tài khoản **đầu tiên** được tạo sau khi chạy file SQL **tự động là admin**.

### Bước 5. Lấy địa chỉ và khóa kết nối
Mở 1 file ghi chú để dán 3 thứ sau:
1. **Project URL**: bấm nút **Connect** ở trên cùng (hoặc **Project Settings → Data API**), chép dòng dạng `https://abcdxyz.supabase.co`.
2. **Publishable key**: **Project Settings → API Keys**, chép khóa bắt đầu bằng `sb_publishable_...`.
3. **Secret key**: cùng trang, mục **Secret keys**, bấm hiện và chép khóa `sb_secret_...`.
   **Khóa này như chìa khóa két, không gửi cho ai, không dán vào Zalo / email.**

> Nếu trang chỉ có tab *Legacy API keys*: dùng **anon public** thay cho Publishable key, **service_role** thay cho Secret key. App chạy được với cả hai loại.

---

## Phần 2. (Không bắt buộc) Khóa AI để chụp ảnh đọc thông tin

Tính năng "Chụp ảnh để AI đọc" (báo giá NCC, danh thiếp, hóa đơn, bill) dùng Claude của Anthropic.

1. Vào https://console.anthropic.com, đăng ký tài khoản, nạp tiền (Billing). Mỗi ảnh tốn khoảng vài trăm đồng đến 1.000đ.
2. **API Keys** → **Create Key**, đặt tên `pnco-app`, chép khóa `sk-ant-...`.

Bỏ qua phần này thì app vẫn chạy, chỉ là nút chụp ảnh sẽ báo "chưa cài khóa" và mọi người nhập tay.

---

## Phần 3. Đưa app lên mạng bằng Vercel (khoảng 5 phút)

1. Vào https://vercel.com, **Sign Up / Log in with GitHub** (cùng tài khoản GitHub).
2. Bấm **Add New… → Project**. Trong danh sách repo, chọn **PNCO-MUA-HANG** → **Import**.
   (Không thấy repo: bấm *Adjust GitHub App Permissions* và cho Vercel truy cập repo này.)
3. Mở mục **Environment Variables**, thêm từng dòng (Key ở ô trái, Value ở ô phải):

| Key | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL ở Bước 5 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key ở Bước 5 |
| `SUPABASE_SECRET_KEY` | Secret key ở Bước 5 |
| `ANTHROPIC_API_KEY` | Khóa `sk-ant-...` ở Phần 2 (bỏ trống nếu chưa dùng) |

4. Bấm **Deploy**, chờ 1–2 phút. Xong sẽ có địa chỉ dạng `https://pnco-mua-hang.vercel.app`.
5. (Nên làm) Quay lại Supabase → **Authentication → URL Configuration** → **Site URL**, dán địa chỉ Vercel ở trên, bấm Save.

Sau này mỗi lần code trên GitHub nhánh `main` được cập nhật, Vercel tự đưa bản mới lên.
Thêm / đổi khóa sau khi đã Deploy: Vercel → Project → **Settings → Environment Variables**, sửa xong vào tab **Deployments** bấm **Redeploy**.

---

## Phần 4. Bắt đầu dùng

1. Mở địa chỉ Vercel, đăng nhập bằng email admin ở Bước 4.
2. **Nhân viên → Thêm nhân viên**: nhập họ tên, **tài khoản** (vd `an.nguyen`), mật khẩu ban đầu. Gửi tài khoản + mật khẩu cho nhân viên. Nhân viên đăng nhập bằng tên tài khoản, không cần email.
   - Tick **"Được tiếp nhận / xử lý đơn"** cho người được duyệt đơn của mọi người.
3. **Danh mục**: thêm nhóm con (Ống, Valve, Dây cáp...), đổi tên kho nếu cần.
4. **NCC / Khách hàng** → thêm khách hàng; **Dự án** → thêm công trình cho khách hàng.
5. Bắt đầu tạo đơn và nhập chi tiêu.

**Cài lên điện thoại:** mở địa chỉ app bằng Chrome (Android) và bấm **Cài ngay** trên dải xanh, hoặc menu ⋮ → *Thêm vào màn hình chính*. iPhone: mở bằng Safari → nút Chia sẻ → *Thêm vào MH chính*.

---

## Câu hỏi thường gặp

**Đăng nhập báo "Tài khoản chưa được kích hoạt"?**
Tài khoản được tạo **trước** khi chạy file SQL nên chưa có hồ sơ. Vào Supabase → SQL Editor chạy (thay email):
```sql
insert into nhan_vien (id, tai_khoan, ho_ten, email, vai_tro)
select id, split_part(email,'@',1), email, email, 'admin' from auth.users where email = 'email-cua-ban@gmail.com';
```

**Nút "Thêm nhân viên" báo lỗi `SUPABASE_SECRET_KEY`?**
Chưa thêm Secret key trên Vercel, hoặc thêm rồi nhưng chưa Redeploy.

**Đơn khi nào thành "Đã giao"?**
Sau khi được Tiếp nhận, đơn ở "Đang xử lý". Từ ngày **sau** ngày giao hàng, đơn tự hiện "Đã giao" và được cộng / trừ vào tồn kho. Hàng giao trễ: người phụ trách bấm **Dời ngày giao**.

**Nhân viên nghỉ việc?**
Nhân viên → bấm vào chữ "Đang hoạt động" để khóa. Dữ liệu cũ vẫn giữ nguyên.
