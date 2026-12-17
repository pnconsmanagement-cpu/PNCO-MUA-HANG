import { fmtSo } from "@/lib/format";

export type DongGiao = { ten: string; dvt: string; so_luong: number | null; ghi_chu: string };

export type PhieuGiaoData = {
  /** ngày dạng yyyy-mm-dd */
  ngay: string;
  /** số biên bản, VD 02122026-02/BBGN-PNCO */
  soBB: string;
  tenKhach: string;
  diaChiKhach: string;
  duAn: string;
  diaChiNhan: string;
  dong: DongGiao[];
};

/** Số biên bản theo mẫu: ddmmyyyy-STT/BBGN-PNCO */
export function soBienBan(ngay: string, stt: string | number) {
  const [y, m, d] = ngay.split("-");
  return `${d}${m}${y}-${String(stt).padStart(2, "0")}/BBGN-PNCO`;
}

/** Tên file gợi ý khi lưu PDF: Phieu_giao_hang_<khách>_<ddmmyyyy> */
export function tenFilePhieu(tenKhach: string, ngay: string) {
  const [y, m, d] = ngay.split("-");
  const khach = tenKhach
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/^(cong ty|cty)\s+((co phan|tnhh|cp)\s+)?/i, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  return `Phieu_giao_hang_${khach || "khach_hang"}_${d}${m}${y}`;
}

/** Đổi tiêu đề trang để hộp "Lưu thành PDF" gợi ý sẵn tên file, in xong trả lại */
export function inPdf(ten: string) {
  const cu = document.title;
  document.title = ten;
  window.print();
  setTimeout(() => (document.title = cu), 1000);
}

/**
 * Biên bản bàn giao vật tư (phiếu giao hàng) theo mẫu Excel của công ty, khổ A4.
 * Các ô chữ bấm vào sửa được ngay trên phiếu trước khi in (không lưu lại).
 */
