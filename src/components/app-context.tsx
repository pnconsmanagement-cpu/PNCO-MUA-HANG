"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase/client";
import { homNay } from "@/lib/format";
import { KHOA_TON, lamCu, layTonKho } from "@/lib/bo-nho";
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
  /** tải lại danh mục từ máy chủ; truyền tên bảng để chỉ tải những bảng đó (nhanh hơn nhiều) */
  taiLaiDanhMuc: (chi?: KhoaDm[]) => Promise<void>;
  /**
   * Vừa lưu / xóa 1 dòng: cập nhật ngay trên máy để đóng form liền,
   * rồi tải lại riêng bảng đó ở nền (không bắt người dùng chờ).
   */
  ghiDong: <K extends KhoaDm>(k: K, dong: DanhMucChung[K][number] | { xoa: number }) => void;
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

type KhoaDm = keyof DanhMucChung;
const TRUY_VAN: Record<KhoaDm, () => PromiseLike<{ data: unknown[] | null; error: unknown }>> = {
  nhomHang: () => supabase().from("nhom_hang").select("*").order("id"),
  nhomCon: () => supabase().from("nhom_hang_con").select("*").order("nhom_hang_id").order("thu_tu"),
  nhomCon2: () => supabase().from("nhom_hang_con_2").select("*").order("nhom_con_id").order("thu_tu").order("ten"),
  dvt: () => supabase().from("don_vi_tinh").select("*").order("id"),
  kho: () => supabase().from("vi_tri_kho").select("*").order("id"),
  hangMucChiTieu: () => supabase().from("hang_muc_chi_tieu").select("*").order("thu_tu"),
  nhanVien: () => supabase().from("nhan_vien").select("*").order("ho_ten"),
  doiTac: () => supabase().from("doi_tac").select("*").order("ten"),
  duAn: () => supabase().from("du_an").select("*").order("ma_du_an", { ascending: false }),
  sanPham: () => supabase().from("san_pham").select("*").order("ten_sp"),
};

/**
 * Tải danh mục. `chi` = chỉ tải lại vài bảng (vd. lưu 1 sản phẩm thì chỉ cần bảng sản phẩm),
 * các bảng khác giữ nguyên như đang có. Bảng nào lỗi mạng thì giữ dữ liệu cũ, không xóa trắng.
 */
async function taiDanhMuc(chi?: KhoaDm[]): Promise<Partial<DanhMucChung>> {
  const khoa = chi?.length ? chi : (Object.keys(TRUY_VAN) as KhoaDm[]);
  const kq = await Promise.all(khoa.map((k) => TRUY_VAN[k]()));
  const moi: Partial<DanhMucChung> = {};
  khoa.forEach((k, i) => {
    const r = kq[i];
    // nhomCon2: chưa chạy nâng cấp 04 thì bảng chưa có → giữ rỗng
    if (!r.error && r.data) (moi as Record<string, unknown>)[k] = r.data;
  });
  return moi;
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
  const baoDonDoi = useCallback(() => {
    lamCu(KHOA_TON); // đơn đổi thì tồn kho đổi: lần đọc tồn sau phải lấy mới
    setPhienDon((n) => n + 1);
  }, []);
  const laAdmin = toi.vai_tro === "admin";
  const co = useCallback(
    (trang: TrangQuyen, hd: HanhDong) => laAdmin || coQuyen(toi.quyen ?? quyenCu(toi.phu_trach_don), trang, hd),
    [laAdmin, toi.quyen, toi.phu_trach_don],
  );
  const laPhuTrach = co("don_hang", "sua");

  const dmRef = useRef(dm);
  // Lần tải thứ mấy của từng bảng: lần tải cũ (vd. lúc mở app, còn chưa xong) về sau lần tải mới
  // hoặc sau khi vừa thêm/sửa trên máy thì bỏ bảng đó, không đè mất mục vừa thêm.
  const lanTai = useRef<Partial<Record<KhoaDm, number>>>({});
  const taiLaiDanhMuc = useCallback(async (chi?: KhoaDm[]) => {
    const khoa = chi?.length ? chi : (Object.keys(rong) as KhoaDm[]);
    const lan = Object.fromEntries(khoa.map((k) => [k, (lanTai.current[k] = (lanTai.current[k] ?? 0) + 1)]));
    const tai = await taiDanhMuc(khoa);
    for (const k of Object.keys(tai) as KhoaDm[]) if (lanTai.current[k] !== lan[k]) delete tai[k];
    // ghép vào dữ liệu HIỆN TẠI (có thể vừa được sửa trên máy trong lúc chờ mạng)
    const moi = giuMangCu(dmRef.current, { ...dmRef.current, ...tai });
    if (moi === dmRef.current) return; // không có gì thay đổi
    dmRef.current = moi;
    setDm(moi);
    ghiCacheLucRanh({ uid: toi.id, dm: moi });
  }, [toi.id]);
  const suaDanhMuc = useCallback(
    (fn: (d: DanhMucChung) => DanhMucChung) => {
      const moi = fn(dmRef.current);
      // bảng nào vừa sửa trên máy thì lần tải đang chạy dở (bắt đầu trước đó) không được đè lên
      for (const k of Object.keys(moi) as KhoaDm[]) if (moi[k] !== dmRef.current[k]) lanTai.current[k] = (lanTai.current[k] ?? 0) + 1;
      dmRef.current = moi;
      setDm(moi);
      ghiCacheLucRanh({ uid: toi.id, dm: moi });
    },
    [toi.id],
  );
  const ghiDong = useCallback(
    <K extends KhoaDm>(k: K, dong: DanhMucChung[K][number] | { xoa: number }) => {
      suaDanhMuc((d) => {
        const ds = d[k] as { id: number | string }[];
        const ma = "xoa" in dong ? dong.xoa : (dong as { id: number | string }).id;
        const bo = ds.filter((x) => x.id !== ma);
        return { ...d, [k]: "xoa" in dong ? bo : ds.some((x) => x.id === ma) ? ds.map((x) => (x.id === ma ? dong : x)) : [...ds, dong] };
      });
      void taiLaiDanhMuc([k]).catch(() => {});
    },
    [suaDanhMuc, taiLaiDanhMuc],
  );

  const taiLaiDem = useCallback(async () => {
    const db = supabase();
    const [tongDon, moi, dang, tk] = await Promise.all([
      // đếm thẳng trên bảng don_hang (nhẹ hơn view có cộng tiền)
      db.from("don_hang").select("id", { count: "exact", head: true }).neq("trang_thai", "Đã hủy"),
      db.from("don_hang").select("id", { count: "exact", head: true }).eq("trang_thai", "Mới"),
      db.from("don_hang").select("id", { count: "exact", head: true }).eq("trang_thai", "Đang xử lý").gte("han_giao", homNay()),
      layTonKho().then((data) => ({ data }), () => ({ data: [] })), // dùng chung với các trang, không đọc lại view nặng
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
    () => ({ toi, laAdmin, laPhuTrach, co, dm, taiLaiDanhMuc, suaDanhMuc, ghiDong, demMenu, taiLaiDem, donDangMo, moDon, phienDon, baoDonDoi }),
    [toi, laAdmin, laPhuTrach, co, dm, taiLaiDanhMuc, suaDanhMuc, ghiDong, demMenu, taiLaiDem, donDangMo, phienDon, baoDonDoi],
  );
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
