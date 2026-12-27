"use client";

import { layTonKho } from "@/lib/bo-nho";
import Link from "next/link";
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Image as ImageIcon, CalendarClock, CalendarDays, CheckCircle2, Copy, ExternalLink, FileSignature, FileText, HardHat, ListChecks, MessageCircle, Package, Percent, Plus, Printer, Search, ShoppingCart, Store, Trash2, Truck, Warehouse, X, XCircle } from "lucide-react";
import { chuanLink, MUC_CAN_HOP_DONG } from "@/lib/hop-dong";
import { supabase } from "@/lib/supabase/client";
import { fmtNgay, fmtTien, homNay, loiDeHieu, boDau } from "@/lib/format";
import { tinhTon, type DoiTac, type DonHangView, type HangMucDon, type KetQuaAi, type SanPham } from "@/lib/types";
import { useApp, type MoDon } from "@/components/app-context";
import { Combobox, optDoiTac as luaChonDoiTac } from "@/components/combobox";
import { DoiTacForm, doiTacTuAnh, nhomTheoTen, SanPhamForm } from "@/components/forms";
import { PhotoReader } from "@/components/photo-reader";
import { thongBao } from "@/components/thong-bao";
import { moTinZalo } from "@/components/tin-zalo";
import { Button, cx, ErrorBox, Field, FormSection, Input, Loading, Modal, Pill, Select, TaiThem, Textarea, TrangThaiPill, useHienDan } from "@/components/ui";

type Dong = {
  key: string;
  san_pham_id: number | null;
  so_luong: string;
  don_gia: string;
  vat_pct: string;
  ghi_chu: string;
  // gợi ý từ ảnh khi chưa khớp sản phẩm có sẵn
  goi_y?: { ten: string; ma_ncc: string | null; thong_so: string | null; dvt: string | null; nhom: string | null };
};

type DauDon = {
  hang_muc: HangMucDon;
  doi_tac_id: number | null;
  vi_tri_kho_id: number;
  ngay_dat: string;
  han_giao: string;
  du_an_id: number | null;
  so_chung_tu_ncc: string;
  noi_dung: string;
  ghi_chu: string;
  anh_chung_tu_id: number | null;
  co_hop_dong: boolean;
  link_hop_dong: string;
};

// MUC_CAN_HOP_DONG, chuanLink để ở file nhỏ riêng: trang Tổng quan / Đơn hàng dùng mà không phải tải cả form đơn hàng
export { chuanLink, MUC_CAN_HOP_DONG };

/** Ảnh nhỏ của sản phẩm trong bảng (không có ảnh thì hiện ô xám) */
function AnhNho({ src, alt }: { src?: string | null; alt: string }) {
  const co = !!src && /^https?:/.test(src);
  return (
    <span className="mx-auto flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg bg-slate-50 ring-1 ring-slate-200">
      {co ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src!} alt={alt} loading="lazy" className="h-full w-full object-contain" />
      ) : (
        <ImageIcon size={16} className="text-slate-300" />
      )}
    </span>
  );
}

const khoa = () => Math.random().toString(36).slice(2);
const dongTrong = (): Dong => ({ key: khoa(), san_pham_id: null, so_luong: "1", don_gia: "", vat_pct: "10", ghi_chu: "" });


