import { createHmac } from "node:crypto";
import { supabaseServer } from "@/lib/supabase/server";
import { HO_SO, idThuMucDrive, type LoaiHoSo } from "@/lib/ho-so";

// Cấp "vé" ngắn hạn để trình duyệt gửi file thẳng tới script Google Drive (Apps Script) của công ty.
// Vé = chữ ký HMAC(thư mục | hạn) bằng khóa bí mật chỉ server và script biết,
// nên người dùng chỉ ghi được vào thư mục của đơn / sản phẩm mà họ được phép, trong 10 phút.
// Chưa cấu hình GOOGLE_DRIVE_SCRIPT_URL / GOOGLE_DRIVE_SCRIPT_SECRET thì trả { bat: false } (file chỉ lưu trong app).

export async function POST(req: Request) {
  const url = process.env.GOOGLE_DRIVE_SCRIPT_URL?.trim();
  const bi = process.env.GOOGLE_DRIVE_SCRIPT_SECRET?.trim();
  if (!url || !bi) return Response.json({ bat: false });

  const db = await supabaseServer();
  const { data: auth } = await db.auth.getClaims();
  if (!auth?.claims) return Response.json({ loi: "Bạn cần đăng nhập" }, { status: 401 });

  const b = (await req.json().catch(() => ({}))) as { id?: number; loai?: LoaiHoSo };
  if (!b.id || !b.loai) return Response.json({ loi: "Thiếu thông tin" }, { status: 400 });

  // đọc bằng phiên của người dùng (RLS): không xem được đơn / sản phẩm thì không có vé
  let link: string | null = null;
  if (b.loai === "catalogue") {
    const { data: coQuyen } = await db.rpc("co_quyen", { p_trang: "san_pham", p_hd: "them" });
    const { data: coSua } = await db.rpc("co_quyen", { p_trang: "san_pham", p_hd: "sua" });
    if (!coQuyen && !coSua) return Response.json({ loi: "Bạn không có quyền thêm catalogue" }, { status: 403 });
    const { data: sp } = await db.from("san_pham").select("link_catalogue").eq("id", b.id).maybeSingle();
    if (!sp) return Response.json({ loi: "Không tìm thấy sản phẩm" }, { status: 404 });
    link = sp.link_catalogue;
  } else {
    const ho = HO_SO[b.loai];
    if (!ho) return Response.json({ loi: "Loại hồ sơ không hợp lệ" }, { status: 400 });
    const { data: don } = await db.from("don_hang").select(ho.cotLink).eq("id", b.id).maybeSingle();
    if (!don) return Response.json({ loi: "Không tìm thấy đơn hoặc bạn không có quyền" }, { status: 403 });
    link = (don as Record<string, string | null>)[ho.cotLink];
  }
  const thuMuc = idThuMucDrive(link);
  if (!thuMuc) return Response.json({ bat: true, thuMuc: null });

  const han = Date.now() + 10 * 60 * 1000;
  const ve = createHmac("sha256", bi).update(`${thuMuc}|${han}`).digest("hex");
  return Response.json({ bat: true, url, thuMuc, han, ve });
}
