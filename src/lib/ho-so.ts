/** Hồ sơ đính kèm: Báo giá, Hợp đồng, Biên bản giao nhận, Hồ sơ (CO/CQ, kiểm định...) (theo đơn), Catalogue (theo sản phẩm).
 *  File chỉ lưu trên Google Drive (qua script Google của công ty), app chỉ giữ tên file + link Drive. */
export type LoaiHoSoDon = "bao_gia" | "hop_dong" | "giao_hang" | "ho_so";
export type LoaiHoSo = LoaiHoSoDon | "catalogue";

export const TEN_HO_SO: Record<LoaiHoSo, string> = { bao_gia: "Báo giá", hop_dong: "Hợp đồng", giao_hang: "Biên bản giao nhận", ho_so: "Hồ sơ đính kèm", catalogue: "Catalogue" };

/** Khóa trong bảng cai_dat: link thư mục Drive mặc định của từng loại */
export const KHOA_CAI_DAT: Record<LoaiHoSo, string> = { bao_gia: "link_bao_gia", hop_dong: "link_hop_dong", giao_hang: "link_giao_hang", ho_so: "link_ho_so", catalogue: "link_catalogue" };

type CotLink = "link_bao_gia" | "link_hop_dong" | "link_giao_hang" | "link_ho_so";
type CotSo = "so_tep_bao_gia" | "so_tep_hop_dong" | "so_tep_giao_hang" | "so_tep_ho_so";
export const HO_SO: Record<LoaiHoSoDon, { ten: string; cotLink: CotLink; cotSo: CotSo }> = {
  bao_gia: { ten: "Báo giá", cotLink: "link_bao_gia", cotSo: "so_tep_bao_gia" },
  hop_dong: { ten: "Hợp đồng", cotLink: "link_hop_dong", cotSo: "so_tep_hop_dong" },
  giao_hang: { ten: "Biên bản giao nhận", cotLink: "link_giao_hang", cotSo: "so_tep_giao_hang" },
  ho_so: { ten: "Hồ sơ đính kèm", cotLink: "link_ho_so", cotSo: "so_tep_ho_so" },
};

/** Trạng thái thanh toán của đơn (cột don_hang.trang_thai_thanh_toan) */
export const TRANG_THAI_THANH_TOAN = ["Chưa thanh toán", "Tạm ứng", "Đã thanh toán"] as const;
export type TrangThaiThanhToan = (typeof TRANG_THAI_THANH_TOAN)[number];

/** ID file Google Drive trong link (drive.google.com/file/d/<id>/..., ?id=<id>) */
export function idFileDrive(link: string | null | undefined): string | null {
  const m = (link ?? "").match(/\/d\/([A-Za-z0-9_-]{10,})/) ?? (link ?? "").match(/[?&]id=([A-Za-z0-9_-]{10,})/);
  return m ? m[1] : null;
}

/** 1 file đính kèm (bảng tep_don_hang hoặc tep_san_pham) */
export type TepDonHang = {
  id: number;
  ten_file: string;
  kich_thuoc: number | null;
  mime: string | null;
  storage_path: string | null;
  drive_url: string | null;
  nguoi_tai_id: string | null;
  created_at: string;
};

/** Link thư mục là của dịch vụ nào */
export function loaiLink(link: string | null | undefined): "drive" | "onedrive" | "khac" | null {
  const t = (link ?? "").trim().toLowerCase();
  if (!t) return null;
  if (t.includes("drive.google.com") || t.includes("docs.google.com")) return "drive";
  if (t.includes("onedrive") || t.includes("1drv.ms") || t.includes("sharepoint.com")) return "onedrive";
  return "khac";
}

/** ID thư mục Google Drive trong link (drive/folders/<id>, drive/u/0/folders/<id>, ?id=<id>). Link file thì trả null. */
export function idThuMucDrive(link: string | null | undefined): string | null {
  const t = (link ?? "").trim();
  if (loaiLink(t) !== "drive") return null;
  const m = t.match(/\/folders\/([A-Za-z0-9_-]{10,})/) ?? (t.includes("/file/") ? null : t.match(/[?&]id=([A-Za-z0-9_-]{10,})/));
  return m ? m[1] : null;
}

/** Tên file an toàn cho kho lưu trữ (bỏ dấu, bỏ ký tự lạ), giữ đuôi file */
export function tenFileLuu(ten: string) {
  const sach = ten
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|-+$/g, "");
  return (sach || "file").slice(-120);
}

export function fmtDungLuong(n: number | null | undefined) {
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
