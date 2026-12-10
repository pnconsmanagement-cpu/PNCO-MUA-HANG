"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase/client";
import { homNay } from "@/lib/format";
import { coQuyen, quyenCu, type HanhDong, type TrangQuyen } from "@/lib/quyen";
import type { DanhMuc, DoiTac, DuAn, HangMucChiTieu, NhanVien, NhomCon, NhomCon2, SanPham, ViTriKho } from "@/lib/types";

export type DanhMucChung = {
  nhomHang: DanhMuc[];
  nhomCon: NhomCon[];
  nhomCon2: NhomCon2[];
  dvt: DanhMuc[];
  kho: ViTriKho[];
  hangMucChiTieu: HangMucChiTieu[];
  nhanVien: NhanVien[];
  doiTac: DoiTac[];
  duAn: DuAn[];
  sanPham: SanPham[];
};

type Ctx = {
  toi: NhanVien;
  laAdmin: boolean;
  /** được duyệt / sửa đơn của mọi người (= quyền Sửa ở trang Đơn hàng) */
  laPhuTrach: boolean;
  /** quyền theo bảng tick; admin luôn có toàn quyền */
  co: (trang: TrangQuyen, hd: HanhDong) => boolean;
  dm: DanhMucChung;
  taiLaiDanhMuc: () => Promise<void>;
  /** sửa danh mục ngay trên máy (vd. bỏ 1 sản phẩm vừa xóa) mà không tải lại toàn bộ */
  suaDanhMuc: (fn: (dm: DanhMucChung) => DanhMucChung) => void;
  demMenu: Record<string, number>;
  taiLaiDem: () => void;
  /** đơn hàng đang mở trong cửa sổ nổi (null = đóng) */
  donDangMo: MoDon | null;
  moDon: (m: MoDon | null) => void;
  /** tăng mỗi khi có đơn được lưu / duyệt / hủy → các trang danh sách tải lại */
  phienDon: number;
  baoDonDoi: () => void;
};

export type MoDon = { id: number | "moi"; loai?: "mua" | "ban"; du_an?: number | null; kho?: number | null };

const AppCtx = createContext<Ctx | null>(null);

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp phải nằm trong AppProvider");
  return c;
}

const rong: DanhMucChung = { nhomHang: [], nhomCon: [], nhomCon2: [], dvt: [], kho: [], hangMucChiTieu: [], nhanVien: [], doiTac: [], duAn: [], sanPham: [] };

async function taiDanhMuc(): Promise<DanhMucChung> {
  const db = supabase();
  const [nh, nc, dvt, kho, hm, nv, dt, da, sp, nc2] = await Promise.all([
    db.from("nhom_hang").select("*").order("id"),
    db.from("nhom_hang_con").select("*").order("nhom_hang_id").order("thu_tu"),
    db.from("don_vi_tinh").select("*").order("id"),
    db.from("vi_tri_kho").select("*").order("id"),
    db.from("hang_muc_chi_tieu").select("*").order("thu_tu"),
    db.from("nhan_vien").select("*").order("ho_ten"),
    db.from("doi_tac").select("*").order("ten"),
    db.from("du_an").select("*").order("ma_du_an", { ascending: false }),
    db.from("san_pham").select("*").order("ten_sp"),
    db.from("nhom_hang_con_2").select("*").order("nhom_con_id").order("thu_tu").order("ten"),
  ]);
  return {
    nhomHang: nh.data ?? [],
    nhomCon: nc.data ?? [],
    nhomCon2: nc2.data ?? [], // chưa chạy nâng cấp 04 thì bảng chưa có → rỗng
    dvt: dvt.data ?? [],
    kho: kho.data ?? [],
    hangMucChiTieu: hm.data ?? [],
    nhanVien: nv.data ?? [],
    doiTac: dt.data ?? [],
    duAn: da.data ?? [],
    sanPham: sp.data ?? [],
  };
}

// ---- Bộ nhớ đệm trên máy (mở app là hiện ngay dữ liệu lần trước, rồi tải mới ở nền) ----
const KHOA_CACHE = "pnco-cache-v1";
type Cache = { uid: string; toi?: NhanVien; dm?: DanhMucChung; dem?: Record<string, number> };
export function docCache(): Cache | null {
  try {
    return JSON.parse(localStorage.getItem(KHOA_CACHE) ?? "null");
  } catch {
    return null;
  }
}
/**
 * Giữ nguyên mảng cũ nếu dữ liệu không đổi: các trang đang theo dõi dm.sanPham, dm.duAn...
 * sẽ không tải lại / vẽ lại vô ích sau mỗi lần taiLaiDanhMuc().
 */
function giuMangCu(cu: DanhMucChung, moi: DanhMucChung): DanhMucChung {
  let doi = false;
  const kq = { ...moi };
  for (const k of Object.keys(moi) as (keyof DanhMucChung)[]) {
    if (cu[k] !== moi[k] && cu[k].length === moi[k].length && JSON.stringify(cu[k]) === JSON.stringify(moi[k])) {
      (kq as Record<string, unknown>)[k] = cu[k];
    } else if (cu[k] !== moi[k]) doi = true;
  }
  return doi ? kq : cu;
}

/** Ghi bộ nhớ đệm lúc trình duyệt rảnh, không chặn thao tác của người dùng */
let henGhi: Cache | null = null;
function ghiCacheLucRanh(patch: Cache) {
  const dangCho = henGhi !== null;
  henGhi = henGhi?.uid === patch.uid ? { ...henGhi, ...patch } : patch;
  if (dangCho) return;
  const chay = () => {
    if (henGhi) ghiCache(henGhi);
    henGhi = null;
  };
  if (typeof window !== "undefined" && "requestIdleCallback" in window) window.requestIdleCallback(chay, { timeout: 2000 });
  else setTimeout(chay, 300);
}

