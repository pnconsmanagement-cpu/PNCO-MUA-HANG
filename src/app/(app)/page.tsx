"use client";

import Link from "next/link";
import { AlertTriangle, Boxes, ClipboardList, DollarSign, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { cuoiThang, dauThang, fmtNgay, fmtSo, fmtTien } from "@/lib/format";
import type { DonHangView, TonKho } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { Card, Empty, KpiCard, Loading, SectionHeader, Table, Td, Th, TrangThaiPill } from "@/components/ui";

type Data = {
  donGanDay: DonHangView[];
  donThang: DonHangView[];
  chiTieuThang: number;
  soPhieuChi: number;
  tonThap: { ma_sp: string; ten_sp: string; dvt: string; ton: number; min: number }[];
  /** đơn (trừ đơn hủy) có tick Có hợp đồng / trong đó chưa dán link */
  coHopDong: number;
  hdThieuLink: number;
};

export default function TongQuan() {
  const { toi, co, laAdmin, laPhuTrach, demMenu, moDon, phienDon } = useApp();
  const xemHet = (co("don_hang", "xem") || laPhuTrach) && (co("chi_tieu", "xem") || co("chi_tieu", "sua"));
  const [d, setD] = useState<Data | null>(null);

  useEffect(() => {
    const db = supabase();
    (async () => {
      const [gan, thang, ct, tk, hd, hdThieu] = await Promise.all([
        db.from("v_don_hang").select("*").order("ngay_dat", { ascending: false }).order("so_don", { ascending: false }).limit(8),
        db.from("v_don_hang").select("*").gte("ngay_dat", dauThang()).lte("ngay_dat", cuoiThang()).neq("trang_thai", "Đã hủy"),
        db.from("chi_tieu").select("so_tien").gte("ngay", dauThang()).lte("ngay", cuoiThang()),
        db.from("v_ton_kho").select("*"),
        db.from("don_hang").select("id", { count: "exact", head: true }).neq("trang_thai", "Đã hủy").eq("co_hop_dong", true),
        db.from("don_hang").select("id", { count: "exact", head: true }).neq("trang_thai", "Đã hủy").eq("co_hop_dong", true).is("link_hop_dong", null),
      ]);
      const tong = new Map<string, { ma_sp: string; ten_sp: string; dvt: string; ton: number; min: number }>();
      for (const r of (tk.data ?? []) as TonKho[]) {
        const x = tong.get(r.ma_sp) ?? { ma_sp: r.ma_sp, ten_sp: r.ten_sp, dvt: r.dvt, ton: 0, min: Number(r.ton_toi_thieu) };
        x.ton += Number(r.ton);
        tong.set(r.ma_sp, x);
      }
      setD({
        donGanDay: (gan.data ?? []) as DonHangView[],
        donThang: (thang.data ?? []) as DonHangView[],
        chiTieuThang: (ct.data ?? []).reduce((s, r) => s + Number(r.so_tien), 0),
        soPhieuChi: ct.data?.length ?? 0,
        coHopDong: hd.count ?? 0,
        hdThieuLink: hdThieu.count ?? 0,
        tonThap: [...tong.values()].filter((x) => x.min > 0 && x.ton < x.min).sort((a, b) => a.ton / a.min - b.ton / b.min),
      });
    })();
  }, [phienDon]);

  if (!d) return <Loading />;
  const mua = d.donThang.filter((x) => x.hang_muc === "Mua hàng");
  const ban = d.donThang.filter((x) => x.hang_muc === "Bán hàng");
  const tienMua = mua.reduce((s, x) => s + Number(x.tong_thanh_toan), 0);
  const tienBan = ban.reduce((s, x) => s + Number(x.tong_thanh_toan), 0);
  const thang = new Date().getMonth() + 1;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Xin chào, {toi.ho_ten}</h1>
        <p className="text-sm text-slate-500">
          {xemHet ? "Bạn đang xem số liệu của toàn công ty." : "Bạn đang xem đơn hàng và chi tiêu do bạn lập."}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="flex flex-col p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="text-[13px] font-semibold uppercase tracking-wide text-slate-500">Tổng số đơn hàng</div>
            <ClipboardList size={18} className="shrink-0 text-slate-400" />
          </div>
          <Link href="/don-hang" className="so mt-2 text-[26px] font-bold leading-tight text-slate-900 hover:underline">
            {demMenu.don_tong ?? 0}
            <span className="ml-1.5 font-sans text-base font-medium text-slate-400">đơn</span>
          </Link>
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-blue-50 px-2.5 py-1.5 ring-1 ring-blue-100">
              <div className="text-slate-500">Có hợp đồng</div>
              <b className="so text-base text-blue-700">{d.coHopDong}</b>
            </div>
            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 ring-1 ring-slate-200">
              <div className="text-slate-500">Không hợp đồng</div>
              <b className="so text-base text-slate-700">{Math.max(0, (demMenu.don_tong ?? 0) - d.coHopDong)}</b>
            </div>
          </div>
          {d.hdThieuLink > 0 && (
            <Link
              href="/don-hang?hd=thieu"
              className="mt-2 flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100"
            >
              <AlertTriangle size={14} className="shrink-0" /> {d.hdThieuLink} đơn có hợp đồng chưa có link. Bấm để bổ sung →
            </Link>
          )}
          <div className="mt-auto flex items-end justify-between gap-2 pt-3 text-xs text-slate-500">
            <Link href="/don-hang?tt=Mới" className={demMenu.don_moi ? "font-semibold text-red-600 hover:underline" : "hover:underline"}>
              {demMenu.don_moi ?? 0} đơn đang trình
            </Link>
            <Link href="/don-hang?tt=Đang xử lý" className="text-right hover:underline">{demMenu.don_dang ?? 0} đã duyệt chờ giao</Link>
          </div>
        </Card>
        <KpiCard
          title={`Chi phí mua hàng & site T${thang}`}
          icon={DollarSign}
          value={`${fmtTien(tienMua + d.chiTieuThang)} đ`}
          left={
            <span>
              Vật tư + Chi tiêu site
              <br />
              <span className="so text-[11px]">Mua: {fmtTien(tienMua)} | Site: {fmtTien(d.chiTieuThang)}</span>
            </span>
          }
        />
        <KpiCard
          title={`Doanh thu bán hàng T${thang}`}
          icon={TrendingUp}
          mau="blue"
          value={`${fmtTien(tienBan)} đ`}
          left={`${ban.length} đơn bán trong tháng`}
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

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <SectionHeader title="Đơn hàng gần đây" count={d.donGanDay.length} donVi="đơn">
            <Link href="/don-hang" className="text-sm font-medium text-blue-600">Tất cả đơn →</Link>
          </SectionHeader>
          {d.donGanDay.length === 0 ? (
            <Empty>Chưa có đơn nào. Bấm “Tạo đơn mua hàng” để bắt đầu.</Empty>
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
                {d.donGanDay.map((x) => (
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
    </div>
  );
}
