"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { FileDown, ImageIcon, Pencil } from "lucide-react";
import { thongBao } from "@/components/thong-bao";
import { supabase } from "@/lib/supabase/client";
import { boDau, fmtSo, loiDeHieu } from "@/lib/format";
import { xuatExcel } from "@/lib/csv";
import { useQueryParams } from "@/lib/use-query";
import { tinhTon, type TonKho } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { Button, Card, Empty, ErrorBox, Field, Input, Loading, Modal, Pill, SectionHeader, Select, Table, Td, Th } from "@/components/ui";

type Dong = { ma_sp: string; ten_sp: string; nhom_hang: string; nhom_con: string | null; dvt: string; theoKho: Record<string, number>; tong: number; cho: number; min: number };

export default function TonKhoPage() {
  const { dm, laAdmin } = useApp();
  const khoTon = dm.kho.filter(tinhTon);
  const duocSua = laAdmin; // chỉ admin sửa thẳng số tồn; nhân viên giảm tồn bằng phiếu xuất
  const [lanTai, setLanTai] = useState(0);
  const [sua, setSua] = useState<Dong | null>(null);
  const q = useQueryParams();
  const [rows, setRows] = useState<TonKho[] | null>(null);
  const [tim, setTim] = useState("");
  const [nhom, setNhom] = useState("");
  const [chiThap, setChiThap] = useState(false);
  const [caKhongTon, setCaKhongTon] = useState(false);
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
    if (q?.get("thap")) setChiThap(true);
  }, [q]);

  useEffect(() => {
    supabase().from("v_ton_kho").select("*").order("ma_sp").then(({ data }) => setRows((data ?? []) as TonKho[]));
  }, [lanTai]);

  const khoMa = khoTon.map((k) => k.ma);

  const dong = useMemo(() => {
    const m = new Map<string, Dong>();
    for (const r of rows ?? []) {
      const x = m.get(r.ma_sp) ?? { ma_sp: r.ma_sp, ten_sp: r.ten_sp, nhom_hang: r.nhom_hang, nhom_con: r.nhom_con, dvt: r.dvt, theoKho: {}, tong: 0, cho: 0, min: Number(r.ton_toi_thieu) };
      x.theoKho[r.vi_tri] = Number(r.ton);
      x.tong += Number(r.ton);
      x.cho += Number(r.sap_ve_tru_sap_giao);
      m.set(r.ma_sp, x);
    }
    const s = boDau(timHoan.trim());
    return [...m.values()].filter(
      (x) =>
        (!s || boDau(`${x.ma_sp} ${x.ten_sp}`).includes(s)) &&
        (!nhom || x.nhom_hang === nhom) &&
        // mặc định chỉ hiện vật tư đang có tồn; lọc "dưới tồn tối thiểu" thì hiện cả hàng đã hết
        (chiThap ? x.min > 0 && x.tong < x.min : caKhongTon || x.tong > 0),
    );
  }, [rows, timHoan, nhom, chiThap, caKhongTon]);

  const trangThai = (x: Dong) =>
    x.tong <= 0 && x.min > 0 ? <Pill color="red">Hết hàng</Pill> : x.min > 0 && x.tong < x.min ? <Pill color="orange">Sắp hết</Pill> : <Pill color="green">Đạt</Pill>;

  return (
    <Card>
      <SectionHeader title="Tồn kho" count={dong.length}>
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
      <div className="grid grid-cols-1 gap-2 border-b border-slate-200 p-3 sm:grid-cols-4">
        <Input placeholder="Tìm mã, tên sản phẩm..." value={tim} onChange={(e) => setTim(e.target.value)} className="sm:col-span-2" />
        <Select value={nhom} onChange={(e) => setNhom(e.target.value)}>
          <option value="">Mọi nhóm hàng</option>
          {dm.nhomHang.map((n) => <option key={n.id}>{n.ten}</option>)}
        </Select>
        <div className="flex flex-col justify-center gap-1 text-sm">
          <label className="flex items-center gap-2 py-1 md:py-0">
            <input type="checkbox" className="max-md:h-4 max-md:w-4" checked={chiThap} onChange={(e) => setChiThap(e.target.checked)} /> Chỉ hàng dưới tồn tối thiểu
          </label>
          {!chiThap && (
            <label className="flex items-center gap-2 py-1 text-slate-500 md:py-0">
              <input type="checkbox" className="max-md:h-4 max-md:w-4" checked={caKhongTon} onChange={(e) => setCaKhongTon(e.target.checked)} /> Hiện cả vật tư chưa có tồn
            </label>
          )}
        </div>
      </div>
      <p className="px-4 pb-2 pt-2 text-xs text-slate-500 max-md:hidden md:pb-0">
        Đang hiện {chiThap ? "vật tư dưới tồn tối thiểu" : caKhongTon ? "tất cả vật tư" : "vật tư đang có tồn"}. Tồn = đơn mua nhận tại Kho / Văn phòng đã giao (cộng) trừ phiếu xuất đã giao. Hàng nhận tại dự án không tính tồn. Đơn đang xử lý chưa tới ngày giao nằm ở cột “Sắp về / sắp giao”.
      </p>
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
                  {khoTon.map((k) => (
                    <span key={k.ma}>{k.ten}: <b className="so">{fmtSo(x.theoKho[k.ma] ?? 0)}</b></span>
                  ))}
                  {x.cho !== 0 && (
                    <span className={x.cho > 0 ? "text-green-600" : "text-orange-600"}>
                      {x.cho > 0 ? "Sắp về" : "Sắp giao"}: <b className="so">{x.cho > 0 ? "+" : ""}{fmtSo(x.cho)}</b>
                    </span>
                  )}
                  {x.min > 0 && <span className="text-slate-400">Tối thiểu {fmtSo(x.min)}</span>}
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-slate-400">{x.nhom_hang}{x.nhom_con && ` / ${x.nhom_con}`}</span>
                  <div className="flex shrink-0 items-center gap-1">
                    {trangThai(x)}
                    {duocSua && (
                      <button onClick={() => setSua(x)} className="rounded-md p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-600" title="Sửa số lượng tồn" aria-label="Sửa số lượng tồn">
                        <Pencil size={16} />
                      </button>
                    )}
                  </div>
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
              {duocSua && <Th className="w-12" />}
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
                {khoTon.map((k) => <Td key={k.ma} className="text-right">{fmtSo(x.theoKho[k.ma] ?? 0)}</Td>)}
                <Td className="so text-right font-bold">{fmtSo(x.tong)}</Td>
                <Td className={x.cho > 0 ? "so text-right text-green-600" : x.cho < 0 ? "so text-right text-orange-600" : "so text-right text-slate-400"}>
                  {x.cho > 0 ? "+" : ""}{fmtSo(x.cho)}
                </Td>
                <Td className="so text-right">{fmtSo(x.min)}</Td>
                <Td>{trangThai(x)}</Td>
                {duocSua && (
                  <Td>
                    <button onClick={() => setSua(x)} className="rounded-md p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600" title="Sửa số lượng tồn">
                      <Pencil size={15} />
                    </button>
                  </Td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
        </div>
        </>
      )}
      {sua && (
        <SuaTon
          dong={sua}
          spId={spId[sua.ma_sp]}
          onClose={() => setSua(null)}
          onSaved={() => {
            setSua(null);
            setLanTai((n) => n + 1);
          }}
        />
      )}
    </Card>
  );
}

