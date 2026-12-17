import { createHmac } from "node:crypto";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";
import { idFileDrive, idThuMucDrive, KHOA_CAI_DAT, type LoaiHoSo } from "@/lib/ho-so";

// Cấp "vé" ngắn hạn để trình duyệt gửi file thẳng tới script Google Drive (Apps Script) của công ty.
// File KHÔNG đi qua / lưu trên Supabase. Vé = chữ ký HMAC(thư mục | thư mục con | hạn) bằng khóa bí mật
// chỉ server và script biết, nên người dùng chỉ ghi được vào thư mục của đơn / sản phẩm mà họ được phép, trong 10 phút.
//
// Thư mục đích: link thư mục admin đặt ở mục 12. Cài đặt (bảng cai_dat, chỉ admin đọc được: đọc ở đây bằng khóa quản trị,
// nhân viên không thấy link). Đơn hàng: script tự tạo thư mục con theo số đơn.

/** ID thư mục Drive trong Cài đặt cho loại hồ sơ này */
async function thuMucCaiDat(loai: LoaiHoSo): Promise<string | null> {
  try {
    const { data } = await supabaseAdmin().from("cai_dat").select("gia_tri").eq("khoa", KHOA_CAI_DAT[loai]).maybeSingle();
    return idThuMucDrive(data?.gia_tri);
  } catch {
    return null;
  }
}

/**
 * Gọi script Google từ máy chủ (không bị trình duyệt chặn CORS). Script trả trang HTML thay vì JSON
 * khi triển khai sai quyền (không phải "Bất kỳ ai") hoặc chưa cấp quyền Drive: đổi thành lời báo dễ hiểu.
 */
async function goiScript(url: string, body: Record<string, unknown>): Promise<{ ok?: boolean; url?: string; id?: string; loi?: string }> {
  let r: Response;
  try {
    r = await fetch(url, { method: "POST", headers: { "content-type": "text/plain;charset=utf-8" }, body: JSON.stringify(body), redirect: "follow" });
  } catch (e) {
    return { ok: false, loi: `Không gọi được script Google: ${(e as Error).message}` };
  }
  const text = await r.text();
  try {
    return JSON.parse(text);
  } catch {
    if (/accounts\.google\.com|ServiceLogin|signin/i.test(r.url + text)) {
      return { ok: false, loi: "Script Google đòi đăng nhập: khi Triển khai phải chọn Người có quyền truy cập = \"Bất kỳ ai\" (Anyone), rồi triển khai lại." };
    }
    if (/authoriz|cấp quyền|permission/i.test(text)) {
      return { ok: false, loi: "Script Google chưa được cấp quyền Drive: mở script, bấm Chạy (Run) hàm doGet 1 lần để cấp quyền, rồi thử lại." };
    }
    const tieuDe = text.match(/<title>([^<]*)<\/title>/i)?.[1]?.trim();
    return { ok: false, loi: `Script Google trả lỗi (HTTP ${r.status}${tieuDe ? `: ${tieuDe}` : ""}). Kiểm tra lại URL script và cách triển khai.` };
  }
}

const cauHinh = () => ({ url: process.env.GOOGLE_DRIVE_SCRIPT_URL?.trim(), bi: process.env.GOOGLE_DRIVE_SCRIPT_SECRET?.trim() });

/** Đã cài script Google Drive chưa, đã đặt thư mục cho loại hồ sơ này chưa (để Cài đặt / cửa sổ hồ sơ báo) */
export async function GET(req: Request) {
  const { url, bi } = cauHinh();
  const loai = new URL(req.url).searchParams.get("loai") as LoaiHoSo | null;
  if (!loai || !KHOA_CAI_DAT[loai]) return Response.json({ bat: !!(url && bi) });
  const db = await supabaseServer();
  const { data: auth } = await db.auth.getClaims();
  if (!auth?.claims) return Response.json({ loi: "Bạn cần đăng nhập" }, { status: 401 });
  return Response.json({ bat: !!(url && bi), coThuMuc: !!(await thuMucCaiDat(loai)) });
}

export async function POST(req: Request) {
  const { url, bi } = cauHinh();
  if (!url || !bi) return Response.json({ bat: false });

  const db = await supabaseServer();
  const { data: auth } = await db.auth.getClaims();
  if (!auth?.claims) return Response.json({ loi: "Bạn cần đăng nhập" }, { status: 401 });

  // JSON: chỉ xin vé / xóa. multipart (có file): máy chủ gửi luôn file lên script (file nhỏ, < 4 MB)
  let b: { id?: number; loai?: LoaiHoSo; xoa_tep?: number } = {};
  let tep: File | null = null;
  let tenTep = "";
  if ((req.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    const f = await req.formData();
    b = { id: Number(f.get("id")) || undefined, loai: (f.get("loai") as LoaiHoSo) || undefined };
    const x = f.get("file");
    tep = x instanceof File ? x : null;
    tenTep = String(f.get("ten") ?? tep?.name ?? "file");
  } else {
    b = (await req.json().catch(() => ({}))) as typeof b;
  }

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
    // xóa luôn từ máy chủ
    const kq = await goiScript(url, { xoa: idFile, han, ve });
    return Response.json({ bat: true, daXoa: !!kq.ok, loi_drive: kq.ok ? undefined : kq.loi });
  }

  if (!b.id || !b.loai || !KHOA_CAI_DAT[b.loai]) return Response.json({ loi: "Thiếu thông tin" }, { status: 400 });

  // đọc bằng phiên của người dùng (RLS): không xem được đơn / sản phẩm thì không có vé
  let thuMucCon = "";
  if (b.loai === "catalogue") {
    const [{ data: them }, { data: sua }] = await Promise.all([
      db.rpc("co_quyen", { p_trang: "san_pham", p_hd: "them" }),
      db.rpc("co_quyen", { p_trang: "san_pham", p_hd: "sua" }),
    ]);
    if (!them && !sua) return Response.json({ loi: "Bạn không có quyền thêm catalogue" }, { status: 403 });
    const { data: sp } = await db.from("san_pham").select("id").eq("id", b.id).maybeSingle();
    if (!sp) return Response.json({ loi: "Không tìm thấy sản phẩm" }, { status: 404 });
  } else {
    const { data: don } = await db.from("don_hang").select("so_don").eq("id", b.id).maybeSingle();
    if (!don) return Response.json({ loi: "Không tìm thấy đơn hoặc bạn không có quyền" }, { status: 403 });
    thuMucCon = don.so_don ?? ""; // mỗi đơn 1 thư mục con trong thư mục chung
  }
  const thuMuc = await thuMucCaiDat(b.loai);
  if (!thuMuc) return Response.json({ bat: true, thuMuc: null });

  const han = Date.now() + 10 * 60 * 1000;
  const ve = createHmac("sha256", bi).update(`${thuMuc}|${thuMucCon}|${han}`).digest("hex");
  if (tep) {
    const data = Buffer.from(await tep.arrayBuffer()).toString("base64");
    const kq = await goiScript(url, { ve, han, thuMuc, thuMucCon, ten: tenTep, mime: tep.type || "application/octet-stream", data });
    if (!kq.ok || !kq.url) return Response.json({ bat: true, thuMuc, loi: kq.loi || "Script Google không trả link file" });
    return Response.json({ bat: true, thuMuc, driveUrl: kq.url });
  }
  return Response.json({ bat: true, url, thuMuc, thuMucCon, han, ve });
}
