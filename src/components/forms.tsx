"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { loiDeHieu } from "@/lib/format";
import type { DoiTac, KetQuaAi, LoaiDoiTac, SanPham } from "@/lib/types";
import { useApp } from "./app-context";
import { PhotoReader } from "./photo-reader";
import { Button, ErrorBox, Field, Input, Modal, Pill, Select, Textarea } from "./ui";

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
    nguon: "anh",
  };
}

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
  const { laAdmin, taiLaiDanhMuc } = useApp();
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
      ghi_chu: f.ghi_chu || null,
      hoat_dong: f.hoat_dong ?? true,
      ...(f.id ? {} : { nguon: f.nguon ?? "tay", anh_chung_tu_id: f.anh_chung_tu_id ?? null }),
    };
    const db = supabase();
    const res = f.id ? await db.from("doi_tac").update(row).eq("id", f.id).select().single() : await db.from("doi_tac").insert(row).select().single();
    setDang(false);
    if (res.error) return setLoi(loiDeHieu(res.error));
    await taiLaiDanhMuc();
    onSaved(res.data as DoiTac);
  }

  async function xoa() {
    if (!f.id || !confirm(`Xóa ${f.ten}?`)) return;
    const { error } = await supabase().from("doi_tac").delete().eq("id", f.id);
    if (error) return setLoi(loiDeHieu(error));
    await taiLaiDanhMuc();
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={f.id ? `Sửa ${f.ma}` : "Thêm nhà cung cấp / khách hàng"}
      footer={
        <>
          {f.id && laAdmin && <Button variant="danger" className="mr-auto" onClick={xoa}>Xóa</Button>}
          <Button variant="outline" onClick={onClose}>Đóng</Button>
          <Button onClick={luu} disabled={dang}>{dang ? "Đang lưu..." : "Lưu"}</Button>
        </>
      }
    >
      <div className="space-y-3">
        {!f.id && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-orange-50 p-3 text-sm text-orange-800">
            <PhotoReader
              mucDich="doi_tac"
              label="Chụp danh thiếp / hóa đơn"
              onKetQua={(kq, anhId) => setF((x) => ({ ...x, ...doiTacTuAnh(kq), anh_chung_tu_id: anhId }))}
            />
            <span>AI đọc ảnh và điền sẵn. Bạn kiểm tra lại rồi bấm Lưu.</span>
          </div>
        )}
        {f.nguon === "anh" && <Pill color="orange">Điền từ ảnh – hãy kiểm tra lại</Pill>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Tên" required className="sm:col-span-2">
            <Input value={f.ten ?? ""} onChange={(e) => set("ten", e.target.value)} />
          </Field>
          <Field label="Tên viết tắt">
            <Input value={f.ten_viet_tat ?? ""} onChange={(e) => set("ten_viet_tat", e.target.value)} placeholder="VD: Tialoc Việt Nam" />
          </Field>
          <Field label="Loại">
            <Select value={f.loai ?? "Nhà cung cấp"} onChange={(e) => set("loai", e.target.value as LoaiDoiTac)}>
              <option>Nhà cung cấp</option>
              <option>Khách hàng</option>
              <option>Cả hai</option>
            </Select>
          </Field>
          <Field label="Mã số thuế">
            <Input value={f.mst ?? ""} onChange={(e) => set("mst", e.target.value)} />
          </Field>
          <Field label="Điện thoại">
            <Input value={f.sdt ?? ""} onChange={(e) => set("sdt", e.target.value)} />
          </Field>
          <Field label="Email">
            <Input type="email" value={f.email ?? ""} onChange={(e) => set("email", e.target.value)} />
          </Field>
          <Field label="Người liên hệ">
            <Input value={f.nguoi_lien_he ?? ""} onChange={(e) => set("nguoi_lien_he", e.target.value)} />
          </Field>
          <Field label="Trạng thái">
            <Select value={f.hoat_dong === false ? "0" : "1"} onChange={(e) => set("hoat_dong", e.target.value === "1")}>
              <option value="1">Đang giao dịch</option>
              <option value="0">Ngừng</option>
            </Select>
          </Field>
          <Field label="Địa chỉ" className="sm:col-span-2">
            <Input value={f.dia_chi ?? ""} onChange={(e) => set("dia_chi", e.target.value)} />
          </Field>
          <Field label="Ghi chú" className="sm:col-span-2">
            <Textarea value={f.ghi_chu ?? ""} onChange={(e) => set("ghi_chu", e.target.value)} />
          </Field>
        </div>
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
export async function layNhomCon2Id(ten: string | undefined, nhomConId: number | null | undefined, ds: { id: number; ten: string; nhom_con_id: number }[]): Promise<number | null> {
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
  const { dm, laAdmin, taiLaiDanhMuc } = useApp();
  const [f, setF] = useState<SanPhamNhap>({});
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);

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
      const dvtId = await layDvtId(f.dvt_ten, dm.dvt);
      const con2Id = await layNhomCon2Id(f.con2_ten, f.nhom_con_id, dm.nhomCon2);
      const num = (v: unknown) => (v === "" || v == null ? null : Number(v));
      const row = {
        ten_sp: f.ten_sp.trim(),
        nhom_hang_id: f.nhom_hang_id,
        nhom_con_id: f.nhom_con_id || null,
        dvt_id: dvtId,
        nhom_con2_id: con2Id,
        thong_so: f.thong_so || null,
        ma_hang_ncc: f.ma_hang_ncc || null,
        ncc_mac_dinh_id: f.ncc_mac_dinh_id || null,
        gia_nhap_gan_nhat: num(f.gia_nhap_gan_nhat),
        gia_ban: num(f.gia_ban),
        ton_toi_thieu: num(f.ton_toi_thieu) ?? 0,
        trang_thai: f.trang_thai ?? "Đang dùng",
        ...(f.id ? {} : { nguon: f.nguon ?? "tay", anh_chung_tu_id: f.anh_chung_tu_id ?? null }),
      };
      const db = supabase();
      const res = f.id ? await db.from("san_pham").update(row).eq("id", f.id).select().single() : await db.from("san_pham").insert(row).select().single();
      if (res.error) throw res.error;
      await taiLaiDanhMuc();
      onSaved(res.data as SanPham);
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
    await taiLaiDanhMuc();
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={f.id ? `Sửa ${f.ma_sp}` : "Thêm sản phẩm / vật tư"}
      footer={
        <>
          {f.id && laAdmin && <Button variant="danger" className="mr-auto" onClick={xoa}>Xóa</Button>}
          <Button variant="outline" onClick={onClose}>Đóng</Button>
          <Button onClick={luu} disabled={dang}>{dang ? "Đang lưu..." : "Lưu"}</Button>
        </>
      }
    >
      <div className="space-y-3">
        {!f.id && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-orange-50 p-3 text-sm text-orange-800">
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
                  ncc_mac_dinh_id: dm.doiTac.find((d) => kq.ncc?.mst && d.mst === kq.ncc.mst)?.id ?? x.ncc_mac_dinh_id,
                  nguon: "anh",
                  anh_chung_tu_id: anhId,
                }));
              }}
            />
            <span>AI đọc ảnh và điền sẵn.</span>
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Tên sản phẩm" required className="sm:col-span-2">
            <Input value={f.ten_sp ?? ""} onChange={(e) => set("ten_sp", e.target.value)} />
          </Field>
          <Field label="Nhóm hàng" required>
            <Select value={f.nhom_hang_id ?? ""} onChange={(e) => setF((x) => ({ ...x, nhom_hang_id: Number(e.target.value), nhom_con_id: null, con2_ten: "" }))}>
              {dm.nhomHang.map((n) => <option key={n.id} value={n.id}>{n.ten}</option>)}
            </Select>
          </Field>
          <Field label="Nhóm con">
            <Select value={f.nhom_con_id ?? ""} onChange={(e) => setF((x) => ({ ...x, nhom_con_id: e.target.value ? Number(e.target.value) : null, con2_ten: "" }))}>
              <option value="">— Không chọn —</option>
              {nhomCon.map((n) => <option key={n.id} value={n.id}>{n.ten}</option>)}
            </Select>
          </Field>
          <Field label="Đơn vị tính" required>
            <Input list="ds-dvt" value={f.dvt_ten ?? ""} onChange={(e) => set("dvt_ten", e.target.value)} />
            <datalist id="ds-dvt">{dm.dvt.map((d) => <option key={d.id} value={d.ten} />)}</datalist>
          </Field>
          <Field label="Nhóm con 2 / nhà sản xuất">
            <Input
              list="ds-nhom-con-2"
              value={f.con2_ten ?? ""}
              disabled={!f.nhom_con_id}
              placeholder={f.nhom_con_id ? "VD: Schneider, LS... (gõ tên mới để thêm)" : "Chọn nhóm con trước"}
              onChange={(e) => set("con2_ten", e.target.value)}
            />
            <datalist id="ds-nhom-con-2">
              {dm.nhomCon2.filter((h) => h.nhom_con_id === f.nhom_con_id && h.hoat_dong).map((h) => <option key={h.id} value={h.ten} />)}
            </datalist>
          </Field>
          <Field label="Quy cách / model">
            <Input value={f.thong_so ?? ""} onChange={(e) => set("thong_so", e.target.value)} />
          </Field>
          <Field label="NCC mặc định">
            <Select value={f.ncc_mac_dinh_id ?? ""} onChange={(e) => set("ncc_mac_dinh_id", e.target.value ? Number(e.target.value) : null)}>
              <option value="">— Không chọn —</option>
              {ncc.map((n) => <option key={n.id} value={n.id}>{n.ten}</option>)}
            </Select>
          </Field>
          <Field label="Mã hàng của NCC">
            <Input value={f.ma_hang_ncc ?? ""} onChange={(e) => set("ma_hang_ncc", e.target.value)} />
          </Field>
          <Field label="Giá nhập gần nhất">
            <Input type="number" min={0} value={f.gia_nhap_gan_nhat ?? ""} onChange={(e) => set("gia_nhap_gan_nhat", e.target.value)} />
          </Field>
          <Field label="Giá bán">
            <Input type="number" min={0} value={f.gia_ban ?? ""} onChange={(e) => set("gia_ban", e.target.value)} />
          </Field>
          <Field label="Tồn tối thiểu">
            <Input type="number" min={0} value={f.ton_toi_thieu ?? 0} onChange={(e) => set("ton_toi_thieu", e.target.value)} />
          </Field>
          <Field label="Trạng thái">
            <Select value={f.trang_thai ?? "Đang dùng"} onChange={(e) => set("trang_thai", e.target.value)}>
              <option>Đang dùng</option>
              <option>Ngừng</option>
            </Select>
          </Field>
        </div>
        <ErrorBox msg={loi} />
      </div>
    </Modal>
  );
}
