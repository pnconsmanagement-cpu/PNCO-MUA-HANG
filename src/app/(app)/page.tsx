"use client";

import Link from "next/link";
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
};

export default function TongQuan() {
  const { toi, laAdmin, demMenu } = useApp();
  const [d, setD] = useState<Data | null>(null);

  useEffect(() => {
    const db = supabase();
    (async () => {
      const [gan, thang, ct, tk] = await Promise.all([
        db.from("v_don_hang").select("*").order("created_at", { ascending: false }).limit(8),
        db.from("v_don_hang").select("*").gte("ngay_dat", dauThang()).lte("ngay_dat", cuoiThang()).neq("trang_thai", "Đã hủy"),
        db.from("chi_tieu").select("so_tien").gte("ngay", dauThang()).lte("ngay", cuoiThang()),
        db.from("v_ton_kho").select("*"),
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
        tonThap: [...tong.values()].filter((x) => x.min > 0 && x.ton < x.min).sort((a, b) => a.ton / a.min - b.ton / b.min),
      });
    })();
  }, []);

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
          {laAdmin ? "Bạn đang xem số liệu của toàn công ty." : "Bạn đang xem đơn hàng và chi tiêu do bạn lập."}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Đơn mới chờ tiếp nhận"
          value={demMenu.don_moi ?? 0}
          badge={demMenu.don_moi ? "Cần xử lý" : "Đã hết"}
          badgeColor={demMenu.don_moi ? "orange" : "green"}
          left="Trạng thái: Mới"
          right={<Link href="/don-hang?tt=Mới" className="text-blue-600">Xem →</Link>}
        />
        <KpiCard
          title="Đơn đang xử lý"
          value={demMenu.don_dang ?? 0}
          badge="Chờ giao"
          badgeColor="blue"
          left="Tự thành Đã giao khi qua ngày giao"
          right={<Link href="/don-hang?tt=Đang xử lý" className="text-blue-600">Xem →</Link>}
        />
        <KpiCard
          title={`Chi tiêu tháng ${thang}`}
          value={fmtTien(tienMua + d.chiTieuThang)}
          badge="VNĐ"
          badgeColor="purple"
          left={`Mua hàng: ${fmtTien(tienMua)}`}
          right={`Site: ${fmtTien(d.chiTieuThang)} (${d.soPhieuChi} phiếu)`}
        />
        <KpiCard
          title="Hàng dưới tồn tối thiểu"
          value={d.tonThap.length}
          badge={d.tonThap.length ? "Cần đặt thêm" : "Đạt"}
          badgeColor={d.tonThap.length ? "red" : "green"}
          left={`Bán tháng này: ${fmtTien(tienBan)}`}
          right={<Link href="/ton-kho?thap=1" className="text-blue-600">Xem →</Link>}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <SectionHeader title="Đơn hàng gần đây" count={d.donGanDay.length}>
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
                  <Th className="text-right">Tổng tiền</Th>
                  <Th>Trạng thái</Th>
                </tr>
              </thead>
              <tbody>
                {d.donGanDay.map((x) => (
                  <tr key={x.id} className="hover:bg-slate-50">
                    <Td>
                      <Link href={`/don-hang/${x.id}`} className="font-semibold text-blue-700 hover:underline">{x.so_don}</Link>
                    </Td>
                    <Td>{x.hang_muc === "Mua hàng" ? "Mua" : "Bán"}</Td>
                    <Td className="max-w-[220px] truncate">{x.ten_doi_tac}</Td>
                    <Td>{fmtNgay(x.ngay_dat)}</Td>
                    <Td className="text-right font-medium">{fmtTien(x.tong_thanh_toan)}</Td>
                    <Td><TrangThaiPill t={x.trang_thai_hien_thi} /></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        <Card>
          <SectionHeader title="Sắp hết hàng" count={d.tonThap.length} />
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
                    <div className={x.ton <= 0 ? "font-bold text-red-600" : "font-bold text-orange-600"}>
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
