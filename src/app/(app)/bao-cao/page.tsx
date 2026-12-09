"use client";

import { useEffect, useMemo, useState } from "react";
import { FileDown, Receipt, ShoppingCart } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { fmtTien } from "@/lib/format";
import { xuatExcel } from "@/lib/csv";
import { useQueryParams } from "@/lib/use-query";
import type { ChiTieuView, DonHangView } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { Button, Card, Empty, KpiCard, Loading, SectionHeader, Select, TabBar } from "@/components/ui";

type Dong = { label: string; value: number; so: number };

function gom<T>(ds: T[], khoa: (r: T) => string, tien: (r: T) => number): Dong[] {
  const m = new Map<string, Dong>();
  for (const r of ds) {
    const k = khoa(r) || "(không có)";
    const x = m.get(k) ?? { label: k, value: 0, so: 0 };
    x.value += tien(r);
    x.so += 1;
    m.set(k, x);
  }
  return [...m.values()];
}

/** Biểu đồ thanh ngang 1 màu (độ lớn), có số liệu ghi rõ bên phải và gợi ý khi rê chuột */
function BangThanh({ title, rows, giuThuTu, donVi = "phiếu" }: { title: string; rows: Dong[]; giuThuTu?: boolean; donVi?: string }) {
  const ds = giuThuTu ? rows : [...rows].sort((a, b) => b.value - a.value);
  const max = Math.max(1, ...ds.map((r) => r.value));
  const tong = ds.reduce((s, r) => s + r.value, 0);
  return (
    <Card>
      <SectionHeader title={title}>
        <span className="text-sm text-slate-600">Tổng <b className="so text-slate-900">{fmtTien(tong)}</b></span>
        <Button
          variant="ghost"
          size="sm"
          title="Xuất bảng"
          onClick={() =>
            xuatExcel(title, [
              { tieu_de: "Mục", gia_tri: (r: Dong) => r.label },
              { tieu_de: "Số tiền", gia_tri: (r: Dong) => r.value },
              { tieu_de: `Số ${donVi}`, gia_tri: (r: Dong) => r.so },
            ], ds)
          }
        >
          <FileDown size={14} />
        </Button>
      </SectionHeader>
      {ds.length === 0 ? (
        <Empty />
      ) : (
        <ul className="space-y-1 p-3">
          {ds.map((r) => (
            <li
              key={r.label}
              className="group grid grid-cols-[minmax(90px,34%)_1fr_auto] items-center gap-3 rounded-md px-1 py-1 hover:bg-slate-50"
              title={`${r.label}: ${fmtTien(r.value)} đ · ${r.so} ${donVi} · ${tong ? Math.round((r.value / tong) * 100) : 0}%`}
            >
              <span className="truncate text-sm text-slate-700">{r.label}</span>
              <span className="h-4">
                <span
                  className="block h-4 rounded-r bg-blue-600 transition-colors group-hover:bg-blue-700"
                  style={{ width: `${Math.max(r.value > 0 ? 1 : 0, (r.value / max) * 100)}%` }}
                />
              </span>
              <span className="so w-32 text-right text-sm font-semibold text-slate-900">{fmtTien(r.value)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function BaoCaoPage() {
  const { dm, co, laPhuTrach } = useApp();
  const xemHetDon = co("don_hang", "xem") || laPhuTrach;
  const xemHetChi = co("chi_tieu", "xem") || co("chi_tieu", "sua");
  const q = useQueryParams();
  const namNay = new Date().getFullYear();
  const [tab, setTab] = useState<"chi_tieu" | "don_hang">("chi_tieu");
  const [nam, setNam] = useState(namNay);
  const [thang, setThang] = useState("");
  const [nv, setNv] = useState("");
  const [duAn, setDuAn] = useState("");
  const [chiTieu, setChiTieu] = useState<ChiTieuView[] | null>(null);
  const [don, setDon] = useState<DonHangView[] | null>(null);

  useEffect(() => {
    if (!q) return;
    if (q.get("du_an")) {
      setDuAn(q.get("du_an")!);
      setTab("don_hang");
    }
  }, [q]);

  useEffect(() => {
    const db = supabase();
    setChiTieu(null);
    setDon(null);
    const tu = thang ? `${nam}-${thang.padStart(2, "0")}-01` : `${nam}-01-01`;
    const den = thang ? `${nam}-${thang.padStart(2, "0")}-${new Date(nam, Number(thang), 0).getDate()}` : `${nam}-12-31`;
    let a = db.from("v_chi_tieu").select("*").gte("ngay", tu).lte("ngay", den);
    let b = db.from("v_don_hang").select("*").gte("ngay_dat", tu).lte("ngay_dat", den).neq("trang_thai", "Đã hủy");
    if (nv) {
      a = a.eq("nguoi_nhap_id", nv);
      b = b.eq("nguoi_lap_id", nv);
    }
    if (duAn) {
      a = a.eq("du_an_id", duAn);
      b = b.eq("du_an_id", duAn);
    }
    a.then(({ data }) => setChiTieu((data ?? []) as ChiTieuView[]));
    b.then(({ data }) => setDon((data ?? []) as DonHangView[]));
  }, [nam, thang, nv, duAn]);

  const tenDuAn = (id: number | null) => {
    const d = dm.duAn.find((x) => x.id === id);
    return d ? `${d.ma_du_an} – ${d.ten_du_an}` : "";
  };

  const theoThang = <T,>(ds: T[], ngay: (r: T) => string, tien: (r: T) => number): Dong[] =>
    Array.from({ length: 12 }, (_, i) => {
      const r = ds.filter((x) => Number(ngay(x).slice(5, 7)) === i + 1);
      return { label: `Tháng ${i + 1}`, value: r.reduce((s, x) => s + tien(x), 0), so: r.length };
    });

  const ct = useMemo(() => chiTieu ?? [], [chiTieu]);
  const mua = useMemo(() => (don ?? []).filter((x) => x.hang_muc === "Mua hàng"), [don]);
  const ban = useMemo(() => (don ?? []).filter((x) => x.hang_muc === "Bán hàng"), [don]);
  const tienCt = (r: ChiTieuView) => Number(r.so_tien);
  const tienDon = (r: DonHangView) => Number(r.tong_thanh_toan);
  const tong = (ds: DonHangView[]) => ds.reduce((s, r) => s + tienDon(r), 0);

  return (
    <div className="space-y-4">
      <TabBar<"chi_tieu" | "don_hang">
        value={tab}
        onChange={setTab}
        items={[
          { key: "chi_tieu", label: "Báo cáo chi tiêu site", icon: Receipt },
          { key: "don_hang", label: "Báo cáo mua / bán", icon: ShoppingCart },
        ]}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Select value={nam} onChange={(e) => setNam(Number(e.target.value))} className="w-28">
          {Array.from({ length: 6 }, (_, i) => namNay - i).map((y) => <option key={y}>{y}</option>)}
        </Select>
        <Select value={thang} onChange={(e) => setThang(e.target.value)} className="w-36">
          <option value="">Cả năm</option>
          {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>Tháng {i + 1}</option>)}
        </Select>
        {(xemHetDon || xemHetChi) && (
          <Select value={nv} onChange={(e) => setNv(e.target.value)} className="w-48">
            <option value="">Mọi nhân viên</option>
            {dm.nhanVien.map((n) => <option key={n.id} value={n.id}>{n.ho_ten}</option>)}
          </Select>
        )}
        <Select value={duAn} onChange={(e) => setDuAn(e.target.value)} className="w-64 max-w-full">
          <option value="">Mọi dự án</option>
          {dm.duAn.map((d) => <option key={d.id} value={d.id}>{d.ma_du_an} – {d.ten_du_an}</option>)}
        </Select>
      </div>
      {!(tab === "chi_tieu" ? xemHetChi : xemHetDon) && <p className="text-xs text-slate-500">Báo cáo gồm số liệu do bạn lập. Người được cấp quyền “Xem” đơn hàng / chi tiêu sẽ thấy toàn công ty.</p>}

      {!chiTieu || !don ? (
        <Loading />
      ) : tab === "chi_tieu" ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <KpiCard title="Tổng chi tiêu site" value={`${fmtTien(ct.reduce((s, r) => s + tienCt(r), 0))} đ`} left={`${ct.length} phiếu chi`} />
            <KpiCard title="Số dự án có chi" value={new Set(ct.map((r) => r.du_an_id)).size} left="công trình" />
            <KpiCard title="Số nhân viên nhập" value={new Set(ct.map((r) => r.nguoi_nhap_id)).size} left="người" />
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {!thang && <BangThanh title={`Theo tháng – năm ${nam}`} rows={theoThang(ct, (r) => r.ngay, tienCt)} giuThuTu />}
            <BangThanh title="Theo hạng mục" rows={gom(ct, (r) => r.hang_muc, tienCt)} />
            {xemHetChi && <BangThanh title="Theo nhân viên" rows={gom(ct, (r) => r.nguoi_nhap, tienCt)} />}
            <BangThanh title="Theo dự án" rows={gom(ct, (r) => `${r.ma_du_an} – ${r.ten_du_an}`, tienCt)} />
            <BangThanh title="Theo khách hàng" rows={gom(ct, (r) => r.khach_hang, tienCt)} />
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <KpiCard title="Tổng mua hàng" value={`${fmtTien(tong(mua))} đ`} left={`${mua.length} đơn mua`} />
            <KpiCard title="Tổng bán hàng" value={`${fmtTien(tong(ban))} đ`} left={`${ban.length} đơn bán`} />
            <KpiCard title="Chênh lệch bán − mua" value={`${fmtTien(tong(ban) - tong(mua))} đ`} left="Đã gồm VAT, trừ đơn hủy" />
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {!thang && <BangThanh title="Mua hàng theo tháng" rows={theoThang(mua, (r) => r.ngay_dat, tienDon)} giuThuTu donVi="đơn" />}
            {!thang && <BangThanh title="Bán hàng theo tháng" rows={theoThang(ban, (r) => r.ngay_dat, tienDon)} giuThuTu donVi="đơn" />}
            <BangThanh title="Mua theo nhà cung cấp" rows={gom(mua, (r) => r.ten_doi_tac, tienDon)} donVi="đơn" />
            <BangThanh title="Bán theo khách hàng" rows={gom(ban, (r) => r.ten_doi_tac, tienDon)} donVi="đơn" />
            {xemHetDon && <BangThanh title="Mua theo nhân viên lập" rows={gom(mua, (r) => r.nguoi_lap ?? "", tienDon)} donVi="đơn" />}
            <BangThanh title="Mua theo dự án" rows={gom(mua, (r) => tenDuAn(r.du_an_id), tienDon)} donVi="đơn" />
          </div>
        </>
      )}
    </div>
  );
}
