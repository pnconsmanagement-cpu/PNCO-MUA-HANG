# PNCONs – Quản lý mua bán & kho

Web app quản lý đơn mua / đơn bán, phiếu nhập / xuất, tồn kho, nhà cung cấp, khách hàng, dự án và chi tiêu tại công trình. Chạy trên **Supabase** (database, đăng nhập, lưu ảnh) và **Vercel** (web). Dùng được trên máy tính và điện thoại (cài như app).

## Tính năng

| Màn hình | Nội dung |
|---|---|
| Tổng quan | Đơn mới chờ tiếp nhận, đơn đang xử lý, chi tiêu tháng này, hàng dưới tồn tối thiểu, đơn gần đây |
| Đơn hàng | Tab Mua / Bán; lọc theo thời gian, nhân viên, trạng thái, dự án; xem dạng Thẻ hoặc Bảng; xuất Excel |
| Tạo / sửa đơn | Đầu đơn và các dòng hàng trên **một màn hình**; chụp báo giá NCC để AI điền sẵn NCC và từng dòng hàng |
| Trạng thái đơn | **Mới** (nhân viên lập) → **Đang xử lý** (admin / người phụ trách bấm Tiếp nhận, chốt ngày giao) → **Đã giao** tự động khi qua ngày giao. Có thể Hủy hoặc Dời ngày giao |
| Tin nhắn Zalo | Lưu đơn mới xong tự hiện tin đã soạn (mã đơn, nội dung, vật tư + số lượng, không có giá): điện thoại bấm Gửi qua Zalo, máy tính bấm Copy và mở Zalo rồi dán. Đơn cũ có nút **Tin Zalo** |
| Phiếu nhập / xuất | In khổ A4 từ đơn Mua (phiếu nhập kho) / đơn Bán (phiếu xuất kho), có số tiền bằng chữ |
| Tồn kho | Theo Kho / Văn phòng; đơn Mua đã giao cộng, đơn Bán đã giao trừ; cảnh báo dưới tồn tối thiểu |
| Sản phẩm & vật tư | Nhóm Cơ Khí, Điện, Tự Động Hóa, PCCC và nhóm con; nhập tay hoặc chụp ảnh (nhập nhiều sản phẩm một lần) |
| NCC / Khách hàng | Nhập tay hoặc chụp danh thiếp / hóa đơn để AI đọc |
| Dự án | Công trình gắn với khách hàng; tổng mua hàng và chi tiêu site của từng dự án |
| Chi tiêu site | Cây Năm > Tháng > Nhân viên có tổng tiền; bảng nhóm theo hạng mục có ảnh bill; chụp bill bằng điện thoại |
| Báo cáo | Chi tiêu theo tháng, hạng mục, nhân viên, dự án, khách hàng; mua / bán theo tháng, NCC, khách, nhân viên, dự án |
| Nhân viên (admin) | Tạo tài khoản không giới hạn, đặt lại mật khẩu, khóa tài khoản, cấp quyền admin / phụ trách đơn |
| Danh mục (admin) | Nhóm hàng, nhóm con, vị trí kho, hạng mục chi tiêu, đơn vị tính |

**Phân quyền** (kiểm tra ngay trong database, không chỉ ở giao diện):
- Nhân viên chỉ thấy đơn hàng và chi tiêu **của chính mình**.
- Admin thấy tất cả, lọc theo thời gian và nhân viên.
- Người được tick "Phụ trách đơn" thấy và tiếp nhận đơn của mọi người.
- Sản phẩm, NCC, khách hàng, dự án, tồn kho: mọi người cùng xem.

---

## Hướng dẫn cài đặt (làm 1 lần, khoảng 20 phút)

Xem hướng dẫn chi tiết từng bước ở [docs/HUONG_DAN_CAI_DAT.md](docs/HUONG_DAN_CAI_DAT.md). Tóm tắt:

1. Tạo project trên [supabase.com](https://supabase.com).
2. Mở **SQL Editor**, dán toàn bộ file [`supabase/setup.sql`](supabase/setup.sql), bấm **Run**.
3. Tắt tự đăng ký: **Authentication → Sign In / Providers → tắt "Allow new users to sign up"**.
4. Tạo tài khoản admin đầu tiên: **Authentication → Users → Add user → Create new user** (tick Auto Confirm). Tài khoản đầu tiên tự là admin.
5. Lấy URL và các khóa ở **Project Settings → API Keys**.
6. Vào [vercel.com](https://vercel.com), Import repo này, thêm biến môi trường (bảng dưới), bấm Deploy.

| Biến môi trường | Lấy ở đâu |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → nút **Connect** (hoặc Project Settings → Data API) → Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API Keys → Publishable key (`sb_publishable_...`) |
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys → Secret key (`sb_secret_...`). **Không chia sẻ** |
| `ANTHROPIC_API_KEY` | [console.anthropic.com](https://console.anthropic.com) → API Keys. Không bắt buộc: bỏ trống thì tắt chụp ảnh để AI đọc, nhập tay vẫn dùng bình thường |

## Chạy trên máy (cho lập trình viên)

```bash
cp .env.example .env.local   # điền các khóa ở trên
npm install
npm run dev                  # mở http://localhost:3000
```

## Cấu trúc

```
supabase/setup.sql         Toàn bộ database: bảng, view, phân quyền RLS, sinh số tự động, kho ảnh
src/app/(app)/...          Các màn hình (Tổng quan, Đơn hàng, Tồn kho, ...)
src/app/api/doc-anh        Đọc ảnh chứng từ bằng Claude (chạy ở server, khóa API không lộ ra trình duyệt)
src/app/api/nhan-vien      Admin tạo tài khoản / đổi mật khẩu / khóa nhân viên
src/components             Giao diện dùng chung (menu, bảng, form NCC, form sản phẩm, nút chụp ảnh)
src/proxy.ts               Chuyển về trang đăng nhập khi chưa đăng nhập
```

Số tự sinh: đơn mua `DH-081226-001`, đơn bán `DB-081226-001` (DH + ngày đặt ddmmyy + số thứ tự trong ngày), phiếu in `PN-...` / `PX-...`, NCC `NCC0001`, khách hàng `KH0001`, dự án `DA0001`, sản phẩm `PNCO0001`.
