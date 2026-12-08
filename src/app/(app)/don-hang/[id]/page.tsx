"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CalendarClock, CheckCircle2, FileText, HardHat, Plus, Printer, ShoppingCart, Store, Tag, Trash2, Truck, Warehouse, XCircle } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { fmtNgay, fmtTien, homNay, loiDeHieu } from "@/lib/format";
import { useQueryParams } from "@/lib/use-query";
import type { DoiTac, DonHangView, HangMucDon, KetQuaAi, SanPham } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { Combobox } from "@/components/combobox";
import { DoiTacForm, doiTacTuAnh, nhomTheoTen, SanPhamForm } from "@/components/forms";
import { PhotoReader } from "@/components/photo-reader";
import { Button, Card, ErrorBox, Field, FormSection, Input, Loading, Modal, Pill, SectionHeader, Select, Textarea, TrangThaiPill } from "@/components/ui";

type Dong = {
  key: string;
  san_pham_id: number | null;
  so_luong: string;
  don_gia: string;
  vat_pct: string;
  ghi_chu: string;
  // gợi ý từ ảnh khi chưa khớp sản phẩm có sẵn
  goi_y?: { ten: string; ma_ncc: string | null; thong_so: string | null; dvt: string | null; nhom: string | null };
};

type DauDon = {
  hang_muc: HangMucDon;
  doi_tac_id: number | null;
  vi_tri_kho_id: number;
  ngay_dat: string;
  han_giao: string;
  du_an_id: number | null;
  so_chung_tu_ncc: string;
  ghi_chu: string;
  anh_chung_tu_id: number | null;
};

const khoa = () => Math.random().toString(36).slice(2);
const dongTrong = (): Dong => ({ key: khoa(), san_pham_id: null, so_luong: "1", don_gia: "", vat_pct: "8", ghi_chu: "" });

