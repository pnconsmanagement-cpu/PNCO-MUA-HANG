import { fmtSo } from "@/lib/format";

export type VatTuTin = { ten: string; thong_so?: string | null; so_luong: number; dvt?: string | null };
export type TinZalo = { so_don: string; noi_dung?: string | null; vat_tu: VatTuTin[] };

/** Gộp xuống dòng / khoảng trắng thừa để mỗi vật tư nằm gọn 1 dòng trong tin */
const gon = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/** Soạn tin nhắn Zalo báo đơn hàng. Không ghi giá: tin thường gửi vào nhóm có người không được xem giá. */
export function soanTinZalo({ so_don, noi_dung, vat_tu }: TinZalo): string {
  return [
    `1. Mã đơn hàng: ${so_don}`,
    `2. Nội dung đơn hàng: ${gon(noi_dung) || "(chưa ghi)"}`,
    "3. Vật tư trong đơn hàng:",
    ...vat_tu.map((v) => `- ${[gon(v.ten), gon(v.thong_so)].filter(Boolean).join(" – ")}: ${[fmtSo(v.so_luong), gon(v.dvt)].filter(Boolean).join(" ")}`),
  ].join("\n");
}
