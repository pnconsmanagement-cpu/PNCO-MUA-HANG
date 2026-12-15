/** Hồ sơ đính kèm: Báo giá, Phiếu giao hàng (theo đơn), Catalogue (theo sản phẩm) */
export type LoaiHoSoDon = "bao_gia" | "giao_hang";
export type LoaiHoSo = LoaiHoSoDon | "catalogue";

export const TEN_HO_SO: Record<LoaiHoSo, string> = { bao_gia: "Báo giá", giao_hang: "Phiếu giao hàng", catalogue: "Catalogue" };

export const HO_SO: Record<LoaiHoSoDon, { ten: string; cotLink: "link_bao_gia" | "link_giao_hang"; cotSo: "so_tep_bao_gia" | "so_tep_giao_hang" }> = {
  bao_gia: { ten: "Báo giá", cotLink: "link_bao_gia", cotSo: "so_tep_bao_gia" },
  giao_hang: { ten: "Phiếu giao hàng", cotLink: "link_giao_hang", cotSo: "so_tep_giao_hang" },
};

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