export default function DonHangChiTiet() {
  const { id } = useParams<{ id: string }>();
  const laMoi = id === "moi";
  const q = useQueryParams();
  const router = useRouter();
  const { dm, toi, laPhuTrach, laAdmin, taiLaiDem } = useApp();

  const [don, setDon] = useState<DonHangView | null>(null);
  const [dau, setDau] = useState<DauDon | null>(null);
  const [dong, setDong] = useState<Dong[]>([]);
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);
  const [moNcc, setMoNcc] = useState<Partial<DoiTac> | null>(null);
  const [moSp, setMoSp] = useState<{ key: string; banDau: Partial<SanPham> & { dvt_ten?: string } } | null>(null);
  const [hopNgay, setHopNgay] = useState<"tiep_nhan" | "doi_ngay" | null>(null);
  const [ngayGiao, setNgayGiao] = useState(homNay());
  const [anhGhiChu, setAnhGhiChu] = useState<string | null>(null);
  const [lanTai, setLanTai] = useState(0); // tăng để tải lại đơn sau khi lưu / tiếp nhận

  // Tải đơn
  useEffect(() => {
    if (laMoi) {
      if (!q) return;
      const kho = Number(q.get("kho")) || dm.kho[0]?.id || 1;
      setDau({
        hang_muc: q.get("loai") === "ban" ? "Bán hàng" : "Mua hàng",
        doi_tac_id: null,
        vi_tri_kho_id: kho,
        ngay_dat: homNay(),
        han_giao: "",
        du_an_id: q.get("du_an") ? Number(q.get("du_an")) : null,
        so_chung_tu_ncc: "",
        ghi_chu: "",
        anh_chung_tu_id: null,
      });
      setDong([dongTrong()]);
      return;
    }
    (async () => {
      const db = supabase();
      const [d, ct] = await Promise.all([
        db.from("v_don_hang").select("*").eq("id", id).maybeSingle(),
        db.from("chi_tiet_don_hang").select("*").eq("don_hang_id", id).order("id"),
      ]);
      if (!d.data) return setLoi("Không tìm thấy đơn hoặc bạn không có quyền xem đơn này.");
      const x = d.data as DonHangView;
      setDon(x);
      setDau({
        hang_muc: x.hang_muc,
        doi_tac_id: x.doi_tac_id,
        vi_tri_kho_id: x.vi_tri_kho_id,
        ngay_dat: x.ngay_dat,
        han_giao: x.han_giao ?? "",
        du_an_id: x.du_an_id,
        so_chung_tu_ncc: x.so_chung_tu_ncc ?? "",
        ghi_chu: x.ghi_chu ?? "",
        anh_chung_tu_id: null,
      });
      setDong(
        (ct.data ?? []).map((r) => ({
          key: khoa(),
          san_pham_id: r.san_pham_id,
          so_luong: String(r.so_luong),
          don_gia: String(r.don_gia),
          vat_pct: String(r.vat_pct),
          ghi_chu: r.ghi_chu ?? "",
        })),
      );
      // ảnh chứng từ gắn với đơn
      const { data: dh } = await db.from("don_hang").select("anh_chung_tu_id").eq("id", id).single();
      if (dh?.anh_chung_tu_id) {
        setDau((p) => (p ? { ...p, anh_chung_tu_id: dh.anh_chung_tu_id } : p));
        const { data: a } = await db.from("anh_chung_tu").select("storage_path").eq("id", dh.anh_chung_tu_id).single();
        if (a) {
          const path = a.storage_path.replace(/^chung-tu\//, "");
          const s = await db.storage.from("chung-tu").createSignedUrl(path, 3600);
          setAnhGhiChu(s.data?.signedUrl ?? null);
        }
      }
    })();
  }, [id, laMoi, q, dm.kho, lanTai]);

  // Mở từ nút "Đặt hàng" ở trang Sản phẩm: /don-hang/moi?loai=mua&sp=12,15 → điền sẵn dòng hàng + NCC mặc định
  const daDienSp = useRef(false);
  useEffect(() => {
    if (!laMoi || !q || daDienSp.current || !dau || dm.sanPham.length === 0) return;
    const ids = (q.get("sp") ?? "").split(",").map(Number).filter(Boolean);
    daDienSp.current = true;
    if (!ids.length) return;
    const ds = ids.map((i) => dm.sanPham.find((s) => s.id === i)).filter((s): s is SanPham => !!s);
    if (!ds.length) return;
    const mua = dau.hang_muc === "Mua hàng";
    setDong(ds.map((s) => ({ ...dongTrong(), san_pham_id: s.id, don_gia: String((mua ? s.gia_nhap_gan_nhat : s.gia_ban) ?? "") })));
    const ncc = mua ? ds.find((s) => s.ncc_mac_dinh_id)?.ncc_mac_dinh_id : null;
    if (ncc && !dau.doi_tac_id) setDau({ ...dau, doi_tac_id: ncc });
  }, [laMoi, q, dau, dm.sanPham]);

  const laMua = dau?.hang_muc === "Mua hàng";
  const sua =
    laMoi ||
    (!!don && don.trang_thai !== "Đã hủy" && ((don.trang_thai === "Mới" && don.nguoi_lap_id === toi.id) || laPhuTrach));

  const optDoiTac = useMemo(
    () =>
      dm.doiTac
        .filter((d) => d.hoat_dong || d.id === dau?.doi_tac_id)
        .filter((d) => d.loai === "Cả hai" || d.loai === (laMua ? "Nhà cung cấp" : "Khách hàng") || d.id === dau?.doi_tac_id)
        .map((d) => ({ value: d.id, label: d.ten, sub: [d.ma, d.mst && `MST ${d.mst}`, d.sdt].filter(Boolean).join(" · ") })),
    [dm.doiTac, laMua, dau?.doi_tac_id],
  );
  const optSp = useMemo(
    () =>
      dm.sanPham
        .filter((s) => s.trang_thai === "Đang dùng" || dong.some((d) => d.san_pham_id === s.id))
        .map((s) => ({
          value: s.id,
          label: `${s.ten_sp}${s.thong_so ? ` – ${s.thong_so}` : ""}`,
          sub: [s.ma_sp, s.ma_hang_ncc, dm.nhomHang.find((n) => n.id === s.nhom_hang_id)?.ten].filter(Boolean).join(" · "),
        })),
    [dm.sanPham, dm.nhomHang, dong],
  );

  const sp = (sid: number | null) => dm.sanPham.find((s) => s.id === sid);
  const dvt = (sid: number | null) => dm.dvt.find((d) => d.id === sp(sid)?.dvt_id)?.ten ?? "";

  const tinh = dong.reduce(
    (t, d) => {
      const tt = Number(d.so_luong || 0) * Number(d.don_gia || 0);
      t.hang += tt;
      t.vat += Math.round((tt * Number(d.vat_pct || 0)) / 100);
      return t;
    },
    { hang: 0, vat: 0 },
  );

  const setD = (key: string, k: keyof Dong, v: unknown) => setDong((ds) => ds.map((d) => (d.key === key ? { ...d, [k]: v } : d)));

  function chonSp(key: string, sid: number | null) {
    const s = sp(sid);
    setDong((ds) =>
      ds.map((d) =>
        d.key === key
          ? { ...d, san_pham_id: sid, goi_y: undefined, don_gia: d.don_gia || String((laMua ? s?.gia_nhap_gan_nhat : s?.gia_ban) ?? "") }
          : d,
      ),
    );
  }

  function apDungAnh(kq: KetQuaAi, anhId: number | null) {
    if (!dau) return;
    // Nhà cung cấp: khớp theo MST rồi theo tên
    const n = kq.ncc;
    let doiTacId = dau.doi_tac_id;
    if (n) {
      const khop =
        dm.doiTac.find((d) => n.mst && d.mst && d.mst.replace(/\D/g, "") === n.mst.replace(/\D/g, "")) ??
        dm.doiTac.find((d) => n.ten && d.ten.toLowerCase() === n.ten.toLowerCase());
      if (khop) doiTacId = khop.id;
      else if (n.ten) setMoNcc({ ...doiTacTuAnh(kq), loai: laMua ? "Nhà cung cấp" : "Khách hàng" });
    }
    setDau({
      ...dau,
      doi_tac_id: doiTacId,
      so_chung_tu_ncc: kq.so_chung_tu ?? dau.so_chung_tu_ncc,
      ngay_dat: kq.ngay && /^\d{4}-\d{2}-\d{2}$/.test(kq.ngay) ? kq.ngay : dau.ngay_dat,
      anh_chung_tu_id: anhId ?? dau.anh_chung_tu_id,
    });
    // Dòng hàng: khớp theo mã hàng NCC rồi theo tên
    const moi: Dong[] = kq.san_pham.map((s) => {
      const khop =
        dm.sanPham.find((p) => s.ma_ncc && p.ma_hang_ncc && p.ma_hang_ncc.toLowerCase() === s.ma_ncc.toLowerCase()) ??
        dm.sanPham.find((p) => p.ten_sp.toLowerCase() === s.ten.toLowerCase());
      return {
        key: khoa(),
        san_pham_id: khop?.id ?? null,
        so_luong: String(s.so_luong ?? 1),
        don_gia: s.don_gia != null ? String(s.don_gia) : "",
        vat_pct: String(s.vat ?? 8),
        ghi_chu: "",
        goi_y: khop ? undefined : { ten: s.ten, ma_ncc: s.ma_ncc, thong_so: s.thong_so, dvt: s.dvt, nhom: s.nhom_goi_y },
      };
    });
    if (moi.length) setDong((ds) => [...ds.filter((d) => d.san_pham_id || d.goi_y), ...moi]);
  }

  async function luu() {
    if (!dau) return;
    setLoi(null);
    if (!dau.doi_tac_id) return setLoi(laMua ? "Chọn nhà cung cấp" : "Chọn khách hàng");
    const chuaKhop = dong.filter((d) => !d.san_pham_id && d.goi_y);
    if (chuaKhop.length) return setLoi(`Còn ${chuaKhop.length} dòng từ ảnh chưa có trong danh mục sản phẩm. Bấm “Tạo SP” ở từng dòng.`);
    const hopLe = dong.filter((d) => d.san_pham_id);
    if (!hopLe.length) return setLoi("Thêm ít nhất 1 dòng sản phẩm");
    if (hopLe.some((d) => !(Number(d.so_luong) > 0))) return setLoi("Số lượng phải lớn hơn 0");
    const ids = hopLe.map((d) => d.san_pham_id);
    if (new Set(ids).size !== ids.length) return setLoi("Một sản phẩm đang nằm ở 2 dòng. Hãy gộp lại thành 1 dòng.");
    setDang(true);
    const { data, error } = await supabase().rpc("luu_don_hang", {
      p_don: { ...dau, id: laMoi ? null : Number(id) },
      p_chi_tiet: hopLe.map((d) => ({
        san_pham_id: d.san_pham_id,
        so_luong: Number(d.so_luong),
        don_gia: Number(d.don_gia || 0),
        vat_pct: Number(d.vat_pct || 0),
        ghi_chu: d.ghi_chu,
      })),
    });
    setDang(false);
    if (error) return setLoi(loiDeHieu(error));
    taiLaiDem();
    if (laMoi) router.replace(`/don-hang/${data}`);
    else setLanTai((n) => n + 1);
  }

  async function goiRpc(ten: string, args: Record<string, unknown>) {
    const { error } = await supabase().rpc(ten, args);
    if (error) return setLoi(loiDeHieu(error));
    taiLaiDem();
    setHopNgay(null);
    setLanTai((n) => n + 1);
  }

  async function xoaDon() {
    if (!don || !confirm(`Xóa hẳn đơn ${don.so_don}? (Nên dùng Hủy để giữ lịch sử)`)) return;
    const { error } = await supabase().from("don_hang").delete().eq("id", don.id);
    if (error) return setLoi(loiDeHieu(error));
    taiLaiDem();
    router.replace("/don-hang");
  }

  if (!dau) return loi ? <ErrorBox msg={loi} /> : <Loading />;

  return (
    <div className="space-y-4 pb-24">
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/don-hang" className="rounded-lg p-1.5 text-slate-500 hover:bg-white">
          <ArrowLeft size={20} />
        </Link>
        <h1 className="text-lg font-extrabold text-slate-900">
          {laMoi ? (laMua ? "Tạo đơn mua hàng" : "Tạo đơn bán hàng") : `${laMua ? "Đơn mua" : "Đơn bán"} ${don?.so_don}`}
        </h1>
        {don && <TrangThaiPill t={don.trang_thai_hien_thi} />}
        <div className="ml-auto flex flex-wrap gap-2">
          {sua && laMua && <PhotoReader mucDich="don_hang" label="Chụp đơn / báo giá NCC" onKetQua={apDungAnh} />}
          {don && (
            <Link href={`/don-hang/${don.id}/in`}>
              <Button variant="outline"><Printer size={16} /> {laMua ? "In phiếu nhập" : "In phiếu xuất"}</Button>
            </Link>
          )}
          {don && laPhuTrach && don.trang_thai === "Mới" && (
            <Button variant="green" onClick={() => { setNgayGiao(don.han_giao ?? homNay()); setHopNgay("tiep_nhan"); }}>
              <CheckCircle2 size={16} /> Tiếp nhận
            </Button>
          )}
          {don && laPhuTrach && don.trang_thai === "Đang xử lý" && (
            <Button variant="outline" onClick={() => { setNgayGiao(don.han_giao ?? homNay()); setHopNgay("doi_ngay"); }}>
              <CalendarClock size={16} /> Dời ngày giao
            </Button>
          )}
          {don && don.trang_thai !== "Đã hủy" && ((don.trang_thai === "Mới" && don.nguoi_lap_id === toi.id) || laPhuTrach) && (
            <Button variant="outline" onClick={() => confirm(`Hủy đơn ${don.so_don}?`) && goiRpc("huy_don", { p_don_hang_id: don.id })}>
              <XCircle size={16} /> Hủy đơn
            </Button>
          )}
          {don && (laAdmin || (don.trang_thai === "Mới" && don.nguoi_lap_id === toi.id)) && (
            <Button variant="ghost" onClick={xoaDon} title="Xóa đơn"><Trash2 size={16} /></Button>
          )}
        </div>
      </div>

      {don && (
        <div className="flex flex-wrap gap-x-6 gap-y-1 rounded-xl bg-white px-4 py-2.5 text-sm text-slate-600 ring-1 ring-slate-200">
          <span>Người lập: <b>{don.nguoi_lap}</b></span>
          {don.nguoi_phu_trach && <span>Phụ trách: <b>{don.nguoi_phu_trach}</b></span>}
          {don.ngay_tiep_nhan && <span>Tiếp nhận: {fmtNgay(don.ngay_tiep_nhan)}</span>}
          {don.han_giao && <span>Ngày giao: <b>{fmtNgay(don.han_giao)}</b></span>}
          <span>Số phiếu in: {don.so_phieu_in}</span>
          {!sua && <Pill color="gray">Chỉ xem – đơn đã được tiếp nhận</Pill>}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center gap-2.5 bg-navy-900 px-4 py-3 text-white">
          {laMua ? <ShoppingCart size={18} className="text-sky-400" /> : <Truck size={18} className="text-sky-400" />}
          <h2 className="text-[15px] font-bold">
            Thông tin đơn {laMua ? "mua hàng" : "bán hàng"}
            <span className="ml-1.5 text-sky-300">[{don?.so_don ?? "Số đơn tự sinh"}]</span>
          </h2>
        </div>
        <div className="space-y-4 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Loại đơn" icon={Tag} required>
              <Select value={dau.hang_muc} disabled={!laMoi} onChange={(e) => setDau({ ...dau, hang_muc: e.target.value as HangMucDon, doi_tac_id: null })}>
                <option>Mua hàng</option>
                <option>Bán hàng</option>
              </Select>
            </Field>
            <Field label={laMua ? "Nhà cung cấp" : "Khách hàng"} icon={Store} required className="lg:col-span-2" hint="Chưa có trong danh sách thì bấm + để thêm mới">
              <div className="flex gap-2">
                <Combobox
                  className="flex-1"
                  options={optDoiTac}
                  value={dau.doi_tac_id}
                  disabled={!sua}
                  onChange={(v) => setDau({ ...dau, doi_tac_id: v ? Number(v) : null })}
                  placeholder={laMua ? "Gõ hoặc chọn nhà cung cấp..." : "Gõ hoặc chọn khách hàng..."}
                />
                {sua && (
                  <Button type="button" variant="outline" onClick={() => setMoNcc({ loai: laMua ? "Nhà cung cấp" : "Khách hàng" })} title="Thêm mới">
                    <Plus size={16} />
                  </Button>
                )}
              </div>
            </Field>
            <Field label={laMua ? "Số báo giá / đơn NCC" : "Số PO của khách"} icon={FileText}>
              <Input value={dau.so_chung_tu_ncc} disabled={!sua} onChange={(e) => setDau({ ...dau, so_chung_tu_ncc: e.target.value })} placeholder={laMua ? "VD: BG-2412/NA" : "VD: PO-0098"} />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <FormSection tone="yellow" title="Giao nhận" icon={Warehouse}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label={laMua ? "Nhận hàng tại" : "Xuất từ"} required>
                  <Select value={dau.vi_tri_kho_id} disabled={!sua} onChange={(e) => setDau({ ...dau, vi_tri_kho_id: Number(e.target.value) })}>
                    {dm.kho.filter((k) => k.hoat_dong || k.id === dau.vi_tri_kho_id).map((k) => <option key={k.id} value={k.id}>{k.ten}</option>)}
                  </Select>
                </Field>
                <Field label="Ngày đặt" required>
                  <Input type="date" value={dau.ngay_dat} disabled={!sua} onChange={(e) => setDau({ ...dau, ngay_dat: e.target.value })} />
                </Field>
                <Field label="Ngày giao mong muốn">
                  <Input type="date" value={dau.han_giao} min={dau.ngay_dat} disabled={!sua} onChange={(e) => setDau({ ...dau, han_giao: e.target.value })} />
                </Field>
              </div>
            </FormSection>
            <FormSection tone="blue" title="Dự án / công trình" icon={HardHat}>
              <Field label="Gắn với dự án" hint="Để tổng hợp chi phí vật tư theo công trình">
                <Select value={dau.du_an_id ?? ""} disabled={!sua} onChange={(e) => setDau({ ...dau, du_an_id: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">— Không gắn dự án —</option>
                  {dm.duAn.map((d) => <option key={d.id} value={d.id}>{d.ma_du_an} – {d.ten_du_an}</option>)}
                </Select>
              </Field>
            </FormSection>
          </div>

          <Field label="Ghi chú" icon={FileText}>
            <Textarea value={dau.ghi_chu} disabled={!sua} onChange={(e) => setDau({ ...dau, ghi_chu: e.target.value })} placeholder="Điều kiện giao hàng, thanh toán, người nhận tại công trường..." />
          </Field>
          {anhGhiChu && (
            <a href={anhGhiChu} target="_blank" rel="noreferrer" className="text-sm text-blue-600 underline">
              Xem ảnh chứng từ đã chụp
            </a>
          )}
        </div>
      </div>

      <Card>
        <SectionHeader title="Chi tiết hàng hóa" count={dong.filter((d) => d.san_pham_id).length}>
          {sua && (
            <>
              <Button size="sm" variant="outline" onClick={() => setMoSp({ key: "", banDau: {} })}><Plus size={14} /> SP mới</Button>
              <Button size="sm" onClick={() => setDong([...dong, dongTrong()])}><Plus size={14} /> Thêm dòng</Button>
            </>
          )}
        </SectionHeader>
        <div className="divide-y divide-slate-100">
          {dong.map((d, i) => {
            const thanhTien = Number(d.so_luong || 0) * Number(d.don_gia || 0);
            return (
              <div key={d.key} className="grid grid-cols-12 items-end gap-2 px-4 py-3">
                <div className="col-span-12 lg:col-span-5">
                  <div className="mb-1 text-xs font-semibold text-slate-500">#{i + 1} Sản phẩm</div>
                  {d.goi_y && !d.san_pham_id ? (
                    <div className="flex items-center gap-2 rounded-lg border border-orange-300 bg-orange-50 px-3 py-1.5 text-sm">
                      <span className="flex-1 truncate">
                        <b>{d.goi_y.ten}</b>
                        <span className="text-xs text-orange-700"> · chưa có trong danh mục</span>
                      </span>
                      <Button
                        size="sm"
                        variant="orange"
                        onClick={() =>
                          setMoSp({
                            key: d.key,
                            banDau: {
                              ten_sp: d.goi_y!.ten,
                              thong_so: d.goi_y!.thong_so,
                              ma_hang_ncc: d.goi_y!.ma_ncc,
                              dvt_ten: d.goi_y!.dvt ?? "Cái",
                              gia_nhap_gan_nhat: Number(d.don_gia) || null,
                              nhom_hang_id: nhomTheoTen(d.goi_y!.nhom, dm.nhomHang),
                              ncc_mac_dinh_id: dau.doi_tac_id,
                              nguon: "anh",
                            },
                          })
                        }
                      >
                        Tạo SP
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setD(d.key, "goi_y", undefined)}>Chọn có sẵn</Button>
                    </div>
                  ) : (
                    <Combobox options={optSp} value={d.san_pham_id} disabled={!sua} onChange={(v) => chonSp(d.key, v ? Number(v) : null)} placeholder="Chọn sản phẩm..." />
                  )}
                </div>
                <div className="col-span-4 lg:col-span-2">
                  <div className="mb-1 text-xs font-semibold text-slate-500">SL {dvt(d.san_pham_id) && `(${dvt(d.san_pham_id)})`}</div>
                  <Input type="number" min={0} step="any" value={d.so_luong} disabled={!sua} onChange={(e) => setD(d.key, "so_luong", e.target.value)} />
                </div>
                <div className="col-span-5 lg:col-span-2">
                  <div className="mb-1 text-xs font-semibold text-slate-500">Đơn giá (chưa VAT)</div>
                  <Input type="number" min={0} value={d.don_gia} disabled={!sua} onChange={(e) => setD(d.key, "don_gia", e.target.value)} />
                </div>
                <div className="col-span-3 lg:col-span-1">
                  <div className="mb-1 text-xs font-semibold text-slate-500">VAT %</div>
                  <Input type="number" min={0} max={100} value={d.vat_pct} disabled={!sua} onChange={(e) => setD(d.key, "vat_pct", e.target.value)} />
                </div>
                <div className="col-span-10 text-right lg:col-span-1">
                  <div className="mb-1 text-xs font-semibold text-slate-500">Thành tiền</div>
                  <div className="py-2 text-sm font-semibold">{fmtTien(thanhTien)}</div>
                </div>
                <div className="col-span-2 text-right lg:col-span-1">
                  {sua && (
                    <button onClick={() => setDong(dong.filter((x) => x.key !== d.key))} className="rounded p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Xóa dòng">
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {dong.length === 0 && <div className="px-4 py-6 text-center text-sm text-slate-400">Chưa có dòng hàng</div>}
        </div>
        <div className="flex flex-col items-end gap-1 border-t border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <div>Tiền hàng: <b>{fmtTien(tinh.hang)}</b></div>
          <div>Tiền VAT: <b>{fmtTien(tinh.vat)}</b></div>
          <div className="text-base">Tổng thanh toán: <b className="text-blue-700">{fmtTien(tinh.hang + tinh.vat)} đ</b></div>
        </div>
      </Card>

      <ErrorBox msg={loi} />

      {sua && (
        <div className="fixed inset-x-0 bottom-0 z-20 flex justify-end gap-2 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:left-[262px]">
          <Link href="/don-hang"><Button variant="outline">Đóng</Button></Link>
          <Button variant="green" onClick={luu} disabled={dang}>{dang ? "Đang lưu..." : laMoi ? "Lưu đơn" : "Lưu thay đổi"}</Button>
        </div>
      )}

      <DoiTacForm
        open={!!moNcc}
        banDau={moNcc}
        onClose={() => setMoNcc(null)}
        onSaved={(d) => {
          setDau((p) => (p ? { ...p, doi_tac_id: d.id } : p));
          setMoNcc(null);
        }}
      />
      <SanPhamForm
        open={!!moSp}
        banDau={moSp?.banDau ?? null}
        onClose={() => setMoSp(null)}
        onSaved={(s) => {
          if (moSp?.key) setDong((ds) => ds.map((d) => (d.key === moSp.key ? { ...d, san_pham_id: s.id, goi_y: undefined } : d)));
          else setDong((ds) => [...ds.filter((d) => d.san_pham_id || d.goi_y), { ...dongTrong(), san_pham_id: s.id, don_gia: String((laMua ? s.gia_nhap_gan_nhat : s.gia_ban) ?? "") }]);
          setMoSp(null);
        }}
      />
      <Modal
        open={!!hopNgay}
        onClose={() => setHopNgay(null)}
        icon={hopNgay === "tiep_nhan" ? CheckCircle2 : CalendarClock}
        title={hopNgay === "tiep_nhan" ? "Tiếp nhận đơn" : "Dời ngày giao"}
        ma={don?.so_don}
        footer={
          <>
            <Button variant="outline" onClick={() => setHopNgay(null)}>Đóng</Button>
            <Button
              variant="green"
              onClick={() =>
                goiRpc(hopNgay === "tiep_nhan" ? "tiep_nhan_don" : "doi_ngay_giao", { p_don_hang_id: don!.id, p_han_giao: ngayGiao })
              }
            >
              Xác nhận
            </Button>
          </>
        }
      >
        <p className="mb-4 rounded-xl border border-blue-100 bg-blue-50/50 px-3 py-2.5 text-sm text-slate-600">
          {hopNgay === "tiep_nhan"
            ? "Đơn chuyển sang Đang xử lý và bạn là người phụ trách. Qua ngày giao, đơn tự thành Đã giao và tính vào tồn kho."
            : "Hàng giao trễ: chọn ngày giao mới. Đơn sẽ ở trạng thái Đang xử lý tới ngày đó."}
        </p>
        <Field label="Ngày giao hàng" icon={Truck} required>
          <Input type="date" value={ngayGiao} min={don?.ngay_dat} onChange={(e) => setNgayGiao(e.target.value)} />
        </Field>
      </Modal>
    </div>
  );
}
