"use client";

import Link from "next/link";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { CheckCircle2, ClipboardList, DollarSign, Building2, PackageCheck, Eye, EyeOff, FileDown, Pencil, Plus, Printer, ShoppingCart, SlidersHorizontal, Trash2, Truck, XCircle } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { cuoiThang, dauThang, fmtNgay, fmtTien, homNay, loiDeHieu, boDau } from "@/lib/format";
import { xuatExcel } from "@/lib/csv";
import { useQueryParams } from "@/lib/use-query";
import { useNho } from "@/lib/bo-nho";
import { noiDungDon, type DonHangView } from "@/lib/types";
import { useApp } from "@/components/app-context";
import { HO_SO, idThuMucDrive, TRANG_THAI_THANH_TOAN, type LoaiHoSoDon } from "@/lib/ho-so";
import { HoSoModal, NutHoSo } from "@/components/ho-so-don";
import { Combobox, optDoiTac } from "@/components/combobox";
import { Button, Card, cx, nenKpi, Empty, TabBar, ErrorBox, Field, Input, Loading, Modal, SectionHeader, Select, Table, TaiThem, Td, Th, TrangThaiPill, tenTrangThai, useHienDan, ViewToggle } from "@/components/ui";

type Tab = "Mua hàng" | "Bán hàng" | "";

