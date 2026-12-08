"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase/client";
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
  laPhuTrach: boolean;
  dm: DanhMucChung;
  taiLaiDanhMuc: () => Promise<void>;
  demMenu: Record<string, number>;
  taiLaiDem: () => void;
};

const AppCtx = createContext<Ctx | null>(null);

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp phải nằm trong AppProvider");
  return c;
}

const rong: DanhMucChung = { nhomHang: [], nhomCon: [], nhomCon2: [], dvt: [], kho: [], hangMucChiTieu: [], nhanVien: [], doiTac: [], duAn: [], sanPham: [] };

export async function taiDanhMuc(): Promise<DanhMucChung> {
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

export function AppProvider({ toi, children }: { toi: NhanVien; children: ReactNode }) {
  const [dm, setDm] = useState<DanhMucChung>(rong);
  const [demMenu, setDem] = useState<Record<string, number>>({});
  const laAdmin = toi.vai_tro === "admin";
  const laPhuTrach = laAdmin || toi.phu_trach_don;

  const taiLaiDanhMuc = useCallback(async () => setDm(await taiDanhMuc()), []);

  const taiLaiDem = useCallback(async () => {
    const db = supabase();
    const [tongDon, moi, dang, tk] = await Promise.all([
      db.from("v_don_hang").select("id", { count: "exact", head: true }).neq("trang_thai", "Đã hủy"),
      db.from("v_don_hang").select("id", { count: "exact", head: true }).eq("trang_thai_hien_thi", "Mới"),
      db.from("v_don_hang").select("id", { count: "exact", head: true }).eq("trang_thai_hien_thi", "Đang xử lý"),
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
    setDem({ don_tong: tongDon.count ?? 0, don_moi: moi.count ?? 0, don_dang: dang.count ?? 0, duoi_min: duoiMin });
  }, []);

  useEffect(() => {
    taiLaiDanhMuc();
    taiLaiDem();
  }, [taiLaiDanhMuc, taiLaiDem]);

  return (
    <AppCtx.Provider value={{ toi, laAdmin, laPhuTrach, dm, taiLaiDanhMuc, demMenu, taiLaiDem }}>{children}</AppCtx.Provider>
  );
}
