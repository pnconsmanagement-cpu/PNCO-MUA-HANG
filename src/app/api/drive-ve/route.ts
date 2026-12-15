import { createHmac } from "node:crypto";
import { supabaseServer } from "@/lib/supabase/server";
import { HO_SO, idFileDrive, idThuMucDrive, KHOA_CAI_DAT, type LoaiHoSo } from "@/lib/ho-so";

// Cấp "vé" ngắn hạn để trình duyệt gửi file thẳng tới script Google Drive (Apps Script) của công ty.
// File KHÔNG đi qua / lưu trên Supabase. Vé = chữ ký HMAC(thư mục | thư mục con | hạn) bằng khóa bí mật
// chỉ server và script biết, nên người dùng chỉ ghi được vào thư mục của đơn / sản phẩm mà họ được phép, trong 10 phút.
//
// Thư mục đích: link thư mục riêng của đơn / sản phẩm (nếu có), không thì link mặc định trong Cài đặt;
// đơn hàng dùng thư mục mặc định thì script tự tạo thư mục con theo số đơn.

const cauHinh = () => ({ url: process.env.GOOGLE_DRIVE_SCRIPT_URL?.trim(), bi: process.env.GOOGLE_DRIVE_SCRIPT_SECRET?.trim() });

/** Đã cài script Google Drive chưa (để trang Cài đặt / cửa sổ hồ sơ báo) */
export async function GET() {
  const { url, bi } = cauHinh();
  return Response.json({ bat: !!(url && bi) });
}

export async function POST(req: Request) {
  const { url, bi } = cauHinh();
  if (!url || !bi) return Response.json({ bat: false });

  const db = await supabaseServer();
  const { data: auth } = await db.auth.getClaims();
  if (!auth?.claims) return Response.json({ loi: "Bạn cần đăng nhập" }, { status: 401 });

  const b = (await req.json().catch(() => ({}))) as { id?: number; loai?: LoaiHoSo; xoa_tep?: number };

  // Vé xóa file: chỉ người tải lên hoặc người có quyền Xóa (đơn / sản phẩm). File vào Thùng rác Drive (khôi phục được 30 ngày).
  if (b.xoa_tep && b.loai) {
    const catalogue = b.loai === "catalogue";
    const { data: tep } = await db.from(catalogue ? "tep_san_pham" : "tep_don_hang").select("drive_url, nguoi_tai_id").eq("id", b.xoa_tep).maybeSingle();
    if (!tep) return Response.json({ loi: "Không tìm thấy file" }, { status: 404 });
    const { data: coXoa } = await db.rpc("co_quyen", { p_trang: catalogue ? "san_pham" : "don_hang", p_hd: "xoa" });
    if (tep.nguoi_tai_id !== auth.claims.sub && !coXoa) return Response.json({ loi: "Bạn không có quyền xóa file này" }, { status: 403 });
    const idFile = idFileDrive(tep.drive_url);
    if (!idFile) return Response.json({ bat: true, idFile: null });
    const han = Date.now() + 10 * 60 * 1000;
    const ve = createHmac("sha256", bi).update(`xoa|${idFile}|${han}`).digest("hex");
    return Response.json({ bat: true, url, idFile, han, ve });
  }

  if (!b.id || !b.loai || !KHOA_CAI_DAT[b.loai]) return Response.json({ loi: "Thiếu thông tin" }, { status: 400 });

  // đọc bằng phiên của người dùng (RLS): không xem được đơn / sản phẩm thì không có vé
  let link: string | null = null;
  let ma = "";
  if (b.loai === "catalogue") {
    const [{ data: them }, { data: sua }] = await Promise.all([
      db.rpc("co_quyen", { p_trang: "san_pham", p_hd: "them" }),
      db.rpc("co_quyen", { p_trang: "san_pham", p_hd: "sua" }),
    ]);
    if (!them && !sua) return Response.json({ loi: "Bạn không có quyền thêm catalogue" }, { status: 403 });
    const { data: sp } = await db.from("san_pham").select("link_catalogue").eq("id", b.id).maybeSingle();
    if (!sp) return Response.json({ loi: "Không tìm thấy sản phẩm" }, { status: 404 });
    link = sp.link_catalogue;
  } else {
    const ho = HO_SO[b.loai];
    const { data: don } = await db.from("don_hang").select(`so_don, ${ho.cotLink}`).eq("id", b.id).maybeSingle();
    if (!don) return Response.json({ loi: "Không tìm thấy đơn hoặc bạn không có quyền" }, { status: 403 });
    const d = don as unknown as Record<string, string | null>;
    link = d[ho.cotLink];
    ma = d.so_don ?? "";
  }

  let thuMuc = idThuMucDrive(link);
  let thuMucCon = "";
  if (!thuMuc) {
    const { data: cd } = await db.from("cai_dat").select("gia_tri").eq("khoa", KHOA_CAI_DAT[b.loai]).maybeSingle();
    thuMuc = idThuMucDrive(cd?.gia_tri);
    if (thuMuc && b.loai !== "catalogue") thuMucCon = ma; // mỗi đơn 1 thư mục con trong thư mục chung
  }
  if (!thuMuc) return Response.json({ bat: true, thuMuc: null });

  const han = Date.now() + 10 * 60 * 1000;
  const ve = createHmac("sha256", bi).update(`${thuMuc}|${thuMucCon}|${han}`).digest("hex");
  return Response.json({ bat: true, url, thuMuc, thuMucCon, han, ve });
}