export function PhieuGiaoHangIn({ ngay, soBB, tenKhach, diaChiKhach, duAn, diaChiNhan, dong }: PhieuGiaoData) {
  const [yyyy, mm, dd] = ngay.split("-");
  const ngayIn = `${dd}/${mm}/${yyyy}`;
  // Mẫu có sẵn 4 dòng, ít hàng hơn thì chừa dòng trống
  const dongTrong = Math.max(0, 4 - dong.length);
  const o = "border border-black px-1.5 align-middle";
  const sua = { contentEditable: true, suppressContentEditableWarning: true } as const;

  return (
    <div className="phieu-in phieu-giao bg-white p-8 leading-snug text-black shadow print:p-0 print:shadow-none">
      <table className="w-full table-fixed border-collapse border-[3px] border-double border-black">
        <colgroup>
          <col style={{ width: "8.6%" }} />
          <col style={{ width: "39.7%" }} />
          <col style={{ width: "13.7%" }} />
          <col style={{ width: "12.1%" }} />
          <col style={{ width: "25.9%" }} />
        </colgroup>
        <tbody>
          {/* Đầu phiếu: logo + tên công ty */}
          <tr>
            <td colSpan={5} className="px-2 pb-2 pt-2" style={{ height: "68pt" }}>
              <div className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo-pnco.png" alt="PNCO Construction" className="h-[58px] w-auto shrink-0" />
                <div className="min-w-0 flex-1 text-center">
                  <div className="co-16 font-bold">CÔNG TY TNHH XÂY DỰNG -CƠ ĐIỆN PHÚC NGUYÊN</div>
                  <div>226/22/18 Đường 8, Khu Phố 3, Phường Linh Xuân, Thành Phố Hồ Chí Minh</div>
                  <div>MST: 0317469961</div>
                </div>
              </div>
            </td>
          </tr>
          <tr style={{ height: "27.6pt" }}>
            <td colSpan={3} rowSpan={2} className={`${o} text-center co-20 font-bold`}>BIÊN BẢN BÀN GIAO VẬT TƯ</td>
            <td className={`${o} text-center font-bold italic`}>Ngày</td>
            <td className={`${o} text-center font-bold italic`} {...sua}>{ngayIn}</td>
          </tr>
          <tr style={{ height: "27.6pt" }}>
            <td className={`${o} text-center font-bold italic`}>Số</td>
            <td className={`${o} whitespace-nowrap px-0.5 text-center font-bold italic tracking-tight`} style={{ fontSize: "11pt" }} {...sua}>{soBB}</td>
          </tr>
          <tr style={{ height: "69.75pt" }}>
            <td colSpan={2} className={`${o} py-0.5 align-top font-bold`} {...sua}>
              Bên giao hàng : CÔNG TY TNHH XÂY DỰNG - CƠ ĐIỆN PHÚC NGUYÊN
              <br />
              Địa chỉ : 226/22/18 Đường 8, Khu Phố 3, Phường Linh Xuân, TP. Hồ Chí Minh, Việt Nam
            </td>
            <td colSpan={3} className={`${o} py-0.5 align-top font-bold`} {...sua}>
              Bên nhận hàng: {tenKhach.toUpperCase()}
              <br />
              Địa chỉ : {diaChiKhach}
            </td>
          </tr>
          <tr style={{ height: "37.15pt" }}>
            <td colSpan={5} className={`${o} font-bold`} {...sua}>
              <u>Dự án</u>: {duAn || "............................................................"}
            </td>
          </tr>
          <tr style={{ height: "37.15pt" }}>
            <td colSpan={5} className={`${o} font-bold`} {...sua}><u>Địa chỉ nhận hàng</u> : {diaChiNhan}</td>
          </tr>
          <tr style={{ height: "32.45pt" }} className="bg-[#ECF5FF] text-center font-bold print:[-webkit-print-color-adjust:exact] print:[print-color-adjust:exact]">
            <td className={o}>STT</td>
            <td className={o}>Tên Vật Tư/ Quy Cách</td>
            <td className={o}>Đơn vị tính</td>
            <td className={o}>Số lượng</td>
            <td className={o}>Ghi chú</td>
          </tr>
          {dong.map((d, i) => (
            <tr key={i} style={{ height: "30pt", breakInside: "avoid" }}>
              <td className={`${o} text-center`}>{i + 1}</td>
              <td className={o}>{d.ten}</td>
              <td className={`${o} text-center`}>{d.dvt}</td>
              <td className={`${o} text-center`}>{d.so_luong == null ? "" : fmtSo(d.so_luong)}</td>
              <td className={`${o} text-center`} {...sua}>{d.ghi_chu}</td>
            </tr>
          ))}
          {Array.from({ length: dongTrong }, (_, i) => (
            <tr key={`t${i}`} style={{ height: "25.15pt" }}>
              <td className={`${o} text-center`}>{dong.length + i + 1}</td>
              <td className={o} {...sua} />
              <td className={`${o} text-center`} {...sua} />
              <td className={`${o} text-center`} {...sua} />
              <td className={`${o} text-center`} {...sua} />
            </tr>
          ))}
          <tr style={{ height: "26.25pt", breakInside: "avoid" }}>
            <td colSpan={5} className={`${o} font-bold italic`} {...sua}>
              Hình thức giao nhận : kiểm tra thực tế, giao đủ số lượng và đúng chủng loại hàng như trên.
            </td>
          </tr>
          <tr style={{ height: "26.25pt", breakInside: "avoid" }}>
            <td colSpan={5} className={`${o} font-bold italic`} {...sua}>
              Hai bên đồng ý, thống nhất ký tên. Biên bản được lập thành 02 bản, mỗi bên giữ 01 bản.
            </td>
          </tr>
          <tr style={{ height: "200pt", breakInside: "avoid" }}>
            <td colSpan={2} className={`${o} pt-2 text-center align-top`}>
              <b>Đại diện bên giao</b>
              <br />
              <i>(Ký ghi rõ họ tên)</i>
            </td>
            <td colSpan={3} className={`${o} pt-2 text-center align-top`}>
              <b>Đại diện bên nhận</b>
              <br />
              <i>(Ký ghi rõ họ tên)</i>
            </td>
          </tr>
          {/* Mẫu Excel chừa một dải trống dưới phần ký tên, bên trong viền đôi */}
          <tr style={{ height: "40pt", breakInside: "avoid" }}>
            <td colSpan={5} />
          </tr>
        </tbody>
      </table>
    </div>
  );
}
