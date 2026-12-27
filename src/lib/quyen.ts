// Phân quyền theo từng trang: mỗi nhân viên có bảng tick Xem / Thêm / Sửa / Xóa.
// Phải khớp với supabase/nang-cap/05-phan-quyen.sql (database mới là nơi chặn thật sự).

export type HanhDong = "xem" | "them" | "sua" | "xoa";
export type TrangQuyen = "don_hang" | "chi_tieu" | "san_pham" | "doi_tac" | "du_an" | "danh_muc" | "ton_kho" | "bao_cao" | "tai_lieu" | "gia_sp" | "gia";
export type Quyen = Partial<Record<TrangQuyen, Partial<Record<HanhDong, boolean>>>>;

export const HANH_DONG: { ma: HanhDong; ten: string }[] = [
  { ma: "xem", ten: "Xem" },
  { ma: "them", ten: "Thêm" },
  { ma: "sua", ten: "Sửa" },
  { ma: "xoa", ten: "Xóa" },
];

/** Các trang có trong bảng tick. `co` = các ô có ý nghĩa với trang đó; `giaiThich` hiện dưới tên trang. */
export const CAC_TRANG: { ma: TrangQuyen; ten: string; co: HanhDong[]; giaiThich: Partial<Record<HanhDong, string>> }[] = [
  {
    ma: "don_hang",
    ten: "Đơn hàng",
    co: ["xem", "them", "sua", "xoa"],
    giaiThich: {
      them: "Lập đơn (sửa, hủy đơn của mình khi còn Đang trình)",
      xem: "Xem đơn của mọi người",
      sua: "Duyệt, sửa, hủy đơn đang trình của mọi người",
      xoa: "Xóa đơn của mọi người",
    },
  },
  {
    ma: "chi_tieu",
    ten: "Chi tiêu site",
    co: ["them"],
    giaiThich: { them: "Nhập chi tiêu của mình (chỉ thấy chi tiêu của mình; chỉ Admin thấy của mọi người)" },
  },
  { ma: "san_pham", ten: "Sản phẩm & vật tư", co: ["xem", "them", "sua", "xoa"], giaiThich: {} },
  {
    ma: "gia_sp",
    ten: "Đơn giá sản phẩm & vật tư",
    co: ["xem", "sua"],
    giaiThich: {
      xem: "Thấy giá nhập, giá bán ở trang Sản phẩm",
      sua: "Nhập, sửa đơn giá (cần thêm ô Thêm hoặc Sửa ở dòng Sản phẩm & vật tư)",
    },
  },
  { ma: "doi_tac", ten: "NCC / Khách hàng", co: ["xem", "them", "sua", "xoa"], giaiThich: {} },
  { ma: "du_an", ten: "Dự án", co: ["xem", "them", "sua", "xoa"], giaiThich: {} },
  { ma: "danh_muc", ten: "Danh mục", co: ["xem", "them", "sua"], giaiThich: { xem: "Nhóm hàng, kho, đơn vị, hạng mục chi" } },
  {
    ma: "ton_kho",
    ten: "Tồn kho",
    co: ["xem", "them", "sua", "xoa"],
    giaiThich: {
      xem: "Xem số tồn",
      them: "Tăng số tồn (nhập hàng vào kho, tồn đầu kỳ)",
      sua: "Giảm số tồn (kiểm kê thiếu)",
      xoa: "Đưa số tồn về 0",
    },
  },
  { ma: "bao_cao", ten: "Báo cáo & biểu đồ", co: ["xem"], giaiThich: {} },
  {
    ma: "tai_lieu",
    ten: "Tài liệu kỹ thuật & catalogue",
    co: ["xem", "them", "sua", "xoa"],
    giaiThich: { xem: "Xem, mở link catalogue / datasheet nhà sản xuất", them: "Thêm link mới" },
  },
  { ma: "gia", ten: "Giá trên đơn hàng", co: ["xem"], giaiThich: { xem: "Thấy đơn giá, thành tiền, tổng tiền khi lập và xem đơn" } },
];

