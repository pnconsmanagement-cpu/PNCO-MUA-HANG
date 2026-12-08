"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { docSoTien, fmtSo, fmtTien } from "@/lib/format";
import type { DoiTac, DonHangView } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { Button, ErrorBox, Loading } from "@/components/ui";

type Dong = { id: number; so_luong: number; don_gia: number; vat_pct: number; thanh_tien: number; tien_vat: number; ghi_chu: string | null; san_pham: { ma_sp: string; ten_sp: string; thong_so: string | null; dvt_id: number } };

export default function InPhieu() {
  const { id } = useParams<{ id: string }>();
  const { dm } = useApp();
  const [don, setDon] = useState<DonHangView | null>(null);
  const [doiTac, setDoiTac] = useState<DoiTac | null>(null);
  const [dong, setDong] = useState<Dong[]>([]);
  const [loi, setLoi] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const db = supabase();
      const [d, ct] = await Promise.all([
        db.from("v_don_hang").select("*").eq("id", id).maybeSingle(),
        db.from("chi_tiet_don_hang").select("*, san_pham(ma_sp, ten_sp, thong_so, dvt_id)").eq("don_hang_id", id).order("id"),
      ]);
      if (!d.data) return setLoi("Không tìm thấy đơn");
      setDon(d.data as DonHangView);
      setDong((ct.data ?? []) as Dong[]);
      const dt = await db.from("doi_tac").select("*").eq("id", d.data.doi_tac_id).single();
      setDoiTac(dt.data as DoiTac);
    })();
  }, [id]);

  if (loi) return <ErrorBox msg={loi} />;
  if (!don) return <Loading />;
  const laNhap = don.hang_muc === "Mua hàng";
  const duAn = dm.duAn.find((x) => x.id === don.du_an_id);
  const ngay = new Date(don.han_giao ?? don.ngay_dat);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-3 flex items-center gap-2 print:hidden">
        <Link href={`/don-hang/${don.id}`} className="rounded-lg p-1.5 text-slate-500 hover:bg-white"><ArrowLeft size={20} /></Link>
        <span className="text-sm text-slate-500">Xem trước bản in khổ A4</span>
        <Button className="ml-auto" onClick={() => window.print()}><Printer size={16} /> In phiếu</Button>
      </div>

      <div className="bg-white p-8 text-[13px] leading-relaxed text-black shadow print:p-0 print:shadow-none">
        <div className="flex items-start justify-between">
          <div>
            <div className="font-bold">CÔNG TY PNCONs</div>
            <div className="text-xs">M&amp;E EPC CONTRACTOR</div>
          </div>
          <div className="text-right text-xs">
            <div>Số: <b>{don.so_phieu_in}</b></div>
            <div>Theo đơn: {don.so_don}</div>
          </div>
        </div>

        <h1 className="mt-6 text-center text-xl font-bold uppercase">{laNhap ? "Phiếu nhập kho" : "Phiếu xuất kho"}</h1>
        <div className="mb-5 text-center italic">
          Ngày {String(ngay.getDate()).padStart(2, "0")} tháng {String(ngay.getMonth() + 1).padStart(2, "0")} năm {ngay.getFullYear()}
        </div>

        <div className="space-y-1">
          <div>{laNhap ? "Nhà cung cấp" : "Khách hàng"}: <b>{don.ten_doi_tac}</b>{doiTac?.mst && ` – MST: ${doiTac.mst}`}</div>
          {doiTac?.dia_chi && <div>Địa chỉ: {doiTac.dia_chi}</div>}
          <div>{laNhap ? "Nhập tại kho" : "Xuất tại kho"}: {don.vi_tri_kho}</div>
          {duAn && <div>Dự án / công trình: {duAn.ma_du_an} – {duAn.ten_du_an}</div>}
          {don.so_chung_tu_ncc && <div>Chứng từ kèm theo: {don.so_chung_tu_ncc}</div>}
          {don.ghi_chu && <div>Ghi chú: {don.ghi_chu}</div>}
        </div>

        <table className="mt-4 w-full border-collapse text-[12px]">
          <thead>
            <tr className="bg-slate-100">
              {["STT", "Mã hàng", "Tên hàng, quy cách", "ĐVT", "Số lượng", "Đơn giá", "Thành tiền"].map((h) => (
                <th key={h} className="border border-black px-2 py-1 text-center font-bold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dong.map((d, i) => (
              <tr key={d.id}>
                <td className="border border-black px-2 py-1 text-center">{i + 1}</td>
                <td className="border border-black px-2 py-1">{d.san_pham.ma_sp}</td>
                <td className="border border-black px-2 py-1">
                  {d.san_pham.ten_sp}
                  {d.san_pham.thong_so && <span className="text-[11px]"> – {d.san_pham.thong_so}</span>}
                </td>
                <td className="border border-black px-2 py-1 text-center">{dm.dvt.find((x) => x.id === d.san_pham.dvt_id)?.ten}</td>
                <td className="border border-black px-2 py-1 text-right">{fmtSo(d.so_luong)}</td>
                <td className="border border-black px-2 py-1 text-right">{fmtTien(d.don_gia)}</td>
                <td className="border border-black px-2 py-1 text-right">{fmtTien(d.thanh_tien)}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={6} className="border border-black px-2 py-1 text-right">Cộng tiền hàng</td>
              <td className="border border-black px-2 py-1 text-right">{fmtTien(don.tien_hang)}</td>
            </tr>
            <tr>
              <td colSpan={6} className="border border-black px-2 py-1 text-right">Thuế VAT</td>
              <td className="border border-black px-2 py-1 text-right">{fmtTien(don.tien_vat)}</td>
            </tr>
            <tr className="font-bold">
              <td colSpan={6} className="border border-black px-2 py-1 text-right">Tổng cộng</td>
              <td className="border border-black px-2 py-1 text-right">{fmtTien(don.tong_thanh_toan)}</td>
            </tr>
          </tbody>
        </table>
        <div className="mt-2 italic">Số tiền bằng chữ: {docSoTien(Number(don.tong_thanh_toan))}.</div>

        <div className="mt-8 grid grid-cols-4 text-center">
          {["Người lập phiếu", laNhap ? "Người giao hàng" : "Người nhận hàng", "Thủ kho", "Kế toán"].map((t) => (
            <div key={t}>
              <div className="font-bold">{t}</div>
              <div className="text-[11px] italic">(Ký, ghi rõ họ tên)</div>
              <div className="h-20" />
              {t === "Người lập phiếu" && <div>{don.nguoi_lap}</div>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