export default function DonHangPage() {
  const { dm, laAdmin, laPhuTrach, co, toi, taiLaiDem, moDon, phienDon } = useApp();
  const duocLap = co("don_hang", "them");
  const xemHet = co("don_hang", "xem") || laPhuTrach;
  const xemGia = co("gia", "xem");
  const cuaMinh = (x: DonHangView) => x.nguoi_lap_id === toi.id && duocLap;
  const q = useQueryParams();
  const [tab, setTab] = useState<Tab>("Mua hàng");
  const [tuNgay, setTuNgay] = useState(dauThang()); // luôn mặc định "Tháng này" mỗi lần mở trang
  const [denNgay, setDenNgay] = useState(cuoiThang());
  const [nv, setNv] = useState("");
  const [tt, setTt] = useState("");
  const [duAn, setDuAn] = useState("");
  const [doiTac, setDoiTac] = useState(""); // lọc theo nhà cung cấp (đơn mua) / khách hàng (đơn bán)
  const [tim, setTim] = useState("");
  const [che, setChe] = useState<"the" | "bang">("bang");
  const [moLoc, setMoLoc] = useState(false); // điện thoại: bộ lọc thu gọn, bấm "Bộ lọc" mới mở
  const [loi, setLoi] = useState<string | null>(null);
  const [tiepNhan, setTiepNhan] = useState<DonHangView | null>(null);
  const [ngayGiao, setNgayGiao] = useState(homNay());
  const [hoSo, setHoSo] = useState<{ x: DonHangView; loai: LoaiHoSoDon } | null>(null); // cửa sổ Báo giá / Phiếu giao hàng
  const [thieuLink, setThieuLink] = useState(false); // lọc đơn có hợp đồng nhưng chưa dán link (từ trang Tổng quan)

  useEffect(() => {
    if (!q) return;
    if (q.get("tt")) setTt(q.get("tt")!);
    if (q.get("hd") === "thieu") {
      // xem hết các đơn thiếu link, không giới hạn tháng
      setThieuLink(true);
      setTab("");
      setTuNgay("2000-01-01");
      setDenNgay("2100-12-31");
    }
    if (q.get("loai") === "ban") setTab("Bán hàng");
    if (window.innerWidth < 768) setChe("the");
  }, [q]);


  // Danh sách nhớ theo bộ lọc: chuyển trang rồi quay lại hiện ngay, tải mới ở nền.
  // Lưu / duyệt / hủy đơn: tải lại nhưng vẫn giữ bảng cũ trên màn hình (không xóa trắng, không quay vòng chờ).
  const [lanTai, setLanTai] = useState(0);
  const tai = useCallback(() => setLanTai((n) => n + 1), []);
  const khoaDs = q ? `don_hang:${[tab, tuNgay, denNgay, nv, tt, duAn, doiTac, thieuLink].join("|")}` : null;
  const rows = useNho<DonHangView[]>(khoaDs, async () => {
    let r = supabase().from("v_don_hang").select("*").gte("ngay_dat", tuNgay).lte("ngay_dat", denNgay).order("ngay_dat", { ascending: false }).order("so_don", { ascending: false });
    if (tab) r = r.eq("hang_muc", tab);
    if (nv) r = r.eq("nguoi_lap_id", nv);
    if (tt) r = r.eq("trang_thai_hien_thi", tt);
    if (duAn) r = r.eq("du_an_id", duAn);
    if (doiTac) r = r.eq("doi_tac_id", doiTac);
    if (thieuLink) r = r.eq("co_hop_dong", true).is("link_hop_dong", null).neq("trang_thai", "Đã hủy");
    const { data, error } = await r.limit(2000);
    if (error) throw error;
    return (data ?? []) as DonHangView[];
  }, { lan: lanTai + phienDon, onLoi: (e) => setLoi(loiDeHieu(e)) }) ?? null;

  const [choDuyet, setChoDuyet] = useState<{ mua: number; ban: number }>({ mua: 0, ban: 0 });
  useEffect(() => {
    if (!rows) return; // chỉ đếm 1 lần sau mỗi lần tải xong danh sách
    const db = supabase();
    // đếm thẳng trên bảng don_hang (trạng thái "Mới" hiển thị = trạng thái gốc "Mới"), không qua view có cộng tiền
    const dem = (hm: string) => db.from("don_hang").select("id", { count: "exact", head: true }).eq("hang_muc", hm).eq("trang_thai", "Mới");
    Promise.all([dem("Mua hàng"), dem("Bán hàng")]).then(([a, b]) => setChoDuyet({ mua: a.count ?? 0, ban: b.count ?? 0 }));
  }, [rows]);

  const timHoan = useDeferredValue(tim); // gõ tìm không làm giật ô nhập
  const loc = useMemo(() => {
    const s = boDau(timHoan.trim());
    if (!rows) return [];
    if (!s) return rows;
    return rows.filter((x) => boDau(`${x.so_don} ${x.noi_dung ?? ""} ${x.ds_san_pham ?? ""} ${x.ten_doi_tac} ${x.so_chung_tu_ncc ?? ""} ${x.ghi_chu ?? ""}`).includes(s));
  }, [rows, timHoan]);

  const kyXem = (() => {
    const [y1, m1, d1] = tuNgay.split("-");
    const [y2, m2, d2] = denNgay.split("-");
    if (y1 === y2 && m1 === m2 && d1 === "01" && Number(d2) === new Date(Number(y2), Number(m2), 0).getDate()) return `Kỳ tháng ${Number(m1)}/${y1}`;
    if (y1 === y2 && tuNgay.endsWith("-01-01") && denNgay.endsWith("-12-31")) return `Năm ${y1}`;
    return `${fmtNgay(tuNgay)} – ${fmtNgay(denNgay)}`;
  })();

  // Chỉ vẽ trước 100 đơn, cuộn xuống tự vẽ thêm (xem cả năm có thể hàng nghìn đơn)
  const { so: soHien, con: conLai, them: hienThem } = useHienDan(loc.length, [rows ? rows.length : -1, timHoan, che].join("|"));
  // 4 ô thống kê: tính trên danh sách đang hiện (theo mọi bộ lọc + ô tìm)
  const thongKe = useMemo(() => {
    const nhom = (dk: (x: DonHangView) => boolean) => {
      const d = loc.filter(dk);
      return { so: d.length, tien: d.reduce((s, x) => s + Number(x.tong_thanh_toan), 0) };
    };
    const conHieuLuc = loc.filter((x) => x.trang_thai !== "Đã hủy");
    // gom theo đối tác: bao nhiêu đơn, bao nhiêu tiền
    const theoDt = new Map<number, { id: number; ten: string; so: number; tien: number }>();
    for (const x of conHieuLuc) {
      const g = theoDt.get(x.doi_tac_id) ?? { id: x.doi_tac_id, ten: x.ten_doi_tac, so: 0, tien: 0 };
      g.so += 1;
      g.tien += Number(x.tong_thanh_toan);
      theoDt.set(x.doi_tac_id, g);
    }
    const dsDt = [...theoDt.values()].sort((a, b) => b.tien - a.tien || b.so - a.so);
    return {
      tong: nhom((x) => x.trang_thai !== "Đã hủy"),
      trinh: nhom((x) => x.trang_thai_hien_thi === "Mới"),
      duyet: nhom((x) => x.trang_thai_hien_thi === "Đang xử lý"),
      giao: nhom((x) => x.trang_thai_hien_thi === "Đã giao"),
      tienHang: conHieuLuc.reduce((s, x) => s + Number(x.tien_hang), 0),
      vat: conHieuLuc.reduce((s, x) => s + Number(x.tien_vat), 0),
      soDt: dsDt.length,
      dauBang: dsDt[0] ?? null,
    };
  }, [loc]);
  // NCC cho đơn mua, khách hàng cho đơn bán, tất cả khi xem mọi đơn
  const dsDoiTac = useMemo(() => {
    const hop = dm.doiTac.filter((d) => (tab === "Mua hàng" ? d.loai !== "Khách hàng" : tab === "Bán hàng" ? d.loai !== "Nhà cung cấp" : true));
    return [{ value: "", label: tab === "Bán hàng" ? "Mọi khách hàng" : tab === "Mua hàng" ? "Mọi nhà cung cấp" : "Mọi đối tác" }, ...hop.map((d) => optDoiTac(d))];
  }, [dm.doiTac, tab]);
  const tenDt = doiTac ? dm.doiTac.find((d) => String(d.id) === doiTac)?.ten ?? "" : "";
  const nhanDt = tab === "Bán hàng" ? "Khách hàng" : tab === "Mua hàng" ? "Nhà cung cấp" : "Đối tác";
  const bangDuAn = useMemo(() => new Map(dm.duAn.map((d) => [d.id, d.ten_du_an])), [dm.duAn]);
  const tenDuAn = (id: number | null) => (id == null ? "" : bangDuAn.get(id) ?? "");

  async function xacNhanTiepNhan() {
    if (!tiepNhan) return;
    const { error } = await supabase().rpc("tiep_nhan_don", { p_don_hang_id: tiepNhan.id, p_han_giao: ngayGiao });
    if (error) return setLoi(loiDeHieu(error));
    setTiepNhan(null);
    taiLaiDem();
    tai();
  }

  async function huy(x: DonHangView) {
    if (!confirm(`Hủy đơn ${x.so_don}?`)) return;
    const { error } = await supabase().rpc("huy_don", { p_don_hang_id: x.id });
    if (error) return setLoi(loiDeHieu(error));
    taiLaiDem();
    tai();
  }

  async function xoa(x: DonHangView) {
    if (!confirm(`XÓA HẲN đơn ${x.so_don}?\n\nĐơn và toàn bộ dòng vật tư sẽ bị xóa vĩnh viễn, tồn kho tính lại. Không khôi phục được.`)) return;
    const { error } = await supabase().rpc("xoa_don", { p_don_hang_id: x.id });
    if (error) return setLoi(loiDeHieu(error));
    taiLaiDem();
    tai();
  }

  function xuat() {
    xuatExcel(`don-hang-${tuNgay}-${denNgay}`, [
      { tieu_de: "Số đơn", gia_tri: (r: DonHangView) => r.so_don },
      { tieu_de: "Loại", gia_tri: (r: DonHangView) => r.hang_muc },
      { tieu_de: "Nội dung", gia_tri: (r: DonHangView) => noiDungDon(r).text },
      { tieu_de: "Đối tác", gia_tri: (r: DonHangView) => r.ten_doi_tac },
      { tieu_de: "Ngày đặt", gia_tri: (r: DonHangView) => fmtNgay(r.ngay_dat) },
      { tieu_de: "Ngày giao", gia_tri: (r: DonHangView) => fmtNgay(r.han_giao) },
      { tieu_de: "Thanh toán", gia_tri: (r: DonHangView) => r.trang_thai_thanh_toan ?? "Chưa thanh toán" },
      { tieu_de: "Ngày thanh toán", gia_tri: (r: DonHangView) => fmtNgay(r.ngay_thanh_toan ?? null) },
      { tieu_de: "Trạng thái", gia_tri: (r: DonHangView) => r.trang_thai_hien_thi },
      { tieu_de: "Kho", gia_tri: (r: DonHangView) => r.vi_tri_kho },
      { tieu_de: "Dự án", gia_tri: (r: DonHangView) => tenDuAn(r.du_an_id) },
      { tieu_de: "Người lập", gia_tri: (r: DonHangView) => r.nguoi_lap },
      { tieu_de: "Phụ trách", gia_tri: (r: DonHangView) => r.nguoi_phu_trach },
      ...(xemGia ? [
        { tieu_de: "Tiền hàng", gia_tri: (r: DonHangView) => r.tien_hang },
        { tieu_de: "VAT", gia_tri: (r: DonHangView) => r.tien_vat },
        { tieu_de: "Tổng thanh toán", gia_tri: (r: DonHangView) => r.tong_thanh_toan },
      ] : []),
      { tieu_de: "Có hợp đồng", gia_tri: (r: DonHangView) => (r.co_hop_dong ? "Có" : "") },
      { tieu_de: "Link hợp đồng", gia_tri: (r: DonHangView) => r.link_hop_dong ?? "" },
      { tieu_de: "Số file báo giá", gia_tri: (r: DonHangView) => r.so_tep_bao_gia ?? 0 },
      { tieu_de: "Link báo giá", gia_tri: (r: DonHangView) => r.link_bao_gia ?? "" },
      { tieu_de: "Số file hợp đồng", gia_tri: (r: DonHangView) => r.so_tep_hop_dong ?? 0 },
      { tieu_de: "Số file biên bản giao nhận", gia_tri: (r: DonHangView) => r.so_tep_giao_hang ?? 0 },
      { tieu_de: "Link biên bản giao nhận", gia_tri: (r: DonHangView) => r.link_giao_hang ?? "" },
      { tieu_de: "Số file hồ sơ đính kèm", gia_tri: (r: DonHangView) => r.so_tep_ho_so ?? 0 },
    ], loc);
  }

  // Đơn mua gì: nội dung đã ghi, hoặc tự tóm tắt từ tên hàng (chữ giống cột Đối tác)
  const noiDung = (x: DonHangView) => {
    const nd = noiDungDon(x);
    if (!nd.text) return <span className="text-slate-300">—</span>;
    return (
      <span title={x.ds_san_pham ? `${nd.text}\n\nHàng trong đơn: ${x.ds_san_pham}` : nd.text}>
        {nd.text}
      </span>
    );
  };

  const donHoSo = useMemo(() => (hoSo ? { id: hoSo.x.id, ma: hoSo.x.so_don, link: hoSo.x[HO_SO[hoSo.loai].cotLink] ?? null } : null), [hoSo]);
  const nutHoSo = (x: DonHangView, loai: LoaiHoSoDon) => (
    <NutHoSo
      ten={HO_SO[loai].ten}
      soTep={Number(x[HO_SO[loai].cotSo] ?? 0)}
      coLink={!!x[HO_SO[loai].cotLink] && !idThuMucDrive(x[HO_SO[loai].cotLink])}
      nhacThieu={loai === "hop_dong" && !!x.co_hop_dong && x.trang_thai !== "Đã hủy"}
      onClick={() => setHoSo({ x, loai })}
    />
  );

  async function doiThanhToan(x: DonHangView, gt: string) {
    setLoi(null);
    const { error } = await supabase().rpc("doi_thanh_toan", { p_don_hang_id: x.id, p_trang_thai: gt });
    if (error) return setLoi(/doi_thanh_toan|schema cache/i.test(error.message) ? "Chưa cập nhật database. Hãy chạy file nâng cấp 28-thanh-toan-ho-so-kem.sql trong Supabase." : loiDeHieu(error));
    tai();
  }
  const thanhToan = (x: DonHangView) => (
    <ThanhToanO x={x} sua={laPhuTrach && x.trang_thai !== "Đã hủy"} onDoi={(gt) => doiThanhToan(x, gt)} />
  );

  const thaoTac = (x: DonHangView) => (
    <div className="flex items-center gap-1.5 md:gap-1">
      <Link
        href={`/don-hang/${x.id}/in?gia=0`}
        className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-blue-600 md:px-2 md:py-1"
        title="In đơn không hiện giá và nhà cung cấp (để gửi NCC khác hỏi giá)"
      >
        <EyeOff size={13} /> Ko giá
      </Link>
      <button onClick={() => moDon({ id: x.id })} className="rounded p-2.5 text-slate-500 md:p-1.5 hover:bg-slate-100 hover:text-blue-600" title="Xem / sửa">
        {x.trang_thai === "Mới" && (cuaMinh(x) || laPhuTrach) ? <Pencil size={16} /> : <Eye size={16} />}
      </button>
      <Link href={`/don-hang/${x.id}/in`} className="rounded p-2.5 text-slate-500 md:p-1.5 hover:bg-slate-100 hover:text-blue-600" title={x.hang_muc === "Mua hàng" ? "In phiếu nhập" : "In phiếu xuất"}>
        <Printer size={16} />
      </Link>
      {laPhuTrach && x.trang_thai === "Mới" && (
        <button
          onClick={() => {
            setNgayGiao(x.han_giao ?? homNay());
            setTiepNhan(x);
          }}
          className="inline-flex items-center gap-1 rounded-md bg-green-600 px-3 py-2 text-xs font-semibold text-white hover:bg-green-700 md:px-2 md:py-1"
          title="Duyệt đơn: chuyển sang Đã duyệt và đặt ngày giao"
        >
          <CheckCircle2 size={13} /> Duyệt
        </button>
      )}
      {x.trang_thai === "Mới" && (cuaMinh(x) || laPhuTrach) && (
        <button
          onClick={() => huy(x)}
          className="inline-flex items-center gap-1 rounded-md border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 md:px-2 md:py-1"
          title="Hủy đơn (giữ lại lịch sử, không tính tồn kho)"
        >
          <XCircle size={13} /> Hủy
        </button>
      )}
      {laAdmin && (
        <button
          onClick={() => xoa(x)}
          className="rounded p-1.5 text-red-500 hover:bg-red-50 hover:text-red-700"
          title="Xóa hẳn đơn (chỉ admin)"
        >
          <Trash2 size={16} />
        </button>
      )}
    </div>
  );

  // Danh sách vẽ sẵn: mở / đóng cửa sổ đơn, Báo giá, Duyệt... không vẽ lại cả bảng nữa (trước đây mỗi lần bấm
  // mở 1 đơn là vẽ lại toàn bộ các dòng). Chỉ vẽ lại khi dữ liệu, bộ lọc hoặc quyền thay đổi.
  const danhSach = useMemo(
    () => (
      <>
        {!rows ? (
          <Loading />
        ) : loc.length === 0 ? (
          <Empty>Không có đơn nào trong khoảng thời gian này.</Empty>
        ) : che === "bang" ? (
          <Table>
            <thead>
              <tr>
                <Th>Số đơn</Th>
                <Th>Nội dung</Th>
                <Th>Đối tác</Th>
                <Th>Ngày đặt</Th>
                <Th>Ngày giao</Th>
                <Th>Kho</Th>
                <Th>Dự án</Th>
                <Th>Người lập</Th>
                {xemGia && <>
                  <Th className="text-right">Tiền hàng</Th>
                  <Th className="text-right">Thuế VAT</Th>
                  <Th className="text-right">Tổng tiền</Th>
                </>}
                <Th>Thanh toán</Th>
                <Th>Trạng thái</Th>
                <Th>Hợp đồng</Th>
                <Th>Báo giá</Th>
                <Th>BB giao nhận</Th>
                <Th>Hồ sơ đính kèm</Th>
                <Th>Thao tác</Th>
              </tr>
            </thead>
            <tbody>
              {loc.slice(0, soHien).map((x) => (
                <tr key={x.id} className="hover:bg-slate-50">
                  <Td className="whitespace-nowrap">
                    <button onClick={() => moDon({ id: x.id })} className="so font-semibold text-blue-700 hover:underline">{x.so_don}</button>
                    {!tab && <div className="text-xs text-slate-400">{x.hang_muc}</div>}
                  </Td>
                  <Td className="max-w-[260px] truncate">{noiDung(x)}</Td>
                  <Td className="max-w-[220px] truncate">{x.ten_doi_tac}</Td>
                  <Td className="so whitespace-nowrap text-slate-600">{fmtNgay(x.ngay_dat)}</Td>
                  <Td className="so whitespace-nowrap text-slate-600">{fmtNgay(x.han_giao)}</Td>
                  <Td className="whitespace-nowrap">{x.vi_tri_kho}</Td>
                  <Td className="max-w-[160px] truncate">{tenDuAn(x.du_an_id)}</Td>
                  <Td className="whitespace-nowrap font-medium">{x.nguoi_lap}</Td>
                  {xemGia && <>
                    <Td className="so text-right">{fmtTien(x.tien_hang)}</Td>
                    <Td className="so text-right text-red-600">{fmtTien(x.tien_vat)}</Td>
                    <Td className="so text-right font-bold">{fmtTien(x.tong_thanh_toan)}</Td>
                  </>}
                  <Td>{thanhToan(x)}</Td>
                  <Td><TrangThaiPill t={x.trang_thai_hien_thi} /></Td>
                  <Td>{nutHoSo(x, "hop_dong")}</Td>
                  <Td>{nutHoSo(x, "bao_gia")}</Td>
                  <Td>{nutHoSo(x, "giao_hang")}</Td>
                  <Td>{nutHoSo(x, "ho_so")}</Td>
                  <Td>{thaoTac(x)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 p-2.5 md:grid-cols-2 md:gap-3 md:p-3 xl:grid-cols-3">
            {loc.slice(0, soHien).map((x) => (
              <div key={x.id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-start justify-between gap-2">
                  <button onClick={() => moDon({ id: x.id })} className="so font-bold text-blue-700">{x.so_don}</button>
                  <div className="flex items-center gap-1.5">
                    {thanhToan(x)}
                    <TrangThaiPill t={x.trang_thai_hien_thi} />
                  </div>
                </div>
                <div className="mt-1 truncate text-sm font-medium">{noiDung(x)}</div>
                <div className="truncate text-sm font-medium">{x.ten_doi_tac}</div>
                <div className="mt-1 text-xs text-slate-500">
                  Đặt {fmtNgay(x.ngay_dat)}{x.han_giao && ` · Giao ${fmtNgay(x.han_giao)}`} · {x.vi_tri_kho}
                </div>
                <div className="text-xs text-slate-500">{x.nguoi_lap}{x.du_an_id && ` · ${tenDuAn(x.du_an_id)}`}</div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <span>Hợp đồng</span> {nutHoSo(x, "hop_dong")}
                  <span className="ml-1">Báo giá</span> {nutHoSo(x, "bao_gia")}
                  <span className="ml-1">BB giao nhận</span> {nutHoSo(x, "giao_hang")}
                  <span className="ml-1">Hồ sơ</span> {nutHoSo(x, "ho_so")}
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-slate-100 pt-2">
                  {xemGia ? <span className="so font-bold">{fmtTien(x.tong_thanh_toan)} đ</span> : <span />}
                  {thaoTac(x)}
                </div>
              </div>
            ))}
          </div>
        )}
        {rows && <TaiThem con={conLai} onThem={hienThem} />}
      </>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, loc, soHien, conLai, hienThem, che, tab, xemGia, laAdmin, laPhuTrach, duocLap, toi.id, bangDuAn, tai, taiLaiDem, moDon],
  );

  return (
    <div className="space-y-4">
      <TabBar<Tab>
        value={tab}
        onChange={(k) => { setTab(k); setDoiTac(""); }}
        items={[
          { key: "Mua hàng", label: "Đơn hàng mua vật tư (PO)", icon: ShoppingCart, count: choDuyet.mua },
          { key: "Bán hàng", label: "Đơn bán hàng", icon: Truck, count: choDuyet.ban },
          { key: "", label: "Tất cả đơn", icon: ClipboardList },
        ]}
      />

      {/* 4 ô số liệu nhỏ (kiểu trang Tổng quan): đi theo mọi bộ lọc, nhất là bộ lọc nhà cung cấp */}
      <div className="grid grid-cols-2 gap-2 md:gap-3 xl:grid-cols-4">
        <OSo
          nen="blue"
          icon={ClipboardList}
          title={`Số đơn ${tenDt ? "từ " + tenDt : ""}`}
          value={<>{thongKe.tong.so}<span className="ml-1 font-sans text-sm font-medium text-white/80">đơn</span></>}
          left={`${thongKe.trinh.so} đang trình · ${thongKe.duyet.so} đã duyệt`}
          right={`${thongKe.giao.so} đã giao`}
        />
        <OSo
          nen="red"
          icon={DollarSign}
          title={`Tổng tiền ${tenDt ? "từ " + tenDt : "đơn hàng"}`}
          value={xemGia ? `${fmtTien(thongKe.tong.tien)} đ` : "—"}
          left={xemGia ? <span className="so">Hàng: {fmtTien(thongKe.tienHang)} | VAT: {fmtTien(thongKe.vat)}</span> : "Không có quyền xem giá"}
          right="trừ đơn hủy"
        />
        <OSo
          nen="green"
          icon={Building2}
          title={nhanDt}
          value={doiTac ? <span className="block truncate font-sans text-base" title={tenDt}>{tenDt}</span> : <>{thongKe.soDt}<span className="ml-1 font-sans text-sm font-medium text-white/80">{tab === "Bán hàng" ? "khách hàng" : "nhà cung cấp"}</span></>}
          left={
            doiTac ? (
              <span>{thongKe.tong.so} đơn{xemGia && <> · <span className="so">{fmtTien(thongKe.tong.tien)} đ</span></>}</span>
            ) : thongKe.dauBang ? (
              <button onClick={() => setDoiTac(String(thongKe.dauBang!.id))} className="block max-w-full truncate text-left hover:underline" title={`Bấm để lọc: ${thongKe.dauBang.ten}`}>
                Nhiều nhất: {thongKe.dauBang.ten} ({thongKe.dauBang.so} đơn{xemGia && <>, <span className="so">{fmtTien(thongKe.dauBang.tien)}</span></>}) →
              </button>
            ) : "Chưa có đơn"
          }
          right={
            doiTac ? (
              <button onClick={() => setDoiTac("")} className="font-semibold hover:underline">Bỏ lọc ✕</button>
            ) : undefined
          }
        />
        <OSo
          nen="orange"
          icon={PackageCheck}
          title="Đã giao"
          value={xemGia ? `${fmtTien(thongKe.giao.tien)} đ` : <>{thongKe.giao.so}<span className="ml-1 font-sans text-sm font-medium text-white/80">đơn</span></>}
          left={`${thongKe.giao.so} đơn đã giao`}
          right={xemGia ? <span className="so">Chờ giao: {fmtTien(thongKe.duyet.tien)}</span> : `${thongKe.duyet.so} chờ giao`}
        />
      </div>

      <Card>
        <SectionHeader
          title={tab === "Bán hàng" ? "Bảng quản lý đơn bán hàng" : tab === "Mua hàng" ? "Bảng quản lý đơn đặt hàng mua vật tư (PO)" : "Bảng quản lý tất cả đơn hàng"}
          accent={kyXem}
          count={loc.length}
          donVi="đơn hàng"
        >
          <ViewToggle mode={che} onChange={setChe} />
          <Button variant="green" size="sm" onClick={xuat}><FileDown size={14} /> Xuất Excel</Button>
          <Button variant="outline" size="sm" className="md:hidden" onClick={() => setMoLoc(!moLoc)}>
            <SlidersHorizontal size={14} /> {moLoc ? "Ẩn bộ lọc" : "Bộ lọc"}
          </Button>
          {duocLap && (
            <Button variant="navy" className={cx("px-4 py-2.5 text-sm shadow-md", tab !== "Bán hàng" && "max-md:hidden")} onClick={() => moDon({ id: "moi", loai: tab === "Bán hàng" ? "ban" : "mua" })}>
              <Plus size={18} strokeWidth={2.5} /> {tab === "Bán hàng" ? "Tạo đơn bán" : "Tạo đơn hàng mua (PO)"}
            </Button>
          )}
        </SectionHeader>

        <div className="grid grid-cols-2 gap-2 border-b border-slate-200 p-3 md:grid-cols-4 xl:grid-cols-8">
          <Input placeholder="Tìm số đơn, nội dung, tên hàng, đối tác..." value={tim} onChange={(e) => setTim(e.target.value)} className="col-span-2 md:col-span-4 xl:col-span-2" />
          <div className={cx("col-span-2 grid-cols-2 gap-2 md:contents", moLoc ? "grid" : "hidden")}>
          <Input type="date" value={tuNgay} onChange={(e) => setTuNgay(e.target.value)} title="Từ ngày" />
          <Input type="date" value={denNgay} onChange={(e) => setDenNgay(e.target.value)} title="Đến ngày" />
          <Select value={tt} onChange={(e) => setTt(e.target.value)}>
            <option value="">Mọi trạng thái</option>
            {["Mới", "Đang xử lý", "Đã giao", "Đã hủy"].map((t) => <option key={t} value={t}>{tenTrangThai(t)}</option>)}
          </Select>
          <Select value={duAn} onChange={(e) => setDuAn(e.target.value)}>
            <option value="">Mọi dự án</option>
            {dm.duAn.map((d) => <option key={d.id} value={d.id}>{d.ma_du_an} – {d.ten_du_an}</option>)}
          </Select>
          <Combobox options={dsDoiTac} value={doiTac} onChange={(v) => setDoiTac(v == null ? "" : String(v))} placeholder={dsDoiTac[0].label} className={cx(doiTac && "rounded-lg ring-2 ring-blue-300")} />
          {xemHet && (
            <Select value={nv} onChange={(e) => setNv(e.target.value)}>
              <option value="">Mọi nhân viên</option>
              {dm.nhanVien.map((n) => <option key={n.id} value={n.id}>{n.ho_ten}</option>)}
            </Select>
          )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 px-3 py-2 text-xs">
          {[
            ["Tháng này", dauThang(), cuoiThang()],
            ["Tháng trước", dauThang(-1), cuoiThang(-1)],
            ["3 tháng", dauThang(-2), cuoiThang()],
            ["Năm nay", `${new Date().getFullYear()}-01-01`, `${new Date().getFullYear()}-12-31`],
          ].map(([l, a, b]) => (
            <button key={l} onClick={() => { setTuNgay(a); setDenNgay(b); }} className={cx("shrink-0 rounded-full border px-3 py-1.5 md:px-2.5 md:py-1", tuNgay === a && denNgay === b ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-300 text-slate-600 hover:bg-slate-50")}>
              {l}
            </button>
          ))}
          {thieuLink && (
            <button
              onClick={() => { setThieuLink(false); setTuNgay(dauThang()); setDenNgay(cuoiThang()); }}
              className="rounded-full border border-amber-400 bg-amber-50 px-2.5 py-1 font-semibold text-amber-700 hover:bg-amber-100"
              title="Bỏ lọc"
            >
              Đang lọc: đơn có HĐ chưa có link ✕
            </button>
          )}
        </div>
        <div className="px-3"><ErrorBox msg={loi} /></div>

        {danhSach}
      </Card>

      <HoSoModal
        doiTuong={donHoSo}
        loai={hoSo?.loai ?? "bao_gia"}
        xemNgay={!!hoSo && Number(hoSo.x[HO_SO[hoSo.loai].cotSo] ?? 0) > 0}
        onClose={() => setHoSo(null)}
        onDoi={tai}
      />

      <Modal
        open={!!tiepNhan}
        onClose={() => setTiepNhan(null)}
        icon={Truck}
        title="Duyệt đơn hàng"
        ma={tiepNhan?.so_don}
        footer={
          <>
            <Button variant="outline" onClick={() => setTiepNhan(null)}>Đóng</Button>
            <Button variant="green" onClick={xacNhanTiepNhan}>Duyệt đơn</Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="rounded-xl border border-blue-100 bg-blue-50/50 px-3 py-2.5 text-sm text-slate-600">
            Đơn chuyển sang <b>Đã duyệt</b>, bạn là người duyệt. Qua ngày giao hàng, đơn tự thành <b>Đã giao</b> và được tính vào tồn kho.
          </p>
          <Field label="Ngày giao hàng" icon={Truck} required hint="Ngày NCC giao hàng tới kho / công trường">
            <Input type="date" value={ngayGiao} min={tiepNhan?.ngay_dat} onChange={(e) => setNgayGiao(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

/** Ô số liệu nhỏ, cùng màu nền với các ô trên trang Tổng quan */
function OSo({ nen, icon: Icon, title, value, left, right }: { nen: keyof typeof nenKpi; icon: typeof DollarSign; title: string; value: React.ReactNode; left?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className={cx("flex min-w-0 flex-col p-3", nenKpi[nen])}>
      <div className="flex items-start justify-between gap-2">
        <div className="truncate text-[11px] font-semibold uppercase tracking-wide text-white/90" title={title}>{title}</div>
        <Icon size={15} className="shrink-0 text-white/90" />
      </div>
      <div className="so mt-1 min-w-0 text-[17px] font-bold md:text-[20px] leading-tight text-white">{value}</div>
      <div className="mt-auto flex flex-wrap items-end justify-between gap-x-2 gap-y-0.5 pt-2 text-[11px] text-white/90">
        <span className="min-w-0 max-w-full">{left}</span>
        {right && <span className="ml-auto shrink-0 text-right">{right}</span>}
      </div>
    </div>
  );
}

const MAU_THANH_TOAN: Record<string, string> = {
  "Chưa thanh toán": "border-slate-200 bg-slate-50 text-slate-600",
  "Tạm ứng": "border-amber-200 bg-amber-50 text-amber-700",
  "Đã thanh toán": "border-emerald-200 bg-emerald-50 text-emerald-700",
};

/** Ô trạng thái thanh toán: người duyệt đơn (quyền Sửa đơn hàng) chọn đổi ngay trong bảng, người khác chỉ xem */
function ThanhToanO({ x, sua, onDoi }: { x: DonHangView; sua: boolean; onDoi: (gt: string) => void }) {
  const gt = x.trang_thai_thanh_toan ?? "Chưa thanh toán";
  const mau = MAU_THANH_TOAN[gt] ?? MAU_THANH_TOAN["Chưa thanh toán"];
  const goiY = x.ngay_thanh_toan ? `${gt} (${fmtNgay(x.ngay_thanh_toan)})` : gt;
  if (!sua) {
    return <span title={goiY} className={cx("inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold", mau)}>{gt}</span>;
  }
  return (
    <select
      value={gt}
      onChange={(e) => onDoi(e.target.value)}
      title={`${goiY} · bấm để đổi`}
      className={cx("cursor-pointer whitespace-nowrap rounded-full border py-0.5 pl-2 pr-1 text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-300", mau)}
    >
      {TRANG_THAI_THANH_TOAN.map((t) => <option key={t} value={t}>{t}</option>)}
    </select>
  );
}
