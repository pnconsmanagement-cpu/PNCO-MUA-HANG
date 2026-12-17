import type { Quyen } from "./quyen";

export type NhanVien = {
  id: string;
  tai_khoan: string;
  ho_ten: string;
  email: string | null;
  sdt: string | null;
  vai_tro: "admin" | "nhan_vien";
  phu_trach_don: boolean;
  /** bảng tick quyền từng trang (null khi database chưa chạy nâng cấp 05) */
  quyen?: Quyen | null;
  hoat_dong: boolean;
  created_at: string;
};

export type DanhMuc = { id: number; ten: string };
export type NhomCon = DanhMuc & { nhom_hang_id: number; thu_tu: number; hoat_dong: boolean };
export type ViTriKho = { id: number; ma: string; ten: string; dia_chi: string | null; hoat_dong: boolean; tinh_ton?: boolean };
// Chỉ Kho và Văn phòng tính tồn; hàng nhận tại dự án do đội dự án tự quản lý (file SQL 16)
export const tinhTon = (k: ViTriKho) => k.tinh_ton !== false;
export type HangMucChiTieu = DanhMuc & { thu_tu: number; hoat_dong: boolean };
export type NhomCon2 = DanhMuc & { nhom_con_id: number; thu_tu: number; hoat_dong: boolean };

export type LoaiDoiTac = "Nhà cung cấp" | "Khách hàng" | "Cả hai";
export type DoiTac = {
  id: number;
  ma: string;
  ten: string;
  ten_viet_tat: string | null;
  loai: LoaiDoiTac;
  mst: string | null;
  sdt: string | null;
  email: string | null;
  dia_chi: string | null;
  nguoi_lien_he: string | null;
  so_tai_khoan: string | null;
  ngan_hang: string | null;
  chu_tai_khoan: string | null;
  ghi_chu: string | null;
  hoat_dong: boolean;
  nguon: "tay" | "anh";
};

export type DuAn = {
  id: number;
  ma_du_an: string;
  ten_du_an: string;
  khach_hang_id: number;
  dia_chi_site: string | null;
  link_ban_do?: string | null;
  chi_huy_truong: string | null;
  ngay_bat_dau: string | null;
  ngay_ket_thuc: string | null;
  trang_thai: "Chuẩn bị" | "Đang thi công" | "Tạm dừng" | "Hoàn thành";
  ghi_chu: string | null;
};

export type SanPham = {
  id: number;
  ma_sp: string;
  ten_sp: string;
  nhom_hang_id: number;
  nhom_con_id: number | null;
  dvt_id: number;
  nhom_con2_id: number | null;
  thong_so: string | null;
  ma_hang_ncc: string | null;
  ncc_mac_dinh_id: number | null;
  gia_nhap_gan_nhat: number | null;
  gia_ban: number | null;
  ton_toi_thieu: number;
  hinh_anh: string | null;
  link_catalogue: string | null;
  trang_thai: "Đang dùng" | "Ngừng";
  nguon: "tay" | "anh";
  created_at: string;
};

export type HangMucDon = "Mua hàng" | "Bán hàng";
type TrangThaiHienThi = "Mới" | "Đang xử lý" | "Đã giao" | "Đã hủy";

export type DonHangView = {
  id: number;
  so_don: string;
  hang_muc: HangMucDon;
  doi_tac_id: number;
  vi_tri_kho_id: number;
  ngay_dat: string;
  han_giao: string | null;
  trang_thai: "Mới" | "Đang xử lý" | "Đã hủy";
  trang_thai_hien_thi: TrangThaiHienThi;
  nguoi_lap_id: string;
  nguoi_phu_trach_id: string | null;
  ngay_tiep_nhan: string | null;
  du_an_id: number | null;
  so_chung_tu_ncc: string | null;
  ghi_chu: string | null;
  noi_dung?: string | null;
  ten_sp_dau?: string | null;
  ds_san_pham?: string | null;
  so_mat_hang?: number | null;
  co_hop_dong?: boolean | null;
  link_hop_dong?: string | null;
  link_bao_gia?: string | null;
  link_giao_hang?: string | null;
  link_ho_so?: string | null;
  so_tep_ho_so?: number | null;
  trang_thai_thanh_toan?: string | null;
  ngay_thanh_toan?: string | null;
  so_tep_bao_gia?: number | null;
  so_tep_giao_hang?: number | null;
  so_tep_hop_dong?: number | null;
  so_phieu_in: string;
  ten_doi_tac: string;
  vi_tri_kho: string;
  nguoi_lap: string | null;
  nguoi_phu_trach: string | null;
  nam: number;
  thang: number;
  tien_hang: number;
  tien_vat: number;
  tong_thanh_toan: number;
};

/** Đơn này mua gì: nội dung đã ghi, không có thì tên hàng đầu + "và N mục khác" */
export function noiDungDon(x: Pick<DonHangView, "noi_dung" | "ten_sp_dau" | "so_mat_hang">): { text: string; tuDong: boolean } {
  if (x.noi_dung?.trim()) return { text: x.noi_dung.trim(), tuDong: false };
  if (!x.ten_sp_dau) return { text: "", tuDong: true };
  const n = (x.so_mat_hang ?? 1) - 1;
  return { text: n > 0 ? `${x.ten_sp_dau} và ${n} mục khác` : x.ten_sp_dau, tuDong: true };
}

export type TonKho = {
  vi_tri: string;
  ma_sp: string;
  ten_sp: string;
  nhom_hang: string;
  nhom_con: string | null;
  dvt: string;
  ton: number;
  sap_ve_tru_sap_giao: number;
  ton_toi_thieu: number;
};

export type ChiTieuView = {
  id: number;
  so_phieu: string;
  ngay: string;
  so_tien: number;
  nguoi_nhap_id: string;
  du_an_id: number;
  hang_muc_id: number;
  noi_dung: string | null;
  anh_bill: string[];
  ghi_chu: string | null;
  nam: number;
  thang: number;
  nguoi_nhap: string;
  hang_muc: string;
  ma_du_an: string;
  ten_du_an: string;
  khach_hang: string;
};

/** JSON nháp AI trả về khi đọc ảnh chứng từ */
export type KetQuaAi = {
  loai_chung_tu: string;
  ncc: {
    ten: string | null;
    mst: string | null;
    dia_chi: string | null;
    sdt: string | null;
    email: string | null;
    nguoi_lien_he: string | null;
    so_tai_khoan?: string | null;
    ngan_hang?: string | null;
    chu_tai_khoan?: string | null;
  } | null;
  so_chung_tu: string | null;
  ngay: string | null;
  san_pham: {
    ten: string;
    ma_ncc: string | null;
    thong_so: string | null;
    dvt: string | null;
    so_luong: number | null;
    don_gia: number | null;
    vat: number | null;
    nhom_goi_y: string | null;
  }[];
  tong_tien: number | null;
  noi_dung: string | null;
};