/** Form lập / xem / sửa đơn hàng, hiện dạng cửa sổ nổi (popup) trên trang hiện tại */
export function DonHangForm({ moTa, onDong }: { moTa: MoDon; onDong: () => void }) {
  const id = String(moTa.id);
  const laMoi = id === "moi";
  const q = useMemo(() => {
    const p = new URLSearchParams();
    if (moTa.loai) p.set("loai", moTa.loai);
    if (moTa.du_an) p.set("du_an", String(moTa.du_an));
    if (moTa.kho) p.set("kho", String(moTa.kho));
    return p;
  }, [moTa]);
  const { dm, toi, laPhuTrach, co, taiLaiDem, baoDonDoi } = useApp();
  const duocLap = co("don_hang", "them");
  const xemGia = co("gia", "xem");

  const [don, setDon] = useState<DonHangView | null>(null);
  const [dau, setDau] = useState<DauDon | null>(null);
  const [dong, setDong] = useState<Dong[]>([]);
  const [loi, setLoi] = useState<string | null>(null);
  const [thieu, setThieu] = useState<"du_an" | "doi_tac" | null>(null);
  /** Báo thiếu ô bắt buộc: tô đỏ ô đó, cuộn tới và hiện lời nhắc cạnh nút Lưu */
  function baoThieu(o: "du_an" | "doi_tac", msg: string) {
    setThieu(o);
    setLoi(msg);
    document.getElementById(`dh-${o}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  const [dang, setDang] = useState(false);
  const [moNcc, setMoNcc] = useState<Partial<DoiTac> | null>(null);
  const [moSp, setMoSp] = useState<{ key: string; banDau: Partial<SanPham> & { dvt_ten?: string } } | null>(null);
  const [hopNgay, setHopNgay] = useState<"tiep_nhan" | "doi_ngay" | null>(null);
  const [ngayGiao, setNgayGiao] = useState(homNay());
  const [anhGhiChu, setAnhGhiChu] = useState<string | null>(null);
  const [lanTai, setLanTai] = useState(0); // tăng để tải lại đơn sau khi lưu / duyệt
  // bảng chọn vật tư
  const [tim, setTim] = useState("");
  const [vatChung, setVatChung] = useState("10");
  const [locNhom, setLocNhom] = useState("");
  // đơn đã có: thu gọn bảng chọn, chỉ hiện các mục đã đặt (bấm "Thêm / bỏ sản phẩm" để mở)
  const [moChon, setMoChon] = useState(laMoi);
  const [moChonCho, setMoChonCho] = useState(id);
  if (moChonCho !== id) {
    setMoChonCho(id);
    setMoChon(laMoi);
  }
  const [chiNcc, setChiNcc] = useState(true); // mặc định: đơn mua đã chọn NCC thì chỉ hiện SP của NCC đó
  const [tonKho, setTonKho] = useState<Record<string, number>>({});
  // mỗi lần tải xong dòng hàng của đơn cũ thì tăng, để điền giá danh mục cho dòng đơn giá 0 đúng 1 lần
  const [lanNap, setLanNap] = useState(0);
  const [dienGia, setDienGia] = useState<{ lan: number; so: number } | null>(null);

  useEffect(() => {
    // bảng tồn đọc chung với các trang (mở form không phải đọc lại view nặng); lưu / duyệt xong thì đọc mới
    layTonKho(lanTai > 0).then((data) => {
      const m: Record<string, number> = {};
      for (const r of data) m[r.ma_sp] = (m[r.ma_sp] ?? 0) + Number(r.ton || 0);
      setTonKho(m);
    }, () => {});
  }, [lanTai]);

  // Tải đơn
  useEffect(() => {
    if (laMoi) {
      if (!q) return;
      const kho = Number(q.get("kho")) || dm.kho[0]?.id || 1;
      setDau({
        hang_muc: q.get("loai") === "ban" ? "Bán hàng" : "Mua hàng",
        doi_tac_id: null,
        vi_tri_kho_id: kho,
        ngay_dat: homNay(),
        han_giao: "",
        du_an_id: q.get("du_an") ? Number(q.get("du_an")) : null,
        so_chung_tu_ncc: "",
        noi_dung: "",
        ghi_chu: "",
        anh_chung_tu_id: null,
        co_hop_dong: false,
        link_hop_dong: "",
      });
      setDong([]);
      return;
    }
    (async () => {
      const db = supabase();
      const [d, ct] = await Promise.all([
        db.from("v_don_hang").select("*").eq("id", id).maybeSingle(),
        db.from("chi_tiet_don_hang").select("*").eq("don_hang_id", id).order("id"),
      ]);
      if (!d.data) return setLoi("Không tìm thấy đơn hoặc bạn không có quyền xem đơn này.");
      const x = d.data as DonHangView;
      setDon(x);
      setDau({
        hang_muc: x.hang_muc,
        doi_tac_id: x.doi_tac_id,
        vi_tri_kho_id: x.vi_tri_kho_id,
        ngay_dat: x.ngay_dat,
        han_giao: x.han_giao ?? "",
        du_an_id: x.du_an_id,
        so_chung_tu_ncc: x.so_chung_tu_ncc ?? "",
        noi_dung: x.noi_dung ?? "",
        ghi_chu: x.ghi_chu ?? "",
        anh_chung_tu_id: null,
        co_hop_dong: !!x.co_hop_dong,
        link_hop_dong: x.link_hop_dong ?? "",
      });
      setDong(
        (ct.data ?? []).map((r) => ({
          key: khoa(),
          san_pham_id: r.san_pham_id,
          so_luong: String(r.so_luong),
          don_gia: String(r.don_gia),
          vat_pct: String(r.vat_pct),
          ghi_chu: r.ghi_chu ?? "",
        })),
      );
      setLanNap((n) => n + 1);
      // ảnh chứng từ gắn với đơn
      const { data: dh } = await db.from("don_hang").select("anh_chung_tu_id").eq("id", id).single();
      if (dh?.anh_chung_tu_id) {
        setDau((p) => (p ? { ...p, anh_chung_tu_id: dh.anh_chung_tu_id } : p));
        const { data: a } = await db.from("anh_chung_tu").select("storage_path").eq("id", dh.anh_chung_tu_id).single();
        if (a) {
          const path = a.storage_path.replace(/^chung-tu\//, "");
          const s = await db.storage.from("chung-tu").createSignedUrl(path, 3600);
          setAnhGhiChu(s.data?.signedUrl ?? null);
        }
      }
    })();
  }, [id, laMoi, q, dm.kho, lanTai]);

  const laMua = dau?.hang_muc === "Mua hàng";
  const sua =
    (laMoi && duocLap) ||
    (!!don && don.trang_thai !== "Đã hủy" && ((don.trang_thai === "Mới" && don.nguoi_lap_id === toi.id && duocLap) || laPhuTrach));

  /** Giá theo bảng giá danh mục: đơn mua lấy giá nhập gần nhất, đơn bán lấy giá bán */
  const giaDanhMuc = (s?: SanPham | null) => (s ? (laMua ? s.gia_nhap_gan_nhat : s.gia_ban) : null);
  const chuaCoGia = (v: string) => !(Number(v) > 0);

  // Đơn cũ có dòng đơn giá 0 (lập lúc danh mục chưa có giá): khi mở để sửa thì tự điền giá danh mục,
  // người dùng bấm "Lưu thay đổi" để ghi vào đơn.
  if (!laMoi && sua && lanNap > 0 && dienGia?.lan !== lanNap && dm.sanPham.length) {
    let so = 0;
    const moi = dong.map((d) => {
      const g = giaDanhMuc(dm.sanPham.find((x) => x.id === d.san_pham_id));
      if (!d.san_pham_id || !chuaCoGia(d.don_gia) || !(Number(g) > 0)) return d;
      so++;
      return { ...d, don_gia: String(g) };
    });
    setDienGia({ lan: lanNap, so });
    if (so) setDong(moi);
  }

  const optDoiTac = useMemo(
    () =>
      dm.doiTac
        .filter((d) => d.hoat_dong || d.id === dau?.doi_tac_id)
        .filter((d) => d.loai === "Cả hai" || d.loai === (laMua ? "Nhà cung cấp" : "Khách hàng") || d.id === dau?.doi_tac_id)
        .map((d) => luaChonDoiTac(d)),
    [dm.doiTac, laMua, dau?.doi_tac_id],
  );
  // Bảng tra theo id (Map) dùng chung cho cả form: trước đây mỗi lần gõ 1 phím lại .find() trên cả danh mục
  // cho từng dòng → form đơn hàng giật khi danh mục sản phẩm lớn.
  const bang = useMemo(() => {
    const spTheoId = new Map(dm.sanPham.map((s) => [s.id, s]));
    const dvt = new Map(dm.dvt.map((d) => [d.id, d.ten]));
    const hang = new Map(dm.nhomCon2.map((h) => [h.id, h.ten]));
    const nhom = new Map(dm.nhomHang.map((n) => [n.id, n.ten]));
    return { spTheoId, dvt, hang, nhom };
  }, [dm.sanPham, dm.dvt, dm.nhomCon2, dm.nhomHang]);
  // Chuỗi tìm (đã bỏ dấu) tính 1 lần cho mỗi sản phẩm, không tính lại mỗi lần gõ
  const chuoiTim = useMemo(
    () => new Map(dm.sanPham.map((s) => [s.id, boDau([s.ma_sp, s.ten_sp, s.ma_hang_ncc, s.thong_so, bang.hang.get(s.nhom_con2_id ?? -1)].filter(Boolean).join(" "))])),
    [dm.sanPham, bang],
  );
  // Các sản phẩm đã tick: chỉ đổi khi tick / bỏ tick, KHÔNG đổi khi gõ số lượng / đơn giá
  const khoaDaChon = dong.map((d) => d.san_pham_id ?? "").filter(Boolean).join(",");
  const daChon = useMemo(() => new Set(khoaDaChon ? khoaDaChon.split(",").map(Number) : []), [khoaDaChon]);

  const optSp = useMemo(
    () =>
      dm.sanPham
        .filter((s) => s.trang_thai === "Đang dùng" || daChon.has(s.id))
        .map((s) => ({
          value: s.id,
          label: `${s.ten_sp}${s.thong_so ? ` – ${s.thong_so}` : ""}`,
          sub: [s.ma_sp, s.ma_hang_ncc, bang.nhom.get(s.nhom_hang_id)].filter(Boolean).join(" · "),
        })),
    [dm.sanPham, bang, daChon],
  );

  const sp = (sid: number | null) => (sid == null ? undefined : bang.spTheoId.get(sid));
  const dvt = (sid: number | null) => bang.dvt.get(sp(sid)?.dvt_id ?? -1) ?? "";

  // ----- bảng chọn vật tư (lọc chạy ngầm sau khi gõ, ô tìm không bị khựng) -----
  const timHoan = useDeferredValue(tim);
  const tuKhoa = boDau(timHoan.trim());
  const doiTacId = dau?.doi_tac_id ?? null;
  const dsLoc = useMemo(
    () =>
      dm.sanPham
        .filter(
          (s) =>
            s.trang_thai === "Đang dùng" &&
            (!locNhom || (locNhom.startsWith("c") ? `c${s.nhom_con_id}` === locNhom : String(s.nhom_hang_id) === locNhom)) &&
            (!laMua || !chiNcc || !doiTacId || s.ncc_mac_dinh_id === doiTacId) &&
            (!tuKhoa || chuoiTim.get(s.id)!.includes(tuKhoa)),
        )
        .sort((a, b) => a.ma_sp.localeCompare(b.ma_sp, "vi", { numeric: true })),
    [dm.sanPham, locNhom, laMua, chiNcc, doiTacId, tuKhoa, chuoiTim],
  );
  const dongMoi = useCallback(
    (s: SanPham): Dong => ({ ...dongTrong(), vat_pct: vatChung, san_pham_id: s.id, don_gia: String((laMua ? s.gia_nhap_gan_nhat : s.gia_ban) ?? "") }),
    [vatChung, laMua],
  );
  const tick = useCallback(
    (s: SanPham) =>
      setDong((ds) =>
        ds.some((d) => d.san_pham_id === s.id) ? ds.filter((d) => d.san_pham_id !== s.id) : [...ds.filter((d) => d.san_pham_id || d.goi_y), dongMoi(s)],
      ),
    [dongMoi],
  );
  const dienThoai = useDienThoai();

  const tinh = dong.reduce(
    (t, d) => {
      const tt = Number(d.so_luong || 0) * Number(d.don_gia || 0);
      t.hang += tt;
      t.vat += Math.round((tt * Number(d.vat_pct || 0)) / 100);
      return t;
    },
    { hang: 0, vat: 0 },
  );

  const tongDon = tinh.hang + tinh.vat;
  // Ô "Có hợp đồng": hiện khi đơn trên 20 triệu (hoặc đơn cũ đã tick sẵn)
  const canHopDong = tongDon > MUC_CAN_HOP_DONG || !!dau?.co_hop_dong;

  const setD = (key: string, k: keyof Dong, v: unknown) => setDong((ds) => ds.map((d) => (d.key === key ? { ...d, [k]: v } : d)));

  function chonSp(key: string, sid: number | null) {
    const s = sp(sid);
    setDong((ds) =>
      ds.map((d) =>
        d.key === key
          ? { ...d, san_pham_id: sid, goi_y: undefined, don_gia: chuaCoGia(d.don_gia) ? String(giaDanhMuc(s) ?? d.don_gia) : d.don_gia }
          : d,
      ),
    );
  }

  function apDungAnh(kq: KetQuaAi, anhId: number | null) {
    if (!dau) return;
    // Nhà cung cấp: khớp theo MST rồi theo tên
    const n = kq.ncc;
    let doiTacId = dau.doi_tac_id;
    if (n) {
      const khop =
        dm.doiTac.find((d) => n.mst && d.mst && d.mst.replace(/\D/g, "") === n.mst.replace(/\D/g, "")) ??
        dm.doiTac.find((d) => n.ten && d.ten.toLowerCase() === n.ten.toLowerCase());
      if (khop) doiTacId = khop.id;
      else if (n.ten) setMoNcc({ ...doiTacTuAnh(kq), loai: laMua ? "Nhà cung cấp" : "Khách hàng" });
    }
    setDau({
      ...dau,
      doi_tac_id: doiTacId,
      so_chung_tu_ncc: kq.so_chung_tu ?? dau.so_chung_tu_ncc,
      ngay_dat: kq.ngay && /^\d{4}-\d{2}-\d{2}$/.test(kq.ngay) ? kq.ngay : dau.ngay_dat,
      anh_chung_tu_id: anhId ?? dau.anh_chung_tu_id,
    });
    // Dòng hàng: khớp theo mã hàng NCC rồi theo tên
    const moi: Dong[] = kq.san_pham.map((s) => {
      const khop =
        dm.sanPham.find((p) => s.ma_ncc && p.ma_hang_ncc && p.ma_hang_ncc.toLowerCase() === s.ma_ncc.toLowerCase()) ??
        dm.sanPham.find((p) => p.ten_sp.toLowerCase() === s.ten.toLowerCase());
      return {
        key: khoa(),
        san_pham_id: khop?.id ?? null,
        so_luong: String(s.so_luong ?? 1),
        // ảnh không ghi giá thì lấy giá danh mục
        don_gia: s.don_gia ? String(s.don_gia) : String(giaDanhMuc(khop) ?? ""),
        vat_pct: String(s.vat ?? 10),
        ghi_chu: "",
        goi_y: khop ? undefined : { ten: s.ten, ma_ncc: s.ma_ncc, thong_so: s.thong_so, dvt: s.dvt, nhom: s.nhom_goi_y },
      };
    });
    if (moi.length) setDong((ds) => [...ds.filter((d) => d.san_pham_id || d.goi_y), ...moi]);
  }

  const vatTuTin = (sid: number | null, soLuong: number | string) => {
    const s = sp(sid);
    return { ten: s?.ten_sp ?? "(vật tư không còn trong danh mục)", thong_so: s?.thong_so, so_luong: Number(soLuong), dvt: dvt(sid) };
  };

  /** Tin Zalo của đơn đã có: lấy theo dữ liệu ĐÃ LƯU, không lấy phần đang sửa dở trên form */
  async function tinZaloDonCu() {
    if (!don) return;
    const { data, error } = await supabase().from("chi_tiet_don_hang").select("san_pham_id, so_luong").eq("don_hang_id", don.id).order("id");
    if (error) return setLoi(loiDeHieu(error));
    moTinZalo({ so_don: don.so_don, noi_dung: don.noi_dung, vat_tu: data.map((r) => vatTuTin(r.san_pham_id, r.so_luong)) });
  }

  async function luu() {
    if (!dau) return;
    setLoi(null);
    setThieu(null);
    if (laMoi && laMua && !dau.du_an_id) return baoThieu("du_an", "Chưa chọn dự án thi công (bước 1)");
    if (!dau.doi_tac_id) return baoThieu("doi_tac", laMua ? "Chưa chọn nhà cung cấp" : "Chưa chọn khách hàng");
    const chuaKhop = dong.filter((d) => !d.san_pham_id && d.goi_y);
    if (chuaKhop.length) return setLoi(`Còn ${chuaKhop.length} dòng từ ảnh chưa có trong danh mục sản phẩm. Bấm “Tạo SP” ở từng dòng.`);
    const hopLe = dong.filter((d) => d.san_pham_id);
    if (!hopLe.length) return setLoi("Tick chọn ít nhất 1 sản phẩm");
    if (hopLe.some((d) => !(Number(d.so_luong) > 0))) return setLoi("Số lượng phải lớn hơn 0");
    const ids = hopLe.map((d) => d.san_pham_id);
    if (new Set(ids).size !== ids.length) return setLoi("Một sản phẩm đang nằm ở 2 dòng. Hãy gộp lại thành 1 dòng.");
    setDang(true);
    const { data, error } = await supabase().rpc("luu_don_hang", {
      p_don: {
        ...dau,
        id: laMoi ? null : Number(id),
        co_hop_dong: canHopDong && dau.co_hop_dong,
        link_hop_dong: canHopDong && dau.co_hop_dong ? chuanLink(dau.link_hop_dong) : "",
      },
      p_chi_tiet: hopLe.map((d) => ({
        san_pham_id: d.san_pham_id,
        so_luong: Number(d.so_luong),
        don_gia: Number(d.don_gia || 0),
        vat_pct: Number(d.vat_pct || 0),
        ghi_chu: d.ghi_chu,
      })),
    });
    setDang(false);
    if (error) return setLoi(loiDeHieu(error));
    // lưu xong: đóng cửa sổ NGAY, số đếm / danh sách đơn tự tải lại ở nền
    onDong();
    taiLaiDem();
    baoDonDoi();
    if (laMoi) {
      const so = (await supabase().from("don_hang").select("so_don").eq("id", Number(data)).maybeSingle()).data?.so_don;
      thongBao(`Đã lưu đơn ${so ?? "mới"}`);
      // chưa đọc được mã đơn (rớt mạng) thì thôi: mở lại đơn, bấm nút "Tin Zalo"
      if (so) moTinZalo({ so_don: so, noi_dung: dau.noi_dung, vat_tu: hopLe.map((d) => vatTuTin(d.san_pham_id, d.so_luong)) });
    } else thongBao(`Đã lưu thay đổi đơn ${don?.so_don ?? ""}`);
  }

  async function goiRpc(ten: string, args: Record<string, unknown>) {
    const { error } = await supabase().rpc(ten, args);
    if (error) return setLoi(loiDeHieu(error));
    taiLaiDem();
    baoDonDoi();
    setHopNgay(null);
    setLanTai((n) => n + 1);
  }

  async function xoaDon() {
    if (!don || !confirm(`Xóa hẳn đơn ${don.so_don}? (Nên dùng Hủy để giữ lịch sử)`)) return;
    const { error } = await supabase().from("don_hang").delete().eq("id", don.id);
    if (error) return setLoi(loiDeHieu(error));
    taiLaiDem();
    baoDonDoi();
    onDong();
  }

  if (!dau)
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-navy-950/60 p-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
          {loi ? <ErrorBox msg={loi} /> : <Loading />}
          <div className="mt-4 text-right"><Button variant="outline" onClick={onDong}>Đóng</Button></div>
        </div>
      </div>
    );

  const hang = (s: SanPham) => bang.hang.get(s.nhom_con2_id ?? -1);
  function chonHetDangLoc() {
    const them = dsLoc.filter((s) => !daChon.has(s.id)).map(dongMoi);
    setDong((ds) => [...ds.filter((d) => d.san_pham_id || d.goi_y), ...them]);
  }
  const dongHienThi = dong.filter((d) => d.san_pham_id || d.goi_y);
  const cacVat = Array.from(new Set(dongHienThi.map((d) => d.vat_pct)));
  const vatHienTai = cacVat.length === 1 ? cacVat[0] : cacVat.length === 0 ? vatChung : "khac";
  const duAnChon = dm.duAn.find((a) => a.id === dau.du_an_id);
  const kh = dm.doiTac.find((d) => d.id === duAnChon?.khach_hang_id);

  // Copy địa chỉ + link Google Maps dự án để gửi NCC / shipper qua Zalo
  async function copyBanDo() {
    if (!duAnChon) return;
    const text = [
      `Giao hàng: ${duAnChon.ten_du_an}`,
      duAnChon.dia_chi_site && `Địa chỉ: ${duAnChon.dia_chi_site}`,
      duAnChon.link_ban_do && `Bản đồ: ${duAnChon.link_ban_do}`,
    ].filter(Boolean).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      thongBao("Đã copy địa chỉ + link bản đồ, dán vào Zalo gửi NCC / shipper");
    } catch {
      window.prompt("Copy nội dung sau:", text);
    }
  }
  const [y, m, d] = dau.ngay_dat.split("-");
  const soDonDuKien = `${laMua ? "DH" : "DB"}-${d}${m}${y?.slice(2)}-…`;
  const tieuDe = laMoi ? (laMua ? "Lập Đơn Hàng Mua Vật Tư (PO)" : "Lập Đơn Bán Hàng") : laMua ? "Đơn Hàng Mua Vật Tư (PO)" : "Đơn Bán Hàng";

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-navy-950/60 backdrop-blur-[1px] sm:p-4">
      <div className="flex h-full w-full max-w-6xl flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[92vh] sm:rounded-2xl">
        {/* Header navy */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 bg-blue-700 px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white md:gap-3 md:px-4 md:py-3.5">
          <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 md:flex text-white ring-1 ring-white/30">
            {laMua ? <ShoppingCart size={22} /> : <Truck size={22} />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h1 className="text-base font-extrabold md:text-lg">{tieuDe}</h1>
              <span className="rounded-full bg-orange-500 px-2.5 py-0.5 font-mono text-[11px] font-bold text-white">
                MÃ ĐƠN: {don?.so_don ?? soDonDuKien}
              </span>
              {don && <TrangThaiPill t={don.trang_thai_hien_thi} />}
            </div>
            {!sua && <div className="mt-0.5 text-xs text-blue-100 md:hidden">{don?.trang_thai === "Mới" ? "Bạn chỉ có quyền xem đơn này." : "Đơn đã được duyệt – chỉ xem."}</div>}
            <div className="mt-0.5 hidden text-xs text-blue-100 md:block">
              {sua ? "Chọn dự án, mã đơn tự cấp số thứ tự tăng dần, tick chọn sản phẩm từ bảng giá danh mục." : (don?.trang_thai === "Mới" ? "Bạn chỉ có quyền xem đơn này." : "Đơn đã được duyệt – chỉ xem.")}
            </div>
          </div>
          <button onClick={onDong} className="-mr-1 self-start rounded-lg p-2 text-blue-100 hover:bg-white/10 hover:text-white md:hidden" aria-label="Đóng" title="Đóng">
            <X size={22} />
          </button>
          <div className="flex w-full flex-wrap gap-2 md:w-auto">
            {sua && laMua && <PhotoReader mucDich="don_hang" label="Chụp đơn / báo giá NCC" onKetQua={apDungAnh} />}
            {don && (
              <Link href={`/don-hang/${don.id}/in`} onClick={onDong}>
                <Button variant="outline"><Printer size={16} /> {laMua ? "In phiếu nhập" : "In phiếu xuất"}</Button>
              </Link>
            )}
            {don && (
              <Button variant="outline" onClick={tinZaloDonCu} title="Soạn tin nhắn Zalo báo đơn này">
                <MessageCircle size={16} /> Tin Zalo
              </Button>
            )}
            {don && !laMua && (
              <Link href={`/don-hang/${don.id}/giao-hang`} onClick={onDong}>
                <Button variant="outline"><Truck size={16} /> Phiếu giao hàng</Button>
              </Link>
            )}
            {don && laPhuTrach && don.trang_thai === "Mới" && (
              <Button variant="green" onClick={() => { setNgayGiao(don.han_giao ?? homNay()); setHopNgay("tiep_nhan"); }}>
                <CheckCircle2 size={16} /> Duyệt đơn
              </Button>
            )}
            {don && laPhuTrach && don.trang_thai === "Đang xử lý" && (
              <Button variant="outline" onClick={() => { setNgayGiao(don.han_giao ?? homNay()); setHopNgay("doi_ngay"); }}>
                <CalendarClock size={16} /> Dời ngày giao
              </Button>
            )}
            {don && don.trang_thai === "Mới" && ((don.nguoi_lap_id === toi.id && duocLap) || laPhuTrach) && (
              <Button variant="outline" onClick={() => confirm(`Hủy đơn ${don.so_don}?`) && goiRpc("huy_don", { p_don_hang_id: don.id })}>
                <XCircle size={16} /> Hủy đơn
              </Button>
            )}
            {don && (co("don_hang", "xoa") || (don.trang_thai === "Mới" && don.nguoi_lap_id === toi.id && duocLap)) && (
              <Button variant="ghost" className="text-blue-100 hover:bg-white/10" onClick={xoaDon} title="Xóa đơn"><Trash2 size={16} /></Button>
            )}
            <button onClick={onDong} className="hidden rounded-lg p-1.5 text-blue-100 hover:bg-white/10 hover:text-white md:block" aria-label="Đóng" title="Đóng">
              <X size={22} />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">

        {/* Dải loại đơn */}
        <div className="flex flex-wrap items-center gap-2 border-b border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-slate-600 md:gap-3 md:px-4">
          <div className="flex gap-1.5">
            {(["Mua hàng", "Bán hàng"] as HangMucDon[])
              .filter((h) => laMoi || h === dau.hang_muc)
              .map((h) => (
                <button
                  key={h}
                  disabled={!laMoi}
                  onClick={() => setDau({ ...dau, hang_muc: h, doi_tac_id: null })}
                  className={cx(
                    "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold uppercase",
                    dau.hang_muc === h ? "bg-orange-500 text-white shadow-sm" : "bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-orange-50",
                  )}
                >
                  {h === "Mua hàng" ? <ShoppingCart size={13} /> : <Truck size={13} />}
                  {h === "Mua hàng" ? "Đơn hàng mua vật tư (PO)" : "Đơn bán hàng"}
                </button>
              ))}
          </div>
          <span className="hidden flex-1 md:inline">
            • {laMua ? "Dùng cho vật tư cần mua hàng. Hàng về kho khi đơn được duyệt và tới ngày giao." : "Xuất hàng cho khách / công trình. Trừ tồn kho ngay khi lập đơn (hủy đơn thì cộng lại)."}
          </span>
          <span className="flex items-center gap-1.5 font-semibold max-md:ml-auto">
            <span className="h-2 w-2 rounded-full bg-green-500" /> Đã chọn <b className="text-orange-600">{daChon.size}</b> sản phẩm
          </span>
        </div>

        {don && (
          <div className="flex flex-wrap gap-x-6 gap-y-1 border-b border-slate-100 px-4 py-2 text-xs text-slate-600">
            <span>Người lập: <b>{don.nguoi_lap}</b></span>
            {don.nguoi_phu_trach && <span>Phụ trách: <b>{don.nguoi_phu_trach}</b></span>}
            {don.ngay_tiep_nhan && <span>Duyệt: {fmtNgay(don.ngay_tiep_nhan)}</span>}
            {don.han_giao && <span>Ngày giao: <b>{fmtNgay(don.han_giao)}</b></span>}
            <span>Số phiếu in: {don.so_phieu_in}</span>
            {!sua && <Pill color="gray">Chỉ xem – đơn đã được duyệt</Pill>}
          </div>
        )}

        <div className="space-y-3 p-2.5 md:space-y-4 md:p-4">
          {/* Bước 1–2: dự án, số đơn, ngày */}
          <FormSection tone="gray">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field
                label="1. Chọn tên dự án thi công"
                icon={HardHat}
                required={laMua}
                className="sm:col-span-2"
                hint={
                  thieu === "du_an" ? <b className="text-red-600">Chọn dự án trước khi lưu đơn</b> : kh ? <>Chủ đầu tư: <b className="text-slate-600">{kh.ten}</b></> : "Để tổng hợp chi phí vật tư theo công trình"
                }
              >
                <Select
                  id="dh-du_an"
                  value={dau.du_an_id ?? ""}
                  disabled={!sua}
                  className={cx(thieu === "du_an" && "border-red-400 ring-2 ring-red-100")}
                  onChange={(e) => {
                    setDau({ ...dau, du_an_id: e.target.value ? Number(e.target.value) : null });
                    if (thieu === "du_an") { setThieu(null); setLoi(null); }
                  }}
                >
                  <option value="">— Chọn dự án / công trình —</option>
                  {dm.duAn.map((a) => <option key={a.id} value={a.id}>{a.ten_du_an} ({a.ma_du_an})</option>)}
                </Select>
                {duAnChon && (duAnChon.dia_chi_site || duAnChon.link_ban_do) && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                    {duAnChon.dia_chi_site && <span className="text-slate-500">{duAnChon.dia_chi_site}</span>}
                    <button type="button" onClick={copyBanDo} className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-medium text-blue-700 hover:bg-blue-100" title="Copy địa chỉ + link Google Maps để gửi NCC / shipper">
                      <Copy size={12} /> Copy link bản đồ
                    </button>
                    {duAnChon.link_ban_do && (
                      <a href={duAnChon.link_ban_do} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                        <ExternalLink size={12} /> Mở bản đồ
                      </a>
                    )}
                  </div>
                )}
              </Field>
              {/* Mã đơn + ngày đặt, bên dưới là Nội dung đơn hàng (lấp khoảng trống cạnh ô dự án) */}
              <div className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2 sm:content-start">
                <Field label="2. Mã đơn hàng" required hint={don ? "Đã cấp khi lưu" : "Ngày đặt + số thứ tự tăng dần"}>
                  <Input value={don?.so_don ?? soDonDuKien} readOnly className="border-amber-300 bg-amber-50 font-mono font-bold text-orange-600" />
                </Field>
                <Field label="Ngày đặt hàng" icon={CalendarDays} required>
                  <Input type="date" value={dau.ngay_dat} disabled={!sua} onChange={(e) => setDau({ ...dau, ngay_dat: e.target.value })} />
                </Field>
                <Field label="Nội dung đơn hàng" icon={FileText} className="sm:col-span-2" hint="Ghi ngắn đơn này mua gì, hiện ở danh sách đơn hàng">
                  <Input
                    value={dau.noi_dung}
                    disabled={!sua}
                    maxLength={200}
                    onChange={(e) => setDau({ ...dau, noi_dung: e.target.value })}
                    placeholder={laMua ? "VD: Đèn chiếu sáng sự cố chống nổ cho xưởng D2" : "VD: Giao vật tư PCCC cho công trình..."}
                  />
                </Field>
              </div>
              <Field
                label={laMua ? "Nhà cung cấp" : "Khách hàng"}
                icon={Store}
                required
                className="sm:col-span-2"
                hint={thieu === "doi_tac" ? <b className="text-red-600">{laMua ? "Chọn nhà cung cấp trước khi lưu đơn" : "Chọn khách hàng trước khi lưu đơn"}</b> : undefined}
              >
                <div id="dh-doi_tac" className={cx("flex gap-2 rounded-lg", thieu === "doi_tac" && "ring-2 ring-red-300 ring-offset-1")}>
                  <Combobox
                    className="flex-1"
                    options={optDoiTac}
                    value={dau.doi_tac_id}
                    disabled={!sua}
                    onChange={(v) => {
                      setDau({ ...dau, doi_tac_id: v ? Number(v) : null });
                      if (thieu === "doi_tac" && v) { setThieu(null); setLoi(null); }
                    }}
                    placeholder={laMua ? "Gõ hoặc chọn nhà cung cấp..." : "Gõ hoặc chọn khách hàng..."}
                  />
                  {sua && (
                    <Button type="button" variant="outline" onClick={() => setMoNcc({ loai: laMua ? "Nhà cung cấp" : "Khách hàng" })} title="Thêm mới">
                      <Plus size={16} />
                    </Button>
                  )}
                </div>
              </Field>
              <Field label={laMua ? "Nhận hàng tại" : "Xuất từ"} icon={Warehouse} required>
                <Select value={dau.vi_tri_kho_id} disabled={!sua} onChange={(e) => setDau({ ...dau, vi_tri_kho_id: Number(e.target.value) })}>
                  {dm.kho.filter((k) => k.hoat_dong || k.id === dau.vi_tri_kho_id).map((k) => <option key={k.id} value={k.id}>{k.ten}</option>)}
                </Select>
                {laMua && dm.kho.some((k) => k.id === dau.vi_tri_kho_id && !tinhTon(k)) && (
                  <p className="mt-1 text-xs text-amber-700">Nhận tại dự án: không cộng vào tồn kho, đội dự án tự quản lý.</p>
                )}
              </Field>
              <Field label="Ngày giao mong muốn" icon={Truck}>
                <Input type="date" value={dau.han_giao} min={dau.ngay_dat} disabled={!sua} onChange={(e) => setDau({ ...dau, han_giao: e.target.value })} />
              </Field>
            </div>
          </FormSection>

          {/* Bảng tick chọn vật tư */}
          {sua && !moChon && (
            <section className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-200 bg-sky-50/60 px-3 py-3 md:px-4">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-100 text-sky-600"><Package size={16} /></span>
              <span className="text-[12px] font-bold uppercase tracking-wide text-navy-800">Mục chọn danh sách {laMua ? "mua" : "bán"} hàng</span>
              <span className="text-xs text-slate-500">Đang hiện các mục đã đặt bên dưới.</span>
              <Button size="sm" variant="outline" className="border-sky-300 text-sky-700 md:ml-auto" onClick={() => setMoChon(true)}>
                <Plus size={14} /> Thêm / bỏ sản phẩm
              </Button>
            </section>
          )}
          {sua && moChon && (
            <section className="overflow-hidden rounded-xl border border-sky-200 bg-white">
              <div className="flex flex-wrap items-center gap-2 border-b border-sky-100 bg-sky-50/60 px-3 py-3 md:px-4">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-100 text-sky-600"><Package size={16} /></span>
                <span className="text-[12px] font-bold uppercase tracking-wide text-navy-800">Mục chọn danh sách {laMua ? "mua" : "bán"} hàng</span>
                <span className="rounded-md bg-green-100 px-2 py-0.5 text-[11px] font-bold text-green-700 ring-1 ring-green-200">Đã tick: {daChon.size} SP</span>
                <div className="flex w-full flex-wrap items-center gap-2 md:ml-auto md:w-auto">
                  {laMua && dau.doi_tac_id && (
                    <label className="flex items-center gap-1.5 py-1 text-xs text-slate-600 max-md:w-full">
                      <input type="checkbox" checked={chiNcc} onChange={(e) => setChiNcc(e.target.checked)} /> Chỉ SP của NCC đã chọn
                    </label>
                  )}
                  <Button size="sm" variant="outline" className="border-sky-300 text-sky-700" onClick={chonHetDangLoc} disabled={!dsLoc.some((s) => !daChon.has(s.id))}>
                    <ListChecks size={14} /> Chọn tất cả đang lọc ({dsLoc.length})
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setMoSp({ key: "", banDau: { ncc_mac_dinh_id: laMua ? dau.doi_tac_id : null } })}>
                    <Plus size={14} /> SP mới
                  </Button>
                  {!laMoi && (
                    <Button size="sm" variant="outline" onClick={() => setMoChon(false)}>
                      <X size={14} /> Thu gọn
                    </Button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 px-3 py-3 md:px-4">
                <div className="relative w-full md:w-auto md:min-w-[220px] md:flex-1">
                  <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm mã VT, tên sản phẩm, model, hãng... (gõ không dấu được)" className="pl-9" />
                </div>
                <Select value={locNhom} onChange={(e) => setLocNhom(e.target.value)} className="max-md:w-full md:w-56">
                  <option value="">Tất cả hệ thống</option>
                  {dm.nhomHang.map((n) => [
                    <option key={n.id} value={n.id}>{n.ten}</option>,
                    ...dm.nhomCon
                      .filter((c) => c.nhom_hang_id === n.id && c.hoat_dong)
                      .map((c) => <option key={`c${c.id}`} value={`c${c.id}`}>{"\u00a0\u00a0\u00a0– "}{c.ten}</option>),
                  ])}
                </Select>
              </div>
              <BangChon
                ds={dsLoc}
                daChon={daChon}
                tonKho={tonKho}
                laMua={laMua}
                xemGia={xemGia}
                dienThoai={dienThoai}
                bang={bang}
                onTick={tick}
                rong={
                  locNhom && !tuKhoa && !chiNcc
                    ? "Nhóm này chưa có sản phẩm nào. Thêm sản phẩm vào nhóm ở trang Sản phẩm & Vật tư."
                    : laMua && chiNcc && dau.doi_tac_id && !tuKhoa && !locNhom
                      ? "NCC này chưa có sản phẩm nào (theo NCC mặc định của sản phẩm). Bỏ tick \"Chỉ SP của NCC đã chọn\" để xem tất cả."
                      : `Không có sản phẩm khớp bộ lọc${laMua && chiNcc && dau.doi_tac_id ? ". Bỏ tick \"Chỉ SP của NCC đã chọn\" để xem tất cả." : ""}`
                }
              />
            </section>
          )}

          {/* Danh sách đã chọn */}
          <section className="rounded-xl border border-amber-300 bg-amber-50/50 p-3 md:p-4">
            <div className="mb-3 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-amber-800">
              <ShoppingCart size={15} /> Danh sách sản phẩm đã tick chọn ({dongHienThi.length} mặt hàng)
            </div>
            {sua && !!dienGia?.so && (
              <div className="mb-3 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800">
                Đã tự điền <b>đơn giá theo bảng giá danh mục</b> cho {dienGia.so} dòng đang để 0 đ. Kiểm tra lại rồi bấm <b>Lưu thay đổi</b> để ghi vào đơn.
              </div>
            )}
            {dongHienThi.length === 0 ? (
              <div className="rounded-lg border border-dashed border-amber-300 bg-white/60 px-4 py-5 text-center text-sm text-slate-500">
                👉 Hãy <b className="text-orange-600">tick chọn các sản phẩm</b> ở bảng danh mục phía trên để lập đơn hàng.
              </div>
            ) : (
              <>
              {/* Điện thoại: mỗi mặt hàng một thẻ, ô số lượng / đơn giá to dễ bấm */}
              <div className="space-y-2 md:hidden">
                {dongHienThi.map((d, i) => {
                  const s = sp(d.san_pham_id);
                  return (
                    <div key={d.key} className="rounded-lg bg-white p-2.5 ring-1 ring-amber-200">
                      <div className="flex items-start gap-2.5">
                        <AnhNho src={s?.hinh_anh} alt={s?.ten_sp ?? d.goi_y?.ten ?? ""} />
                        <div className="min-w-0 flex-1">
                          <div className="line-clamp-2 text-sm font-semibold leading-snug text-slate-800">
                            <span className="mr-1 text-xs font-normal text-slate-400">{i + 1}.</span>
                            {s?.ten_sp ?? d.goi_y?.ten}
                          </div>
                          {s ? (
                            <div className="font-mono text-[11px] text-sky-700">{s.ma_sp}{hang(s) ? <span className="font-sans text-slate-400"> · {hang(s)}</span> : null}</div>
                          ) : d.goi_y ? (
                            <div className="mt-1 space-y-1.5 text-xs">
                              <div className="flex items-center gap-2">
                                <span className="text-orange-700">Chưa có trong danh mục</span>
                                <Button
                                  size="sm"
                                  variant="orange"
                                  onClick={() =>
                                    setMoSp({
                                      key: d.key,
                                      banDau: {
                                        ten_sp: d.goi_y!.ten,
                                        thong_so: d.goi_y!.thong_so,
                                        ma_hang_ncc: d.goi_y!.ma_ncc,
                                        dvt_ten: d.goi_y!.dvt ?? "Cái",
                                        gia_nhap_gan_nhat: Number(d.don_gia) || null,
                                        nhom_hang_id: nhomTheoTen(d.goi_y!.nhom, dm.nhomHang),
                                        ncc_mac_dinh_id: dau.doi_tac_id,
                                        nguon: "anh",
                                      },
                                    })
                                  }
                                >
                                  Tạo SP
                                </Button>
                              </div>
                              <Combobox options={optSp} value={null} onChange={(v) => chonSp(d.key, v ? Number(v) : null)} placeholder="hoặc chọn SP có sẵn..." />
                            </div>
                          ) : null}
                        </div>
                        {sua && (
                          <button onClick={() => setDong(dong.filter((x) => x.key !== d.key))} className="-mr-1 -mt-1 rounded p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Bỏ chọn" aria-label="Bỏ chọn">
                            <X size={18} />
                          </button>
                        )}
                      </div>
                      <div className={cx("mt-2 grid gap-2", xemGia ? "grid-cols-2" : "grid-cols-1")}>
                        <label className="block">
                          <span className="mb-0.5 block text-[11px] font-semibold text-slate-500">Số lượng ({dvt(d.san_pham_id) || d.goi_y?.dvt || "ĐVT"})</span>
                          <Input type="number" inputMode="decimal" min={0} step="any" value={d.so_luong} disabled={!sua} onChange={(e) => setD(d.key, "so_luong", e.target.value)} className="text-right" />
                        </label>
                        {xemGia && (
                          <label className="block">
                            <span className="mb-0.5 block text-[11px] font-semibold text-slate-500">Đơn giá (chưa VAT)</span>
                            <Input type="number" inputMode="numeric" min={0} value={d.don_gia} disabled={!sua} onChange={(e) => setD(d.key, "don_gia", e.target.value)} className="text-right" />
                          </label>
                        )}
                      </div>
                      {xemGia && (
                        <div className="mt-1.5 flex justify-between text-xs text-slate-500">
                          <span>Thành tiền</span>
                          <b className="font-mono text-sm text-slate-800">{fmtTien(Number(d.so_luong || 0) * Number(d.don_gia || 0))} đ</b>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="hidden overflow-x-auto rounded-lg bg-white ring-1 ring-amber-200 md:block">
                <table className="w-full min-w-[780px] text-sm">
                  <thead className="bg-amber-100/60 text-[11px] font-bold uppercase tracking-wide text-amber-900">
                    <tr>
                      <th className="w-10 px-2 py-2 text-center">#</th>
                      <th className="w-14 px-2 py-2 text-center">Ảnh</th>
                      <th className="px-2 py-2 text-left">Sản phẩm</th>
                      <th className="w-28 px-2 py-2 text-right">Số lượng</th>
                      <th className="w-16 px-2 py-2 text-center">ĐVT</th>
                      {xemGia && <>
                        <th className="w-36 px-2 py-2 text-right">Đơn giá (chưa VAT)</th>
                        <th className="w-32 px-2 py-2 text-right">Thành tiền</th>
                      </>}
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-100">
                    {dongHienThi.map((d, i) => {
                      const s = sp(d.san_pham_id);
                      return (
                        <tr key={d.key}>
                          <td className="px-2 py-2 text-center text-xs text-slate-400">{i + 1}</td>
                          <td className="px-2 py-2"><AnhNho src={s?.hinh_anh} alt={s?.ten_sp ?? d.goi_y?.ten ?? ""} /></td>
                          <td className="px-2 py-2">
                            {s ? (
                              <>
                                <div className="line-clamp-2 font-semibold text-slate-800">{s.ten_sp}</div>
                                <div className="font-mono text-[11px] text-sky-700">{s.ma_sp}{hang(s) ? <span className="font-sans text-slate-400"> · {hang(s)}</span> : null}</div>
                              </>
                            ) : d.goi_y ? (
                              <div className="space-y-1">
                                <div className="font-semibold text-slate-800">{d.goi_y.ten}</div>
                                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                  <span className="text-orange-700">Chưa có trong danh mục</span>
                                  <Button
                                    size="sm"
                                    variant="orange"
                                    onClick={() =>
                                      setMoSp({
                                        key: d.key,
                                        banDau: {
                                          ten_sp: d.goi_y!.ten,
                                          thong_so: d.goi_y!.thong_so,
                                          ma_hang_ncc: d.goi_y!.ma_ncc,
                                          dvt_ten: d.goi_y!.dvt ?? "Cái",
                                          gia_nhap_gan_nhat: Number(d.don_gia) || null,
                                          nhom_hang_id: nhomTheoTen(d.goi_y!.nhom, dm.nhomHang),
                                          ncc_mac_dinh_id: dau.doi_tac_id,
                                          nguon: "anh",
                                        },
                                      })
                                    }
                                  >
                                    Tạo SP
                                  </Button>
                                  <Combobox className="min-w-[200px] flex-1" options={optSp} value={null} onChange={(v) => chonSp(d.key, v ? Number(v) : null)} placeholder="hoặc chọn SP có sẵn..." />
                                </div>
                              </div>
                            ) : null}
                          </td>
                          <td className="px-2 py-2">
                            <Input type="number" min={0} step="any" value={d.so_luong} disabled={!sua} onChange={(e) => setD(d.key, "so_luong", e.target.value)} className="text-right" />
                          </td>
                          <td className="px-2 py-2 text-center text-slate-600">{dvt(d.san_pham_id) || d.goi_y?.dvt}</td>
                          {xemGia && <>
                            <td className="px-2 py-2">
                              <Input type="number" min={0} value={d.don_gia} disabled={!sua} onChange={(e) => setD(d.key, "don_gia", e.target.value)} className="text-right" />
                            </td>
                            <td className="whitespace-nowrap px-2 py-2 text-right font-mono font-semibold text-slate-800">{fmtTien(Number(d.so_luong || 0) * Number(d.don_gia || 0))}</td>
                          </>}
                          <td className="px-1 py-2 text-center">
                            {sua && (
                              <button onClick={() => setDong(dong.filter((x) => x.key !== d.key))} className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Bỏ chọn">
                                <X size={16} />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </section>

          {/* VAT + tổng */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <Field label="Thuế suất VAT (%)" icon={Percent} hint="Áp dụng cho tất cả mặt hàng trong đơn">
                <Select
                  value={vatHienTai}
                  disabled={!sua}
                  onChange={(e) => {
                    if (e.target.value === "khac") return;
                    setVatChung(e.target.value);
                    setDong((ds) => ds.map((x) => ({ ...x, vat_pct: e.target.value })));
                  }}
                >
                  <option value="10">10% (Vật tư, thiết bị M&E tiêu chuẩn)</option>
                  <option value="8">8% (Giảm thuế theo nghị quyết)</option>
                  <option value="5">5%</option>
                  <option value="0">0% (Không chịu thuế)</option>
                  {vatHienTai === "khac" && <option value="khac">Nhiều mức VAT khác nhau</option>}
                </Select>
              </Field>
              <Field label={laMua ? "Số báo giá / đơn NCC" : "Số PO của khách"} icon={FileText}>
                <Input value={dau.so_chung_tu_ncc} disabled={!sua} onChange={(e) => setDau({ ...dau, so_chung_tu_ncc: e.target.value })} placeholder={laMua ? "VD: BG-2412/NA" : "VD: PO-0098"} />
              </Field>
              <Field label="Ghi chú" icon={FileText}>
                <Textarea value={dau.ghi_chu} disabled={!sua} onChange={(e) => setDau({ ...dau, ghi_chu: e.target.value })} placeholder="Điều kiện giao hàng, thanh toán, người nhận tại công trường..." />
              </Field>
              {canHopDong && (
                <div className={cx("rounded-xl border p-3", dau.co_hop_dong ? "border-blue-300 bg-blue-50/60" : "border-amber-300 bg-amber-50/60")}>
                  <label className={cx("flex items-center gap-2 text-sm font-bold text-navy-800", sua && "cursor-pointer")}>
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-blue-600"
                      checked={dau.co_hop_dong}
                      disabled={!sua}
                      onChange={(e) => setDau({ ...dau, co_hop_dong: e.target.checked })}
                    />
                    <FileSignature size={16} className="text-blue-600" /> Có hợp đồng
                    {tongDon > MUC_CAN_HOP_DONG && <span className="text-xs font-normal text-slate-500">(đơn trên 20 triệu)</span>}
                  </label>
                  {dau.co_hop_dong && (
                    <div className="mt-2 flex gap-2">
                      <Input
                        value={dau.link_hop_dong}
                        disabled={!sua}
                        onChange={(e) => setDau({ ...dau, link_hop_dong: e.target.value })}
                        placeholder="Dán link hợp đồng (Google Drive, OneDrive...)"
                        className="flex-1"
                      />
                      {dau.link_hop_dong.trim() && (
                        <a href={chuanLink(dau.link_hop_dong)} target="_blank" rel="noreferrer">
                          <Button type="button" variant="outline" title="Mở link hợp đồng"><ExternalLink size={16} /> Mở</Button>
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}
              {anhGhiChu && (
                <a href={anhGhiChu} target="_blank" rel="noreferrer" className="text-sm text-blue-600 underline">
                  Xem ảnh chứng từ đã chụp
                </a>
              )}
            </div>
            {xemGia && <div className="h-fit space-y-2 rounded-xl bg-navy-900 p-5 text-sm text-slate-300 shadow-sm">
              <div className="flex justify-between"><span>Tiền hàng ({dongHienThi.length} mặt hàng)</span><b className="font-mono text-white">{fmtTien(tinh.hang)} đ</b></div>
              <div className="flex justify-between"><span>Tiền VAT</span><b className="font-mono text-white">{fmtTien(tinh.vat)} đ</b></div>
              <div className="flex items-end justify-between border-t border-white/10 pt-3">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-400">Tổng thanh toán</span>
                <b className="font-mono text-2xl text-orange-400">{fmtTien(tinh.hang + tinh.vat)} đ</b>
              </div>
            </div>}
          </div>
        </div>
          {loi && <div className="px-4 pb-4"><ErrorBox msg={loi} /></div>}
        </div>

        {/* Thanh nút cuối cửa sổ */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-4">
          {sua && loi ? (
            <span className="mr-auto flex min-w-0 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700">
              <AlertTriangle size={14} className="shrink-0" /> <span className="truncate" title={loi}>{loi}</span>
            </span>
          ) : sua && <span className="mr-auto text-xs text-slate-500">{dongHienThi.length} mặt hàng{xemGia && <> · Tổng <b className="text-navy-800">{fmtTien(tinh.hang + tinh.vat)} đ</b></>}</span>}
          <Button variant="outline" onClick={onDong}>Đóng</Button>
          {sua && <Button variant="green" onClick={luu} disabled={dang}>{dang ? "Đang lưu..." : laMoi ? "Lưu đơn hàng" : "Lưu thay đổi"}</Button>}
        </div>
      </div>

      <DoiTacForm
        open={!!moNcc}
        banDau={moNcc}
        onClose={() => setMoNcc(null)}
        onSaved={(d) => {
          setDau((p) => (p ? { ...p, doi_tac_id: d.id } : p));
          setMoNcc(null);
        }}
      />
      <SanPhamForm
        open={!!moSp}
        banDau={moSp?.banDau ?? null}
        onClose={() => setMoSp(null)}
        onSaved={(s) => {
          if (moSp?.key) setDong((ds) => ds.map((d) => (d.key === moSp.key ? { ...d, san_pham_id: s.id, goi_y: undefined } : d)));
          else setDong((ds) => [...ds.filter((d) => d.san_pham_id || d.goi_y), { ...dongTrong(), san_pham_id: s.id, don_gia: String(giaDanhMuc(s) ?? "") }]);
          setMoSp(null);
        }}
      />
      <Modal
        open={!!hopNgay}
        onClose={() => setHopNgay(null)}
        icon={hopNgay === "tiep_nhan" ? CheckCircle2 : CalendarClock}
        title={hopNgay === "tiep_nhan" ? "Duyệt đơn" : "Dời ngày giao"}
        ma={don?.so_don}
        footer={
          <>
            <Button variant="outline" onClick={() => setHopNgay(null)}>Đóng</Button>
            <Button
              variant="green"
              onClick={() =>
                goiRpc(hopNgay === "tiep_nhan" ? "tiep_nhan_don" : "doi_ngay_giao", { p_don_hang_id: don!.id, p_han_giao: ngayGiao })
              }
            >
              Xác nhận
            </Button>
          </>
        }
      >
        <p className="mb-4 rounded-xl border border-blue-100 bg-blue-50/50 px-3 py-2.5 text-sm text-slate-600">
          {hopNgay === "tiep_nhan"
            ? "Đơn chuyển sang Đã duyệt và bạn là người duyệt. Qua ngày giao, đơn tự thành Đã giao và tính vào tồn kho."
            : "Hàng giao trễ: chọn ngày giao mới. Đơn sẽ ở trạng thái Đã duyệt tới ngày đó."}
        </p>
        <Field label="Ngày giao hàng" icon={Truck} required>
          <Input type="date" value={ngayGiao} min={don?.ngay_dat} onChange={(e) => setNgayGiao(e.target.value)} />
        </Field>
      </Modal>
    </div>
  );
}

/** Điện thoại (màn hẹp) hay máy tính: chỉ vẽ 1 kiểu danh sách thay vì vẽ cả 2 rồi ẩn 1 bằng CSS */
function useDienThoai() {
  const [dt, setDt] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const doi = () => setDt(mq.matches);
    doi();
    mq.addEventListener("change", doi);
    return () => mq.removeEventListener("change", doi);
  }, []);
  return dt;
}

type BangTra = { dvt: Map<number, string>; hang: Map<number, string> };

/**
 * Bảng tick chọn vật tư. Tách riêng + memo: gõ số lượng, đơn giá, ghi chú... ở phần dưới form
 * không vẽ lại hàng trăm dòng sản phẩm này nữa (trước đây mỗi phím gõ vẽ lại ~600 dòng).
 */
const BangChon = memo(function BangChon({
  ds,
  daChon,
  tonKho,
  laMua,
  xemGia,
  dienThoai,
  bang,
  onTick,
  rong,
}: {
  ds: SanPham[];
  daChon: Set<number>;
  tonKho: Record<string, number>;
  laMua: boolean;
  xemGia: boolean;
  dienThoai: boolean;
  bang: BangTra;
  onTick: (s: SanPham) => void;
  rong: string;
}) {
  const { so, con, them } = useHienDan(ds.length, `${ds.length}:${ds[0]?.id ?? ""}`, 60);
  const hien = ds.slice(0, so);
  const gia = (s: SanPham) => (laMua ? s.gia_nhap_gan_nhat : s.gia_ban);
  const hang = (s: SanPham) => bang.hang.get(s.nhom_con2_id ?? -1);
  const dvt = (s: SanPham) => bang.dvt.get(s.dvt_id);

  if (dienThoai)
    return (
      <div className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto border-t border-slate-200">
        {hien.map((s) => {
          const co = daChon.has(s.id);
          const g = gia(s);
          const ton = tonKho[s.ma_sp] ?? 0;
          return (
            <button type="button" key={s.id} onClick={() => onTick(s)} className={cx("flex w-full items-center gap-2.5 px-3 py-2.5 text-left", co ? "bg-green-50/80" : "active:bg-sky-50")}>
              <input type="checkbox" checked={co} readOnly tabIndex={-1} className="h-5 w-5 shrink-0 accent-green-600" />
              <AnhNho src={s.hinh_anh} alt={s.ten_sp} />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm font-semibold leading-snug text-slate-800">{s.ten_sp}</span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                  <span className="font-mono font-semibold text-sky-700">{s.ma_sp}</span>
                  {hang(s) && <span>{hang(s)}</span>}
                  <span>Tồn: <b className={ton > 0 ? "text-slate-700" : ""}>{fmtTien(ton)}</b> {dvt(s)}</span>
                </span>
              </span>
              {xemGia && <span className="shrink-0 text-right font-mono text-xs font-semibold text-green-700">{g != null ? `${fmtTien(g)} đ` : <span className="text-slate-300">—</span>}</span>}
            </button>
          );
        })}
        {ds.length === 0 && <div className="px-4 py-6 text-center text-sm text-slate-400">{rong}</div>}
        <TaiThem con={con} onThem={them} />
      </div>
    );

  return (
    <div className="max-h-[420px] overflow-auto border-t border-slate-200">
      <table className="w-full min-w-[760px] table-fixed text-sm">
        <colgroup>
          <col className="w-12" />
          <col className="w-16" />
          <col className="w-28" />
          <col />
          <col className="w-20" />
          {xemGia && <col className="w-36" />}
          <col className="w-24" />
        </colgroup>
        <thead className="sticky top-0 z-10 bg-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-600">
          <tr className="whitespace-nowrap">
            <th className="px-2 py-2.5 text-center">Tick</th>
            <th className="px-2 py-2.5 text-center">Ảnh</th>
            <th className="px-2 py-2.5 text-left">Mã VT</th>
            <th className="px-2 py-2.5 text-left">Tên sản phẩm / vật tư M&amp;E</th>
            <th className="px-2 py-2.5 text-center">ĐVT</th>
            {xemGia && <th className="px-3 py-2.5 text-right">Đơn giá</th>}
            <th className="px-4 py-2.5 text-right">Tồn kho</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {hien.map((s) => {
            const co = daChon.has(s.id);
            const g = gia(s);
            const ton = tonKho[s.ma_sp] ?? 0;
            return (
              <tr key={s.id} onClick={() => onTick(s)} className={cx("cursor-pointer align-middle", co ? "bg-green-50/80" : "hover:bg-sky-50/50")}>
                <td className="px-2 py-2 text-center"><input type="checkbox" checked={co} readOnly className="h-4 w-4 accent-green-600" /></td>
                <td className="px-2 py-2"><AnhNho src={s.hinh_anh} alt={s.ten_sp} /></td>
                <td className="truncate px-2 py-2 font-mono text-xs font-semibold text-sky-700">{s.ma_sp}</td>
                <td className="px-2 py-2">
                  <div className="line-clamp-2 font-semibold leading-snug text-slate-800">{s.ten_sp}</div>
                  {(hang(s) || s.ma_hang_ncc) && <div className="truncate text-[11px] text-slate-400">{[hang(s) && `Hãng: ${hang(s)}`, s.ma_hang_ncc].filter(Boolean).join(" · ")}</div>}
                </td>
                <td className="px-2 py-2 text-center text-slate-600">{dvt(s)}</td>
                {xemGia && <td className="whitespace-nowrap px-3 py-2 text-right font-mono font-semibold text-green-700">{g != null ? `${fmtTien(g)} đ` : <span className="text-slate-300">—</span>}</td>}
                <td className={cx("px-4 py-2 text-right font-mono", ton > 0 ? "font-semibold text-slate-700" : "text-slate-400")}>{fmtTien(ton)}</td>
              </tr>
            );
          })}
          {ds.length === 0 && (
            <tr><td colSpan={xemGia ? 7 : 6} className="px-4 py-6 text-center text-sm text-slate-400">{rong}</td></tr>
          )}
        </tbody>
      </table>
      <TaiThem con={con} onThem={them} />
    </div>
  );
});