/** Cửa sổ sửa số lượng tồn (chỉ admin): nhập số thực tế từng vị trí, app đặt tồn đúng bằng số đó */
function SuaTon({ dong, spId, onClose, onSaved }: { dong: Dong; spId?: number; onClose: () => void; onSaved: () => void }) {
  const { dm } = useApp();
  const khoTon = dm.kho.filter(tinhTon);
  const [so, setSo] = useState<Record<string, string>>(() => Object.fromEntries(khoTon.map((k) => [k.ma, String(dong.theoKho[k.ma] ?? 0)])));
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);

  const doi = khoTon.filter((k) => Number(so[k.ma] || 0) !== Number(dong.theoKho[k.ma] ?? 0));

  async function luu() {
    setLoi(null);
    if (!spId) return setLoi("Không tìm thấy vật tư");
    if (!doi.length) return setLoi("Chưa thay đổi số lượng nào");
    if (doi.some((k) => !(Number(so[k.ma]) >= 0) || so[k.ma] === "")) return setLoi("Số lượng phải từ 0 trở lên");
    setDang(true);
    for (const k of doi) {
      const { error } = await supabase().rpc("dieu_chinh_ton", { p_san_pham_id: spId, p_vi_tri_kho_id: k.id, p_ton_moi: Number(so[k.ma]) });
      if (error) {
        setDang(false);
        return setLoi(/dieu_chinh_ton/.test(error.message) && /function|find/i.test(error.message) ? "Chưa bật chức năng sửa tồn. Hãy chạy file nâng cấp 07-dieu-chinh-ton.sql trong Supabase." : loiDeHieu(error));
      }
    }
    setDang(false);
    thongBao(`Đã cập nhật tồn ${dong.ma_sp}`);
    onSaved();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Sửa số lượng tồn"
      ma={dong.ma_sp}
      icon={Pencil}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Đóng</Button>
          <Button variant="green" onClick={luu} disabled={dang}>{dang ? "Đang lưu..." : "Lưu số tồn"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <b className="text-navy-800">{dong.ten_sp}</b>
          <div className="text-xs text-slate-500">ĐVT: {dong.dvt} · Nhập số lượng thực tế đang có ở từng nơi.</div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {khoTon.map((k) => {
            const cu = dong.theoKho[k.ma] ?? 0;
            const ch = Number(so[k.ma] || 0) - cu;
            return (
              <Field key={k.ma} label={k.ten} hint={ch ? <b className={ch > 0 ? "text-green-600" : "text-orange-600"}>{ch > 0 ? "+" : ""}{fmtSo(ch)} so với {fmtSo(cu)}</b> : `Hiện có: ${fmtSo(cu)}`}>
                <Input type="number" min={0} step="any" value={so[k.ma] ?? ""} onChange={(e) => setSo({ ...so, [k.ma]: e.target.value })} className="so text-right font-semibold" />
              </Field>
            );
          })}
        </div>
        <ErrorBox msg={loi} />
      </div>
    </Modal>
  );
}

/** Ảnh nhỏ của vật tư (giống bảng Sản phẩm & Vật tư); rê chuột để xem ảnh lớn */
function AnhNho({ src, alt }: { src?: string | null; alt: string }) {
  const co = !!src && /^https?:/.test(src);
  return (
    <span className="group relative flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 bg-slate-50">
      {co ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src!} alt={alt} loading="lazy" className="h-full w-full rounded-md object-cover" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src!}
            alt=""
            className="pointer-events-none absolute left-12 top-1/2 z-20 hidden h-48 w-48 -translate-y-1/2 rounded-lg border border-slate-200 bg-white object-contain p-1 shadow-xl group-hover:block"
          />
        </>
      ) : (
        <ImageIcon size={18} className="text-slate-300" />
      )}
    </span>
  );
}
