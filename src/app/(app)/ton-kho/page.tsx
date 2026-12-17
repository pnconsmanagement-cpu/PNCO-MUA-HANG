"use client";

import { docNho, KHOA_TON, lamCu, layTonKho } from "@/lib/bo-nho";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FileDown, ImageIcon, Lock, PackageMinus, Pencil, Plus, Truck } from "lucide-react";
import { thongBao } from "@/components/thong-bao";
import { supabase } from "@/lib/supabase/client";
import { boDau, fmtSo, loiDeHieu } from "@/lib/format";
import { xuatExcel } from "@/lib/csv";
import { useQueryParams } from "@/lib/use-query";
import { noiDungDon, tinhTon, type DonHangView, type TonKho } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { Button, Card, Empty, ErrorBox, Input, Loading, Modal, Pill, SectionHeader, Select, Table, Td, Th } from "@/components/ui";

type CheDo = "tat_ca" | "co_ton" | "thap";
const KHOA_CHE_DO = "pnco-ton-kho-che-do";

type Dong = { ma_sp: string; ten_sp: string; nhom_hang: string; nhom_con: string | null; dvt: string; theoKho: Record<string, number>; tong: number; cho: number; min: number };

export default function TonKhoPage() {
  const { dm, laAdmin, co, moDon } = useApp();
  const [moGiao, setMoGiao] = useState(false);
  const khoTon = dm.kho.filter(tinhTon);
  // Sửa thẳng số tồn theo bảng phân quyền (database cũng chặn: hàm dieu_chinh_ton, file nâng cấp 21)
  const duocTang = co("ton_kho", "them");
  const duocGiam = co("ton_kho", "sua");
  const duocVe0 = co("ton_kho", "xoa");
  const duocSua = duocTang || duocGiam || duocVe0;
  const [loi, setLoi] = useState<string | null>(null);
  const q = useQueryParams();
  // hiện ngay bảng tồn đã đọc lần trước (chuyển trang không phải chờ), đọc mới ở nền
  const [rows, setRows] = useState<TonKho[] | null>(() => docNho<TonKho[]>(KHOA_TON) ?? null);
  const [tim, setTim] = useState("");
  const [nhom, setNhom] = useState("");
  const [cheDo, setCheDoState] = useState<CheDo>("tat_ca");
  const setCheDo = (c: CheDo) => {
    setCheDoState(c);
    try { localStorage.setItem(KHOA_CHE_DO, c); } catch {}
  };
  // ảnh + id sản phẩm lấy từ danh mục đã có sẵn trên máy, không tải lại bảng san_pham
  const { anh, spId } = useMemo(
    () => ({
      anh: Object.fromEntries(dm.sanPham.map((x) => [x.ma_sp, x.hinh_anh])) as Record<string, string | null>,
      spId: Object.fromEntries(dm.sanPham.map((x) => [x.ma_sp, x.id])) as Record<string, number>,
    }),
    [dm.sanPham],
  );
  const timHoan = useDeferredValue(tim);

  useEffect(() => {
    if (q?.get("thap")) return setCheDoState("thap");
    try {
      const c = localStorage.getItem(KHOA_CHE_DO);
      if (c === "tat_ca" || c === "co_ton" || c === "thap") setCheDoState(c);
    } catch {}
  }, [q]);

  useEffect(() => {
    layTonKho(true).then(setRows, (e) => setLoi(loiDeHieu(e)));
  }, []);

  /** Gõ số tồn mới cho 1 vật tư tại 1 kho → lưu ngay, cập nhật bảng tại chỗ (không tải lại cả trang) */
  async function luuTon(x: Dong, khoMaSo: string, tonMoi: number) {
    setLoi(null);
    const tonCu = x.theoKho[khoMaSo] ?? 0;
    const thieu =
      tonMoi > tonCu && !duocTang ? "tăng số tồn"
      : tonMoi === 0 && tonCu > 0 && !duocVe0 ? "đưa số tồn về 0"
      : tonMoi > 0 && tonMoi < tonCu && !duocGiam ? "giảm số tồn"
      : null;
    if (thieu) {
      setLoi(`Bạn chưa được quyền ${thieu}. Nhờ Admin tick ô trong Nhân viên > Phân quyền > Tồn kho.`);
      return false;
    }
    const kho = dm.kho.find((k) => k.ma === khoMaSo);
    const id = spId[x.ma_sp];
    if (!kho || !id) {
      setLoi(`Không tìm thấy vật tư ${x.ma_sp} hoặc kho ${khoMaSo}`);
      return false;
    }
    const { error } = await supabase().rpc("dieu_chinh_ton", { p_san_pham_id: id, p_vi_tri_kho_id: kho.id, p_ton_moi: tonMoi });
    if (error) {
      setLoi(/dieu_chinh_ton/.test(error.message) && /function|find/i.test(error.message) ? "Chưa bật chức năng sửa tồn. Hãy chạy file nâng cấp 07-dieu-chinh-ton.sql trong Supabase." : /Chỉ admin/.test(error.message) ? "Database chưa cho nhân viên sửa tồn. Hãy chạy file nâng cấp 21-quyen-sua-ton-kho.sql trong Supabase." : loiDeHieu(error));
      return false;
    }
    setRows((rs) => (rs ?? []).map((r) => (r.ma_sp === x.ma_sp && r.vi_tri === khoMaSo ? { ...r, ton: tonMoi } : r)));
    lamCu(KHOA_TON);
    thongBao(`Đã cập nhật tồn ${x.ma_sp} · ${kho.ten}: ${fmtSo(tonMoi)}`);
    return true;
  }

  const khoMa = khoTon.map((k) => k.ma);

  const tatCa = useMemo(() => {
    const m = new Map<string, Dong>();
    for (const r of rows ?? []) {
      const x = m.get(r.ma_sp) ?? { ma_sp: r.ma_sp, ten_sp: r.ten_sp, nhom_hang: r.nhom_hang, nhom_con: r.nhom_con, dvt: r.dvt, theoKho: {}, tong: 0, cho: 0, min: Number(r.ton_toi_thieu) };
      x.theoKho[r.vi_tri] = Number(r.ton);
      x.tong += Number(r.ton);
      x.cho += Number(r.sap_ve_tru_sap_giao);
      m.set(r.ma_sp, x);
    }
    return [...m.values()];
  }, [rows]);

  const dem = useMemo(
    () => ({ tat_ca: tatCa.length, co_ton: tatCa.filter((x) => x.tong > 0).length, thap: tatCa.filter((x) => x.min > 0 && x.tong < x.min).length }),
    [tatCa],
  );

  const dong = useMemo(() => {
    const s = boDau(timHoan.trim());
    return tatCa.filter(
      (x) =>
        (!s || boDau(`${x.ma_sp} ${x.ten_sp}`).includes(s)) &&
        (!nhom || x.nhom_hang === nhom) &&
        (cheDo === "thap" ? x.min > 0 && x.tong < x.min : cheDo === "co_ton" ? x.tong > 0 : true),
    );
  }, [tatCa, timHoan, nhom, cheDo]);

  const trangThai = (x: Dong) =>
    x.tong <= 0 && x.min > 0 ? <Pill color="red">Hết hàng</Pill> : x.min > 0 && x.tong < x.min ? <Pill color="orange">Sắp hết</Pill> : <Pill color="green">Đạt</Pill>;

  return (
    <Card>
      <SectionHeader
        title="Tồn kho"
        count={dong.length}
        trai={
          <>
            {co("don_hang", "them") && (
              <Button size="sm" variant="outline" onClick={() => moDon({ id: "moi", loai: "ban", kho: (dm.kho.find((k) => k.ma === "KHO") ?? khoTon[0])?.id })}>
                <PackageMinus size={14} /> Xuất kho
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setMoGiao(true)}>
              <Truck size={14} /> Phiếu giao hàng
            </Button>
          </>
        }
      >
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            xuatExcel("ton-kho", [
              { tieu_de: "Mã SP", gia_tri: (r: Dong) => r.ma_sp },
              { tieu_de: "Tên SP", gia_tri: (r: Dong) => r.ten_sp },
              { tieu_de: "Nhóm", gia_tri: (r: Dong) => r.nhom_hang },
              { tieu_de: "Nhóm con", gia_tri: (r: Dong) => r.nhom_con },
              { tieu_de: "ĐVT", gia_tri: (r: Dong) => r.dvt },
              ...khoMa.map((k) => ({ tieu_de: k, gia_tri: (r: Dong) => r.theoKho[k] ?? 0 })),
              { tieu_de: "Tổng tồn", gia_tri: (r: Dong) => r.tong },
              { tieu_de: "Sắp về (+) / sắp giao (−)", gia_tri: (r: Dong) => r.cho },
              { tieu_de: "Tồn tối thiểu", gia_tri: (r: Dong) => r.min },
            ], dong)
          }
        >
          <FileDown size={14} /> Xuất Excel
        </Button>
      </SectionHeader>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 pt-3">
        {([
          ["tat_ca", "Tất cả vật tư"],
          ["co_ton", "Đang có tồn"],
          ["thap", "Dưới tồn tối thiểu"],
        ] as [CheDo, string][]).map(([c, ten]) => (
          <button
            key={c}
            onClick={() => setCheDo(c)}
            className={
              cheDo === c
                ? "rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-sm"
                : "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            }
          >
            {ten} <span className={cheDo === c ? "so ml-1 rounded bg-white/20 px-1.5 text-xs" : "so ml-1 rounded bg-slate-100 px-1.5 text-xs text-slate-500"}>{dem[c]}</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-2 border-b border-slate-200 p-3 sm:grid-cols-3">
        <Input placeholder="Tìm mã, tên sản phẩm..." value={tim} onChange={(e) => setTim(e.target.value)} className="sm:col-span-2" />
        <Select value={nhom} onChange={(e) => setNhom(e.target.value)}>
          <option value="">Mọi nhóm hàng</option>
          {dm.nhomHang.map((n) => <option key={n.id}>{n.ten}</option>)}
        </Select>
      </div>
      <p className="px-4 pb-2 pt-2 text-xs text-slate-500">
        {duocSua ? (
          <>
            <Pencil size={12} className="mr-1 inline text-blue-600" />
            {laAdmin ? <b className="text-blue-700">Admin:</b> : <b className="text-blue-700">Được {[duocTang && "tăng", duocGiam && "giảm", duocVe0 && "đưa về 0"].filter(Boolean).join(", ")} số tồn:</b>}{" "}
            bấm vào ô số tồn của từng kho, gõ số thực tế rồi nhấn Enter (hoặc bấm ra ngoài) là lưu ngay. Esc để bỏ.{" "}
          </>
        ) : (
          <>
            <Lock size={12} className="mr-1 inline" />
            Chỉ xem. Muốn sửa số tồn, nhờ Admin cấp quyền Tồn kho (Thêm / Sửa / Xóa); muốn giảm tồn hãy lập phiếu xuất.{" "}
          </>
        )}
        <span className="max-md:hidden">Tồn = đơn mua nhận tại Kho / Văn phòng đã giao (cộng) trừ phiếu xuất (trừ ngay khi lập đơn, hủy đơn thì cộng lại). Hàng nhận tại dự án không tính tồn. Đơn mua đang xử lý chưa tới ngày giao nằm ở cột “Sắp về / sắp giao”.</span>
      </p>
      {loi && <div className="px-3 pb-2"><ErrorBox msg={loi} /></div>}
      {moGiao && <ChonPhieuXuat onDong={() => setMoGiao(false)} />}
      {!rows ? (
        <Loading />
      ) : dong.length === 0 ? (
        <Empty />
      ) : (
        <>
        {/* Điện thoại: mỗi vật tư một thẻ, số tồn to dễ đọc */}
        <div className="divide-y divide-slate-100 md:hidden">
          {dong.map((x) => (
            <div key={x.ma_sp} className="flex gap-3 px-3 py-3">
              <AnhNho src={anh[x.ma_sp]} alt={x.ten_sp} />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="so text-xs font-semibold text-blue-700">{x.ma_sp}</div>
                    <div className="line-clamp-2 font-semibold leading-snug text-slate-900">{x.ten_sp}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="so text-lg font-bold leading-tight">{fmtSo(x.tong)}</div>
                    <div className="text-[11px] text-slate-500">{x.dvt}</div>
                  </div>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                  {khoTon.map((k) =>
                    duocSua ? (
                      <label key={k.ma} className="flex items-center gap-1">
                        {k.ten}:
                        <OTon gt={x.theoKho[k.ma] ?? 0} cot={`m-${k.ma}`} onLuu={(v) => luuTon(x, k.ma, v)} />
                      </label>
                    ) : (
                      <span key={k.ma}>{k.ten}: <b className="so">{fmtSo(x.theoKho[k.ma] ?? 0)}</b></span>
                    ),
                  )}
                  {x.cho !== 0 && (
                    <span className={x.cho > 0 ? "text-green-600" : "text-orange-600"}>
                      {x.cho > 0 ? "Sắp về" : "Sắp giao"}: <b className="so">{x.cho > 0 ? "+" : ""}{fmtSo(x.cho)}</b>
                    </span>
                  )}
                  {x.min > 0 && <span className="text-slate-400">Tối thiểu {fmtSo(x.min)}</span>}
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-slate-400">{x.nhom_hang}{x.nhom_con && ` / ${x.nhom_con}`}</span>
                  <div className="flex shrink-0 items-center gap-1">{trangThai(x)}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="hidden md:block">
        <Table>
          <thead>
            <tr>
              <Th className="w-14">Ảnh</Th>
              <Th>Mã SP</Th>
              <Th>Tên sản phẩm</Th>
              <Th>Nhóm</Th>
              <Th>ĐVT</Th>
              {khoTon.map((k) => <Th key={k.ma} className="text-right">{k.ten}</Th>)}
              <Th className="text-right">Tổng tồn</Th>
              <Th className="text-right">Sắp về / giao</Th>
              <Th className="text-right">Tối thiểu</Th>
              <Th>Tình trạng</Th>
            </tr>
          </thead>
          <tbody>
            {dong.map((x) => (
              <tr key={x.ma_sp} className="hover:bg-slate-50">
                <Td><AnhNho src={anh[x.ma_sp]} alt={x.ten_sp} /></Td>
                <Td className="so font-medium text-blue-700">{x.ma_sp}</Td>
                <Td>{x.ten_sp}</Td>
                <Td className="text-xs text-slate-500">{x.nhom_hang}{x.nhom_con && ` / ${x.nhom_con}`}</Td>
                <Td>{x.dvt}</Td>
                {khoTon.map((k) => (
                  <Td key={k.ma} className="text-right">
                    {duocSua ? <OTon gt={x.theoKho[k.ma] ?? 0} cot={k.ma} onLuu={(v) => luuTon(x, k.ma, v)} /> : fmtSo(x.theoKho[k.ma] ?? 0)}
                  </Td>
                ))}
                <Td className="so text-right font-bold">{fmtSo(x.tong)}</Td>
                <Td className={x.cho > 0 ? "so text-right text-green-600" : x.cho < 0 ? "so text-right text-orange-600" : "so text-right text-slate-400"}>
                  {x.cho > 0 ? "+" : ""}{fmtSo(x.cho)}
                </Td>
                <Td className="so text-right">{fmtSo(x.min)}</Td>
                <Td>{trangThai(x)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
        </div>
        </>
      )}
    </Card>
  );
}

/** Ô số tồn sửa trực tiếp (người có quyền Tồn kho Thêm / Sửa / Xóa). Enter / bấm ra ngoài = lưu, Esc = bỏ; Enter nhảy xuống dòng dưới cùng cột. */
function OTon({ gt, cot, onLuu }: { gt: number; cot: string; onLuu: (v: number) => Promise<boolean> }) {
  const [v, setV] = useState(String(gt));
  const [dang, setDang] = useState(false);
  const [vuaLuu, setVuaLuu] = useState(false);
  useEffect(() => setV(String(gt)), [gt]);

  async function xong() {
    const t = v.trim().replace(",", ".");
    const n = Number(t);
    if (t === "" || n === gt) return setV(String(gt));
    if (!(n >= 0)) return setV(String(gt));
    setDang(true);
    const ok = await onLuu(n);
    setDang(false);
    if (!ok) return setV(String(gt));
    setVuaLuu(true);
    setTimeout(() => setVuaLuu(false), 1500);
  }

  const doi = v.trim() !== "" && Number(v.replace(",", ".")) !== gt;
  return (
    <input
      inputMode="decimal"
      data-cot={cot}
      value={v}
      disabled={dang}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setV(e.target.value)}
      onBlur={xong}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setV(String(gt));
          e.currentTarget.blur();
        } else if (e.key === "Enter") {
          e.preventDefault();
          const ds = [...document.querySelectorAll<HTMLInputElement>(`input[data-cot="${cot}"]`)];
          const sau = ds[ds.indexOf(e.currentTarget) + 1];
          if (sau) sau.focus();
          else e.currentTarget.blur();
        }
      }}
      title="Gõ số tồn thực tế rồi nhấn Enter"
      className={
        "so w-20 rounded-md border px-2 py-1 text-right font-semibold outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-200 " +
        (dang ? "border-slate-200 bg-slate-100 text-slate-400" : vuaLuu ? "border-green-500 bg-green-50 text-green-700" : doi ? "border-orange-400 bg-orange-50" : "border-slate-200 bg-white hover:border-blue-300")
      }
    />
  );
}

/** Ảnh nhỏ của vật tư (giống bảng Sản phẩm & Vật tư); rê chuột để xem ảnh lớn */
function AnhNho({ src, alt }: { src?: string | null; alt: string }) {
  const co = !!src && /^https?:/.test(src);
  // ảnh lớn chỉ gắn vào khi rê chuột: trước đây ảnh ẩn vẫn bị tải → mở trang Tồn kho tải ảnh gốc của mọi vật tư
  const [xem, setXem] = useState(false);
  return (
    <span onMouseEnter={() => setXem(true)} className="group relative flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 bg-slate-50">
      {co ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src!} alt={alt} loading="lazy" className="h-full w-full rounded-md object-cover" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {xem && <img
            src={src!}
            alt=""
            className="pointer-events-none absolute left-12 top-1/2 z-20 hidden h-48 w-48 -translate-y-1/2 rounded-lg border border-slate-200 bg-white object-contain p-1 shadow-xl group-hover:block"
          />}
        </>
      ) : (
        <ImageIcon size={18} className="text-slate-300" />
      )}
    </span>
  );
}

/** Chọn phiếu xuất (đơn bán) để in phiếu giao hàng theo mẫu */
function ChonPhieuXuat({ onDong }: { onDong: () => void }) {
  const router = useRouter();
  const [ds, setDs] = useState<DonHangView[] | null>(null);
  const [tim, setTim] = useState("");
  useEffect(() => {
    supabase()
      .from("v_don_hang")
      .select("*")
      .eq("hang_muc", "Bán hàng")
      .neq("trang_thai", "Đã hủy")
      .order("id", { ascending: false })
      .limit(100)
      .then(({ data }) => setDs((data ?? []) as DonHangView[]));
  }, []);
  const s = boDau(tim.trim());
  const loc = (ds ?? []).filter((x) => !s || boDau(`${x.so_don} ${x.ten_doi_tac} ${noiDungDon(x).text}`).includes(s));
  return (
    <Modal open onClose={onDong} title="Phiếu giao hàng" icon={Truck}>
      <button
        type="button"
        onClick={() => router.push("/ton-kho/phieu-giao-hang")}
        className="flex w-full items-center gap-3 rounded-lg border-2 border-dashed border-blue-300 bg-blue-50/60 px-3 py-3 text-left hover:border-blue-500 hover:bg-blue-50"
      >
        <Plus size={20} className="shrink-0 text-blue-600" />
        <span>
          <span className="block text-sm font-bold text-blue-800">Tạo phiếu giao hàng mới</span>
          <span className="block text-xs text-slate-500">Nhập tên khách hàng, chọn vật tư giao rồi xuất file PDF</span>
        </span>
      </button>
      <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Hoặc in từ phiếu xuất đã lập</p>
      <Input placeholder="Tìm số phiếu, khách hàng, nội dung..." value={tim} onChange={(e) => setTim(e.target.value)} />
      {!ds ? (
        <Loading />
      ) : loc.length === 0 ? (
        <Empty />
      ) : (
        <div className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
          {loc.map((x) => (
            <button key={x.id} onClick={() => router.push(`/don-hang/${x.id}/giao-hang`)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-blue-50">
              <span className="so w-32 shrink-0 text-sm font-semibold text-blue-700">{x.so_don}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-slate-800">{x.ten_doi_tac}</span>
                <span className="block truncate text-xs text-slate-500">{noiDungDon(x).text}</span>
              </span>
              <span className="shrink-0 text-xs text-slate-500">{x.trang_thai_hien_thi}</span>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