function tao(bang: Partial<Record<TrangQuyen, HanhDong[]>>): Quyen {
  const q: Quyen = {};
  for (const t of CAC_TRANG) {
    const co = bang[t.ma] ?? [];
    q[t.ma] = Object.fromEntries(t.co.map((h) => [h, co.includes(h)]));
  }
  return q;
}
const TAT_CA: HanhDong[] = ["xem", "them", "sua", "xoa"];

/** Mẫu tick nhanh */
export const MAU_QUYEN: { ten: string; moTa: string; quyen: Quyen }[] = [
  {
    ten: "Nhân viên mua hàng",
    moTa: "Lập đơn, nhập chi tiêu của mình, thêm sản phẩm / NCC",
    quyen: tao({
      don_hang: ["them"],
      chi_tieu: ["them"],
      san_pham: ["xem", "them", "sua"],
      doi_tac: ["xem", "them", "sua"],
      du_an: ["xem"],
      ton_kho: ["xem"],
      bao_cao: ["xem"],
      tai_lieu: ["xem"],
    }),
  },
  {
    ten: "Quản lý",
    moTa: "Xem và duyệt mọi đơn; sửa danh mục, dự án",
    quyen: tao({
      don_hang: TAT_CA,
      chi_tieu: TAT_CA,
      san_pham: TAT_CA,
      doi_tac: TAT_CA,
      du_an: TAT_CA,
      danh_muc: TAT_CA,
      ton_kho: ["xem"],
      bao_cao: ["xem"],
      tai_lieu: TAT_CA,
    }),
  },
  {
    ten: "Kế toán",
    moTa: "Xem mọi đơn, chi tiêu và giá; nhập / sửa giá trên đơn",
    quyen: tao({
      don_hang: ["xem", "sua"],
      chi_tieu: ["xem", "sua"],
      san_pham: ["xem", "sua"],
      doi_tac: ["xem"],
      du_an: ["xem"],
      danh_muc: ["xem"],
      ton_kho: ["xem"],
      bao_cao: ["xem"],
      tai_lieu: ["xem"],
      gia_sp: ["xem", "sua"],
      gia: ["xem"],
    }),
  },
  {
    ten: "Chỉ xem",
    moTa: "Xem hết số liệu, không thêm / sửa / xóa gì",
    quyen: tao({
      don_hang: ["xem"],
      chi_tieu: ["xem"],
      san_pham: ["xem"],
      doi_tac: ["xem"],
      du_an: ["xem"],
      danh_muc: ["xem"],
      ton_kho: ["xem"],
      bao_cao: ["xem"],
      tai_lieu: ["xem"],
    }),
  },
];

/** Quyền của tài khoản chưa chạy nâng cấp 05 (giữ đúng cách cũ: nhân viên + ô "Phụ trách đơn") */
export function quyenCu(phuTrach: boolean): Quyen {
  const q = structuredClone(MAU_QUYEN[0].quyen);
  q.don_hang = { xem: phuTrach, them: true, sua: phuTrach, xoa: false };
  return q;
}

/**
 * Bảng quyền lưu trước khi có dòng "Đơn giá sản phẩm & vật tư": lúc đó ô "Giá" cho cả xem lẫn nhập giá vật tư,
 * nên giữ nguyên như vậy đến khi admin lưu lại bảng quyền của người đó.
 */
export function boSungGiaSp(q: Quyen): Quyen {
  if (q.gia_sp) return q;
  const cu = !!q.gia?.xem;
  return { ...q, gia_sp: { xem: cu, sua: cu } };
}

export function coQuyen(q: Quyen | null | undefined, trang: TrangQuyen, hd: HanhDong) {
  return !!q && !!boSungGiaSp(q)[trang]?.[hd];
}
