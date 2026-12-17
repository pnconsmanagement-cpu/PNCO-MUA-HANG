"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Printer, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { inPdf, PhieuGiaoHangIn, soBienBan, tenFilePhieu } from "@/components/phieu-giao-hang";
import type { DoiTac, DonHangView } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { Button, ErrorBox, Loading } from "@/components/ui";

type Dong = { id: number; so_luong: number; ghi_chu: string | null; san_pham: { ten_sp: string; thong_so: string | null; ma_hang_ncc: string | null; dvt_id: number } };

/** Biên bản bàn giao vật tư (phiếu giao hàng) theo mẫu Excel của công ty, lấy dữ liệu từ phiếu xuất (đơn bán) */
export default function PhieuGiaoHang() {
  const { id } = useParams<{ id: string }>();
  const { dm } = useApp();
  const router = useRouter();
  const [don, setDon] = useState<DonHangView | null>(null);
  const [doiTac, setDoiTac] = useState<DoiTac | null>(null);
  const [dong, setDong] = useState<Dong[]>([]);
  const [loi, setLoi] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const db = supabase();
      const [d, ct] = await Promise.all([
        db.from("v_don_hang").select("*").eq("id", id).maybeSingle(),
        db.from("chi_tiet_don_hang").select("id, so_luong, ghi_chu, san_pham(ten_sp, thong_so, ma_hang_ncc, dvt_id)").eq("don_hang_id", id).order("id"),
      ]);
      if (!d.data) return setLoi("Không tìm thấy phiếu xuất");
      setDon(d.data as DonHangView);
      setDong((ct.data ?? []) as unknown as Dong[]);
      const dt = await db.from("doi_tac").select("*").eq("id", d.data.doi_tac_id).single();
      setDoiTac(dt.data as DoiTac);
    })();
  }, [id]);

  if (loi) return <ErrorBox msg={loi} />;
  if (!don) return <Loading />;

  const duAn = dm.duAn.find((x) => x.id === don.du_an_id);
  const ngay = (don.han_giao ?? don.ngay_dat).slice(0, 10);
  // Số biên bản theo mẫu: 02122026-02/BBGN-PNCO (ngày + số thứ tự của phiếu xuất trong ngày)
  const stt = (don.so_don.split("-").pop() ?? "").replace(/^0+(?=\d{2})/, "");
  const diaChiNhan = duAn?.dia_chi_site || doiTac?.dia_chi || "";

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-3 flex flex-wrap items-center gap-2 print:hidden">
        <Link href="/ton-kho" className="rounded-lg p-1.5 text-slate-500 hover:bg-white"><ArrowLeft size={20} /></Link>
        <span className="text-sm text-slate-500">Phiếu giao hàng khổ A4 · bấm vào chữ trên phiếu để sửa trước khi in (không lưu)</span>
        <Button variant="outline" className="ml-auto" onClick={() => (window.history.length > 1 ? router.back() : router.push("/ton-kho"))}>
          <X size={16} /> Đóng
        </Button>
        <Button onClick={() => inPdf(tenFilePhieu(don.ten_doi_tac ?? "", ngay))}><Printer size={16} /> Xuất PDF / In</Button>
      </div>

      <PhieuGiaoHangIn
        ngay={ngay}
        soBB={soBienBan(ngay, stt)}
        tenKhach={don.ten_doi_tac ?? ""}
        diaChiKhach={doiTac?.dia_chi ?? ""}
        duAn={duAn?.ten_du_an ?? ""}
        diaChiNhan={diaChiNhan}
        dong={dong.map((d) => ({
          ten: d.san_pham.ten_sp + (d.san_pham.thong_so ? ` ${d.san_pham.thong_so}` : ""),
          dvt: dm.dvt.find((x) => x.id === d.san_pham.dvt_id)?.ten ?? "",
          so_luong: d.so_luong,
          ghi_chu: d.ghi_chu || (d.san_pham.ma_hang_ncc ? `Mã hàng: ${d.san_pham.ma_hang_ncc}` : ""),
        }))}
      />
    </div>
  );
}
