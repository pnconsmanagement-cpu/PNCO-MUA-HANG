"use client";

import { useEffect, useState } from "react";
import {
  Link2,
  Barcode,
  Boxes,
  Building2,
  CircleDollarSign,
  ClipboardList,
  Factory,
  FileText,
  Hash,
  Image as ImageIcon,
  Landmark,
  Layers,
  Mail,
  MapPin,
  Package,
  Phone,
  Ruler,
  Scissors,
  Sparkles,
  Store,
  Tag,
  User,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { boDau, loiDeHieu } from "@/lib/format";
import type { DoiTac, KetQuaAi, LoaiDoiTac, SanPham } from "@/lib/types";
import { useApp } from "./app-context";
import { Combobox, optDoiTac } from "./combobox";
import { KhungAnh, luuAnhSanPham } from "./khung-anh";
import { PhotoReader } from "./photo-reader";
import { Button, ErrorBox, Field, FormSection, Input, Modal, Pill, Select, Textarea } from "./ui";

/** Khối "AI đọc ảnh" đặt đầu form khi thêm mới */
function KhoiAi({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-orange-200 bg-orange-50/60 px-3 py-2.5 text-xs text-orange-800">
      <Sparkles size={15} className="shrink-0 text-orange-500" />
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Form Nhà cung cấp / Khách hàng
// ---------------------------------------------------------------------------
type DoiTacNhap = Partial<DoiTac> & { anh_chung_tu_id?: number | null };

export function doiTacTuAnh(kq: KetQuaAi): Partial<DoiTac> {
  const n = kq.ncc;
  return {
    ten: n?.ten ?? "",
    mst: n?.mst ?? null,
    dia_chi: n?.dia_chi ?? null,
    sdt: n?.sdt ?? null,
    email: n?.email ?? null,
    nguoi_lien_he: n?.nguoi_lien_he ?? null,
    so_tai_khoan: n?.so_tai_khoan ?? null,
    ngan_hang: n?.ngan_hang ?? null,
    chu_tai_khoan: n?.chu_tai_khoan ?? null,
    nguon: "anh",
  };
}

const f0 = (x: unknown) => !!(x && typeof x === "object" && "id" in x && (x as { id?: unknown }).id);

export function DoiTacForm({
  open,
  onClose,
  banDau,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  banDau: DoiTacNhap | null;
  onSaved: (d: DoiTac) => void;
}) {
  const { co, ghiDong } = useApp();
  const duocLuu = co("doi_tac", f0(banDau) ? "sua" : "them");
  const [f, setF] = useState<DoiTacNhap>({});
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);

  useEffect(() => {
    setF(banDau ?? { loai: "Nhà cung cấp", hoat_dong: true });
    setLoi(null);
  }, [banDau, open]);

  const set = (k: keyof DoiTacNhap, v: unknown) => setF((x) => ({ ...x, [k]: v }));

  async function luu() {
    if (!f.ten?.trim()) return setLoi("Nhập tên");
    setDang(true);
    setLoi(null);
    const row = {
      ten: f.ten.trim(),
      ten_viet_tat: f.ten_viet_tat?.trim() || null,
      loai: f.loai ?? "Nhà cung cấp",
      mst: f.mst?.trim() || null,
      sdt: f.sdt || null,
      email: f.email || null,
      dia_chi: f.dia_chi || null,
      nguoi_lien_he: f.nguoi_lien_he || null,
      so_tai_khoan: f.so_tai_khoan?.trim() || null,
      ngan_hang: f.ngan_hang?.trim() || null,
      chu_tai_khoan: f.chu_tai_khoan?.trim() || null,
      ghi_chu: f.ghi_chu || null,
      hoat_dong: f.hoat_dong ?? true,
      ...(f.id ? {} : { nguon: f.nguon ?? "tay", anh_chung_tu_id: f.anh_chung_tu_id ?? null }),
    };
    const db = supabase();
    const res = f.id ? await db.from("doi_tac").update(row).eq("id", f.id).select().single() : await db.from("doi_tac").insert(row).select().single();
    setDang(false);
    if (res.error) return setLoi(loiDeHieu(res.error));
    ghiDong("doiTac", res.data as DoiTac); // hiện ngay, không chờ tải lại danh mục
    onSaved(res.data as DoiTac);
  }

  async function xoa() {
    if (!f.id || !confirm(`Xóa ${f.ten}?`)) return;
    const { error } = await supabase().from("doi_tac").delete().eq("id", f.id);
    if (error) return setLoi(loiDeHieu(error));
    ghiDong("doiTac", { xoa: f.id });
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={Building2}
      title={f.id ? "Sửa thông tin đối tác" : "Thêm mới NCC / khách hàng"}
      ma={f.id ? f.ma : "Mã tự sinh"}
      footer={
        <>
          {f.id && co("doi_tac", "xoa") && <Button variant="danger" className="mr-auto" onClick={xoa}>Xóa</Button>}
          <Button variant="outline" onClick={onClose}>Đóng</Button>
          {duocLuu && <Button onClick={luu} disabled={dang}>{dang ? "Đang lưu..." : "Lưu"}</Button>}
        </>
      }
    >
      <div className="space-y-4">
        {!f.id && (
          <KhoiAi>
            <PhotoReader
              mucDich="doi_tac"
              label="Chụp danh thiếp / hóa đơn"
              onKetQua={(kq, anhId) => setF((x) => ({ ...x, ...doiTacTuAnh(kq), anh_chung_tu_id: anhId }))}
            />
            <span>AI đọc ảnh và điền sẵn. Bạn kiểm tra lại rồi bấm Lưu.</span>
          </KhoiAi>
        )}
        {f.nguon === "anh" && <Pill color="orange">Điền từ ảnh – hãy kiểm tra lại</Pill>}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Phân loại" icon={Tag} required>
            <Select value={f.loai ?? "Nhà cung cấp"} onChange={(e) => set("loai", e.target.value as LoaiDoiTac)}>
              <option>Nhà cung cấp</option>
              <option>Khách hàng</option>
              <option>Cả hai</option>
            </Select>
          </Field>
          <Field label="Mã số thuế" icon={Hash}>
            <Input value={f.mst ?? ""} onChange={(e) => set("mst", e.target.value)} placeholder="VD: 0312345678" />
          </Field>
          <Field label="Trạng thái">
            <Select value={f.hoat_dong === false ? "0" : "1"} onChange={(e) => set("hoat_dong", e.target.value === "1")}>
              <option value="1">Đang giao dịch</option>
              <option value="0">Ngừng</option>
            </Select>
          </Field>
          <Field label="Tên công ty / khách hàng" icon={Building2} required className="sm:col-span-3">
            <Input value={f.ten ?? ""} onChange={(e) => set("ten", e.target.value)} placeholder="VD: Công ty TNHH Kỹ thuật Nam An" />
          </Field>
          <Field label="Tên viết tắt" className="sm:col-span-3" hint="Tên ngắn hiện trên thẻ, bảng và phiếu in">
            <Input value={f.ten_viet_tat ?? ""} onChange={(e) => set("ten_viet_tat", e.target.value)} placeholder="VD: Nam An" />
          </Field>
        </div>

        <FormSection tone="blue" title="Liên hệ" icon={User}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Người liên hệ" icon={User}>
              <Input value={f.nguoi_lien_he ?? ""} onChange={(e) => set("nguoi_lien_he", e.target.value)} placeholder="VD: Anh Tuấn (kinh doanh)" />
            </Field>
            <Field label="Điện thoại" icon={Phone}>
              <Input value={f.sdt ?? ""} onChange={(e) => set("sdt", e.target.value)} placeholder="VD: 0909 123 456" />
            </Field>
            <Field label="Email" icon={Mail}>
              <Input type="email" value={f.email ?? ""} onChange={(e) => set("email", e.target.value)} placeholder="ten@congty.vn" />
            </Field>
          </div>
        </FormSection>

        <FormSection tone="yellow" title="Địa chỉ" icon={MapPin}>
          <Input value={f.dia_chi ?? ""} onChange={(e) => set("dia_chi", e.target.value)} placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành" />
        </FormSection>

        <FormSection tone="green" title="Tài khoản ngân hàng" icon={Landmark}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Số tài khoản" icon={Hash}>
              <Input value={f.so_tai_khoan ?? ""} onChange={(e) => set("so_tai_khoan", e.target.value)} placeholder="VD: 10004144176" />
            </Field>
            <Field label="Tên chủ tài khoản" icon={User} className="sm:col-span-2">
              <Input value={f.chu_tai_khoan ?? ""} onChange={(e) => set("chu_tai_khoan", e.target.value)} placeholder="Để trống nếu trùng tên công ty" />
            </Field>
            <Field label="Ngân hàng" icon={Landmark} className="sm:col-span-3">
              <Input value={f.ngan_hang ?? ""} onChange={(e) => set("ngan_hang", e.target.value)} placeholder="VD: Ngân hàng TMCP Tiên Phong (TPBank) – CN Đồng Nai" />
            </Field>
          </div>
        </FormSection>

        <Field label="Ghi chú" icon={FileText}>
          <Textarea value={f.ghi_chu ?? ""} onChange={(e) => set("ghi_chu", e.target.value)} placeholder="Điều khoản thanh toán, mặt hàng chính..." />
        </Field>
        <ErrorBox msg={loi} />
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Form Sản phẩm / vật tư
// ---------------------------------------------------------------------------
type SanPhamNhap = Partial<SanPham> & { dvt_ten?: string; con2_ten?: string; anh_chung_tu_id?: number | null };

/** Tìm id nhóm con 2 (nhà sản xuất) theo tên trong 1 nhóm con 1; chưa có thì thêm mới. Bỏ trống → null */
async function layNhomCon2Id(ten: string | undefined, nhomConId: number | null | undefined, ds: { id: number; ten: string; nhom_con_id: number }[]): Promise<number | null> {
  const t = (ten ?? "").trim();
  if (!t || !nhomConId) return null;
  const co = ds.find((d) => d.nhom_con_id === nhomConId && d.ten.toLowerCase() === t.toLowerCase());
  if (co) return co.id;
  const { data, error } = await supabase().from("nhom_hang_con_2").insert({ ten: t, nhom_con_id: nhomConId }).select("id").single();
  if (error) throw error;
  return data.id;
}

/** Tìm id đơn vị tính theo tên; chưa có thì thêm mới */
export async function layDvtId(ten: string, ds: { id: number; ten: string }[]): Promise<number> {
  const t = ten.trim();
  const co = ds.find((d) => d.ten.toLowerCase() === t.toLowerCase());
  if (co) return co.id;
  const { data, error } = await supabase().from("don_vi_tinh").insert({ ten: t }).select("id").single();
  if (error) throw error;
  return data.id;
}

/** Tìm NCC trong danh mục theo kết quả AI đọc ảnh: khớp MST trước, không có thì khớp tên (bỏ dấu, bỏ "công ty / TNHH...") */
export function timNcc(n: { ten: string | null; mst: string | null } | null | undefined, ds: { id: number; ten: string; mst: string | null; loai?: string }[]) {
  if (!n) return undefined;
  const so = (v: string | null | undefined) => (v ?? "").replace(/\D/g, "");
  const mst = so(n.mst);
  if (mst) {
    const r = ds.find((d) => so(d.mst) === mst);
    if (r) return r.id;
  }
  const gon = (v: string | null | undefined) =>
    boDau(v)
      .replace(/\b(cong ty|cty|tnhh|co phan|cp|mtv|mot thanh vien|tm|dv|thuong mai|dich vu|san xuat|sx|va)\b/g, " ")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const t = gon(n.ten);
  if (t.length < 3) return undefined;
  const ncc = ds.filter((d) => d.loai !== "Khách hàng");
  return (ncc.find((d) => gon(d.ten) === t) ?? ncc.find((d) => { const g = gon(d.ten); return g.length >= 3 && (g.includes(t) || t.includes(g)); }))?.id;
}

export function nhomTheoTen(ten: string | null, ds: { id: number; ten: string }[]) {
  if (!ten) return undefined;
  const t = ten.toLowerCase();
  return ds.find((d) => d.ten.toLowerCase() === t)?.id;
}

export function SanPhamForm({
  open,
  onClose,
  banDau,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  banDau: SanPhamNhap | null;
  onSaved: (s: SanPham) => void;
}) {
  const { dm, co, taiLaiDanhMuc, ghiDong } = useApp();
  const duocLuu = co("san_pham", f0(banDau) ? "sua" : "them");
  const xemGia = co("gia_sp", "xem");
  const nhapGia = co("gia_sp", "sua");
  const [f, setF] = useState<SanPhamNhap>({});
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);
  const [anhMoi, setAnhMoi] = useState<Blob | null>(null);

  useEffect(() => {
    const b = banDau ?? {};
    setF({
      trang_thai: "Đang dùng",
      ton_toi_thieu: 0,
      ...b,
      nhom_hang_id: b.nhom_hang_id ?? dm.nhomHang[0]?.id,
      dvt_ten: b.dvt_ten ?? dm.dvt.find((d) => d.id === b.dvt_id)?.ten ?? "Cái",
      con2_ten: b.con2_ten ?? dm.nhomCon2.find((h) => h.id === b.nhom_con2_id)?.ten ?? "",
    });
    setLoi(null);
    setAnhMoi(null);
  }, [banDau, open, dm.nhomHang, dm.dvt, dm.nhomCon2]);

  const set = (k: keyof SanPhamNhap, v: unknown) => setF((x) => ({ ...x, [k]: v }));
  const nhomCon = dm.nhomCon.filter((c) => c.nhom_hang_id === f.nhom_hang_id && (c.hoat_dong || c.id === f.nhom_con_id));
  const ncc = dm.doiTac.filter((d) => d.loai !== "Khách hàng");

  async function luu() {
    if (!f.ten_sp?.trim()) return setLoi("Nhập tên sản phẩm");
    if (!f.nhom_hang_id) return setLoi("Chọn nhóm hàng");
    if (!f.dvt_ten?.trim()) return setLoi("Nhập đơn vị tính");
    setDang(true);
    setLoi(null);
    try {
      // 2 việc độc lập → chạy song song
      const [dvtId, con2Id] = await Promise.all([layDvtId(f.dvt_ten, dm.dvt), layNhomCon2Id(f.con2_ten, f.nhom_con_id, dm.nhomCon2)]);
      // vừa tạo ĐVT / nhà sản xuất mới thì tải lại riêng 2 bảng nhỏ đó ở nền
      const themDm = [...(dm.dvt.some((d) => d.id === dvtId) ? [] : (["dvt"] as const)), ...(con2Id == null || dm.nhomCon2.some((d) => d.id === con2Id) ? [] : (["nhomCon2"] as const))];
      if (themDm.length) void taiLaiDanhMuc([...themDm]).catch(() => {});
      const num = (v: unknown) => (v === "" || v == null ? null : Number(v));
      const row = {
        ten_sp: f.ten_sp.trim(),
        nhom_hang_id: f.nhom_hang_id,
        nhom_con_id: f.nhom_con_id || null,
        dvt_id: dvtId,
        nhom_con2_id: con2Id,
        thong_so: f.thong_so || null,
        link_catalogue: f.link_catalogue?.trim() || null,
        ma_hang_ncc: f.ma_hang_ncc || null,
        ncc_mac_dinh_id: f.ncc_mac_dinh_id || null,
        // không có quyền nhập giá thì khi sửa vật tư không gửi giá (tránh ghi đè giá người khác vừa nhập)
        ...(f.id && !nhapGia ? {} : { gia_nhap_gan_nhat: num(f.gia_nhap_gan_nhat), gia_ban: num(f.gia_ban) }),
        ton_toi_thieu: num(f.ton_toi_thieu) ?? 0,
        trang_thai: f.trang_thai ?? "Đang dùng",
        ...(f.id ? {} : { nguon: f.nguon ?? "tay", anh_chung_tu_id: f.anh_chung_tu_id ?? null }),
      };
      const db = supabase();
      const res = f.id ? await db.from("san_pham").update(row).eq("id", f.id).select().single() : await db.from("san_pham").insert(row).select().single();
      if (res.error) throw res.error;
      const sp = res.data as SanPham;
      if (anhMoi) {
        try {
          sp.hinh_anh = await luuAnhSanPham(sp.id, anhMoi, f.id ? f.hinh_anh : null);
        } catch (e) {
          ghiDong("sanPham", sp);
          setF((x) => ({ ...x, ...sp }));
          throw new Error(`Đã lưu vật tư nhưng chưa lưu được ảnh: ${loiDeHieu(e)}`);
        }
      }
      ghiDong("sanPham", sp); // hiện ngay trong bảng, đóng form liền
      onSaved(sp);
    } catch (e) {
      setLoi(loiDeHieu(e));
    } finally {
      setDang(false);
    }
  }

  async function xoa() {
    if (!f.id || !confirm(`Xóa ${f.ten_sp}?`)) return;
    const { error } = await supabase().from("san_pham").delete().eq("id", f.id);
    if (error) return setLoi(loiDeHieu(error));
    ghiDong("sanPham", { xoa: f.id });
    onClose();
  }

  const nccOpts = ncc.map((n) => optDoiTac(n));

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      icon={Package}
      title={f.id ? "Sửa vật tư" : "Thêm mới vật tư"}
      ma={f.id ? f.ma_sp : "Mã tự sinh"}
      footer={
        <>
          {f.id && co("san_pham", "xoa") && <Button variant="danger" className="mr-auto" onClick={xoa}>Xóa</Button>}
          <Button variant="outline" onClick={onClose}>Đóng</Button>
          {duocLuu && <Button onClick={luu} disabled={dang}>{dang ? "Đang lưu..." : "Lưu vật tư"}</Button>}
        </>
      }
    >
      <div className="space-y-4">
        {!f.id && (
          <KhoiAi>
            <PhotoReader
              mucDich="san_pham"
              label="Chụp ảnh tem / báo giá"
              onKetQua={(kq, anhId) => {
                const sp = kq.san_pham[0];
                if (!sp) return setLoi("Ảnh không có dòng sản phẩm nào");
                setF((x) => ({
                  ...x,
                  ten_sp: sp.ten,
                  thong_so: sp.thong_so,
                  ma_hang_ncc: sp.ma_ncc,
                  dvt_ten: sp.dvt ?? x.dvt_ten,
                  gia_nhap_gan_nhat: sp.don_gia ?? x.gia_nhap_gan_nhat,
                  nhom_hang_id: nhomTheoTen(sp.nhom_goi_y, dm.nhomHang) ?? x.nhom_hang_id,
                  ncc_mac_dinh_id: timNcc(kq.ncc, dm.doiTac) ?? x.ncc_mac_dinh_id,
                  nguon: "anh",
                  anh_chung_tu_id: anhId,
                }));
              }}
            />
            <span>AI đọc tem nhãn / báo giá và điền sẵn các ô bên dưới.</span>
          </KhoiAi>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Mã VT nội bộ" icon={Tag} aside={f.id ? undefined : "Mã mới"}>
            <Input value={f.ma_sp ?? ""} readOnly disabled placeholder="Tự sinh khi lưu (VTxxxx)" className="font-mono font-semibold" />
          </Field>
          <Field label="Nhóm hàng M&E" icon={Layers} required>
            <Select value={f.nhom_hang_id ?? ""} onChange={(e) => setF((x) => ({ ...x, nhom_hang_id: Number(e.target.value), nhom_con_id: null, con2_ten: "" }))}>
              {dm.nhomHang.map((n) => <option key={n.id} value={n.id}>{n.ten}</option>)}
            </Select>
          </Field>
          <Field label="Hạng mục (nhóm con)">
            <Select value={f.nhom_con_id ?? ""} onChange={(e) => setF((x) => ({ ...x, nhom_con_id: e.target.value ? Number(e.target.value) : null, con2_ten: "" }))}>
              <option value="">— Không chọn —</option>
              {nhomCon.map((n) => <option key={n.id} value={n.id}>{n.ten}</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:col-span-3 sm:grid-cols-2">
            <Field label="Nhà cung cấp" icon={Store} hint={!f.ncc_mac_dinh_id && <span className="font-semibold text-orange-600">Chưa chọn nhà cung cấp</span>}>
              <Combobox options={nccOpts} value={f.ncc_mac_dinh_id} onChange={(v) => set("ncc_mac_dinh_id", v ? Number(v) : null)} placeholder="Gõ hoặc chọn từ bảng nhà cung cấp..." />
            </Field>
            <Field label="Thương hiệu / hãng (nhóm con 2)" icon={Factory} hint={f.nhom_con_id ? "Gõ tên mới để thêm vào danh mục" : "Chọn hạng mục (nhóm con) trước"}>
              <Input
                list="ds-nhom-con-2"
                value={f.con2_ten ?? ""}
                disabled={!f.nhom_con_id}
                placeholder="VD: CADIVI, Schneider, Viking, Tyco..."
                onChange={(e) => set("con2_ten", e.target.value)}
              />
              <datalist id="ds-nhom-con-2">
                {dm.nhomCon2.filter((h) => h.nhom_con_id === f.nhom_con_id && h.hoat_dong).map((h) => <option key={h.id} value={h.ten} />)}
              </datalist>
            </Field>
          </div>
          <Field label="Tên sản phẩm / vật tư" required className="sm:col-span-3">
            <Input value={f.ten_sp ?? ""} onChange={(e) => set("ten_sp", e.target.value)} placeholder="VD: Ắc quy khô 12V 7.2Ah / Đầu phun Sprinkler Tyco / Cáp đồng CADIVI..." />
          </Field>
          <Field label="Mã thiết bị / model sản phẩm (part number)" icon={Barcode} aside="Theo catalogue hoặc tem nhãn hãng" className="sm:col-span-3">
            <Input
              value={f.ma_hang_ncc ?? ""}
              onChange={(e) => set("ma_hang_ncc", e.target.value)}
              placeholder="VD: WP7.2-12 (Ắc quy) / TY3251 / CXV-3x120 / FM-200-120L..."
              className="font-mono"
            />
          </Field>
        </div>

        <FormSection tone="blue">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Đơn vị tính (ĐVT)" icon={Ruler} required hint="Đơn vị theo dõi xuất / nhập">
              <Input list="ds-dvt" value={f.dvt_ten ?? ""} onChange={(e) => set("dvt_ten", e.target.value)} placeholder="Cái, Mét, Bộ..." />
              <datalist id="ds-dvt">{dm.dvt.map((d) => <option key={d.id} value={d.ten} />)}</datalist>
            </Field>
            <Field label="Cảnh báo tồn tối thiểu" icon={Boxes} hint="Cảnh báo khi tồn kho ≤ mức này">
              <Input type="number" min={0} value={f.ton_toi_thieu ?? 0} onChange={(e) => set("ton_toi_thieu", e.target.value)} />
            </Field>
            <Field label="Trạng thái" hint="Ngừng: ẩn khỏi danh sách chọn khi lập đơn">
              <Select value={f.trang_thai ?? "Đang dùng"} onChange={(e) => set("trang_thai", e.target.value)}>
                <option>Đang dùng</option>
                <option>Ngừng</option>
              </Select>
            </Field>
          </div>
        </FormSection>


        {xemGia && (
          <FormSection tone="green" title="Đơn giá" icon={CircleDollarSign} note={nhapGia ? "VNĐ, chưa gồm VAT" : "VNĐ, chưa gồm VAT · chỉ xem"}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Giá nhập gần nhất">
                <div className="relative">
                  <Input type="number" min={0} value={f.gia_nhap_gan_nhat ?? ""} disabled={!nhapGia} onChange={(e) => set("gia_nhap_gan_nhat", e.target.value)} placeholder="VD: 694000 (để trống nếu báo giá sau)" className="pr-12" />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400">VNĐ</span>
                </div>
              </Field>
              <Field label="Giá bán">
                <div className="relative">
                  <Input type="number" min={0} value={f.gia_ban ?? ""} disabled={!nhapGia} onChange={(e) => set("gia_ban", e.target.value)} placeholder="Để trống nếu chưa có" className="pr-12" />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400">VNĐ</span>
                </div>
              </Field>
            </div>
          </FormSection>
        )}

        <Field label="Quy cách & tiêu chuẩn kỹ thuật" icon={ClipboardList}>
          <Textarea value={f.thong_so ?? ""} onChange={(e) => set("thong_so", e.target.value)} placeholder="Thông số, cấp điện áp, tiêu chuẩn kiểm định..." />
        </Field>

        <Field label="Link catalogue" icon={Link2} aside="Dán link Google Drive / web hãng">
          <Input type="url" value={f.link_catalogue ?? ""} onChange={(e) => set("link_catalogue", e.target.value)} placeholder="https://..." />
        </Field>

        <FormSection
          tone="gray"
          title="Hình ảnh nhận dạng & cắt cúp tại cửa sổ"
          icon={Scissors}
          note={<span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">Hỗ trợ dán (Ctrl+V) & cắt trực tiếp</span>}
        >
          {open && <KhungAnh key={f.id ?? "moi"} anhHienTai={f.hinh_anh} onChange={setAnhMoi} />}
          {anhMoi && <div className="mt-2 text-center text-xs font-semibold text-orange-600"><ImageIcon size={12} className="mr-1 inline" />Ảnh mới sẽ được lưu khi bấm “Lưu vật tư”.</div>}
        </FormSection>

        <ErrorBox msg={loi} />
      </div>
    </Modal>
  );
}