export function ghiCache(patch: Cache) {
  try {
    const c = docCache();
    localStorage.setItem(KHOA_CACHE, JSON.stringify(c?.uid === patch.uid ? { ...c, ...patch } : patch));
  } catch {
    // hết chỗ / chế độ ẩn danh: bỏ qua
  }
}
export function xoaCache() {
  try {
    localStorage.removeItem(KHOA_CACHE);
  } catch {}
}

export function AppProvider({ toi, children }: { toi: NhanVien; children: ReactNode }) {
  const [dm, setDm] = useState<DanhMucChung>(() => {
    const c = typeof window !== "undefined" ? docCache() : null;
    return c?.uid === toi.id && c.dm ? { ...rong, ...c.dm } : rong;
  });
  const [demMenu, setDem] = useState<Record<string, number>>(() => {
    const c = typeof window !== "undefined" ? docCache() : null;
    return c?.uid === toi.id && c.dem ? c.dem : {};
  });
  const [donDangMo, moDon] = useState<MoDon | null>(null);
  const [phienDon, setPhienDon] = useState(0);
  const baoDonDoi = useCallback(() => setPhienDon((n) => n + 1), []);
  const laAdmin = toi.vai_tro === "admin";
  const co = useCallback(
    (trang: TrangQuyen, hd: HanhDong) => laAdmin || coQuyen(toi.quyen ?? quyenCu(toi.phu_trach_don), trang, hd),
    [laAdmin, toi.quyen, toi.phu_trach_don],
  );
  const laPhuTrach = co("don_hang", "sua");

  const dmRef = useRef(dm);
  const lanTai = useRef(0);
  const taiLaiDanhMuc = useCallback(async () => {
    // Nhiều lần tải chồng nhau (vd. lần tải lúc mở app còn chưa xong thì người dùng thêm danh mục):
    // chỉ nhận kết quả của lần gọi mới nhất, để dữ liệu cũ về sau không đè mất mục vừa thêm.
    const lan = ++lanTai.current;
    const data = await taiDanhMuc();
    if (lan !== lanTai.current) return;
    const moi = giuMangCu(dmRef.current, data);
    if (moi === dmRef.current) return; // không có gì thay đổi
    dmRef.current = moi;
    setDm(moi);
    ghiCacheLucRanh({ uid: toi.id, dm: moi });
  }, [toi.id]);
  const suaDanhMuc = useCallback(
    (fn: (d: DanhMucChung) => DanhMucChung) => {
      lanTai.current++; // lần tải đang chạy dở (bắt đầu trước thay đổi này) sẽ bị bỏ qua
      const moi = fn(dmRef.current);
      dmRef.current = moi;
      setDm(moi);
      ghiCacheLucRanh({ uid: toi.id, dm: moi });
    },
    [toi.id],
  );

  const taiLaiDem = useCallback(async () => {
    const db = supabase();
    const [tongDon, moi, dang, tk] = await Promise.all([
      // đếm thẳng trên bảng don_hang (nhẹ hơn view có cộng tiền)
      db.from("don_hang").select("id", { count: "exact", head: true }).neq("trang_thai", "Đã hủy"),
      db.from("don_hang").select("id", { count: "exact", head: true }).eq("trang_thai", "Mới"),
      db.from("don_hang").select("id", { count: "exact", head: true }).eq("trang_thai", "Đang xử lý").gte("han_giao", homNay()),
      db.from("v_ton_kho").select("ma_sp,ton,ton_toi_thieu"),
    ]);
    // hàng dưới tồn tối thiểu (cộng các vị trí kho)
    const tong = new Map<string, { ton: number; min: number }>();
    for (const r of tk.data ?? []) {
      const x = tong.get(r.ma_sp) ?? { ton: 0, min: Number(r.ton_toi_thieu) };
      x.ton += Number(r.ton);
      tong.set(r.ma_sp, x);
    }
    const duoiMin = [...tong.values()].filter((x) => x.min > 0 && x.ton < x.min).length;
    const dem = { don_tong: tongDon.count ?? 0, don_moi: moi.count ?? 0, don_dang: dang.count ?? 0, duoi_min: duoiMin };
    setDem((cu) => (Object.keys(dem).every((k) => cu[k] === dem[k as keyof typeof dem]) ? cu : dem));
    ghiCacheLucRanh({ uid: toi.id, dem });
  }, [toi.id]);

  useEffect(() => {
    taiLaiDanhMuc();
    taiLaiDem();
  }, [taiLaiDanhMuc, taiLaiDem]);

  // Quay lại tab / mở lại app: tải lại danh mục để thấy mục người khác (hoặc tab khác) vừa thêm.
  useEffect(() => {
    let lanCuoi = Date.now();
    const khiHienLai = () => {
      if (document.visibilityState !== "visible" || Date.now() - lanCuoi < 30_000) return;
      lanCuoi = Date.now();
      taiLaiDanhMuc();
    };
    document.addEventListener("visibilitychange", khiHienLai);
    window.addEventListener("focus", khiHienLai);
    return () => {
      document.removeEventListener("visibilitychange", khiHienLai);
      window.removeEventListener("focus", khiHienLai);
    };
  }, [taiLaiDanhMuc]);

  const value = useMemo(
    () => ({ toi, laAdmin, laPhuTrach, co, dm, taiLaiDanhMuc, suaDanhMuc, demMenu, taiLaiDem, donDangMo, moDon, phienDon, baoDonDoi }),
    [toi, laAdmin, laPhuTrach, co, dm, taiLaiDanhMuc, suaDanhMuc, demMenu, taiLaiDem, donDangMo, phienDon, baoDonDoi],
  );
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
