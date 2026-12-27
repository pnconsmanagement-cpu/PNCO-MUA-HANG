"use client";

import { docNho, ghiNho, KHOA_TON, layTonKho } from "@/lib/bo-nho";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Copy, FileDown, ImageIcon, LayoutGrid, List, Package, Pencil, Plus, Search, Tag, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { fmtSo, fmtTien, loiDeHieu, boDau } from "@/lib/format";
import { xuatExcel } from "@/lib/csv";
import { tinhTon, type KetQuaAi, type SanPham, type TonKho } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { layDvtId, nhomTheoTen, SanPhamForm, timNcc } from "@/components/forms";
import { PhotoReader } from "@/components/photo-reader";
import { AnhSanPhamModal } from "@/components/anh-san-pham";
import { HoSoModal, NutHoSo } from "@/components/ho-so-don";
import { idThuMucDrive } from "@/lib/ho-so";
import { Combobox, optDoiTac } from "@/components/combobox";
import { Button, Card, cx, Empty, ErrorBox, Input, Modal, Pill, Select, TaiThem, useHienDan } from "@/components/ui";

function bangTon(ds: TonKho[] | undefined) {
  const m: Record<string, Record<string, number>> = {};
  for (const r of ds ?? []) (m[r.ma_sp] ??= {})[r.vi_tri] = Number(r.ton);
  return m;
}

type DongAnh = KetQuaAi["san_pham"][number] & { chon: boolean; nhom_id: number | undefined };

