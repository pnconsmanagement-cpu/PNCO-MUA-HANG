"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Printer, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { fmtSo } from "@/lib/format";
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
  const ngay = new Date(don.han_giao ?? don.ngay_dat);
  const dd = String(ngay.getDate()).padStart(2, "0");
  const mm = String(ngay.getMonth() + 1).padStart(2, "0");
  const yyyy = ngay.getFullYear();
  // Số biên bản theo mẫu: 02122026-02/BBGN-PNCO (ngày + số thứ tự của phiếu xuất trong ngày)
  const stt = (don.so_don.split("-").pop() ?? "").replace(/^0+(?=\d{2})/, "");
  const soBB = `${dd}${mm}${yyyy}-${stt}/BBGN-PNCO`;
  const diaChiNhan = duAn?.dia_chi_site || doiTac?.dia_chi || "";
  // Mẫu có sẵn 4 dòng, ít hàng hơn thì chừa dòng trống
  const dongTrong = Math.max(0, 4 - dong.length);

  const o = "border border-black px-1.5 align-middle";
  // Ô bấm vào sửa được trước khi in (không lưu lại)
  const sua = { contentEditable: true, suppressContentEditableWarning: true } as const;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-3 flex flex-wrap items-center gap-2 print:hidden">
        <Link href="/ton-kho" className="rounded-lg p-1.5 text-slate-500 hover:bg-white"><ArrowLeft size={20} /></Link>
        <span className="text-sm text-slate-500">Phiếu giao hàng khổ A4 · bấm vào chữ trên phiếu để sửa trước khi in (không lưu)</span>
        <Button variant="outline" className="ml-auto" onClick={() => (window.history.length > 1 ? router.back() : router.push("/ton-kho"))}>
          <X size={16} /> Đóng
        </Button>
        <Button onClick={() => window.print()}><Printer size={16} /> In phiếu giao hàng</Button>
      </div>

      <div className="phieu-in phieu-giao bg-white p-8 leading-snug text-black shadow print:p-0 print:shadow-none">
        <table className="w-full table-fixed border-collapse border border-black">
          <colgroup>
            <col style={{ width: "8.6%" }} />
            <col style={{ width: "37.2%" }} />
            <col style={{ width: "13.7%" }} />
            <col style={{ width: "12.1%" }} />
            <col style={{ width: "28.4%" }} />
          </colgroup>
          <tbody>
            {/* Đầu phiếu: logo + tên công ty */}
            <tr>
              <td colSpan={5} className="px-2 pb-3 pt-2">
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/logo-pnco.png" alt="PNCO Construction" className="h-[64px] w-auto shrink-0" />
                  <div className="min-w-0 flex-1 text-center">
                    <div className="co-16 font-bold">CÔNG TY TNHH XÂY DỰNG -CƠ ĐIỆN PHÚC NGUYÊN</div>
                    <div>226/22/18 Đường 8, Khu Phố 3, Phường Linh Xuân, Thành Phố Hồ Chí Minh</div>
                    <div>MST: 0317469961</div>
                  </div>
                </div>
              </td>
            </tr>
            <tr className="h-[37px]">
              <td colSpan={3} rowSpan={2} className={`${o} text-center co-20 font-bold`}>BIÊN BẢN BÀN GIAO VẬT TƯ</td>
              <td className={`${o} text-center font-bold`}>Ngày</td>
              <td className={`${o} text-center font-bold`} {...sua}>{dd}/{mm}/{yyyy}</td>
            </tr>
            <tr className="h-[37px]">
              <td className={`${o} text-center font-bold`}>Số</td>
              <td className={`${o} whitespace-nowrap text-center font-bold tracking-tight`} {...sua}>{soBB}</td>
            </tr>
            <tr className="h-[93px]">
              <td colSpan={2} className={`${o} font-bold`} {...sua}>
                Bên giao hàng : CÔNG TY TNHH XÂY DỰNG - CƠ ĐIỆN PHÚC NGUYÊN
                <br />
                Địa chỉ : 226/22/18 Đường 8, Khu Phố 3, Phường Linh Xuân, TP. Hồ Chí Minh, Việt Nam
              </td>
              <td colSpan={3} className={`${o} font-bold`} {...sua}>
                Bên nhận hàng: {don.ten_doi_tac?.toUpperCase()}
                <br />
                Địa chỉ : {doiTac?.dia_chi ?? ""}
              </td>
            </tr>
            <tr className="h-[50px]">
              <td colSpan={5} className={`${o} font-bold`} {...sua}>
                Dự án: {duAn ? duAn.ten_du_an : "............................................................"}
              </td>
            </tr>
            <tr className="h-[50px]">
              <td colSpan={5} className={`${o} font-bold`} {...sua}>Địa chỉ nhận hàng : {diaChiNhan}</td>
            </tr>
            <tr className="h-[43px] bg-[#ECF5FF] text-center font-bold print:[-webkit-print-color-adjust:exact] print:[print-color-adjust:exact]">
              <td className={o}>STT</td>
              <td className={o}>Tên Vật Tư/ Quy Cách</td>
              <td className={o}>Đơn vị tính</td>
              <td className={o}>Số lượng</td>
              <td className={o}>Ghi chú</td>
            </tr>
            {dong.map((d, i) => (
              <tr key={d.id} className="h-[40px]" style={{ breakInside: "avoid" }}>
                <td className={`${o} text-center`}>{i + 1}</td>
                <td className={o}>
                  {d.san_pham.ten_sp}
                  {d.san_pham.thong_so && ` ${d.san_pham.thong_so}`}
                </td>
                <td className={`${o} text-center`}>{dm.dvt.find((x) => x.id === d.san_pham.dvt_id)?.ten}</td>
                <td className={`${o} text-center`}>{fmtSo(d.so_luong)}</td>
                <td className={`${o} text-center`} {...sua}>{d.ghi_chu || (d.san_pham.ma_hang_ncc ? `Mã hàng: ${d.san_pham.ma_hang_ncc}` : "")}</td>
              </tr>
            ))}
            {Array.from({ length: dongTrong }, (_, i) => (
              <tr key={`t${i}`} className="h-[34px]">
                <td className={`${o} text-center`}>{dong.length + i + 1}</td>
                <td className={o} {...sua} />
                <td className={`${o} text-center`} {...sua} />
                <td className={`${o} text-center`} {...sua} />
                <td className={`${o} text-center`} {...sua} />
              </tr>
            ))}
            <tr className="h-[35px]" style={{ breakInside: "avoid" }}>
              <td colSpan={5} className={`${o} font-bold`} {...sua}>
                Hình thức giao nhận : kiểm tra thực tế, giao đủ số lượng và đúng chủng loại hàng như trên.
              </td>
            </tr>
            <tr className="h-[35px]" style={{ breakInside: "avoid" }}>
              <td colSpan={5} className={`${o} font-bold`} {...sua}>
                Hai bên đồng ý, thống nhất ký tên. Biên bản được lập thành 02 bản, mỗi bên giữ 01 bản.
              </td>
            </tr>
            <tr className="h-[200px]" style={{ breakInside: "avoid" }}>
              <td colSpan={2} className={`${o} pt-2 text-center align-top`}>
                Đại diện bên giao
                <br />
                (Ký ghi rõ họ tên)
              </td>
              <td colSpan={3} className={`${o} pt-2 text-center align-top`}>
                Đại diện bên nhận
                <br />
                (Ký ghi rõ họ tên)
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
