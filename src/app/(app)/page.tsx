"use client";

import Link from "next/link";
import { AlertTriangle, Boxes, ClipboardList, DollarSign, Filter, TrendingUp, X } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { cuoiThang, dauThang, fmtNgay, fmtSo, fmtTien } from "@/lib/format";
import type { DonHangView, TonKho } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { Card, cx, Empty, Input, KpiCard, Loading, SectionHeader, Select, Table, Td, Th, TrangThaiPill } from "@/components/ui";

type Data = {
  /** các đơn trong kỳ + bộ lọc (kể cả đơn hủy, để hiện trong bảng) */
  don: DonHangView[];
  chiTieu: number;
  tonThap: { ma_sp: string; ten_sp: string; dvt: string; ton: number; min: number }[];
  /** toàn bộ đơn có hợp đồng chưa dán link (nhắc nhở, không theo bộ lọc) */
  hdThieuLink: number;
};

const ngayCuoi = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
const ngayDau = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}-01`;
/** Kỳ đang xem là trọn 1 tháng → trả về [năm, tháng] */
const laTronThang = (tu: string, den: string): [number, number] | null => {
  const [y, m, d] = tu.split("-").map(Number);
  return d === 1 && den === ngayCuoi(y, m) ? [y, m] : null;
};

export default function TongQuan() {
  const { dm, toi, co, laAdmin, laPhuTrach, moDon, phienDon } = useApp();
  const xemHet = (co("don_hang", "xem") || laPhuTrach) && (co("chi_tieu", "xem") || co("chi_tieu", "sua"));
  const [d, setD] = useState<Data | null>(null);
  // bộ lọc: mặc định Tháng này
  const [tuNgay, setTuNgay] = useState(dauThang());
  const [denNgay, setDenNgay] = useState(cuoiThang());
  const [duAn, setDuAn] = useState("");
  const [khach, setKhach] = useState("");
  const [ncc, setNcc] = useState("");

  useEffect(() => {
    const db = supabase();
    let huy = false;
    (async () => {
      // dự án của khách hàng đang lọc
      const duAnCuaKhach = khach ? dm.duAn.filter((a) => a.khach_hang_id === Number(khach)).map((a) => a.id) : [];
      let qDon = db.from("v_don_hang").select("*").gte("ngay_dat", tuNgay).lte("ngay_dat", denNgay)
        .order("ngay_dat", { ascending: false }).order("so_don", { ascending: false }).limit(5000);
      if (duAn) qDon = qDon.eq("du_an_id", duAn);
      if (ncc) qDon = qDon.eq("doi_tac_id", ncc).eq("hang_muc", "Mua hàng");
      if (khach) qDon = duAnCuaKhach.length ? qDon.or(`doi_tac_id.eq.${khach},du_an_id.in.(${duAnCuaKhach.join(",")})`) : qDon.eq("doi_tac_id", khach);
      let qChi = db.from("chi_tieu").select("so_tien").gte("ngay", tuNgay).lte("ngay", denNgay);
      if (duAn) qChi = qChi.eq("du_an_id", duAn);
      if (khach) qChi = qChi.in("du_an_id", duAnCuaKhach.length ? duAnCuaKhach : [-1]);
      const [don, ct, tk, hdThieu] = await Promise.all([
        qDon,
        ncc ? Promise.resolve({ data: [] as { so_tien: number }[] }) : qChi, // chi tiêu site không gắn NCC
        db.from("v_ton_kho").select("*"),
        db.from("don_hang").select("id", { count: "exact", head: true }).neq("trang_thai", "Đã hủy").eq("co_hop_dong", true).is("link_hop_dong", null),
      ]);
      if (huy) return;
      const tong = new Map<string, { ma_sp: string; ten_sp: string; dvt: string; ton: number; min: number }>();
      for (const r of (tk.data ?? []) as TonKho[]) {
        const x = tong.get(r.ma_sp) ?? { ma_sp: r.ma_sp, ten_sp: r.ten_sp, dvt: r.dvt, ton: 0, min: Number(r.ton_toi_thieu) };
        x.ton += Number(r.ton);
        tong.set(r.ma_sp, x);
      }
      setD({
        don: (don.data ?? []) as DonHangView[],
        chiTieu: (ct.data ?? []).reduce((s, r) => s + Number(r.so_tien), 0),
        hdThieuLink: hdThieu.count ?? 0,
        tonThap: [...tong.values()].filter((x) => x.min > 0 && x.ton < x.min).sort((a, b) => a.ton / a.min - b.ton / b.min),
      });
    })();
    return () => { huy = true; };
  }, [phienDon, tuNgay, denNgay, duAn, khach, ncc, dm.duAn]);

  const tronThang = laTronThang(tuNgay, denNgay);
  const namNay = new Date().getFullYear();
  const nam = Number(tuNgay.slice(0, 4)) || namNay;
  const laTronNam = tuNgay === `${nam}-01-01` && denNgay === `${nam}-12-31`;
  const ky = tronThang ? `T${tronThang[1]}/${tronThang[0]}` : laTronNam ? `năm ${nam}` : `${fmtNgay(tuNgay)} – ${fmtNgay(denNgay)}`;
  const datKy = (a: string, b: string) => { setTuNgay(a); setDenNgay(b); };
  const coLoc = !!(duAn || khach || ncc) || tuNgay !== dauThang() || denNgay !== cuoiThang();
  const dsKhach = dm.doiTac.filter((x) => x.loai === "Khách hàng" || x.loai === "Cả hai");
  const dsNcc = dm.doiTac.filter((x) => x.loai === "Nhà cung cấp" || x.loai === "Cả hai");
  const nut = (bat: boolean) => cx("rounded-full border px-2.5 py-1 text-xs font-semibold", bat ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-300 text-slate-600 hover:bg-slate-50");

  const conHieuLuc = (d?.don ?? []).filter((x) => x.trang_thai !== "Đã hủy");
  const mua = conHieuLuc.filter((x) => x.hang_muc === "Mua hàng");
  const ban = conHieuLuc.filter((x) => x.hang_muc === "Bán hàng");
  const tienMua = mua.reduce((s, x) => s + Number(x.tong_thanh_toan), 0);
  const tienBan = ban.reduce((s, x) => s + Number(x.tong_thanh_toan), 0);
  const coHopDong = conHieuLuc.filter((x) => x.co_hop_dong).length;
  const dangTrinh = conHieuLuc.filter((x) => x.trang_thai_hien_thi === "Mới").length;
  const choGiao = conHieuLuc.filter((x) => x.trang_thai_hien_thi === "Đang xử lý").length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Xin chào, {toi.ho_ten}</h1>
        <p className="text-sm text-slate-500">
          {xemHet ? "Bạn đang xem số liệu của toàn công ty." : "Bạn đang xem đơn hàng và chi tiêu do bạn lập."}
        </p>
      </div>

      {!d ? <Loading /> : (
      <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="flex flex-col p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="text-[13px] font-semibold uppercase tracking-wide text-slate-500">Tổng số đơn hàng {ky}</div>
            <ClipboardList size={18} className="shrink-0 text-slate-400" />
          </div>
          <Link href="/don-hang" className="so mt-2 text-[26px] font-bold leading-tight text-slate-900 hover:underline">
            {conHieuLuc.length}
            <span className="ml-1.5 font-sans text-base font-medium text-slate-400">đơn</span>
          </Link>
          {d.hdThieuLink > 0 && (
            <Link
              href="/don-hang?hd=thieu"
              className="mt-2 flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100"
            >
              <AlertTriangle size={14} className="shrink-0" /> {d.hdThieuLink} đơn có hợp đồng chưa có link. Bấm để bổ sung →
            </Link>
          )}
          <div className="mt-auto flex items-end justify-between gap-2 pt-3 text-xs text-slate-500">
            <span>
              Có hợp đồng + Không hợp đồng
              <br />
              <span className="so text-[11px]">Có HĐ: {coHopDong} | Không HĐ: {conHieuLuc.length - coHopDong}</span>
            </span>
            <span className="text-right">
              <Link href="/don-hang?tt=Mới" className={dangTrinh ? "font-semibold text-red-600 hover:underline" : "hover:underline"}>
                {dangTrinh} đơn đang trình
              </Link>
              <br />
              <Link href="/don-hang?tt=Đang xử lý" className="hover:underline">{choGiao} đã duyệt chờ giao</Link>
            </span>
          </div>
        </Card>
        <KpiCard
          title={`Chi phí mua hàng & site ${ky}`}
          icon={DollarSign}
          value={`${fmtTien(tienMua + d.chiTieu)} đ`}
          left={
            <span>
              Vật tư + Chi tiêu site
              <br />
              <span className="so text-[11px]">Mua: {fmtTien(tienMua)} | Site: {fmtTien(d.chiTieu)}</span>
            </span>
          }
        />
        <KpiCard
          title={`Doanh thu bán hàng ${ky}`}
          icon={TrendingUp}
          mau="blue"
          value={`${fmtTien(tienBan)} đ`}
          left={`${ban.length} đơn bán trong kỳ`}
        />
        <KpiCard
          title="Hàng dưới tồn tối thiểu"
          icon={Boxes}
          mau={d.tonThap.length ? "orange" : "green"}
          value={d.tonThap.length}
          phu="mặt hàng"
          left={<span className={d.tonThap.length ? "font-semibold text-orange-600" : "font-semibold text-green-600"}>{d.tonThap.length ? "Cần đặt thêm hàng" : "Tồn kho đạt"}</span>}
          right={<Link href="/ton-kho?thap=1" className="hover:underline">Xem tồn kho →</Link>}
        />
      </div>
      </>
      )}

      {/* Bộ lọc: áp dụng cho các ô số liệu (trừ tồn kho) và bảng đơn hàng */}
      <Card className="space-y-2 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500"><Filter size={14} /> Lọc</span>
          <button className={nut(tuNgay === dauThang() && denNgay === cuoiThang())} onClick={() => datKy(dauThang(), cuoiThang())}>Tháng này</button>
          <button className={nut(tuNgay === dauThang(-1) && denNgay === cuoiThang(-1))} onClick={() => datKy(dauThang(-1), cuoiThang(-1))}>Tháng trước</button>
          <button className={nut(laTronNam && nam === namNay)} onClick={() => datKy(`${namNay}-01-01`, `${namNay}-12-31`)}>Năm nay</button>
          {coLoc && (
            <button
              className="ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100"
              onClick={() => { datKy(dauThang(), cuoiThang()); setDuAn(""); setKhach(""); setNcc(""); }}
            >
              <X size={13} /> Xóa lọc
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-7">
          <Select
            value={tronThang ? tronThang[1] : ""}
            onChange={(e) => e.target.value && datKy(ngayDau(nam, Number(e.target.value)), ngayCuoi(nam, Number(e.target.value)))}
            title="Theo tháng"
          >
            <option value="">Tháng...</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>Tháng {m}</option>)}
          </Select>
          <Select
            value={nam}
            onChange={(e) => {
              const y = Number(e.target.value);
              if (tronThang) datKy(ngayDau(y, tronThang[1]), ngayCuoi(y, tronThang[1]));
              else datKy(`${y}-01-01`, `${y}-12-31`);
            }}
            title="Năm"
          >
            {Array.from({ length: 5 }, (_, i) => namNay - 3 + i).map((y) => <option key={y} value={y}>Năm {y}</option>)}
          </Select>
          <Input type="date" value={tuNgay} onChange={(e) => e.target.value && setTuNgay(e.target.value)} title="Từ ngày" />
          <Input type="date" value={denNgay} min={tuNgay} onChange={(e) => e.target.value && setDenNgay(e.target.value)} title="Đến ngày" />
          <Select value={duAn} onChange={(e) => setDuAn(e.target.value)} title="Dự án">
            <option value="">Mọi dự án</option>
            {dm.duAn.map((a) => <option key={a.id} value={a.id}>{a.ma_du_an} – {a.ten_du_an}</option>)}
          </Select>
          <Select value={khach} onChange={(e) => setKhach(e.target.value)} title="Khách hàng (chủ đầu tư)">
            <option value="">Mọi khách hàng</option>
            {dsKhach.map((x) => <option key={x.id} value={x.id}>{x.ten}</option>)}
          </Select>
          <Select value={ncc} onChange={(e) => setNcc(e.target.value)} title="Nhà cung cấp">
            <option value="">Mọi nhà cung cấp</option>
            {dsNcc.map((x) => <option key={x.id} value={x.id}>{x.ten}</option>)}
          </Select>
        </div>
      </Card>

      {!d ? null : (
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <SectionHeader title="Đơn hàng trong kỳ" count={d.don.length} donVi="đơn">
            <Link href="/don-hang" className="text-sm font-medium text-blue-600">Tất cả đơn →</Link>
          </SectionHeader>
          {d.don.length === 0 ? (
            <Empty>Không có đơn nào khớp bộ lọc.</Empty>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Số đơn</Th>
                  <Th>Loại</Th>
                  <Th>Đối tác</Th>
                  <Th>Ngày đặt</Th>
                  {laAdmin && <Th>Người đặt</Th>}
                  <Th className="text-right">Tổng tiền</Th>
                  <Th>Trạng thái</Th>
                </tr>
              </thead>
              <tbody>
                {d.don.slice(0, 15).map((x) => (
                  <tr key={x.id} className="hover:bg-slate-50">
                    <Td>
                      <button onClick={() => moDon({ id: x.id })} className="so whitespace-nowrap font-semibold text-blue-700 hover:underline">{x.so_don}</button>
                    </Td>
                    <Td>{x.hang_muc === "Mua hàng" ? "Mua" : "Bán"}</Td>
                    <Td className="max-w-[220px] truncate">{x.ten_doi_tac}</Td>
                    <Td className="so whitespace-nowrap text-slate-600">{fmtNgay(x.ngay_dat)}</Td>
                    {laAdmin && (
                      <Td className="whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[11px] font-bold text-blue-700">
                            {(x.nguoi_lap ?? "?").trim().split(/\s+/).pop()?.[0]?.toUpperCase()}
                          </span>
                          <span className="text-slate-700">{x.nguoi_lap ?? "—"}</span>
                        </span>
                      </Td>
                    )}
                    <Td className="so text-right font-medium">{fmtTien(x.tong_thanh_toan)}</Td>
                    <Td><TrangThaiPill t={x.trang_thai_hien_thi} /></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        <Card>
          <SectionHeader title="Sắp hết hàng" count={d.tonThap.length} donVi="mặt hàng" />
          {d.tonThap.length === 0 ? (
            <Empty>Không có mặt hàng nào dưới mức tồn tối thiểu.</Empty>
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.tonThap.slice(0, 10).map((x) => (
                <li key={x.ma_sp} className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{x.ten_sp}</div>
                    <div className="text-xs text-slate-500">{x.ma_sp}</div>
                  </div>
                  <div className="text-right">
                    <div className={x.ton <= 0 ? "so font-bold text-red-600" : "so font-bold text-orange-600"}>
                      {fmtSo(x.ton)} {x.dvt}
                    </div>
                    <div className="text-xs text-slate-400">tối thiểu {fmtSo(x.min)}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      )}
    </div>
  );
}