export default function SanPhamPage() {
  const { dm, co, taiLaiDanhMuc, suaDanhMuc } = useApp();
  const khoTon = dm.kho.filter(tinhTon);
  const duocThem = co("san_pham", "them");
  const xemGia = co("gia_sp", "xem");
  const [moAnh, setMoAnh] = useState<SanPham | null>(null);
  const [moCat, setMoCat] = useState<SanPham | null>(null); // cửa sổ Catalogue (link + file)
  const [soTepCat, setSoTepCat] = useState<Map<number, number>>(() => docNho<Map<number, number>>("so_tep_cat") ?? new Map());
  const [tim, setTim] = useState("");
  const [nhom, setNhom] = useState("");
  const [nhomCon, setNhomCon] = useState("");
  const [con2, setCon2] = useState("");
  const [ncc, setNcc] = useState(""); // lọc theo nhà cung cấp
  const [tt, setTt] = useState("Đang dùng");
  const [che, setChe] = useState<"the" | "bang">("bang");
  // điện thoại: mặc định xem dạng thẻ (bảng quá rộng)
  useEffect(() => {
    if (window.innerWidth < 768) setChe("the");
  }, []);
  const [form, setForm] = useState<Partial<SanPham> | null>(null);
  const [mau, setMau] = useState<SanPham | null>(null); // sản phẩm đang chọn để copy
  const [ton, setTon] = useState<Record<string, Record<string, number>>>(() => bangTon(docNho<TonKho[]>(KHOA_TON)));
  const [anh, setAnh] = useState<{ ds: DongAnh[]; ncc: number | null; anhId: number | null } | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);

  useEffect(() => {
    // bảng tồn đọc chung với các trang khác (không đọc lại view nặng mỗi lần mở trang)
    layTonKho().then((d) => setTon(bangTon(d)), () => {});
    taiSoTepCat();
    // Tồn kho chỉ đổi khi có đơn / điều chỉnh tồn, không đổi khi sửa thông tin sản phẩm:
    // tải 1 lần khi mở trang (trước đây tải lại cả bảng tồn sau MỖI lần lưu sản phẩm)
  }, []);

  // Số file catalogue của từng sản phẩm (bảng nhỏ: chỉ lấy cột id sản phẩm)
  function taiSoTepCat() {
    supabase()
      .from("tep_san_pham")
      .select("san_pham_id")
      .limit(10000)
      .then(({ data }) => {
        const m = new Map<number, number>();
        for (const r of (data ?? []) as { san_pham_id: number }[]) m.set(r.san_pham_id, (m.get(r.san_pham_id) ?? 0) + 1);
        ghiNho("so_tep_cat", m);
        setSoTepCat(m);
      });
  }
  const doiTuongCat = useMemo(() => (moCat ? { id: moCat.id, ma: moCat.ma_sp, link: moCat.link_catalogue } : null), [moCat]);
  const nutCat = (x: SanPham) => (
    <span onClick={(e) => e.stopPropagation()}>
      <NutHoSo ten="Catalogue" soTep={soTepCat.get(x.id) ?? 0} coLink={!!x.link_catalogue && !idThuMucDrive(x.link_catalogue)} onClick={() => setMoCat(x)} />
    </span>
  );

  // Tra tên theo id bằng bảng tra (Map) thay vì .find() trên cả danh sách cho từng dòng
  const bang = useMemo(() => {
    const ten = <T extends { id: number }>(ds: T[], f: (x: T) => string) => new Map(ds.map((x) => [x.id, f(x)]));
    return {
      nhom: ten(dm.nhomHang, (x) => x.ten),
      con: ten(dm.nhomCon, (x) => x.ten),
      con2: ten(dm.nhomCon2, (x) => x.ten),
      dvt: ten(dm.dvt, (x) => x.ten),
      ncc: ten(dm.doiTac, (x) => x.ten),
    };
  }, [dm.nhomHang, dm.nhomCon, dm.nhomCon2, dm.dvt, dm.doiTac]);
  // Chuỗi tìm kiếm (đã bỏ dấu) tính 1 lần cho mỗi sản phẩm, không tính lại mỗi lần gõ phím
  const chuoiTim = useMemo(
    () => new Map(dm.sanPham.map((x) => [x.id, boDau(`${x.ma_sp} ${x.ten_sp} ${x.thong_so ?? ""} ${x.ma_hang_ncc ?? ""} ${bang.con2.get(x.nhom_con2_id ?? -1) ?? ""}`)])),
    [dm.sanPham, bang],
  );
  // Gõ tìm: ô nhập phản hồi ngay, bảng lọc lại ngay sau đó (không làm giật khi gõ)
  const timHoan = useDeferredValue(tim);

  const loc = useMemo(() => {
    const s = boDau(timHoan.trim());
    return dm.sanPham.filter(
      (x) =>
        (!s || chuoiTim.get(x.id)!.includes(s)) &&
        (!con2 || x.nhom_con2_id === Number(con2)) &&
        (!ncc || x.ncc_mac_dinh_id === Number(ncc)) &&
        (!nhom || x.nhom_hang_id === Number(nhom)) &&
        (!nhomCon || x.nhom_con_id === Number(nhomCon)) &&
        (!tt || x.trang_thai === tt),
    ).sort(
      // Nhập sau nằm trên: theo thời gian tạo, cùng lúc thì mã lớn hơn ở trên (VT0146 → VT0001)
      (a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? "") || b.ma_sp.localeCompare(a.ma_sp, "vi", { numeric: true }),
    );
  }, [dm.sanPham, chuoiTim, timHoan, nhom, nhomCon, con2, ncc, tt]);

  // Chỉ vẽ trước 100 dòng, cuộn xuống tự vẽ thêm (vẽ cả nghìn dòng một lúc làm trang giật mỗi lần bấm)
  const { so: soHien, con: conLai, them: hienThem } = useHienDan(loc.length, [timHoan, nhom, nhomCon, con2, ncc, tt, che].join("|"));
  const hien = useMemo(() => loc.slice(0, soHien), [loc, soHien]);

  const tenNhom = (id: number) => bang.nhom.get(id) ?? "";
  const tenCon = (id: number | null) => (id == null ? "" : bang.con.get(id) ?? "");
  const tenCon2 = (id: number | null) => (id == null ? "" : bang.con2.get(id) ?? "");
  const tenDvt = (id: number) => bang.dvt.get(id) ?? "";

  async function luuTuAnh() {
    if (!anh) return;
    setDang(true);
    setLoi(null);
    try {
      let ds = dm.dvt;
      const moi: SanPham[] = [];
      for (const s of anh.ds.filter((x) => x.chon)) {
        if (!s.nhom_id) throw new Error(`Chọn nhóm hàng cho “${s.ten}”`);
        const dvtId = await layDvtId(s.dvt || "Cái", ds);
        ds = [...ds, { id: dvtId, ten: s.dvt || "Cái" }];
        const { data, error } = await supabase().from("san_pham").insert({
          ten_sp: s.ten,
          nhom_hang_id: s.nhom_id,
          dvt_id: dvtId,
          thong_so: s.thong_so,
          ma_hang_ncc: s.ma_ncc,
          ncc_mac_dinh_id: anh.ncc,
          gia_nhap_gan_nhat: s.don_gia,
          nguon: "anh",
          anh_chung_tu_id: anh.anhId,
        }).select().single();
        if (error) throw error;
        moi.push(data as SanPham);
      }
      // thêm ngay vào bảng; tải lại riêng sản phẩm + ĐVT ở nền
      suaDanhMuc((d) => ({ ...d, sanPham: [...d.sanPham, ...moi] }));
      void taiLaiDanhMuc(["sanPham", "dvt"]).catch(() => {});
      setAnh(null);
    } catch (e) {
      setLoi(loiDeHieu(e));
    } finally {
      setDang(false);
    }
  }

  // Đếm số sản phẩm theo nhóm / nhóm con / nhóm con 2 / NCC: 1 vòng duyệt, thay vì lọc lại cả danh sách cho từng nút
  const dem = useMemo(() => {
    const d = { tong: 0, nhom: new Map<number, number>(), con: new Map<number, number>(), con2: new Map<number, number>(), ncc: new Map<number, number>() };
    const cong = (m: Map<number, number>, k: number | null) => k != null && m.set(k, (m.get(k) ?? 0) + 1);
    for (const x of dm.sanPham) {
      if (tt && x.trang_thai !== tt) continue;
      d.tong++;
      cong(d.nhom, x.nhom_hang_id);
      cong(d.con, x.nhom_con_id);
      cong(d.con2, x.nhom_con2_id);
      cong(d.ncc, x.ncc_mac_dinh_id);
    }
    return d;
  }, [dm.sanPham, tt]);
  const demNhom = (id: number) => dem.nhom.get(id) ?? 0;
  const demCon2 = (id: number) => dem.con2.get(id) ?? 0;
  const demCon = (id: number) => dem.con.get(id) ?? 0;
  const tenNcc = (id: number | null) => (id == null ? "" : bang.ncc.get(id) ?? "");
  const nccOptions = useMemo(
    () => [
      { value: "", label: "Mọi nhà cung cấp" },
      ...dm.doiTac
        .map((d) => ({ d, n: dem.ncc.get(d.id) ?? 0 }))
        .filter(({ d, n }) => n > 0 || d.loai === "Nhà cung cấp" || d.loai === "Cả hai")
        .sort((a, b) => b.n - a.n || a.d.ten.localeCompare(b.d.ten, "vi"))
        .map(({ d, n }) => optDoiTac(d, `${d.ten} (${n})`)),
    ],
    [dm.doiTac, dem],
  );
  /** Bấm vào dòng / thẻ để chọn làm mẫu copy (bỏ qua khi bấm nút, link, ảnh) */
  const chonMau = (e: React.MouseEvent, x: SanPham) => {
    if ((e.target as HTMLElement).closest("button,a,input")) return;
    setMau((m) => (m?.id === x.id ? null : x));
  };
  /** Copy sản phẩm: điền sẵn nhóm, hạng mục, NCC, thương hiệu, ĐVT; tên / mã / ảnh để trống */
  const copySp = (x: SanPham) =>
    setForm({
      nhom_hang_id: x.nhom_hang_id,
      nhom_con_id: x.nhom_con_id,
      nhom_con2_id: x.nhom_con2_id,
      ncc_mac_dinh_id: x.ncc_mac_dinh_id,
      dvt_id: x.dvt_id,
      ton_toi_thieu: x.ton_toi_thieu,
    });

  async function xoa(x: SanPham) {
    if (!confirm(`Xóa ${x.ma_sp} - ${x.ten_sp}?`)) return;
    setLoi(null);
    const { error } = await supabase().from("san_pham").delete().eq("id", x.id);
    if (error) {
      const m = loiDeHieu(error);
      return setLoi(m.startsWith("Không xóa được") ? `Không xóa được ${x.ma_sp} vì đã có trong đơn hàng. Hãy bấm Sửa và chuyển sang “Ngừng”.` : m);
    }
    // bỏ dòng vừa xóa ngay trên máy, không tải lại cả 10 bảng danh mục
    suaDanhMuc((d) => ({ ...d, sanPham: d.sanPham.filter((s) => s.id !== x.id) }));
    if (mau?.id === x.id) setMau(null);
  }

  return (
    <div className="space-y-3">
      <Card className="overflow-hidden">
        {/* Thanh tiêu đề navy */}
        <div className="flex flex-wrap items-center gap-3 bg-navy-900 px-4 py-3 text-white">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/15">
            <Package size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[15px] font-extrabold uppercase tracking-wide">Danh mục sản phẩm &amp; vật tư</h1>
              <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-[11px] font-bold text-blue-200 ring-1 ring-blue-400/40">{dm.sanPham.length} mã vật tư</span>
              <span className="rounded-full bg-green-500/15 px-2 py-0.5 text-[11px] font-bold text-green-300 ring-1 ring-green-400/40">{dm.nhomCon.filter((c) => demCon(c.id) > 0).length} nhóm con</span>
            </div>
            <div className="mt-0.5 hidden text-xs text-slate-300 md:block">Danh mục chuẩn kèm quy cách, nhà cung cấp và tồn kho</div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg bg-white/5 p-0.5 ring-1 ring-white/15">
              {(["the", "bang"] as const).map((m) => (
                <button key={m} onClick={() => setChe(m)} className={cx("flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold", che === m ? "bg-blue-600 text-white" : "text-slate-300 hover:text-white")}>
                  {m === "the" ? <LayoutGrid size={13} /> : <List size={13} />} {m === "the" ? "Thẻ" : "Bảng"}
                </button>
              ))}
            </div>
            {duocThem && <PhotoReader
              size="sm"
              mucDich="san_pham"
              label="Nhập SP từ ảnh"
              onKetQua={(kq, anhId) => {
                const ncc = timNcc(kq.ncc, dm.doiTac) ?? null;
                setAnh({ ds: kq.san_pham.map((s) => ({ ...s, chon: true, nhom_id: nhomTheoTen(s.nhom_goi_y, dm.nhomHang) })), ncc, anhId });
              }}
            />}
            <button
              onClick={() =>
                xuatExcel("san-pham", [
                  { tieu_de: "Mã SP", gia_tri: (r: SanPham) => r.ma_sp },
                  { tieu_de: "Tên", gia_tri: (r: SanPham) => r.ten_sp },
                  { tieu_de: "Nhóm", gia_tri: (r: SanPham) => tenNhom(r.nhom_hang_id) },
                  { tieu_de: "Nhóm con", gia_tri: (r: SanPham) => tenCon(r.nhom_con_id) },
                  { tieu_de: "Nhóm con 2 / NSX", gia_tri: (r: SanPham) => tenCon2(r.nhom_con2_id) },
                  { tieu_de: "ĐVT", gia_tri: (r: SanPham) => tenDvt(r.dvt_id) },
                  { tieu_de: "Quy cách", gia_tri: (r: SanPham) => r.thong_so },
                  { tieu_de: "Link catalogue", gia_tri: (r: SanPham) => r.link_catalogue },
                  { tieu_de: "Nhà cung cấp", gia_tri: (r: SanPham) => tenNcc(r.ncc_mac_dinh_id) },
                  ...(xemGia ? [
                    { tieu_de: "Giá nhập", gia_tri: (r: SanPham) => r.gia_nhap_gan_nhat },
                    { tieu_de: "Giá bán", gia_tri: (r: SanPham) => r.gia_ban },
                  ] : []),
                  ...khoTon.map((k) => ({ tieu_de: `Tồn ${k.ma}`, gia_tri: (r: SanPham) => ton[r.ma_sp]?.[k.ma] ?? 0 })),
                ], loc)
              }
              className="flex items-center gap-1.5 rounded-lg bg-white/5 px-3 py-1.5 text-xs font-semibold ring-1 ring-white/20 hover:bg-white/10"
            >
              <FileDown size={14} /> Xuất Excel
            </button>
            {duocThem && (
              <button
                onClick={() => mau && copySp(mau)}
                disabled={!mau}
                title={mau ? `Tạo sản phẩm mới giống nhóm, NCC, thương hiệu của ${mau.ma_sp}` : "Bấm chọn 1 sản phẩm trong danh sách trước"}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-white/5 disabled:text-slate-400 disabled:ring-1 disabled:ring-white/15"
              >
                <Copy size={14} /> {mau ? `Copy ${mau.ma_sp}` : "Copy sản phẩm"}
              </button>
            )}
            {duocThem && (
              <button onClick={() => setForm({})} className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-bold hover:bg-green-700">
                <Plus size={14} /> Thêm sản phẩm
              </button>
            )}
          </div>
        </div>

        {/* Tìm kiếm + nhóm + trạng thái */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 p-3">
          <div className="relative w-full md:w-auto md:min-w-[220px] md:flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input placeholder="Tìm theo tên vật tư, mã SKU, quy cách kỹ thuật..." value={tim} onChange={(e) => setTim(e.target.value)} className="pl-9" />
          </div>
          {/* lọc nhà cung cấp: gõ tìm nhanh, gõ không dấu được */}
          <Combobox
            className="w-full md:w-64"
            value={ncc}
            onChange={(v) => setNcc(v ? String(v) : "")}
            placeholder="Mọi nhà cung cấp"
            options={nccOptions}
          />
          <Select className="max-md:min-w-0 max-md:flex-1 md:w-56" value={nhom} onChange={(e) => { setNhom(e.target.value); setNhomCon(""); setCon2(""); }}>
            <option value="">Tất cả nhóm hàng ({dem.tong})</option>
            {dm.nhomHang.map((n) => <option key={n.id} value={n.id}>{n.ten} ({demNhom(n.id)})</option>)}
          </Select>
          <Select className="w-36" value={tt} onChange={(e) => setTt(e.target.value)}>
            <option value="">Mọi trạng thái</option>
            <option>Đang dùng</option>
            <option>Ngừng</option>
          </Select>
        </div>

        {/* Lọc nhanh */}
        <div className="space-y-2 border-b border-slate-200 px-3 py-2.5">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="flex shrink-0 items-center gap-1.5 text-xs font-bold text-slate-600"><Tag size={14} /> Lọc nhanh:</span>
            <Chip on={!nhom} onClick={() => { setNhom(""); setNhomCon(""); setCon2(""); }} label="Tất cả" n={dem.tong} />
            {dm.nhomHang.map((n) => (
              <Chip key={n.id} on={nhom === String(n.id)} onClick={() => { setNhom(String(n.id)); setNhomCon(""); setCon2(""); }} label={n.ten} n={demNhom(n.id)} />
            ))}
          </div>
          {nhom && dm.nhomCon.some((c) => c.nhom_hang_id === Number(nhom)) && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 pl-[88px]">
              <Chip nho on={!nhomCon} onClick={() => setNhomCon("")} label="Mọi nhóm con" />
              {dm.nhomCon.filter((c) => c.nhom_hang_id === Number(nhom) && demCon(c.id) > 0).map((c) => (
                <Chip nho key={c.id} on={nhomCon === String(c.id)} onClick={() => { setNhomCon(String(c.id)); setCon2(""); }} label={c.ten} n={demCon(c.id)} />
              ))}
            </div>
          )}
          {nhomCon && dm.nhomCon2.some((c) => c.nhom_con_id === Number(nhomCon)) && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 pl-[88px]">
              <span className="shrink-0 text-xs font-bold text-slate-400">↳ Nhóm con 2:</span>
              <Chip nho on={!con2} onClick={() => setCon2("")} label="Tất cả" />
              {dm.nhomCon2.filter((c) => c.nhom_con_id === Number(nhomCon) && demCon2(c.id) > 0).map((c) => (
                <Chip nho key={c.id} on={con2 === String(c.id)} onClick={() => setCon2(String(c.id))} label={c.ten} n={demCon2(c.id)} />
              ))}
            </div>
          )}
        </div>

        {loi && <div className="px-3 pt-3"><ErrorBox msg={loi} /></div>}

        {loc.length === 0 ? (
          <Empty>Chưa có sản phẩm phù hợp. Bấm “Thêm sản phẩm” hoặc chụp ảnh báo giá để nhập nhanh.</Empty>
        ) : che === "bang" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  <th className="w-12 px-3 py-2.5">STT</th>
                  <th className="px-1.5 py-2.5">Mã SKU</th>
                  <th className="px-1.5 py-2.5">Sản phẩm &amp; hình ảnh</th>
                  <th className="px-1.5 py-2.5 text-center">Catalogue</th>
                  <th className="px-1.5 py-2.5">Nhà cung cấp</th>
                  <th className="px-1.5 py-2.5">Nhóm hạng mục</th>
                  <th className="px-1.5 py-2.5 text-center">ĐVT</th>
                  {xemGia && <th className="whitespace-nowrap px-1.5 py-2.5 text-right">Giá nhập</th>}
                  {khoTon.map((k) => <th key={k.ma} className="whitespace-nowrap px-1.5 py-2.5 text-center">Tồn {k.ma}</th>)}
                  <th className="px-1.5 py-2.5 text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {hien.map((x, i) => {
                  const ncc = tenNcc(x.ncc_mac_dinh_id);
                  const con = tenCon(x.nhom_con_id);
                  return (
                    <tr key={x.id} onClick={(e) => chonMau(e, x)} className={cx("cursor-pointer hover:bg-blue-50/40", mau?.id === x.id && "bg-blue-50 outline outline-2 -outline-offset-2 outline-blue-400", x.trang_thai === "Ngừng" && "opacity-50")}>
                      <td className="so px-3 py-2 text-slate-500">{i + 1}</td>
                      <td className="so whitespace-nowrap px-1.5 py-2 font-semibold text-blue-700">{x.ma_sp}</td>
                      <td className="px-1.5 py-2">
                        <div className="flex items-center gap-2.5">
                          <AnhSp url={x.hinh_anh} onClick={() => setMoAnh(x)} />
                          <div className="min-w-0 max-w-[230px]">
                            <div className="line-clamp-2 font-semibold leading-snug text-slate-900" title={x.ten_sp}>
                              {x.ten_sp} {x.nguon === "anh" && <Pill color="orange">ảnh</Pill>}
                            </div>
                            {(x.nhom_con2_id || x.thong_so) && (
                              <div className="line-clamp-1 text-xs text-slate-500" title={x.thong_so ?? ""}>
                                {x.nhom_con2_id && <span className="mr-1.5 rounded bg-indigo-50 px-1.5 py-px text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">{tenCon2(x.nhom_con2_id)}</span>}
                                {x.thong_so}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-1.5 py-2 text-center">
                        {nutCat(x)}
                      </td>
                      <td className="px-1.5 py-2">
                        {ncc ? (
                          <div className="line-clamp-3 w-[210px] font-semibold leading-snug text-slate-900" title={ncc}>{ncc}</div>
                        ) : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-1.5 py-2">
                        <span className="inline-flex max-w-[105px] items-center gap-1 rounded-full bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-200" title={`${tenNhom(x.nhom_hang_id)}${con ? ` / ${con}` : ""}`}>
                          <Tag size={11} className="shrink-0" /><span className="truncate">{con || tenNhom(x.nhom_hang_id)}</span>
                        </span>
                      </td>
                      <td className="px-1.5 py-2 text-center">
                        <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs font-semibold">{tenDvt(x.dvt_id)}</span>
                      </td>
                      {xemGia && <td className="so whitespace-nowrap px-1.5 py-2 text-right font-semibold">{x.gia_nhap_gan_nhat != null ? fmtTien(x.gia_nhap_gan_nhat) : "—"}</td>}
                      {khoTon.map((k, j) => {
                        const t = ton[x.ma_sp]?.[k.ma] ?? 0;
                        const thap = x.ton_toi_thieu > 0 && t < x.ton_toi_thieu && j === 0;
                        return (
                          <td key={k.ma} className="px-1.5 py-2 text-center">
                            <span className={cx("so inline-block min-w-[40px] rounded-full px-2 py-0.5 text-xs font-semibold", thap ? "bg-red-50 text-red-600" : j === 0 ? "bg-blue-50 text-blue-700" : "bg-teal-50 text-teal-700")}>
                              {fmtSo(t)}
                            </span>
                          </td>
                        );
                      })}
                      <td className="px-1.5 py-2">
                        <div className="flex items-center justify-center gap-0.5">
<button onClick={() => setForm(x)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600" title="Sửa"><Pencil size={15} /></button>
                          {co("san_pham", "xoa") && <button onClick={() => xoa(x)} className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Xóa"><Trash2 size={15} /></button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <TaiThem con={conLai} onThem={hienThem} />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 bg-nen p-2.5 sm:grid-cols-2 md:gap-3 md:p-3 xl:grid-cols-3 2xl:grid-cols-4">
            {hien.map((x) => {
              const ncc = tenNcc(x.ncc_mac_dinh_id);
              return (
                <div key={x.id} onClick={(e) => chonMau(e, x)} className={cx("flex cursor-pointer flex-col rounded-xl border border-slate-200 bg-white p-3 text-[13px] shadow-sm", mau?.id === x.id && "border-blue-400 ring-2 ring-blue-400", x.trang_thai === "Ngừng" && "opacity-60")}>
                  <div className="flex items-start gap-2.5">
                    <AnhSp url={x.hinh_anh} onClick={() => setMoAnh(x)} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="so text-xs font-semibold text-blue-700">{x.ma_sp}</span>
                        <span className="truncate rounded-full bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600 ring-1 ring-slate-200">{tenNhom(x.nhom_hang_id)}</span>
                      </div>
                      <div className="mt-0.5 line-clamp-2 font-semibold leading-snug" title={x.ten_sp}>{x.ten_sp}</div>
                    </div>
                  </div>
                  {(x.nhom_con2_id || x.thong_so) && (
                    <div className="mt-1 line-clamp-1 text-xs text-slate-500">
                      {x.nhom_con2_id && <span className="mr-1.5 rounded bg-indigo-50 px-1.5 py-px text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">{tenCon2(x.nhom_con2_id)}</span>}
                      {x.thong_so}
                    </div>
                  )}
                  {ncc && <div className="mt-1.5 line-clamp-2 font-semibold text-slate-900" title={ncc}>{ncc}</div>}
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">Catalogue {nutCat(x)}</div>
                  <div className="min-h-2 flex-1" />
                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs">
                    <span className="text-slate-600">{khoTon.map((k) => `${k.ma}: ${fmtSo(ton[x.ma_sp]?.[k.ma] ?? 0)}`).join(" · ")} {tenDvt(x.dvt_id)}</span>
                    {xemGia && <span className="so font-semibold">{x.gia_nhap_gan_nhat != null ? `${fmtTien(x.gia_nhap_gan_nhat)} đ` : ""}</span>}
                  </div>
                  <div className="mt-2 flex items-center gap-1">
                    <button onClick={() => setForm(x)} className="rounded p-2.5 md:p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600" title="Sửa"><Pencil size={15} /></button>
                    {co("san_pham", "xoa") && <button onClick={() => xoa(x)} className="rounded p-2.5 md:p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Xóa"><Trash2 size={15} /></button>}
                  </div>
                </div>
              );
            })}
            <div className="col-span-full"><TaiThem con={conLai} onThem={hienThem} /></div>
          </div>
        )}
      </Card>

      <AnhSanPhamModal sp={moAnh} onClose={() => setMoAnh(null)} />
      <HoSoModal
        doiTuong={doiTuongCat}
        loai="catalogue"
        xemNgay={!!moCat && (soTepCat.get(moCat.id) ?? 0) > 0}
        onClose={() => setMoCat(null)}
        onDoi={() => {
          taiSoTepCat();
          void taiLaiDanhMuc(["sanPham"]).catch(() => {});
        }}
      />
      <SanPhamForm open={!!form} banDau={form} onClose={() => setForm(null)} onSaved={() => setForm(null)} />

      <Modal
        wide
        open={!!anh}
        onClose={() => setAnh(null)}
        title="Sản phẩm đọc được từ ảnh"
        footer={
          <>
            <Button variant="outline" onClick={() => setAnh(null)}>Đóng</Button>
            <Button onClick={luuTuAnh} disabled={dang}>{dang ? "Đang lưu..." : `Lưu ${anh?.ds.filter((x) => x.chon).length ?? 0} sản phẩm`}</Button>
          </>
        }
      >
        <p className="mb-3 text-sm text-slate-600">Kiểm tra tên, chọn nhóm hàng, bỏ chọn dòng không cần. Sản phẩm đã có trong danh mục nên bỏ chọn để tránh trùng.</p>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-navy-800">Nhà cung cấp:</span>
          <Combobox
            className="min-w-[260px] flex-1"
            value={anh?.ncc ?? ""}
            onChange={(v) => setAnh((a) => a && { ...a, ncc: v ? Number(v) : null })}
            placeholder="Gõ hoặc chọn nhà cung cấp..."
            options={dm.doiTac.filter((d) => d.loai !== "Khách hàng").map((d) => optDoiTac(d))}
          />
          {!anh?.ncc && <span className="text-xs font-semibold text-orange-600">Chưa chọn — sản phẩm sẽ không có NCC</span>}
        </div>
        <div className="space-y-2">
          {anh?.ds.map((s, i) => {
            const daCo = dm.sanPham.find((p) => p.ten_sp.toLowerCase() === s.ten.toLowerCase() || (s.ma_ncc && p.ma_hang_ncc === s.ma_ncc));
            const sua = (patch: Partial<DongAnh>) => setAnh((a) => a && { ...a, ds: a.ds.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
            return (
              <div key={i} className="grid grid-cols-12 items-center gap-2 rounded-lg border border-slate-200 p-2">
                <input type="checkbox" className="col-span-1" checked={s.chon} onChange={(e) => sua({ chon: e.target.checked })} />
                <div className="col-span-11 sm:col-span-5">
                  <Input value={s.ten} onChange={(e) => sua({ ten: e.target.value })} />
                  {daCo && <div className="mt-0.5 text-xs text-orange-600">Có thể trùng: {daCo.ma_sp} {daCo.ten_sp}</div>}
                </div>
                <Select className="col-span-5 sm:col-span-2" value={s.nhom_id ?? ""} onChange={(e) => sua({ nhom_id: Number(e.target.value) || undefined })}>
                  <option value="">Nhóm...</option>
                  {dm.nhomHang.map((n) => <option key={n.id} value={n.id}>{n.ten}</option>)}
                </Select>
                <Input className="col-span-3 sm:col-span-2" value={s.dvt ?? ""} placeholder="ĐVT" onChange={(e) => sua({ dvt: e.target.value })} />
                {xemGia && <div className="col-span-4 text-right text-sm sm:col-span-2">{fmtTien(s.don_gia)} đ</div>}
              </div>
            );
          })}
        </div>
        <div className="mt-3"><ErrorBox msg={loi} /></div>
      </Modal>
    </div>
  );
}

function Chip({ on, onClick, label, n, nho }: { on: boolean; onClick: () => void; label: string; n?: number; nho?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 rounded-lg border text-xs font-bold transition",
        nho ? "px-3 py-1.5" : "px-3 py-2",
        on ? "border-navy-900 bg-navy-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
      )}
    >
      {label}
      {n != null && <span className={cx("rounded-full px-1.5 text-[10px] font-bold", on ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600")}>{n}</span>}
    </button>
  );
}

function AnhSp({ url, onClick }: { url: string | null; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={url ? "Xem / đổi ảnh" : "Thêm ảnh (chụp màn hình rồi Ctrl+V)"}
      className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-50 text-slate-300 hover:border-blue-400 hover:text-blue-500"
    >
      {url && /^https?:/.test(url) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />
      ) : (
        <ImageIcon size={18} />
      )}
    </button>
  );
}
