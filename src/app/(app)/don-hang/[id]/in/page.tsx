"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ArrowLeft, EyeOff, Printer, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { docSoTien, fmtSo, fmtTien } from "@/lib/format";
import type { DoiTac, DonHangView } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { useQueryParams } from "@/lib/use-query";
import { Button, ErrorBox, Loading } from "@/components/ui";

/** Màu tên công ty, tiêu đề, đường kẻ: đen hết theo yêu cầu */
const MAU_CHU = "#000";

type Dong = { id: number; so_luong: number; don_gia: number; vat_pct: number; thanh_tien: number; tien_vat: number; ghi_chu: string | null; san_pham: { ma_sp: string; ma_hang_ncc: string | null; ten_sp: string; thong_so: string | null; dvt_id: number; hinh_anh: string | null } };

export default function InPhieu() {
  const { id } = useParams<{ id: string }>();
  const { dm } = useApp();
  const router = useRouter();
  const [don, setDon] = useState<DonHangView | null>(null);
  const [doiTac, setDoiTac] = useState<DoiTac | null>(null);
  const [dong, setDong] = useState<Dong[]>([]);
  const [loi, setLoi] = useState<string | null>(null);
  const [qrAnh, setQrAnh] = useState<{ link: string; src: string } | null>(null);
  // ?gia=0: in đơn không hiện giá (ẩn đơn giá, thành tiền, VAT, tổng cộng). Bật/tắt được trên thanh công cụ.
  const q = useQueryParams();
  const [anGiaTay, setAnGiaTay] = useState<boolean | null>(null);
  const anGia = anGiaTay ?? q?.get("gia") === "0";

  useEffect(() => {
    (async () => {
      const db = supabase();
      const [d, ct] = await Promise.all([
        db.from("v_don_hang").select("*").eq("id", id).maybeSingle(),
        db.from("chi_tiet_don_hang").select("*, san_pham(ma_sp, ma_hang_ncc, ten_sp, thong_so, dvt_id, hinh_anh)").eq("don_hang_id", id).order("id"),
      ]);
      if (!d.data) return setLoi("Không tìm thấy đơn");
      setDon(d.data as DonHangView);
      setDong((ct.data ?? []) as Dong[]);
      const dt = await db.from("doi_tac").select("*").eq("id", d.data.doi_tac_id).single();
      setDoiTac(dt.data as DoiTac);
    })();
  }, [id]);

  const duAn = don ? dm.duAn.find((x) => x.id === don.du_an_id) : undefined;
  const linkBanDo = duAn?.link_ban_do?.trim() || null;

  // Mã QR của link Google Maps dự án, để tài xế quét trên bản giấy
  useEffect(() => {
    if (!linkBanDo) return;
    let huy = false;
    QRCode.toDataURL(linkBanDo, { margin: 0, width: 240, errorCorrectionLevel: "M" })
      .then((src) => { if (!huy) setQrAnh({ link: linkBanDo, src }); })
      .catch(() => {});
    return () => { huy = true; };
  }, [linkBanDo]);
  const qr = linkBanDo && qrAnh?.link === linkBanDo ? qrAnh.src : null;

  if (loi) return <ErrorBox msg={loi} />;
  if (!don) return <Loading />;
  const laNhap = don.hang_muc === "Mua hàng";
  // Chỉ thêm cột Hình khi có ít nhất một sản phẩm có ảnh
  const coAnh = dong.some((d) => d.san_pham.hinh_anh);
  const soCotTruocTien = coAnh ? 7 : 6;
  const cotBang = ["STT", "Mã hàng", ...(coAnh ? ["Hình"] : []), "Tên hàng, quy cách", "ĐVT", "Số lượng", ...(anGia ? [] : ["Đơn giá", "Thành tiền"])];
  const ngay = new Date(don.han_giao ?? don.ngay_dat);
  const ngayChu = `${String(ngay.getDate()).padStart(2, "0")} tháng ${String(ngay.getMonth() + 1).padStart(2, "0")} năm ${ngay.getFullYear()}`;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-3 flex items-center gap-2 print:hidden">
        <Link href={`/don-hang/${don.id}`} className="rounded-lg p-1.5 text-slate-500 hover:bg-white"><ArrowLeft size={20} /></Link>
        <span className="text-sm text-slate-500">Xem trước bản in khổ A4</span>
        {/* Đóng phiếu không in: quay lại trang trước, không có lịch sử thì về đơn hàng */}
        <Button
          variant="outline"
          className="ml-auto"
          onClick={() => (window.history.length > 1 ? router.back() : router.push(`/don-hang/${don.id}`))}
        >
          <X size={16} /> Đóng
        </Button>
        <label className="flex cursor-pointer select-none items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700">
          <input type="checkbox" checked={anGia} onChange={(e) => setAnGiaTay(e.target.checked)} />
          <EyeOff size={14} /> Không hiện giá
        </label>
        <Button onClick={() => window.print()}><Printer size={16} /> {laNhap ? "In đơn hàng" : "In phiếu"}</Button>
      </div>

      <div className="phieu-in bg-white p-8 text-[13px] leading-relaxed text-black shadow print:p-0 print:shadow-none">
        <div className="flex items-start justify-between gap-4">
          <div className="leading-snug">
            <div className="text-[17px] font-bold uppercase" style={{ color: MAU_CHU }}>Công ty TNHH Xây Dựng - Cơ Điện Phúc Nguyên</div>
            <div className="text-[12px]"><span className="text-slate-500">Địa chỉ:</span> <b>226/22/18 Đường Số 8, KP3, Linh Xuân, Tp. Hồ Chí Minh</b></div>
            <div className="text-[12px]">
              <span className="text-slate-500">Mã số thuế:</span> <b>0317469961</b>
              <span className="text-slate-500"> — Điện thoại:</span> <b>0938538298</b>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-pnco.png" alt="PNCO Construction" className="h-12 w-auto shrink-0" />
        </div>
        <div className="mt-2 border-t-2" style={{ borderColor: MAU_CHU }} />

        <h1 className="mt-4 text-center text-[22px] font-bold uppercase" style={{ color: MAU_CHU }}>{laNhap ? "Đơn hàng" : "Phiếu xuất kho"}</h1>
        <div className="mb-5 text-center text-[12px] italic text-slate-700">
          {laNhap ? (
            <>Số đơn: <b>{don.so_don}</b> — Ngày {ngayChu}</>
          ) : (
            <>Số phiếu: <b>{don.so_phieu_in}</b> — Theo đơn: <b>{don.so_don}</b> — Ngày {ngayChu}</>
          )}
        </div>

        <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div>{laNhap ? "Nhà cung cấp" : "Khách hàng"}: <b>{don.ten_doi_tac}</b>{doiTac?.mst && ` – MST: ${doiTac.mst}`}</div>
          {doiTac?.dia_chi && <div>Địa chỉ: {doiTac.dia_chi}</div>}
          {laNhap && doiTac?.so_tai_khoan && (
            <div>
              Tài khoản thanh toán: <b>{doiTac.so_tai_khoan}</b>
              {doiTac.ngan_hang && ` – Ngân hàng: ${doiTac.ngan_hang}`}
              {doiTac.chu_tai_khoan && ` – Chủ TK: ${doiTac.chu_tai_khoan}`}
            </div>
          )}
          <div>{laNhap ? "Địa điểm giao hàng" : "Xuất tại kho"}: {don.vi_tri_kho}</div>
          {duAn && <div>Dự án / công trình: {duAn.ma_du_an} – {duAn.ten_du_an}</div>}
          {duAn?.dia_chi_site && <div>Địa chỉ dự án: <b>{duAn.dia_chi_site}</b></div>}
          {linkBanDo && (
            <div className="break-all">
              Bản đồ: <a href={linkBanDo} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">{linkBanDo}</a>
            </div>
          )}
          {don.so_chung_tu_ncc && <div>Chứng từ kèm theo: {don.so_chung_tu_ncc}</div>}
          {don.ghi_chu && <div>Ghi chú: {don.ghi_chu}</div>}
        </div>
        {qr && linkBanDo && (
          <a href={linkBanDo} target="_blank" rel="noopener noreferrer" className="shrink-0 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="QR Google Maps dự án" className="h-24 w-24" />
            <div className="mt-0.5 text-[10px] text-slate-600">Quét để xem bản đồ</div>
          </a>
        )}
        </div>

        <table className="mt-4 w-full border-collapse text-[12px]">
          <thead>
            <tr className="bg-slate-100">
              {cotBang.map((h) => (
                <th key={h} className="border border-black px-2 py-1 text-center font-bold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dong.map((d, i) => (
              <tr key={d.id}>
                <td className="border border-black px-2 py-1 text-center">{i + 1}</td>
                {/* Đơn mua: lấy mã hàng theo nhà cung cấp (part number), chưa có thì dùng mã nội bộ */}
                <td className="border border-black px-2 py-1">{laNhap ? d.san_pham.ma_hang_ncc || d.san_pham.ma_sp : d.san_pham.ma_sp}</td>
                {coAnh && (
                  <td className="w-14 border border-black p-0.5 text-center align-middle">
                    {d.san_pham.hinh_anh && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={d.san_pham.hinh_anh} alt={d.san_pham.ten_sp} className="mx-auto h-12 w-12 object-contain" />
                    )}
                  </td>
                )}
                <td className="border border-black px-2 py-1">
                  {d.san_pham.ten_sp}
                  {d.san_pham.thong_so && <span className="text-[11px]"> – {d.san_pham.thong_so}</span>}
                </td>
                <td className="border border-black px-2 py-1 text-center">{dm.dvt.find((x) => x.id === d.san_pham.dvt_id)?.ten}</td>
                <td className="border border-black px-2 py-1 text-right">{fmtSo(d.so_luong)}</td>
                {!anGia && (
                  <>
                    <td className="border border-black px-2 py-1 text-right">{fmtTien(d.don_gia)}</td>
                    <td className="border border-black px-2 py-1 text-right">{fmtTien(d.thanh_tien)}</td>
                  </>
                )}
              </tr>
            ))}
            {!anGia && (<>
            <tr>
              <td colSpan={soCotTruocTien} className="border border-black px-2 py-1 text-right">Cộng tiền hàng</td>
              <td className="border border-black px-2 py-1 text-right">{fmtTien(don.tien_hang)}</td>
            </tr>
            <tr>
              <td colSpan={soCotTruocTien} className="border border-black px-2 py-1 text-right">Thuế VAT</td>
              <td className="border border-black px-2 py-1 text-right">{fmtTien(don.tien_vat)}</td>
            </tr>
            <tr className="font-bold">
              <td colSpan={soCotTruocTien} className="border border-black px-2 py-1 text-right">Tổng cộng</td>
              <td className="border border-black px-2 py-1 text-right">{fmtTien(don.tong_thanh_toan)}</td>
            </tr>
            </>)}
          </tbody>
        </table>
        {!anGia && <div className="mt-2 italic">Số tiền bằng chữ: {docSoTien(Number(don.tong_thanh_toan))}.</div>}

        <div className="mt-6 text-right text-[12px] font-bold italic">Tp. Hồ Chí Minh, ngày {ngayChu}</div>
        <div className="mt-2 grid grid-cols-4 text-center" style={{ breakInside: "avoid" }}>
          {[
            ...(laNhap
              ? [
                  { t: "Người lập đơn", ten: don.nguoi_lap },
                  { t: "Kế toán", ten: null },
                  { t: "Giám đốc duyệt", ten: null },
                  { t: "Nhà cung cấp xác nhận", ten: null },
                ]
              : [
                  { t: "Người lập phiếu", ten: don.nguoi_lap },
                  { t: "Người nhận hàng", ten: null },
                  { t: "Thủ kho", ten: null },
                  { t: "Kế toán", ten: null },
                ]),
          ].map(({ t, ten }) => (
            <div key={t}>
              <div className="text-[12px] font-bold uppercase">{t}</div>
              <div className="text-[11px] italic text-slate-500">(Ký, ghi rõ họ tên)</div>
              <div className="h-16" />
              <div className="min-h-5 text-[12px] font-bold">{ten}</div>
            </div>
          ))}
        </div>

        {/* Chân trang: trên màn hình hiện ở cuối phiếu; khi in, trình duyệt lặp lại ở đáy mỗi trang (globals.css) */}
        <div className="mt-6 flex justify-between border-t border-slate-400 pt-1 text-[11px] text-slate-700 print:hidden">
          <span>Công ty TNHH Xây Dựng - Cơ Điện Phúc Nguyên &nbsp;&nbsp;&nbsp; - https://pncons.com.vn</span>
          <span>1/1</span>
        </div>
      </div>
    </div>
  );
}
