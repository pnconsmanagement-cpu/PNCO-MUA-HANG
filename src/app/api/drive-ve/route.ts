import { createHmac } from "node:crypto";
import { supabaseServer } from "@/lib/supabase/server";
import { HO_SO, idThuMucDrive, type LoaiHoSo } from "@/lib/ho-so";

// Cấp "vé" ngắn hạn để trình duyệt gửi file thẳng tới script Google Drive (Apps Script) của công ty.
// Vé = chữ ký HMAC(thư mục | hạn) bằng khóa bí mật chỉ server và script biết,
// nên người dùng chỉ ghi được vào thư mục của đơn mà họ được xem, trong 10 phút.
// Chưa cấu hình GOOGLE_DRIVE_SCRIPT_URL / GOOGLE_DRIVE_SCRIPT_SECRET thì trả { bat: false } (file chỉ lưu trong app).

export async function POST(req: Request) {
  const url = process.env.GOOGLE_DRIVE_SCRIPT_URL?.trim();
  const bi = process.env.GOOGLE_DRIVE_SCRIPT_SECRET?.trim();
  if (!url || !bi) return Response.json({ bat: false });

  const db = await supabaseServer();
  const { data: auth } = await db.auth.getClaims();
  if (!auth?.claims) return Response.json({ loi: "Bạn cần đăng nhập" }, { status: 401 });

  const b = (await req.json().catch(() => ({}))) as { don_hang_id?: number; loai?: LoaiHoSo };
  const ho = b.loai && HO_SO[b.loai];
  if (!ho || !b.don_hang_id) return Response.json({ loi: "Thiếu thông tin đơn" }, { status: 400 });

  // đọc bằng phiên của người dùng: không xem được đơn thì không có vé
  const { data: don } = await db.from("don_hang").select(`so_don, ${ho.cotLink}`).eq("id", b.don_hang_id).maybeSingle();
  if (!don) return Response.json({ loi: "Không tìm thấy đơn hoặc bạn không có quyền" }, { status: 403 });
  const link = (don as Record<string, string | null>)[ho.cotLink];
  const thuMuc = idThuMucDrive(link);
  if (!thuMuc) return Response.json({ bat: true, thuMuc: null });

  const han = Date.now() + 10 * 60 * 1000;
  const ve = createHmac("sha256", bi).update(`${thuMuc}|${han}`).digest("hex");
  return Response.json({ bat: true, url, thuMuc, han, ve, so_don: (don as { so_don: string }).so_don });
}
