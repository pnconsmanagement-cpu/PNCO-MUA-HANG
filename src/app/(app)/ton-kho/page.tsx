"use client";

import { useEffect, useMemo, useState } from "react";
import { FileDown } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { fmtSo } from "@/lib/format";
import { xuatExcel } from "@/lib/csv";
import { useQueryParams } from "@/lib/use-query";
import type { TonKho } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { Button, Card, Empty, Input, Loading, Pill, SectionHeader, Select, Table, Td, Th } from "@/components/ui";

type Dong = { ma_sp: string; ten_sp: string; nhom_hang: string; nhom_con: string | null; dvt: string; theoKho: Record<string, number>; tong: number; cho: number; min: number };

export default function TonKhoPage() {
  const { dm } = useApp();
  const q = useQueryParams();
  const [rows, setRows] = useState<TonKho[] | null>(null);
  const [tim, setTim] = useState("");
  const [nhom, setNhom] = useState("");
  const [chiThap, setChiThap] = useState(false);

  useEffect(() => {
    if (q?.get("thap")) setChiThap(true);
  }, [q]);

  useEffect(() => {
    supabase().from("v_ton_kho").select("*").order("ma_sp").then(({ data }) => setRows((data ?? []) as TonKho[]));
  }, []);

  const khoMa = dm.kho.map((k) => k.ma);

  const dong = useMemo(() => {
    const m = new Map<string, Dong>();
    for (const r of rows ?? []) {
      const x = m.get(r.ma_sp) ?? { ma_sp: r.ma_sp, ten_sp: r.ten_sp, nhom_hang: r.nhom_hang, nhom_con: r.nhom_con, dvt: r.dvt, theoKho: {}, tong: 0, cho: 0, min: Number(r.ton_toi_thieu) };
      x.theoKho[r.vi_tri] = Number(r.ton);
      x.tong += Number(r.ton);
      x.cho += Number(r.sap_ve_tru_sap_giao);
      m.set(r.ma_sp, x);
    }
    const s = tim.trim().toLowerCase();
    return [...m.values()].filter(
      (x) =>
        (!s || `${x.ma_sp} ${x.ten_sp}`.toLowerCase().includes(s)) &&
        (!nhom || x.nhom_hang === nhom) &&
        (!chiThap || (x.min > 0 && x.tong < x.min)),
    );
  }, [rows, tim, nhom, chiThap]);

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
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={chiThap} onChange={(e) => setChiThap(e.target.checked)} /> Chỉ hàng dưới tồn tối thiểu
        </label>
      </div>
      <p className="px-4 pt-2 text-xs text-slate-500">
        Tồn kho = các đơn mua đã giao (cộng) trừ các đơn bán đã giao. Đơn đang xử lý chưa tới ngày giao nằm ở cột “Sắp về / sắp giao”.
      </p>
      {!rows ? (
        <Loading />
      ) : dong.length === 0 ? (
        <Empty />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Mã SP</Th>
              <Th>Tên sản phẩm</Th>
              <Th>Nhóm</Th>
              <Th>ĐVT</Th>
              {dm.kho.map((k) => <Th key={k.ma} className="text-right">{k.ten}</Th>)}
              <Th className="text-right">Tổng tồn</Th>
              <Th className="text-right">Sắp về / giao</Th>
              <Th className="text-right">Tối thiểu</Th>
              <Th>Tình trạng</Th>
            </tr>
          </thead>
          <tbody>
            {dong.map((x) => (
              <tr key={x.ma_sp} className="hover:bg-slate-50">
                <Td className="so font-medium text-blue-700">{x.ma_sp}</Td>
                <Td>{x.ten_sp}</Td>
                <Td className="text-xs text-slate-500">{x.nhom_hang}{x.nhom_con && ` / ${x.nhom_con}`}</Td>
                <Td>{x.dvt}</Td>
                {dm.kho.map((k) => <Td key={k.ma} className="text-right">{fmtSo(x.theoKho[k.ma] ?? 0)}</Td>)}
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
      )}
    </Card>
  );
}
