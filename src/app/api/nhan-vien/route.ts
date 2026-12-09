import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";

// Admin tạo tài khoản nhân viên / đổi mật khẩu / khóa tài khoản.
// Cần khóa bí mật Supabase (SUPABASE_SECRET_KEY) nên chỉ chạy ở server.

async function kiemTraAdmin() {
  const db = await supabaseServer();
  const { data: auth } = await db.auth.getClaims();
  if (!auth?.claims) return { loi: Response.json({ loi: "Bạn cần đăng nhập" }, { status: 401 }) };
  const { data: laAdmin } = await db.rpc("la_admin");
  if (!laAdmin) return { loi: Response.json({ loi: "Chỉ admin được quản lý tài khoản" }, { status: 403 }) };
  return { uid: auth.claims.sub as string };
}

export async function POST(req: Request) {
  const k = await kiemTraAdmin();
  if (k.loi) return k.loi;
  const b = (await req.json().catch(() => ({}))) as {
    ho_ten?: string;
    tai_khoan?: string;
    email?: string;
    sdt?: string;
    mat_khau?: string;
    vai_tro?: string;
    phu_trach_don?: boolean;
    quyen?: Record<string, Record<string, boolean>>;
  };
  const taiKhoan = (b.tai_khoan ?? "").trim().toLowerCase();
  if (!b.ho_ten?.trim() || !/^[a-z0-9._-]{3,}$/.test(taiKhoan)) {
    return Response.json({ loi: "Nhập họ tên và tài khoản (ít nhất 3 ký tự, chỉ chữ không dấu, số, . _ -)" }, { status: 400 });
  }
  if (!b.mat_khau || b.mat_khau.length < 6) return Response.json({ loi: "Mật khẩu ít nhất 6 ký tự" }, { status: 400 });

  let admin;
  try {
    admin = supabaseAdmin();
  } catch (e) {
    return Response.json({ loi: (e as Error).message }, { status: 500 });
  }
  const email = b.email?.trim() || `${taiKhoan}@pnco.local`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: b.mat_khau,
    email_confirm: true,
    user_metadata: { tai_khoan: taiKhoan, ho_ten: b.ho_ten.trim(), sdt: b.sdt ?? "" },
  });
  if (error) {
    const msg = error.message.includes("already") ? "Tài khoản / email này đã tồn tại" : error.message;
    return Response.json({ loi: msg }, { status: 400 });
  }
  // Hồ sơ nhân viên do trigger trong database tạo; cập nhật quyền và tài khoản
  const { error: e2 } = await admin
    .from("nhan_vien")
    .update({
      tai_khoan: taiKhoan,
      vai_tro: b.vai_tro === "admin" ? "admin" : "nhan_vien",
      phu_trach_don: !!(b.quyen?.don_hang?.sua ?? b.phu_trach_don),
      ...(b.quyen && typeof b.quyen === "object" ? { quyen: b.quyen } : {}),
    })
    .eq("id", data.user.id);
  if (e2) return Response.json({ loi: `Đã tạo đăng nhập nhưng chưa cập nhật hồ sơ: ${e2.message}` }, { status: 500 });
  return Response.json({ id: data.user.id });
}

export async function PATCH(req: Request) {
  const k = await kiemTraAdmin();
  if (k.loi) return k.loi;
  const b = (await req.json().catch(() => ({}))) as { id?: string; mat_khau?: string; hoat_dong?: boolean; tai_khoan?: string };
  if (!b.id) return Response.json({ loi: "Thiếu nhân viên" }, { status: 400 });
  if (b.id === k.uid && b.hoat_dong === false) return Response.json({ loi: "Không thể tự khóa tài khoản của mình" }, { status: 400 });

  let admin;
  try {
    admin = supabaseAdmin();
  } catch (e) {
    return Response.json({ loi: (e as Error).message }, { status: 500 });
  }
  const capNhat: { password?: string; ban_duration?: string; email?: string; email_confirm?: boolean } = {};
  // Đổi tên đăng nhập: tài khoản không có email đăng nhập bằng <tên>@pnco.local nên đổi luôn email đăng nhập
  let taiKhoanMoi: string | null = null;
  if (b.tai_khoan !== undefined) {
    taiKhoanMoi = b.tai_khoan.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,}$/.test(taiKhoanMoi)) {
      return Response.json({ loi: "Tên đăng nhập ít nhất 3 ký tự, chỉ chữ không dấu, số, . _ -" }, { status: 400 });
    }
    const { data: trung } = await admin.from("nhan_vien").select("id").eq("tai_khoan", taiKhoanMoi).neq("id", b.id).maybeSingle();
    if (trung) return Response.json({ loi: "Tên đăng nhập này đã có người dùng" }, { status: 400 });
    const { data: u, error: eU } = await admin.auth.admin.getUserById(b.id);
    if (eU || !u.user) return Response.json({ loi: eU?.message ?? "Không tìm thấy tài khoản đăng nhập" }, { status: 400 });
    if (!u.user.email || u.user.email.endsWith("@pnco.local")) {
      capNhat.email = `${taiKhoanMoi}@pnco.local`;
      capNhat.email_confirm = true;
    }
  }
  if (b.mat_khau) {
    if (b.mat_khau.length < 6) return Response.json({ loi: "Mật khẩu ít nhất 6 ký tự" }, { status: 400 });
    capNhat.password = b.mat_khau;
  }
  if (b.hoat_dong !== undefined) capNhat.ban_duration = b.hoat_dong ? "none" : "876000h";
  if (Object.keys(capNhat).length) {
    const { error } = await admin.auth.admin.updateUserById(b.id, capNhat);
    if (error) {
      const msg = error.message.includes("already") ? "Tên đăng nhập này đã có người dùng" : error.message;
      return Response.json({ loi: msg }, { status: 400 });
    }
  }
  if (taiKhoanMoi) {
    const { error } = await admin.from("nhan_vien").update({ tai_khoan: taiKhoanMoi }).eq("id", b.id);
    if (error) return Response.json({ loi: error.message }, { status: 500 });
  }
  if (b.hoat_dong !== undefined) {
    const { error } = await admin.from("nhan_vien").update({ hoat_dong: b.hoat_dong }).eq("id", b.id);
    if (error) return Response.json({ loi: error.message }, { status: 500 });
  }
  return Response.json({ ok: true });
}
